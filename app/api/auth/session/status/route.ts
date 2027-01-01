import type {NextRequest} from 'next/server';
import {clearSessionCookies,getCookie} from '../../_transport';
import {privateSession,sharedKey} from '../../shared-session';
import {requestOrigin} from '../../session-origin';
import {secretHash} from '../../session-crypto';
export const runtime='nodejs';
/** Presence never refreshes credentials or extends the provider's inactivity deadline. */
export async function GET(request:NextRequest){
 const headers=new Headers({'Cache-Control':'private, no-store',Vary:'Cookie'});
 try{
  const key=sharedKey(request);
  if(key){const status=await privateSession<{active:true;expiresAt:string}|null>('status',{origin:requestOrigin(request),cap_hash:secretHash(key)});if(status)return Response.json(status,{headers});clearSessionCookies(headers);return Response.json({active:false},{status:401,headers})}
  if(getCookie(request,'jf_auth_access')||getCookie(request,'jf_auth_refresh'))return Response.json({active:null,code:'SESSION_CHECK_REQUIRED'},{status:409,headers});
  return Response.json({active:false},{status:401,headers});
 }catch{return Response.json({active:null,message:'Não foi possível conferir a validade do acesso.'},{status:503,headers})}
}
