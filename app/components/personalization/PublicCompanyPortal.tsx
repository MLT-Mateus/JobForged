"use client";
import {CandidateBrandProvider} from "./CandidateBrand";
import {useBrandingIcon} from '../ui/useBrandingIcon';
import {useCompanyScrollbar} from './useCompanyScrollbar';
import {PublicPortalAccount} from './PublicPortalAccount';
import {usePortalTheme} from './usePortalTheme';
import {brandingStyle,brandingIcon} from './branding-model';
import {PublicJobs} from '../jobs/PublicJobs';
import {CareerPortalPreview} from './CareerPortalPreview';
import type {Customization} from './personalization-types';
export function PublicCompanyPortal({data,slug,initialLogin=false}:{data:Customization;slug:string;initialLogin?:boolean}){
 const {theme,changeTheme}=usePortalTheme(data);
 useBrandingIcon(brandingIcon(data,theme));
 useCompanyScrollbar(data,theme);
 return <CandidateBrandProvider value={{data,theme,home:"/"+slug}}><div className="company-branding jf-company-portal" data-theme={theme} style={brandingStyle(data,theme)}><CareerPortalPreview data={data} theme={theme} mode="public" opportunities={<PublicJobs slug={slug} config={data}/> } onThemeChange={changeTheme} account={<PublicPortalAccount slug={slug} initialLogin={initialLogin}/>}/></div></CandidateBrandProvider>;
}
