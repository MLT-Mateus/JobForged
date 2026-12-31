"use client";
import {CandidateBrandProvider} from "../personalization/CandidateBrand";
import {usePortalTheme} from '../personalization/usePortalTheme';
import {useCompanyScrollbar} from '../personalization/useCompanyScrollbar';
import {useBrandingIcon} from '../ui/useBrandingIcon';
import Link from 'next/link';
import {BrandAsset} from '../BrandAsset';
import {ActionButton,Panel,ThemeSelector} from '../ui';
import {brandingLogo,brandingStyle,brandingIcon} from '../personalization/branding-model';
import type {Customization} from '../personalization/personalization-types';
import {PublicPortalAccount} from '../personalization/PublicPortalAccount';
import {ApplicationAction} from '../operations/ApplicationAction';
import {JobDescription} from './JobDescription';
import type {PublicJob} from './PublicJobs';
export function PublicVacancy({portal,job,slug}:{portal:Customization;job:PublicJob;slug:string}){
 const preference=usePortalTheme(portal),theme=preference.theme;
 useCompanyScrollbar(portal,theme);useBrandingIcon(brandingIcon(portal,theme));
 return <CandidateBrandProvider value={{data:portal,theme,home:"/"+slug}}><main className="company-branding public-vacancy" data-theme={theme} style={brandingStyle(portal,theme)}><header className="jf-vacancy-navigation"><Link href={'/'+slug} aria-label={'Vagas de '+portal.displayName}><BrandAsset src={brandingLogo(portal,theme)} alt={portal.displayName}/></Link><div>{portal.theme.allowSwitch&&<ThemeSelector theme={theme} onChange={preference.changeTheme}/>}<PublicPortalAccount slug={slug}/></div></header><Link href={'/'+slug}>← Todas as vagas</Link><Panel as="article"><div className="jf-panel-body jf-vacancy-content"><header className="jf-vacancy-heading"><p>{portal.displayName}</p><h1>{job.title}</h1><p>{[job.area,job.level,job.contractType,job.modality,[job.city,job.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p></header><JobDescription job={job}/><footer className="jf-vacancy-actions"><ApplicationAction jobId={job.id} slug={slug} resumeRequired={job.resumeRequired??true}/><ActionButton variant="secondary" onClick={()=>{const url=window.location.href;if(navigator.share)void navigator.share({title:job.title,url}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(job.title+' — '+url),'_blank','noopener,noreferrer')}}>Compartilhar</ActionButton></footer></div></Panel></main></CandidateBrandProvider>;
}
