import {randomUUID} from 'node:crypto';
import type {NextRequest} from 'next/server';
import {clearNativeSessionCookies,clearSessionCookies,getCookie,getSupabaseConfig,requestAuth,serializeCookie,setSessionCookies,SHARED_SESSION_COOKIE,type SupabaseSessionPayload} from './_transport';
import {isSecret,openSession,randomSecret,sealSession,secretHash} from './session-crypto';
import {requestOrigin} from './session-origin';
type User={id:string;email?:string;email_confirmed_at?:string|null};
type Credentials={access_token:string;refresh_token?:string;expires_in?:number};
export type BrowserSession={id:string;userId:string;nativeSessionId:string;encrypted:string;version:number;expiresAt:string};
export async function privateSession<T>(operation:string,payload:Record<string,unknown>,accessToken?:string):Promise<T>{
 const config=getSupabaseConfig();if(!config)throw new Error('Acesso unificado indisponível.');
 const response=await fetch(config.url+'/internal/browser-session',{method:'POST',headers:{'Content-Type':'application/json',apikey:config.anonKey,...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:JSON.stringify({operation,payload}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Não foi possível conferir a sessão. Tente novamente.');return response.json() as Promise<T>;
}
export function sharedKey(request:Pick<NextRequest,'headers'>){const key=getCookie(request,SHARED_SESSION_COOKIE);return isSecret(key)?key:null}
export function setSharedSession(headers:Headers,key:string,expiresAt:string){clearNativeSessionCookies(headers);headers.append('Set-Cookie',serializeCookie(SHARED_SESSION_COOKIE,key,Math.max(0,Math.min(2592000,Math.floor((Date.parse(expiresAt)-Date.now())/1000)))))}
const identity=(request:Pick<NextRequest,'headers'|'url'>,key:string)=>({cap_hash:secretHash(key),origin:requestOrigin(request)});
export const readBrowserSession=(request:Pick<NextRequest,'headers'|'url'>,key:string)=>privateSession<BrowserSession|null>('read',identity(request,key));
const decrypt=(record:BrowserSession)=>openSession<Credentials>(record.encrypted,'provider:'+record.id);
async function verifiedUser(access:string){const result=await requestAuth('user',undefined,access);if(result.response?.ok&&typeof result.payload?.id==='string')return result.payload as User;if(result.response?.status===401||result.response?.status===403)return null;throw new Error('Serviço de autenticação indisponível.');}
export async function revokeBrowserSession(request:Pick<NextRequest,'headers'|'url'>){const key=sharedKey(request);return key?privateSession<boolean|null>('revoke',identity(request,key)):true}
export async function resolveAuthSession(request:NextRequest,headers:Headers):Promise<{user:User;accessToken:string;refreshToken?:string}|null>{
 // Background business polling may inspect access but must never prolong inactivity.
 const refreshAllowed=request.headers.get('x-jf-session-mode')!=='passive',key=sharedKey(request);
 if(key){
  for(let attempt=0;attempt<25;attempt++){
   const record=await readBrowserSession(request,key);if(!record){clearSessionCookies(headers);return null}const tokens=decrypt(record),user=await verifiedUser(tokens.access_token);
   if(user){if(user.id!==record.userId){clearSessionCookies(headers);return null}return {user,accessToken:tokens.access_token,refreshToken:tokens.refresh_token}}
   if(!refreshAllowed)return null;
   const lease=randomUUID(),args={...identity(request,key),version:record.version,lease};
   if(!await privateSession<boolean>('lock',args)){await new Promise(resolve=>setTimeout(resolve,150));continue}
   try{
    if(!tokens.refresh_token){await revokeBrowserSession(request);clearSessionCookies(headers);return null}
    const result=await requestAuth('token?grant_type=refresh_token',{refresh_token:tokens.refresh_token});
    if(!result.response?.ok){if([400,401,403].includes(result.response?.status||0)){await revokeBrowserSession(request);clearSessionCookies(headers);return null}throw new Error('Serviço de autenticação indisponível.')}
    const updated=result.payload as Credentials;if(!updated.access_token||!updated.refresh_token)throw new Error('Não foi possível renovar a sessão.');
    if(!await privateSession<boolean>('save',{...args,encrypted:sealSession(updated,'provider:'+record.id)}))throw new Error('A sessão mudou durante a renovação. Tente novamente.');
   }finally{await privateSession('release',args).catch(()=>null)}
  }
  throw new Error('A sessão está sendo renovada. Tente novamente.');
 }
 const access=getCookie(request,'jf_auth_access'),refresh=getCookie(request,'jf_auth_refresh');if(!access&&!refresh)return null;if(!getSupabaseConfig())return null;
 let token=access||'',refreshToken=refresh||undefined,user=await verifiedUser(token);
 if(!user&&!refreshAllowed)return null;
 if(!user&&refresh){const result=await requestAuth('token?grant_type=refresh_token',{refresh_token:refresh});if(result.response?.ok){const next=result.payload as Credentials;setSessionCookies(headers,next);token=next.access_token;refreshToken=next.refresh_token;user=await verifiedUser(token)}else if(![400,401,403].includes(result.response?.status||0))throw new Error('Serviço de autenticação indisponível.')}
 if(!user){clearSessionCookies(headers);return null}return {user,accessToken:token,refreshToken};
}
export async function ensureBrowserSession(request:NextRequest,headers:Headers,session:{id:string;accessToken:string;refreshToken?:string}){
 const existing=sharedKey(request);if(existing){const record=await readBrowserSession(request,existing);if(record&&record.userId===session.id)return {key:existing,record};throw new Error('Sessão indisponível.')}
 const id=randomUUID(),key=randomSecret(),encrypted=sealSession({access_token:session.accessToken,refresh_token:session.refreshToken},'provider:'+id);
 const record=await privateSession<BrowserSession>('create',{...identity(request,key),id,encrypted},session.accessToken);if(!record)throw new Error('Sessão indisponível.');setSharedSession(headers,key,record.expiresAt);return {key,record};
}
/** MFA upgrades must share the same lease as native refresh-token rotation. */
export async function upgradeBrowserSession(request:NextRequest,headers:Headers,upgrade:()=>Promise<SupabaseSessionPayload>){
 const key=sharedKey(request);if(!key){const result=await upgrade();setSessionCookies(headers,result);return}
 const record=await readBrowserSession(request,key);if(!record)throw new Error('Sessão indisponível.');const args={...identity(request,key),version:record.version,lease:randomUUID()};
 if(!await privateSession<boolean>('lock',args))throw new Error('A sessão está sendo atualizada. Tente novamente.');
 try{const result=await upgrade();if(!result.access_token)throw new Error('Não foi possível verificar o código.');if(!await privateSession<boolean>('save',{...args,encrypted:sealSession({...decrypt(record),...result},'provider:'+record.id)}))throw new Error('A sessão mudou. Tente novamente.')}finally{await privateSession('release',args).catch(()=>null)}
}
