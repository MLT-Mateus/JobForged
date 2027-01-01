// In-memory synthetic transport only; production SQL/native boundaries have separate real-provider tests.
import {randomUUID} from 'node:crypto';
import {brandingDefaults} from '../../app/components/personalization/branding-model.ts';
import {secretHash,pkceChallenge,openSession,sealSession} from '../../app/api/auth/session-crypto.ts';
export const central='https://central.fixture.invalid',portal='https://portal.fixture.invalid',otherPortal='https://other.fixture.invalid';
export async function ssoFixture(){
 const keys=['APP_PUBLIC_URL','SUPABASE_INTERNAL_URL','SUPABASE_ANON_KEY','AUTH_SESSION_ENCRYPTION_KEY','NODE_ENV'];const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]])),original=globalThis.fetch;
 Object.assign(process.env,{APP_PUBLIC_URL:central,SUPABASE_INTERNAL_URL:'https://sso-backend.fixture.invalid',SUPABASE_ANON_KEY:'synthetic-anonymous-key',AUTH_SESSION_ENCRYPTION_KEY:'a'.repeat(64),NODE_ENV:'production'});
 const people=new Map(),tokens=new Map(),refreshes=new Map(),sessions=new Map(),caps=new Map(),grants=new Map(),calls=[],receipts=new Map(),recoveries=[],missingPortals=new Set();let refreshCount=0,unavailable=false;
 function user(role='owner',id=randomUUID()){
  const person={id,role,company:!['candidate','platform_admin'].includes(role)?{id:randomUUID(),name:'Empresa sintética'}:null,email:'fixture@example.invalid',fullName:'Pessoa sintética'};people.set(id,person);
  const access='fixture-access-'+randomUUID(),refresh='fixture-refresh-'+randomUUID();tokens.set(access,person);refreshes.set(refresh,person);return {person,access,refresh};
 }
 const privateRow=(p)=>{const cap=caps.get(p.cap_hash),row=cap?.origin===p.origin?sessions.get(cap.id):null;return row&&row.expiresAt>Date.now()?row:null};
 globalThis.fetch=async(address,init={})=>{
  const url=new URL(String(address));if(url.hostname!=='sso-backend.fixture.invalid')throw new Error('Unexpected fixture network request');const body=typeof init.body==='string'?JSON.parse(init.body):{},auth=new Headers(init.headers).get('Authorization')?.replace(/^Bearer /,''),person=tokens.get(auth);calls.push({path:url.pathname,body});
  const send=(value,status=200)=>Response.json(value,{status});
  if(url.pathname==='/auth/v1/user')return person?send({id:person.id,email:person.email,email_confirmed_at:'2026-10-29T00:00:00Z'}):send({},401);
  if(url.pathname==='/auth/v1/token'){
   const owner=refreshes.get(body.refresh_token);if(!owner)return send({},400);refreshCount++;await new Promise(resolve=>setTimeout(resolve,40));refreshes.delete(body.refresh_token);
   const next='fixture-rotated-'+randomUUID(),refresh='fixture-rotated-refresh-'+randomUUID();tokens.set(next,owner);refreshes.set(refresh,owner);return send({access_token:next,refresh_token:refresh,expires_in:900});
  }
  if(url.pathname==='/auth/v1/recover'){recoveries.push(url);return send({})}
  if(url.pathname==='/auth/v1/logout')return send({});
  if(url.pathname==='/internal/browser-session'){
   if(unavailable)return send({},503);const {operation,payload:p}=body;let row=privateRow(p);
   if(operation==='logout_receipt')return send(receipts.get(p.receipt_hash+':'+p.origin)||null);
   if(operation==='status')return send(row?{active:true,expiresAt:new Date(row.expiresAt).toISOString()}:null);
   if(operation==='logout_all'){
    if(!row)return send(null);if(p.expected_user&&p.expected_user!==row.userId)return send({conflict:true});
    const userId=row.userId;for(const [id,value] of sessions)if(value.userId===userId)sessions.delete(id);
    for(const [key,value] of tokens)if(value.id===userId)tokens.delete(key);for(const [key,value] of refreshes)if(value.id===userId)refreshes.delete(key);
    receipts.set(p.receipt_hash+':'+p.origin,{userId,credentialHash:p.cap_hash});return send({revoked:true,scope:'account'});
   }
   if(operation==='create'){
    if(!person)return send({},401);row={id:p.id,userId:person.id,nativeSessionId:randomUUID(),encrypted:p.encrypted,version:1,expiresAt:Date.now()+2592000000};sessions.set(row.id,row);caps.set(p.cap_hash,{id:row.id,origin:p.origin});
   }else if(operation==='consume'){
    const grant=grants.get(p.code_hash);if(!grant||grant.source!==p.source||grant.target!==p.origin||grant.targetHash!==p.cap_hash||grant.challenge!==pkceChallenge(p.verifier)||grant.expiresAt<Date.now())return send(null);
    grants.delete(p.code_hash);row=sessions.get(grant.id);if(row)caps.set(p.cap_hash,{id:row.id,origin:p.origin});
   }else{
    if(!row)return send(null);
    if(operation==='lock'){if(row.lease||row.version!==p.version)return send(false);row.lease=p.lease;return send(true)}
    if(operation==='save'){if(row.lease!==p.lease||row.version!==p.version)return send(false);row.encrypted=p.encrypted;row.version++;delete row.lease;return send(true)}
    if(operation==='release'){if(row.lease===p.lease)delete row.lease;return send(true)}
    if(operation==='issue'){if(person?.id!==row.userId)return send({},403);grants.set(p.code_hash,{id:row.id,source:p.origin,target:p.target,targetHash:p.target_hash,challenge:p.challenge,expiresAt:Date.now()+60000});return send(true)}
    if(operation==='revoke'){sessions.delete(row.id);return send(true)}
   }
   return send(row?{...row,expiresAt:new Date(row.expiresAt).toISOString()}:null);
  }
  if(url.pathname.endsWith('/rpc/resolve_company_domain'))return send(body.requested_hostname==='portal.fixture.invalid'||body.requested_hostname==='other.fixture.invalid'?'fixture-company':null);
  if(url.pathname.endsWith('/rpc/read_public_company_portal'))return send(missingPortals.has(body.requested_slug)?null:{version:1,configuration:brandingDefaults('fixture','Empresa sintética')});
  if(url.pathname.endsWith('/rpc/is_platform_admin'))return send(person?.role==='platform_admin');
  if(url.pathname.endsWith('/rpc/session_context_v1'))return send(person?.company?{company_id:person.company.id,companies:person.company,role:person.role,full_name:person.fullName}:null);
  if(url.pathname.endsWith('/rpc/candidate_context'))return send(person?.role==='candidate'?{fullName:person.fullName,slug:'fixture-company'}:null);
  if(url.pathname.endsWith('/rpc/revoke_current_session'))return send(null);
  if(url.pathname.endsWith('/rpc/read_company_portal'))return send({companyId:person?.company?.id,slug:'fixture-company',version:1,brandingVersion:1});
  throw new Error('Unexpected fixture backend path: '+url.pathname);
 };
 const {default:worker}=await import('../../dist/server/index.js');
 const request=(url,{cookies={},method='GET',body,headers={}}={})=>worker.fetch(new Request(url,{method,headers:{host:new URL(url).host,'x-forwarded-proto':'https',cookie:Object.entries(cookies).map(([k,v])=>k+'='+encodeURIComponent(v)).join('; '),...(method==='POST'?{origin:new URL(url).origin,'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}),{ASSETS:{fetch:()=>new Response('',{status:404})}},{waitUntil(){},passThroughOnException(){}});
 function expireAccess(){for(const row of sessions.values()){const payload=openSession(row.encrypted,'provider:'+row.id);tokens.delete(payload.access_token)}}
 function restore(){globalThis.fetch=original;for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value}}
 return {request,user,tokens,sessions,caps,grants,calls,recoveries,missingPortals,expireAccess,refreshCount:()=>refreshCount,unavailable:value=>{unavailable=value},restore};
}
export function acceptCookies(jar,origin,response){const cookies=jar.get(origin)||{};for(const cookie of response.headers.getSetCookie().flatMap(c=>c.split(/,(?=\s*[^ ;,]+=)/))){const first=cookie.trim().split(';')[0],index=first.indexOf('=');const name=first.slice(0,index),value=decodeURIComponent(first.slice(index+1));if(/Max-Age=0(?:;|$)/.test(cookie))delete cookies[name];else cookies[name]=value}jar.set(origin,cookies)}
export async function handoff(fixture,jar,source,target,intent='workspace',extra=''){
 const path='/api/auth/sso/start?source='+encodeURIComponent(source)+'&intent='+intent+(intent==='portal'?'&slug=fixture-company':'')+extra;
 let url=target+path;const responses=[];
 for(let i=0;i<3;i++){const response=await fixture.request(url,{cookies:jar.get(new URL(url).origin)});responses.push({url,response});acceptCookies(jar,new URL(url).origin,response);url=response.headers.get('Location');if(!url)break;}
 return {url,responses};
}
export function nativeCookies(login){return {jf_auth_access:login.access,jf_auth_refresh:login.refresh}}
export {secretHash,openSession,sealSession};
