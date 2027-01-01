import test from 'node:test';
import assert from 'node:assert/strict';

test('password recovery keeps ordinary MFA and sends BackOffice accounts to Security after saving', async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.SUPABASE_INTERNAL_URL;
  const originalKey = process.env.SUPABASE_ANON_KEY;
  const factorId = 'e472fed0-03d7-438a-9efc-a182c7fa583f';
  const nonce = 'a'.repeat(64);
  let hasFactor = true;
  let platformAdmin = false;
  let verificationStatus = 200;
  let exchanges = 0;
  let writes = 0;
  let logouts = 0;
  let backofficeWrites = 0;
  let challenges = 0;let existingOwner='another-person';
  process.env.SUPABASE_INTERNAL_URL = 'http://recovery-fixture.invalid';
  process.env.SUPABASE_ANON_KEY = 'fixture';

  globalThis.fetch = async (input, init) => {
    const path = new URL(String(input)).pathname;
    const authorization = init.headers.Authorization;
    const body = init.body ? JSON.parse(init.body) : null;
    assert.notEqual(authorization, 'Bearer unrelated-login');
    if (path.endsWith('/verify') && path.startsWith('/auth/v1/factors/')) {
      assert.equal(authorization, 'Bearer recovery-session');
      return body.code === '123456' ? Response.json({access_token:'elevated-recovery'}) : Response.json({error_code:'mfa_verification_failed'}, {status:422});
    }
    if (path === '/auth/v1/verify') {
      exchanges++;
      assert.equal(body.token_hash, 'a-synthetic-recovery-token');
      assert.ok(['recovery','invite'].includes(body.type));
      if (verificationStatus !== 200) return Response.json({error_code:verificationStatus===403?'otp_expired':'over_request_rate_limit'}, {status:verificationStatus});
      return Response.json({access_token:'recovery-session'});
    }
    if (path.endsWith('/begin_password_recovery')) return Response.json(nonce);
    if(path==='/internal/browser-session')return Response.json({userId:existingOwner});
    if (path === '/auth/v1/user' && init.method === 'GET') {
      return Response.json({id:'recovered-person',factors:hasFactor?[{id:factorId,status:'verified',factor_type:'totp',friendly_name:'Fixture'}]:[]});
    }
    if (path.endsWith('/is_platform_admin')) return Response.json(platformAdmin);
    if (path.endsWith('/challenge')) { challenges++; return Response.json({id:'fixture-challenge'}); }
    if (path.endsWith('/consume_password_recovery')) {
      assert.equal(body.nonce, nonce);
      assert.equal(authorization, hasFactor ? 'Bearer elevated-recovery' : 'Bearer recovery-session');
      return Response.json(true);
    }
    if (path === '/auth/v1/user' && init.method === 'PUT') {
      assert.equal(authorization, hasFactor ? 'Bearer elevated-recovery' : 'Bearer recovery-session');
      writes++;
      return Response.json({id:'fixture'});
    }
    if (path === '/auth/v1/jbfd-password-recovery' && init.method === 'PUT') {
      assert.equal(authorization, 'Bearer recovery-session');
      assert.deepEqual(body, {password:'Fixture9!Recovery',nonce});
      backofficeWrites++;
      return Response.json({id:'fixture'});
    }
    if (path === '/auth/v1/logout') {
      logouts++;
      return new Response(null, {status:204});
    }
    assert.fail('Unexpected recovery operation');
  };
  try {
    const {default:worker} = await import('../dist/server/index.js');
    const data = {password:'Fixture9!Recovery',confirmPassword:'Fixture9!Recovery',tokenHash:'a-synthetic-recovery-token',type:'recovery'};
    const cookie = `jf_auth_access=unrelated-login; jf_recovery_access=recovery-session; jf_password_recovery=${nonce}`;
    const send = (body = data, browserCookie = 'jf_auth_access=unrelated-login') => worker.fetch(
      new Request('https://localhost/api/auth/recovery/password',{method:'POST',headers:{host:'localhost',origin:'https://localhost',cookie:browserCookie,'content-type':'application/json'},body:JSON.stringify(body)}),
      {ASSETS:{fetch:()=>new Response('',{status:404})}}, {waitUntil(){},passThroughOnException(){}});

    assert.equal((await send({...data,tokenHash:''})).status, 401);
    assert.equal((await send({...data,confirmPassword:'different'})).status, 400);
    assert.equal(exchanges, 0);
    const initial = await send();
    assert.equal(initial.status, 202);
    assert.deepEqual(await initial.json(), {requiresMfa:true,factors:[{id:factorId,name:'Fixture'}],linkVerified:true});
    const temporaryCookies = initial.headers.get('set-cookie');
    assert.match(temporaryCookies, /jf_recovery_access=recovery-session;.*HttpOnly/);
    assert.doesNotMatch(temporaryCookies, /jf_auth_access|jf_auth_refresh/);

    const mfa = {...data,tokenHash:'',factorId};
    const mistake = await send({...mfa,otp:'000000'},cookie);
    assert.equal((await mistake.json()).code, 'invalid_code');
    assert.equal(exchanges, 1);
    assert.equal(writes, 0);
    const success = await send({...mfa,otp:'123456'},cookie);
    assert.deepEqual(await success.json(), {ok:true});
    assert.match(success.headers.get('set-cookie'), /jf_recovery_access=;.*Max-Age=0/);
    assert.equal(logouts, 1);

    hasFactor = false;
    assert.deepEqual(await (await send()).json(), {ok:true});
    assert.deepEqual(await (await send({...data,type:'invite'})).json(), {ok:true});
    platformAdmin = true;
    hasFactor = true;
    assert.equal((await (await send({...data,tokenHash:''},cookie)).json()).code, 'restart_recovery');
    const adminReset = await send();
    assert.deepEqual(await adminReset.json(), {ok:true,backofficeSecurity:true});
    assert.doesNotMatch(adminReset.headers.get('set-cookie'), /jf_auth_access=[^;]/);
    assert.equal(backofficeWrites, 1);
    assert.equal(challenges, 2);
    assert.equal(logouts, 3);
    verificationStatus = 429;
    const limited = await send();
    assert.equal(limited.status, 429);
    assert.equal((await limited.json()).linkVerified, false);
    verificationStatus = 403;
    assert.equal((await (await send()).json()).code, 'invalid_link');
    assert.equal(writes, 3);
    platformAdmin=false;hasFactor=false;verificationStatus=200;
    const sharedCookie='__Host-jf_shared_session='+'s'.repeat(43)+'; jf_auth_access=unrelated-login';
    const unrelated=await send(data,sharedCookie);assert.equal(unrelated.status,200);assert.doesNotMatch(unrelated.headers.get('set-cookie'),/__Host-jf_shared_session=;|jf_auth_access=;/);
    existingOwner='recovered-person';const matching=await send(data,sharedCookie);assert.equal(matching.status,200);assert.match(matching.headers.get('set-cookie'),/__Host-jf_shared_session=;.*Max-Age=0/);

  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_INTERNAL_URL;
    else process.env.SUPABASE_INTERNAL_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = originalKey;
  }
});

