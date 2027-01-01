"use client";
import {PortalPresentation} from './PortalPresentation';
import {usePublishedPortal} from './portal-sync';
import {useBrandingIcon} from '../ui/useBrandingIcon';
import {useCompanyScrollbar} from './useCompanyScrollbar';
import {PublicPortalAccount} from './PublicPortalAccount';
import {usePortalTheme} from './usePortalTheme';
import {brandingIcon} from './branding-model';
import {PublicJobs} from '../jobs/PublicJobs';
import type {Customization} from './personalization-types';
export function PublicCompanyPortal({data:initial,slug,initialLogin=false}:{data:Customization;slug:string;initialLogin?:boolean}){
 const data=usePublishedPortal(initial,slug);
 const {theme,changeTheme}=usePortalTheme(data);
 useBrandingIcon(brandingIcon(data,theme));
 useCompanyScrollbar(data,theme);
 return <PortalPresentation data={data} slug={slug} theme={theme} onThemeChange={changeTheme} opportunities={<PublicJobs slug={slug} config={data}/>} account={<PublicPortalAccount slug={slug} initialLogin={initialLogin}/>}/>;
}
