"use client";
/* eslint-disable @next/next/no-img-element */
import './portal-account.css';
import {createContext,useContext,type ReactNode} from 'react';
import {brandingStyle} from './branding-model';
import {portalWordmark} from './portal-chrome';
import {usePortalTheme} from './usePortalTheme';
import {useCompanyScrollbar} from './useCompanyScrollbar';
import {useBrandingIcon} from '../ui/useBrandingIcon';
import {brandingIcon} from './branding-model';
import type {Customization} from './personalization-types';
const Context=createContext<{data:Customization;theme:'light'|'dark';home:string;slug?:string;changeTheme?:(theme:'light'|'dark')=>void}|null>(null);
export const CandidateBrandProvider=Context.Provider;
export const useCandidateBrand=()=>useContext(Context);
export function CandidateBrand({data,home,slug,children}:{data:Customization;home:string;slug?:string;children:ReactNode}){
 const {theme,changeTheme}=usePortalTheme(data);useCompanyScrollbar(data,theme);useBrandingIcon(brandingIcon(data,theme));
 return <Context.Provider value={{data,theme,home,slug,changeTheme}}><div className="company-branding jf-candidate-brand" data-theme={theme} style={brandingStyle(data,theme)}>{children}</div></Context.Provider>;
}
export function CandidateIdentity(){const brand=useCandidateBrand();if(!brand)return null;const logo=portalWordmark(brand.data,brand.theme);return <div className="jf-candidate-identity">{logo&&<img src={logo} alt="" data-logo-support={brand.theme==='dark'&&!brand.data.assets.logoDark?.url?'light':undefined}/>}<strong>{brand.data.displayName}</strong></div>}