test('signup issues HttpOnly session, clears recovery and preserves confirmation fallback',async()=>{
 const original=globalThis.fetch;const previous={...process.env};let confirm=false;
 process.env.SUPABASE_INTERNAL_URL='http://signup-fixture.invalid';process.env.SUPABASE_ANON_KEY='fixture';delete process.env.BREVO_API_KEY;
 globalThis.fetch=async(input)=>{const path=new URL(String(input)).pathname;
  if(path.endsWith('/rpc/create_company_signup_intent'))return Response.json('a'.repeat(64));
  if(path==='/auth/v1/signup')return Response.json(confirm?{user:{id:'fixture'}}:{access_token:'access-fixture',refresh_token:'refresh-fixture',expires_in:900,user:{id:'fixture'}});
  throw new Error('Unexpected signup fixture operation');
 };
 try{
 const {default:worker}=await import('../dist/server/index.js');
 const body={responsible:'Signup fixture',company:'Fixture company',cnpj:'11222333000181',phone:'11999999999',email:'signup@example.invalid',password:'Fixture9!Example',confirmPassword:'Fixture9!Example',acceptedTerms:true};
 const send=origin=>worker.fetch(new Request('http://localhost/api/auth/sign-up',{method:'POST',headers:{host:'localhost',origin,'content-type':'application/json'},body:JSON.stringify(body)}),{ASSETS:{fetch:()=>new Response('',{status:404})}},{waitUntil(){},passThroughOnException(){}});
 assert.equal((await send('https://foreign.invalid')).status,403);
 const response=await send('http://localhost');assert.equal(response.status,200);assert.equal((await response.json()).requiresConfirmation,false);
 const cookies=response.headers.get('set-cookie');assert.match(cookies,/jf_auth_access=access-fixture/);assert.match(cookies,/jf_auth_refresh=refresh-fixture/);assert.match(cookies,/HttpOnly/);assert.match(cookies,/jf_password_recovery=;.*Max-Age=0/);
 confirm=true;const fallback=await send('http://localhost');assert.equal((await fallback.json()).requiresConfirmation,true);assert.equal(fallback.headers.get('set-cookie'),null);
 }finally{globalThis.fetch=original;for(const key of ['SUPABASE_INTERNAL_URL','SUPABASE_ANON_KEY','BREVO_API_KEY']){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}}
});

