import {NextRequest,NextResponse} from 'next/server';
import {publicSearchPaths,searchEnvironment} from './app/lib/seo';
import {getSupabaseConfig,requestDatabase} from './app/api/auth/_server';
import {validCompanyHostname} from './app/lib/company-domain';
import {isCareerPhotoMask} from './app/components/personalization/career-defaults';
import {canonicalWorkspaceUrl} from './shared/workspace-location.mjs';
/** Custom hosts can render only their verified tenant, never the business/admin panels. */
export async function proxy(request:NextRequest){
 const path=request.nextUrl.pathname;const headers=new Headers();
 if(path.startsWith('/reuniao/'))headers.set('Referrer-Policy','no-referrer');
 if(['/recuperar-senha','/redefinir-senha'].includes(path)){headers.set('Cache-Control','private, no-store');headers.set('Referrer-Policy','no-referrer')}
 if(!searchEnvironment().indexable||!publicSearchPaths.includes(path))headers.set('X-Robots-Tag','noindex, follow');
 // The gateway overwrites this header from the original Host. It is still only
 // a lookup hint: custom names must pass the database proof before routing.
 let hostname=request.nextUrl.hostname.toLowerCase();const forwarded=request.headers.get('x-forwarded-host');
 if(forwarded){try{const origin=new URL('https://'+forwarded);if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new Error();hostname=origin.hostname.toLowerCase()}catch{return new NextResponse('Origem inválida.',{status:400,headers})}}
 const primary=new URL(process.env.APP_PUBLIC_URL||'https://test.jobforged.com').hostname;
 const canonical=[primary,primary==='jobforged.com'?'www.jobforged.com':'', 'localhost','127.0.0.1','[::1]'].includes(hostname);
 if(!canonical){
  if(!validCompanyHostname(hostname))return new NextResponse('Página não encontrada.',{status:404,headers});
  try{const config=getSupabaseConfig();if(!config)throw new Error();const r=await requestDatabase('rpc/resolve_company_domain',config.anonKey,{requested_hostname:hostname});if(!r?.ok)throw new Error();const slug=await r.json() as string|null;
   if(!slug)return new NextResponse('Domínio não verificado ou indisponível.',{status:404,headers});
   // These exact static masks contain no tenant data or colors. Leave their
   // asset cache policy intact without changing verified-host routing.
   if(!(['GET','HEAD'].includes(request.method)&&isCareerPhotoMask(path)))headers.set('Cache-Control','private, no-store');
   if(path==='/api/domain-ready')return NextResponse.json({ready:true},{headers});
   if(['/api/auth/sso/start','/api/auth/sso/authorize','/api/auth/sso/callback','/acesso-unificado'].includes(path)&&request.method==='GET')return NextResponse.next({headers});
   if(['/recuperar-senha','/redefinir-senha'].includes(path)&&request.method==='GET')return NextResponse.next({headers});
   if(path==='/'){const target=new URL(request.url);target.pathname='/'+slug;return NextResponse.rewrite(target,{headers})}
   if(path==='/'+slug)return NextResponse.redirect(new URL('/',request.url));
   const accountRead=['/api/auth/session','/api/auth/session/status','/api/portal/account','/api/portal/resume','/api/portal/applications'].includes(path)&&['GET','HEAD'].includes(request.method);
   const accountWrite=['/api/account/credentials','/api/auth/sign-in','/api/auth/sign-out','/api/auth/recover','/api/auth/recovery/password','/api/auth/candidate-sign-up','/api/portal/account','/api/portal/resume','/api/portal/applications'].includes(path)&&request.method==='POST';
   const publicJobs=[ '/api/portals/'+slug,'/api/portals/'+slug+'/jobs'].includes(path)&&['GET','HEAD'].includes(request.method);
   const publicJobPage=path.startsWith('/vagas/'+slug+'/')&&path.split('/').length===4&&['GET','HEAD'].includes(request.method);
   const meetingRoute=(/^\/reuniao\/jf[a-f0-9]{64}$/.test(path)&&['GET','HEAD'].includes(request.method))||(path==='/api/meetings/room'&&['GET','POST'].includes(request.method))||(path==='/api/meetings/domain-ready'&&['GET','HEAD'].includes(request.method));
   if(meetingRoute)headers.set('Referrer-Policy','no-referrer');
   const allowed=meetingRoute||publicJobPage||(path==="/api/tracking"&&request.method==="GET")||publicJobs||accountRead||accountWrite||['/termos-servico','/politicas-privacidade'].includes(path)||path.startsWith('/api/portals/'+slug+'/assets/')||/^\/(careers|fonts|brand|assets)\//.test(path);
   if(!allowed)return new NextResponse('Página não encontrada.',{status:404,headers});
  }catch{return new NextResponse('Serviço temporariamente indisponível.',{status:503,headers})}
 }
 // Resolve old bookmarks before rendering. Keep custom hosts behind the tenant gate above.
 const workspace=canonical&&['GET','HEAD'].includes(request.method)?canonicalWorkspaceUrl(request.url):null;
 if(workspace){headers.set('Cache-Control','private, no-store');return NextResponse.redirect(workspace,{status:307,headers})}
 if(path==='/500'||path==='/503'){headers.set('Cache-Control','no-store');return NextResponse.next({status:path==='/503'?503:500,headers})}
 return NextResponse.next({headers});
}
export const config={matcher:['/((?!_next/|assets/|brand/|fonts/|favicon).*)']};
