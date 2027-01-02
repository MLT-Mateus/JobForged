import {NextRequest} from 'next/server';
import {readSession} from './_server';
import {getCookie,serializeCookie,SHARED_SESSION_COOKIE} from './_transport';
import {approvedOrigin,centralOrigin,requestOrigin} from './session-origin';
import {isSecret,openSession,pkceChallenge,randomSecret,sameSecret,sealSession,secretHash,sessionSsoEnabled} from './session-crypto';
import {ensureBrowserSession,privateSession,setSharedSession,type BrowserSession} from './shared-session';
import {validPortalSlug} from '@/app/lib/company-portal';
import {loadPublicPortal} from '@/app/lib/public-portal';
type Intent='portal'|'workspace';
type Pending={state:string;verifier:string;key:string;source:string;target:string;intent:Intent;slug:string;returnPath:string;expires:number};
function securityHeaders(){return new Headers({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff',Vary:'Cookie'})}
function redirect(headers:Headers,origin:string,path:string){headers.set('Location',new URL(path,origin).href);return new Response(null,{status:303,headers})}
function pendingName(state:string){return '__Host-jf_sso_pending_'+state.slice(0,12)}
function portalPath(slug:string,path:string,custom=false){if(/^\/reuniao\/jf[a-f0-9]{64}(?:\?join=1)?$/.test(path))return path;if(path==='/')return '/';if(path==='/'+slug)return custom?'/':path;return new RegExp('^/vagas/'+slug+'/[a-z0-9-]{1,180}$').test(path)?path:custom?'/':'/'+slug}
function portalLanding(p:Pending){return p.returnPath+(p.returnPath.includes('?')?'&':'?')+'acesso=entrar'}
export function workspaceLanding(session:{role:string}){return session.role==='platform_admin'?'/backoffice':session.role==='candidate'?'/candidato':'/app/home'}
function landing(p:Pending,session:{role:string}){return p.intent==='workspace'?workspaceLanding(session):/^\/reuniao\/jf[a-f0-9]{64}(?:\?join=1)?$/.test(p.returnPath)?p.returnPath:portalLanding(p)}
function fallback(p:Pending){return p.intent==='workspace'?'/login?next=%2Fapp%2Fhome':portalLanding(p)}
function failure(headers:Headers,origin:string,status:string,slug=''){return redirect(headers,origin,'/acesso-unificado?status='+status+(slug?'&slug='+encodeURIComponent(slug):''))}
export async function startSso(request:NextRequest){
 const headers=securityHeaders();
 try{
  if(!sessionSsoEnabled())return Response.json({message:'Acesso unificado temporariamente indisponível.'},{status:503,headers});
  const query=new URL(request.url).searchParams,target=await approvedOrigin(requestOrigin(request)),source=await approvedOrigin(query.get('source')||centralOrigin());
  if(!target||!source)return Response.json({message:'Domínio não autorizado.'},{status:400,headers});
  const intent=query.get('intent')||'portal';if(!['portal','workspace'].includes(intent)||intent==='workspace'&&target.origin!==centralOrigin())return Response.json({message:'Destino inválido.'},{status:400,headers});
  const slug=target.slug||query.get('slug')||'';
  if(intent==='portal'&&(!validPortalSlug(slug)||!await loadPublicPortal(slug)))return Response.json({message:'Página indisponível.'},{status:404,headers});
  if(target.slug&&query.has('slug')&&query.get('slug')!==target.slug)return Response.json({message:'Página inválida.'},{status:400,headers});
  const state=randomSecret(),p:Pending={state,verifier:randomSecret(),key:randomSecret(),source:source.origin,target:target.origin,intent:intent as Intent,slug,returnPath:portalPath(slug,query.get('return')|| (target.slug?'/':'/'+slug),!!target.slug),expires:Date.now()+300000};
  if(source.origin===target.origin){const session=await readSession(request,headers);return redirect(headers,target.origin,session?landing(p,session):fallback(p))}
  headers.append('Set-Cookie',serializeCookie(pendingName(state),sealSession(p,'pending:'+target.origin+':'+state),300));
  const authorize=new URL('/api/auth/sso/authorize',source.origin);authorize.searchParams.set('target',target.origin);authorize.searchParams.set('state',state);authorize.searchParams.set('challenge',pkceChallenge(p.verifier));authorize.searchParams.set('cap_hash',secretHash(p.key));
  return redirect(headers,source.origin,authorize.href);
 }catch{return Response.json({message:'Não foi possível iniciar o acesso unificado. Tente novamente.'},{status:503,headers})}
}
export async function authorizeSso(request:NextRequest){
 const headers=securityHeaders();
 try{
  if(!sessionSsoEnabled())throw new Error();const query=new URL(request.url).searchParams,source=await approvedOrigin(requestOrigin(request)),target=await approvedOrigin(query.get('target')||'');
  const state=query.get('state'),challenge=query.get('challenge'),targetHash=query.get('cap_hash');
  if(!source||!target||!isSecret(state)||!isSecret(challenge)||!targetHash||!/^[a-f0-9]{64}$/.test(targetHash))return Response.json({message:'Solicitação inválida.'},{status:400,headers});
  const callback=new URL('/api/auth/sso/callback',target.origin);callback.searchParams.set('state',state);callback.searchParams.set('iss',source.origin);
  const session=await readSession(request,headers);
  if(!session)callback.searchParams.set('error','login_required');
  else{
   const shared=await ensureBrowserSession(request,headers,session),code=randomSecret();
   if(!await privateSession('issue',{cap_hash:secretHash(shared.key),origin:source.origin,target:target.origin,challenge,target_hash:targetHash,code_hash:secretHash(code)},session.accessToken))throw new Error();
   callback.searchParams.set('code',code);
  }
  return redirect(headers,target.origin,callback.href);
 }catch{return Response.json({message:'Não foi possível continuar com sua sessão. Tente novamente.'},{status:503,headers})}
}
export async function callbackSso(request:NextRequest){
 const headers=securityHeaders();let origin:string;try{origin=requestOrigin(request)}catch{return Response.json({message:'Origem inválida.'},{status:400,headers})}
 const query=new URL(request.url).searchParams,state=query.get('state');
 if(!isSecret(state))return failure(headers,origin,'expirado');
 const cookie=getCookie(request,pendingName(state));headers.append('Set-Cookie',serializeCookie(pendingName(state),'',0));let p:Pending;
 try{if(!cookie)throw new Error();p=openSession<Pending>(cookie,'pending:'+origin+':'+state);if(!sameSecret(p.state,state)||p.target!==origin||p.expires<Date.now()||!isSecret(p.key)||!isSecret(p.verifier)||query.get('iss')!==p.source)throw new Error()}
 catch{return failure(headers,origin,'expirado')}
 try{
  if(!await approvedOrigin(origin)||!await approvedOrigin(p.source))return failure(headers,origin,'dominio',p.slug);
  if(query.get('error')==='login_required')return redirect(headers,origin,fallback(p));
  const code=query.get('code');if(!isSecret(code))return failure(headers,origin,'expirado',p.slug);
  const previous=await readSession(request,headers);
  const record=await privateSession<BrowserSession|null>('consume',{origin,source:p.source,code_hash:secretHash(code),cap_hash:secretHash(p.key),verifier:p.verifier});
  if(!record)return failure(headers,origin,'expirado',p.slug);
  const incomingHeaders=new Headers(request.headers);incomingHeaders.set('cookie',SHARED_SESSION_COOKIE+'='+p.key);
  const incoming=await readSession(new NextRequest(request.url,{headers:incomingHeaders}),new Headers());
  if(!incoming||incoming.id!==record.userId)return failure(headers,origin,'expirado',p.slug);
  if(previous&&previous.id!==incoming.id)return failure(headers,origin,'contas',p.slug);
  // Preserve an already authenticated same-user destination, including its MFA level.
  if(!previous)setSharedSession(headers,p.key,record.expiresAt);
  return redirect(headers,origin,landing(p,previous||incoming));
 }catch{return failure(headers,origin,'indisponivel',p.slug)}
}
