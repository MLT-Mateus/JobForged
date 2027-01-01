"use client";
import type {ReactNode} from 'react';
import {CandidateBrandProvider} from './CandidateBrand';
import {CareerPortalPreview} from './CareerPortalPreview';
import {brandingStyle} from './branding-model';
import type {Customization} from './personalization-types';
/** The editor and both public addresses render this exact tree and tokens. */
export function PortalPresentation({data,slug,theme,onThemeChange,opportunities,account}:{data:Customization;slug:string;theme:'light'|'dark';onThemeChange:(theme:'light'|'dark')=>void;opportunities:ReactNode;account:ReactNode}){
 return <CandidateBrandProvider value={{data,theme,home:'/'+slug,slug,changeTheme:onThemeChange}}><div className="company-branding jf-company-portal" data-theme={theme} style={brandingStyle(data,theme)}><CareerPortalPreview data={data} theme={theme} mode="public" opportunities={opportunities} account={account} onThemeChange={onThemeChange}/></div></CandidateBrandProvider>;
}
