"use client";
import {ApplicationPreview} from '../operations/ApplicationPreview';
import {useState} from 'react';
import {ActionButton} from '../ui';
import {PortalPresentation} from './PortalPresentation';
import {PublicPortalAccount} from './PublicPortalAccount';
import {PublicJobs,type PublicJob} from '../jobs/PublicJobs';
import {VacancyPresentation} from '../jobs/VacancyPresentation';
import {CompanyPanelPreview} from './CompanyPanelPreview';
import type {Customization,PreviewSurface} from './personalization-types';
import './personalization.css';
const exampleJob:PublicJob={id:'preview-only',title:'Exemplo de oportunidade',area:'Tecnologia',level:'Pleno',contractType:'CLT',modality:'Remoto',city:'São Paulo',state:'SP',summary:'Conheça o time e contribua com projetos que fazem a diferença.',responsibilities:['Colaborar com o time e desenvolver soluções.'],requirements:['Boa comunicação e vontade de aprender.'],benefits:[],teamDescription:'',salaryMin:'',salaryMax:'',currency:'BRL'};
const sampleJobs=[exampleJob];
/** Uses published components with draft branding. All account actions are isolated. */
export function PreviewContent({surface,data,theme,onThemeChange,slug,onSurfaceChange}:{slug?:string;onSurfaceChange?:(surface:PreviewSurface)=>void;onThemeChange?:(theme:'light'|'dark')=>void;surface:PreviewSurface;data:Customization;theme:'light'|'dark'}){
 const [jobs,setJobs]=useState<PublicJob[]>([]),[selected,setSelected]=useState<PublicJob|null>(null),[message,setMessage]=useState('');
 const companySlug=slug||'exemplo',changeTheme=onThemeChange??(()=>{}),job=selected??jobs[0]??exampleJob;
 const account=<PublicPortalAccount slug={companySlug} demo showDemoBadge={false} demoSignedIn={false} initialLogin={surface==='login'}/>;
 if(surface==='painel')return <CompanyPanelPreview data={data} theme={theme}/>;
 if(surface==='vaga')return <VacancyPresentation portal={data} job={job} slug={companySlug} theme={theme} onThemeChange={changeTheme} account={account} onBack={()=>onSurfaceChange?.('portal')} actions={<><ApplicationPreview jobTitle={job.title} resumeRequired={job.resumeRequired??true}/><ActionButton variant="secondary" onClick={()=>setMessage('Na página publicada, este botão compartilha o endereço da vaga.')}>Compartilhar</ActionButton>{message&&<p role="status">{message}</p>}</>}/>;
 return <PortalPresentation data={data} slug={companySlug} theme={theme} onThemeChange={changeTheme} account={account} opportunities={<PublicJobs slug={companySlug} config={data} preview sampleJobs={slug?undefined:sampleJobs} onJobs={setJobs} onOpenVacancy={value=>{setSelected(value);onSurfaceChange?.('vaga')}}/>}/>;
}
