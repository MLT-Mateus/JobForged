"use client";
import {usePortalTheme} from '../personalization/usePortalTheme';
import {useCompanyScrollbar} from '../personalization/useCompanyScrollbar';
import {useBrandingIcon} from '../ui/useBrandingIcon';
import {ActionButton} from '../ui';
import {brandingIcon} from '../personalization/branding-model';
import type {Customization} from '../personalization/personalization-types';
import {PublicPortalAccount} from '../personalization/PublicPortalAccount';
import {usePublishedPortal} from '../personalization/portal-sync';
import {ApplicationAction} from '../operations/ApplicationAction';
import {VacancyPresentation} from './VacancyPresentation';
import type {PublicJob} from './PublicJobs';
export function PublicVacancy({portal:initial,job,slug,initialLogin=false}:{initialLogin?:boolean;portal:Customization;job:PublicJob;slug:string}){
 const portal=usePublishedPortal(initial,slug),preference=usePortalTheme(portal),theme=preference.theme;
 useCompanyScrollbar(portal,theme);useBrandingIcon(brandingIcon(portal,theme));
 return <VacancyPresentation portal={portal} job={job} slug={slug} theme={theme} onThemeChange={preference.changeTheme} account={<PublicPortalAccount slug={slug} initialLogin={initialLogin}/>} actions={<><ApplicationAction jobId={job.id} slug={slug} jobTitle={job.title} resumeRequired={job.resumeRequired??true}/><ActionButton variant="secondary" onClick={()=>{const url=window.location.href;if(navigator.share)void navigator.share({title:job.title,url}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(job.title+' — '+url),'_blank','noopener,noreferrer')}}>Compartilhar</ActionButton></>}/>;
}
