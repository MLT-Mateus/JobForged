"use client";
import Link from 'next/link';
import {jobDisplayTitle} from "./job-editor-model";
import {useCollectionNavigation} from '../ui/useCollectionNavigation';
import {useEffect,useState} from 'react';
import {AdminShell} from '../admin/AdminModuleClient';
import type {AwaitedAdminContext} from '../admin/admin-types';
import {Panel,WorkspaceState,WorkspacePageHeader} from '../ui';
import {JobDraftDescription} from './JobDraftDescription';
import {jobService} from './job-service';
import type {Job} from './job-types';
export function JobPreviewClient({jobId,context}:{jobId:string;context:AwaitedAdminContext}){
 const {withReturn}=useCollectionNavigation('/app/vagas');
 const [job,setJob]=useState<Job|null>(null),[error,setError]=useState(false);
 useEffect(()=>{let active=true;void jobService.getJobById(jobId).then(value=>{if(active){setJob(value);setError(!value)}}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[jobId]);
 return <AdminShell module="vagas" context={context}><WorkspacePageHeader section="Painel / Vagas / Prévia" title="Prévia da vaga" description="Prévia privada do conteúdo salvo. Abrir esta página não publica a vaga." action={<Link className="jf-action jf-action--primary" href={withReturn('/app/vagas/'+jobId+'/editar')}>Continuar editando</Link>} back={{href:withReturn('/app/vagas/'+jobId),label:'Voltar à vaga'}}/>{error?<WorkspaceState kind="error" title="Não foi possível abrir a prévia"/>:!job?<WorkspaceState title="Carregando prévia..."/>:<Panel><div className="jf-panel-body jf-workspace-stack"><h2>{jobDisplayTitle(job.title)}</h2><JobDraftDescription job={job}/></div></Panel>}</AdminShell>;
}
