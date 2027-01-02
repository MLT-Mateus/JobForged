import test from 'node:test';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {ssoFixture,central,portal,otherPortal,nativeCookies,handoff,acceptCookies} from './fixtures/sso-fixture.mjs';

test('cross-domain BFF sessions retain profiles, browser binding and shared renewal',async t=>{
 const fixture=await ssoFixture();
 try{
  for(const role of ['owner','admin','member','candidate','platform_admin'])await t.test(role,async()=>{
   const login=fixture.user(role),jar=new Map([[portal,nativeCookies(login)]]),flow=await handoff(fixture,jar,portal,central);
   const expected=role==='candidate'?'/candidato':role==='platform_admin'?'/backoffice':'/app/home';assert.equal(flow.url,central+expected);
   for(const entry of flow.responses){assert.equal(entry.response.status,303);assert.equal(entry.response.headers.get('Referrer-Policy'),'no-referrer');assert.ok(!entry.response.headers.get('Location').includes(login.access));assert.ok(!entry.response.headers.get('Location').includes(login.refresh));}
   assert.ok(jar.get(central)['__Host-jf_shared_session']);assert.notEqual(jar.get(central)['__Host-jf_shared_session'],jar.get(portal)['__Host-jf_shared_session']);assert.equal(jar.get(portal).jf_auth_refresh,undefined);
   const session=await fixture.request(central+'/api/auth/session',{cookies:jar.get(central)});assert.equal(session.status,200);const payload=await session.json();assert.equal(payload.role,role);assert.ok(!JSON.stringify(payload).includes(login.access));
   if(role==='candidate')assert.equal((await fixture.request(central+'/api/company/portal',{cookies:jar.get(central)})).status,403);
   if(role!=='platform_admin')assert.equal((await fixture.request(central+'/api/backoffice/security',{cookies:jar.get(central)})).status,403);
   const outbound=await handoff(fixture,jar,central,otherPortal,'portal');assert.equal(outbound.url,otherPortal+'/?acesso=entrar');assert.equal((await fixture.request(otherPortal+'/api/auth/session',{cookies:jar.get(otherPortal)})).status,200);
   assert.equal((await fixture.request(central+'/api/auth/session',{cookies:jar.get(portal)})).status,401,'A copied cookie must fail on another origin');
  });
  await t.test('authenticated meeting returns keep the call immersive while guests retain the login fallback',async()=>{
   const path='/reuniao/jf'+'a'.repeat(64)+'?join=1',extra='&return='+encodeURIComponent(path);
   for(const role of ['owner','candidate']){const login=fixture.user(role),jar=new Map([[central,nativeCookies(login)]]),flow=await handoff(fixture,jar,central,otherPortal,'portal',extra);assert.equal(flow.url,otherPortal+path);assert.equal((await fixture.request(otherPortal+'/api/auth/session',{cookies:jar.get(otherPortal)})).status,200)}
   const guest=await handoff(fixture,new Map(),central,otherPortal,'portal',extra);assert.equal(guest.url,otherPortal+path+'&acesso=entrar');
  });
  await t.test('one-time codes require state and exact callback origin',async()=>{
   const login=fixture.user(),jar=new Map([[portal,nativeCookies(login)]]);
   const start=await fixture.request(central+'/api/auth/sso/start?intent=workspace&source='+encodeURIComponent(portal));acceptCookies(jar,central,start);const pending={...jar.get(central)};
   const authorized=await fixture.request(start.headers.get('Location'),{cookies:jar.get(portal)});acceptCookies(jar,portal,authorized);const callback=authorized.headers.get('Location');
   const wrongState=new URL(callback);wrongState.searchParams.set('state','x'.repeat(43));assert.match((await fixture.request(wrongState.href,{cookies:pending})).headers.get('Location'),/status=expirado/);
   const wrongOrigin=new URL(callback);wrongOrigin.host=new URL(otherPortal).host;assert.match((await fixture.request(wrongOrigin.href,{cookies:pending})).headers.get('Location'),/status=expirado/);
   const ok=await fixture.request(callback,{cookies:pending});assert.equal(ok.headers.get('Location'),central+'/app/home');assert.match((await fixture.request(callback,{cookies:pending})).headers.get('Location'),/status=expirado/);
  });
  await t.test('unverified domains, Live, unsafe return paths and conflicting accounts',async()=>{
   for(const source of ['https://evil.example.invalid','https://jobforged.com','https://test.jobforged.com','//portal.fixture.invalid','https://portal.fixture.invalid/'])assert.equal((await fixture.request(central+'/api/auth/sso/start?intent=workspace&source='+encodeURIComponent(source))).status,400);
   const first=fixture.user(),second=fixture.user('member'),jar=new Map([[portal,nativeCookies(first)],[central,nativeCookies(second)]]),flow=await handoff(fixture,jar,portal,central);assert.match(flow.url,/status=contas/);assert.equal(jar.get(central).jf_auth_access,second.access);assert.equal(jar.get(central)['__Host-jf_shared_session'],undefined);
   const clean=new Map([[central,nativeCookies(first)]]),safe=await handoff(fixture,clean,central,otherPortal,'portal','&return='+encodeURIComponent('https://evil.example.invalid'));assert.equal(safe.url,otherPortal+'/?acesso=entrar');
  });
  await t.test('refresh is serialized across domains and a temporary outage preserves cookies',async()=>{
   const login=fixture.user(),jar=new Map([[portal,nativeCookies(login)]]);await handoff(fixture,jar,portal,central);fixture.expireAccess();const before=fixture.refreshCount();
   const passive=await fixture.request(central+'/api/auth/session',{cookies:jar.get(central),headers:{'x-jf-session-mode':'passive'}});assert.equal(passive.status,401);assert.equal(passive.headers.get('Set-Cookie'),null);assert.equal(fixture.refreshCount(),before);
   const replies=await Promise.all([portal,central].map(origin=>fixture.request(origin+'/api/auth/session',{cookies:jar.get(origin)})));assert.deepEqual(replies.map(r=>r.status),[200,200]);assert.equal(fixture.refreshCount()-before,1);
   fixture.unavailable(true);const offline=await fixture.request(central+'/api/auth/session',{cookies:jar.get(central)});assert.equal(offline.status,503);assert.ok(!offline.headers.get('Set-Cookie'));fixture.unavailable(false);assert.equal((await fixture.request(central+'/api/auth/session',{cookies:jar.get(central)})).status,200);
   assert.equal((await fixture.request(central+'/api/auth/sign-out',{method:'POST',cookies:jar.get(central)})).status,200);for(const origin of [portal,central])assert.equal((await fixture.request(origin+'/api/auth/session',{cookies:jar.get(origin)})).status,401);
  });
  await t.test('presence never refreshes, global logout revokes independent sessions, retries preserve a new identity',async()=>{
   const login=fixture.user('candidate'),second=fixture.user('candidate',login.person.id),unrelated=fixture.user('owner');
   const jar=new Map([[portal,nativeCookies(login)],[otherPortal,nativeCookies(second)],[central,nativeCookies(unrelated)]]);
   for(const origin of [portal,otherPortal,central]){const r=await fixture.request(origin+'/api/auth/session',{cookies:jar.get(origin)});assert.equal(r.status,200);acceptCookies(jar,origin,r)}
   fixture.expireAccess();const before=fixture.refreshCount();
   assert.equal((await fixture.request(portal+'/api/auth/session/status',{cookies:jar.get(portal)})).status,200);assert.equal(fixture.refreshCount(),before);
   const body={requestId:randomUUID(),expectedUserId:login.person.id};
   fixture.unavailable(true);const failed=await fixture.request(portal+'/api/auth/sign-out',{method:'POST',cookies:jar.get(portal),body});assert.equal(failed.status,503);assert.equal(failed.headers.get('Set-Cookie'),null);fixture.unavailable(false);
   const conflict=await fixture.request(portal+'/api/auth/sign-out',{method:'POST',cookies:jar.get(portal),body:{...body,expectedUserId:unrelated.person.id}});assert.equal(conflict.status,409);
   const result=await fixture.request(portal+'/api/auth/sign-out',{method:'POST',cookies:jar.get(portal),body});assert.equal(result.status,200);assert.equal((await result.json()).scope,'account');
   for(const origin of [portal,otherPortal])assert.equal((await fixture.request(origin+'/api/auth/session/status',{cookies:jar.get(origin)})).status,401);
   assert.equal((await fixture.request(central+'/api/auth/session/status',{cookies:jar.get(central)})).status,200);
   const retry=await fixture.request(portal+'/api/auth/sign-out',{method:'POST',cookies:jar.get(portal),body});assert.equal(retry.status,200);
   const newLogin=fixture.user('member'),newCookies=nativeCookies(newLogin),late=await fixture.request(portal+'/api/auth/sign-out',{method:'POST',cookies:newCookies,body});assert.equal(late.status,200);assert.equal((await late.json()).localSessionChanged,true);assert.equal(late.headers.get('Set-Cookie'),null);
   const fresh=await fixture.request(portal+'/api/auth/session',{cookies:newCookies});assert.equal(fresh.status,200);acceptCookies(jar,portal,fresh);
   for(const row of fixture.sessions.values())if(row.userId===newLogin.person.id)row.expiresAt=0;
   assert.equal((await fixture.request(portal+'/api/auth/session/status',{cookies:jar.get(portal)})).status,401);assert.equal(fixture.refreshCount(),before);
   const expiredLogout=await fixture.request(portal+'/api/auth/sign-out',{method:'POST',cookies:jar.get(portal),body:{requestId:randomUUID(),expectedUserId:newLogin.person.id}});assert.equal(expiredLogout.status,401);assert.equal((await expiredLogout.json()).code,'SESSION_ENDED');
   assert.equal((await fixture.request(portal+'/api/auth/sign-out',{method:'POST',body:{requestId:'wrong'}})).status,400);
   assert.equal((await fixture.request(portal+'/api/auth/sign-out',{method:'POST',headers:{origin:central},body})).status,403);
  });
  await t.test('guest fallback stops the redirect chain and code expiry fails closed',async()=>{
   const guest=await handoff(fixture,new Map(),central,portal,'portal');assert.equal(guest.url,portal+'/?acesso=entrar');
   const login=fixture.user(),jar=new Map([[portal,nativeCookies(login)]]),start=await fixture.request(central+'/api/auth/sso/start?intent=workspace&source='+encodeURIComponent(portal));acceptCookies(jar,central,start);
   const auth=await fixture.request(start.headers.get('Location'),{cookies:jar.get(portal)});for(const grant of fixture.grants.values())grant.expiresAt=0;
   assert.match((await fixture.request(auth.headers.get('Location'),{cookies:jar.get(central)})).headers.get('Location'),/status=expirado/);
  });
 }finally{fixture.restore()}
});
