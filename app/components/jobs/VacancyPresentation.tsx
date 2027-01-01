"use client";
import type {ReactNode,MouseEvent} from 'react';
import {CandidateBrandProvider} from '../personalization/CandidateBrand';
import {BrandAsset} from '../BrandAsset';
import {PortalAccountSlot,PortalAccessLayout,PortalAccessRegion} from '../personalization/PortalAccountChrome';
import {Panel} from '../ui';
import {brandingLogo,brandingStyle} from '../personalization/branding-model';
import {JobDescription} from './JobDescription';
import type {Customization} from '../personalization/personalization-types';
import type {PublicJob} from './PublicJobs';
export function VacancyPresentation({portal,job,slug,theme,onThemeChange,onBack,account,actions}:{portal:Customization;job:PublicJob;slug:string;theme:'light'|'dark';onThemeChange:(theme:'light'|'dark')=>void;onBack?:()=>void;account:ReactNode;actions:ReactNode}){
 const back=(event:MouseEvent<HTMLAnchorElement>)=>{if(onBack){event.preventDefault();onBack()}};
 return <CandidateBrandProvider value={{data:portal,theme,home:'/'+slug,slug,changeTheme:onThemeChange}}><PortalAccessLayout><main className="company-branding public-vacancy" data-theme={theme} style={brandingStyle(portal,theme)}><header className="jf-vacancy-navigation"><a href={'/'+slug} onClick={back} aria-label={'Vagas de '+portal.displayName}><BrandAsset src={brandingLogo(portal,theme)} alt={portal.displayName}/></a><div><PortalAccountSlot>{account}</PortalAccountSlot></div></header><PortalAccessRegion/><a href={'/'+slug} onClick={back}>← Todas as vagas</a><Panel as="article"><div className="jf-panel-body jf-vacancy-content"><header className="jf-vacancy-heading"><p>{portal.displayName}</p><h1>{job.title}</h1><p>{[job.area,job.level,job.contractType,job.modality,[job.city,job.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p></header><JobDescription job={job}/><footer className="jf-vacancy-actions">{actions}</footer></div></Panel></main></PortalAccessLayout></CandidateBrandProvider>;
}
