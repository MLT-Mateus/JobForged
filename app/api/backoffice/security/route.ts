import {upgradeBrowserSession} from '@/app/api/auth/shared-session';
import type { NextRequest } from 'next/server';
import { readSession, requestAuth, requestDatabase, requireSameOrigin, type SupabaseSessionPayload } from '@/app/api/auth/_server';

export const runtime='nodejs';
export async function GET(request:NextRequest){
 const headers=new Headers({'Cache-Control':'private, no-store',Vary:'Cookie'}),session=await readSession(request,headers);
 if(!session?.platformAdmin)return Response.json({message:'Acesso negado.'},{status:403,headers});
 const [status,user]=await Promise.all([requestDatabase('rpc/security_status',session.accessToken,{}),requestAuth('user',undefined,session.accessToken)]);
 if(!status?.ok||!user.response?.ok)return Response.json({message:'Não foi possível conferir a segurança.'},{status:503,headers});
 const factors=(Array.isArray(user.payload?.factors)?user.payload.factors:[]) as Array<{id:string;status:string;factor_type:string;friendly_name?:string}>;
 return Response.json({...(await status.json() as Record<string,unknown>),factors:factors.filter(f=>f.factor_type==='totp'&&f.status==='verified').map(f=>({id:f.id,name:f.friendly_name||'Aplicativo autenticador'}))},{headers});
}
export async function POST(request:NextRequest){
 if(!requireSameOrigin(request))return Response.json({message:'Origem inválida.'},{status:403});
 const headers=new Headers({'Cache-Control':'private, no-store',Vary:'Cookie'}),session=await readSession(request,headers);
 if(!session?.platformAdmin)return Response.json({message:'Acesso negado.'},{status:403,headers});
 if(Number(request.headers.get('content-length')||0)>2048)return Response.json({message:'Solicitação inválida.'},{status:413,headers});
 const body=await request.json().catch(()=>null) as {operation?:string;factorId?:string;code?:string}|null;
 if(body?.operation==='enroll'){
  const issuer=process.env.APP_ENV==='test'?'JobForged Test':'JobForged';
  const result=await requestAuth('factors',{factor_type:'totp',issuer,friendly_name:issuer+' '+new Date().toISOString().slice(0,19)},session.accessToken);
  if(result.response?.status===401||result.response?.status===403)return Response.json({message:'Esta sessão precisa de autorização para cadastrar um novo autenticador. Solicite a recuperação administrativa ao suporte.'},{status:403,headers});
  if(result.response?.status===429)return Response.json({message:'Muitas tentativas. Aguarde antes de tentar novamente.'},{status:429,headers});
  const factor=result.payload as {id?:string;totp?:{qr_code?:string;secret?:string}}|null;
  if(!result.response?.ok||!factor?.id||!factor.totp?.qr_code||!factor.totp.secret||!/^[A-Z2-7]+=*$/i.test(factor.totp.secret))return Response.json({message:'Não foi possível iniciar o cadastro. Aguarde e tente novamente.'},{status:400,headers});
  // Render as an image, never inject provider SVG into the page DOM.
  const qr=factor.totp.qr_code;
  return Response.json({factorId:factor.id,issuer,account:session.email,manualKey:factor.totp.secret,qr:qr.startsWith('data:image/')?qr:`data:image/svg+xml;base64,${Buffer.from(qr).toString('base64')}`},{headers});
 }
 if(body?.operation==='verify'&&/^[0-9a-f-]{36}$/i.test(body.factorId||'')&&/^\d{6}$/.test(body.code||'')){
  try{await upgradeBrowserSession(request,headers,async()=>{
   const challenge=await requestAuth(`factors/${body.factorId}/challenge`,{},session.accessToken),id=challenge.payload?.id;
   if(!challenge.response?.ok||typeof id!=='string')throw Object.assign(new Error('Não foi possível solicitar a verificação. Tente novamente.'),{status:challenge.response?.status===429?429:400});
   const result=await requestAuth(`factors/${body.factorId}/verify`,{challenge_id:id,code:body.code},session.accessToken),upgraded=result.payload as SupabaseSessionPayload;
   if(!result.response?.ok||!upgraded?.access_token)throw Object.assign(new Error(result.payload?.error_code==='mfa_verification_failed'?'Código não corresponde a este cadastro. Use a entrada JobForged criada com este QR, aguarde o próximo código e confira o horário automático do celular.':result.response?.status===429?'Muitas tentativas. Aguarde antes de tentar novamente.':'Não foi possível verificar o código. Confira sua sessão e tente novamente.'),{status:result.response?.status===429?429:400});
   return upgraded;
  })}catch(error){return Response.json({message:error instanceof Error?error.message:'Não foi possível confirmar o acesso.'},{status:error instanceof Error&&'status' in error&&error.status===429?429:400,headers})}
  return Response.json({ok:true},{headers});
 }
 if(body?.operation==='enable'){
  const result=await requestDatabase('rpc/enable_admin_mfa',session.accessToken,{});
  if(!result?.ok)return Response.json({message:'Confirme um código recente antes de ativar a proteção.'},{status:403,headers});
  return Response.json({ok:true},{headers});
 }
 return Response.json({message:'Solicitação inválida.'},{status:400,headers});
}
