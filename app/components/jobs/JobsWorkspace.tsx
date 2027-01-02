"use client";
import {useCompanyAccess} from '../operations/access';
import {BrandAsset} from '../BrandAsset';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useCompanyAuthSession} from '../auth/auth-service';
import {WorkspaceState} from '../ui';
import Link from 'next/link';
import {AdminShell} from '../admin/AdminModuleClient';
import {useCollectionNavigation} from '../ui/useCollectionNavigation';
import type {AwaitedAdminContext} from '../admin/admin-types';
import JobsListClient from './JobsListClient';
import JobWizardClient from './JobWizardClient';
import {JobPreviewClient} from './JobPreviewClient';
import JobDetailClient from './JobDetailClient';
export default function JobsWorkspace({view,jobId}:{view:'list'|'edit'|'detail'|'preview';jobId?:string}){
 const auth=useCompanyAuthSession(),router=useRouter();
 const {returnHref}=useCollectionNavigation('/app/vagas');
 const access=useCompanyAccess(auth.company?.id);
 useEffect(()=>{if(!auth.checking&&(!auth.authenticated||!auth.company||auth.platformAdmin))router.replace('/401?next='+encodeURIComponent(location.pathname))},[auth.checking,auth.authenticated,auth.company,auth.platformAdmin,router]);
 if(auth.checking||!auth.company||!auth.authenticated||auth.platformAdmin)return <main className="jf-session-state"><BrandAsset src="/brand/jobforged-symbol.svg" alt="JobForged" width={48} height={48}/><WorkspaceState title="Validando seu acesso"/></main>;
 const manage=!!access?.permissions[jobId?'jobs.edit':'jobs.create'];
 if(!access)return <WorkspaceState title="Validando permissões..."/>;
 if(access.error)return <WorkspaceState kind="error" title={access.error}/>;
 const name=auth.fullName||auth.email||'Conta';
 const context:AwaitedAdminContext={organization:{id:auth.company.id,name:auth.company.name,shortName:auth.company.name,logo:'/brand/jobforged-symbol.svg'},user:{id:'',name,fullName:name,email:auth.email||'',phone:'',role:auth.role||'',initials:name.slice(0,2),permissions:(['vacancies.create','vacancies.edit','vacancies.delete'] as const).filter(permission=>access.permissions[permission.replace('vacancies.','jobs.')])},vacancies:[],candidates:[],team:[],invoices:[]};
 if(view==='edit'&&!manage)return <AdminShell module="vagas" context={context}><WorkspaceState kind="forbidden" title="Acesso restrito" description="Seu acesso atual não permite editar vagas. Volte à lista ou fale com quem gerencia as permissões da empresa." action={<Link className="jf-action jf-action--secondary" href={returnHref}>Voltar às vagas</Link>}/></AdminShell>;
 return view==='list'?<JobsListClient key={auth.company.id} context={context}/>:view==='preview'?<JobPreviewClient key={auth.company.id+jobId} context={context} jobId={jobId!}/>:view==='edit'?<JobWizardClient key={auth.company.id+jobId} context={context} jobId={jobId}/>:<JobDetailClient key={auth.company.id+jobId} context={context} jobId={jobId!}/>;
}
