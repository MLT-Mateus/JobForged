import {randomUUID} from 'node:crypto';
import type {NextRequest} from 'next/server';
import {privateSession,sharedKey,resolveAuthSession} from '../shared-session';
import {secretHash} from '../session-crypto';
import {requestOrigin} from '../session-origin';
import {clearPasswordRecoveryCookie,requestDatabase,getCookie,requestAuth,clearSessionCookies,requireSameOrigin} from '../_server';
export const runtime='nodejs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function POST(request:NextRequest){
 if(!requireSameOrigin(request))return Response.json({message:'Origem da solicitação inválida.'},{status:403});
 const headers=new Headers({'Cache-Control':'no-store'});
 let input:{requestId?:string;expectedUserId?:string};
 try{const raw=await request.text();if(raw.length>512)throw Error();input=raw?JSON.parse(raw):{};if(!input||typeof input!=='object'||(input.requestId!==undefined&&!uuid.test(input.requestId))||(input.expectedUserId!==undefined&&!uuid.test(input.expectedUserId)))throw Error()}catch{return Response.json({message:'Solicitação de saída inválida.'},{status:400,headers})}
 let origin:string;try{origin=requestOrigin(request)}catch{return Response.json({message:'Origem da solicitação inválida.'},{status:403,headers})}
 const receipt=secretHash(input.requestId||randomUUID()),key=sharedKey(request),credential=key||getCookie(request,'jf_auth_access')||getCookie(request,'jf_auth_refresh');
 const expired=()=>{clearPasswordRecoveryCookie(headers);clearSessionCookies(headers);return Response.json({ok:false,code:'SESSION_ENDED',message:'Esta sessão já terminou. Entre novamente para encerrar outros acessos ativos.'},{status:401,headers})};
 const complete=(scope:string,changed=false)=>{if(!changed){clearPasswordRecoveryCookie(headers);clearSessionCookies(headers)}return Response.json({ok:true,revoked:true,scope,localSessionChanged:changed},{headers})};
 try{
  // A receipt proves a committed logout even when its first HTTP response was lost.
  const done=await privateSession<{userId:string;credentialHash:string}|null>('logout_receipt',{receipt_hash:receipt,origin});
  if(done){if(input.expectedUserId&&done.userId!==input.expectedUserId)return Response.json({message:'A conta mudou. Confira o acesso atual.'},{status:409,headers});return complete('account',Boolean(credential&&secretHash(credential)!==done.credentialHash))}
  if(!credential&&!input.expectedUserId)return complete('none');
  if(key){
   const result=await privateSession<{revoked?:boolean;conflict?:boolean}|null>('logout_all',{receipt_hash:receipt,origin,cap_hash:secretHash(key),expected_user:input.expectedUserId});
   if(result?.conflict)return Response.json({message:'A conta mudou. Confira o acesso atual.'},{status:409,headers});
   if(result?.revoked)return complete('account');
   if(!result)return expired();
  }else{
   const renewed=new Headers();const session=await resolveAuthSession(request,renewed);
   if(!session)return expired();
   if(session){
    for(const cookie of renewed.getSetCookie())headers.append('Set-Cookie',cookie);
    if(input.expectedUserId&&session.user.id!==input.expectedUserId)return Response.json({message:'A conta mudou. Confira o acesso atual.'},{status:409,headers});
    const result=await requestDatabase('rpc/revoke_all_my_sessions',session.accessToken,{receipt_hash:receipt,source_origin:origin,credential_hash:secretHash(credential||''),expected_user:input.expectedUserId||null});
    if(result?.ok){await requestAuth('logout?scope=global',{},session.accessToken).catch(()=>null);return complete('account')}
   }
  }
 }catch{/* Keep credentials so the same request can be retried after an outage. */}
 return Response.json({ok:false,revoked:false,message:'A saída global ainda não foi confirmada. Confira sua conexão e tente novamente.'},{status:503,headers});
}