test('email changes immediately through authenticated password authorization, clears cookies and never sends email',async()=>{
 const original=globalThis.fetch,previous={...process.env};let calls=0,code=null;
 process.env.SUPABASE_INTERNAL_URL='http://email-fixture.invalid';process.env.SUPABASE_ANON_KEY='fixture';
 globalThis.fetch=async(input,init)=>{
  const path=new URL(String(input)).pathname;
  if(path==='/auth/v1/user'&&(!init.method||init.method==='GET'))return Response.json({id:'fixture',email:'old@example.invalid',email_confirmed_at:'2026-01-01'});
  if(path.endsWith('/rpc/is_platform_admin'))return Response.json(false);
  if(path.endsWith('/rpc/session_context_v1'))return Response.json({company_id:'company',role:'owner',companies:{id:'company',name:'Fixture'}});
  if(path.endsWith('/rpc/change_my_login_email')){
   calls++;assert.deepEqual(JSON.parse(init.body),{new_email:'new@example.invalid',current_password:'Fixture9!Password'});
   return code?Response.json({code},{status:code==='PT401'?401:409}):Response.json({email:'new@example.invalid'});
  }
  throw new Error('Email flow attempted unexpected operation: '+path);
 };
 try{
  const {default:worker}=await import('../dist/server/index.js');
  const body={operation:'email',email:' NEW@example.invalid ',confirmation:'new@example.invalid',currentPassword:'Fixture9!Password'};
  const send=(data=body,origin='http://localhost')=>worker.fetch(new Request('http://localhost/api/account/credentials',{method:'POST',headers:{host:'localhost',origin,cookie:'jf_auth_access=fixture','content-type':'application/json'},body:JSON.stringify(data)}),{ASSETS:{fetch:()=>new Response('',{status:404})}},{waitUntil(){},passThroughOnException(){}});
  assert.equal((await send(body,'https://foreign.invalid')).status,403);
  assert.equal((await send({...body,currentPassword:''})).status,400);
  assert.equal((await send({...body,confirmation:'different@example.invalid'})).status,400);
  assert.equal(calls,0);
  code='PT401';const wrong=await send();assert.equal(wrong.status,400);assert.match((await wrong.json()).message,/senha atual/);assert.equal(wrong.headers.get('set-cookie'),null);
  code='23505';assert.equal((await send()).status,409);
  code=null;const success=await send();assert.equal(success.status,200);assert.deepEqual(await success.json(),{ok:true,email:'new@example.invalid'});
  assert.match(success.headers.get('set-cookie'),/jf_auth_access=;.*Max-Age=0/);assert.match(success.headers.get('set-cookie'),/jf_auth_refresh=;.*Max-Age=0/);
 }finally{globalThis.fetch=original;for(const key of ['SUPABASE_INTERNAL_URL','SUPABASE_ANON_KEY']){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}}
});
