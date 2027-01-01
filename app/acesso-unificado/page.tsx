import Link from 'next/link';
import {AuthShell} from '@/app/components/auth/AuthShell';
import {WorkspaceState} from '@/app/components/ui';
import {CandidateBrand,CandidateIdentity} from '@/app/components/personalization/CandidateBrand';
import {candidateAuthBrand} from '@/app/lib/candidate-auth-brand';
export const dynamic='force-dynamic';
export const metadata={title:'Continue seu acesso | JobForged',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{status?:string;slug?:string}>}){
 const query=await searchParams,brand=await candidateAuthBrand(query.slug);
 const conflict=query.status==='contas',temporary=query.status==='indisponivel';
 const body=<AuthShell compact><CandidateIdentity/><WorkspaceState kind="error" title={conflict?'Há contas diferentes conectadas':temporary?'Não foi possível continuar agora':'Este acesso precisa ser reiniciado'} description={conflict?'Mantivemos a conta que já estava conectada neste endereço. Nenhuma conta foi substituída. Volte ao portal ou abra seu painel com a conta atual.':temporary?'Sua sessão foi preservada. Volte ao portal e tente novamente em instantes.':'O acesso é de uso único e expira por segurança. Volte ao portal para iniciar novamente.'} action={<Link className="jf-action jf-action--primary" href={brand?.home||'/'}>Voltar ao portal</Link>}/><Link className="jf-action jf-action--secondary" href={conflict?(brand?brand.home+'?acesso=entrar':'/login'):brand?'/api/auth/sso/start?source='+encodeURIComponent(new URL(process.env.APP_PUBLIC_URL||'https://test.jobforged.com').origin)+'&intent=portal&slug='+encodeURIComponent(query.slug||brand.home.slice(1)):'/login'}>{conflict?'Continuar com a conta atual':'Tentar novamente'}</Link></AuthShell>;
 return brand?<CandidateBrand data={brand.data} home={brand.home}>{body}</CandidateBrand>:body;
}
