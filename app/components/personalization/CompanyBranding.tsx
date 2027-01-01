"use client";
import {publicNavigationHref} from "../ui/public-navigation";
import {useBrandingIcon} from '../ui/useBrandingIcon';
import {useCompanyScrollbar} from './useCompanyScrollbar';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {BrandAsset} from '../BrandAsset';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {brandingLogo,brandingIcon} from './branding-model';
import {WorkspaceState} from '../ui/WorkspacePatterns';
import {ActionButton} from '../ui/AdminPrimitives';
import type {Customization} from './personalization-types';
const Context=createContext<Customization|null>(null);
const ThemeContext=createContext<'light'|'dark'>('light');
const ScopeContext=createContext<{id:string;role:string}>({id:'',role:''});
export const useCompanyBranding=()=>useContext(Context);
export function CompanyBrandingProvider({value,theme='light',companyId='',companyRole='',children}:{value:Customization|null;theme?:'light'|'dark';companyId?:string;companyRole?:string;children:ReactNode}){
 useBrandingIcon(value?brandingIcon(value,theme):undefined);
 useCompanyScrollbar(value,theme);
 return <ScopeContext.Provider value={{id:companyId,role:companyRole}}><ThemeContext.Provider value={theme}><Context.Provider value={value}>{children}</Context.Provider></ThemeContext.Provider></ScopeContext.Provider>;
}
export function CompanyBrandingGuard({companyId,editing,children}:{companyId:string;editing:boolean;children:ReactNode}){
 const scope=useContext(ScopeContext);
 if(scope.id!==companyId||(editing&&!['owner','admin'].includes(scope.role)))return <WorkspaceState kind="forbidden" title="A conta ou suas permissões mudaram" description="Recarregue a identidade para continuar no contexto autorizado." action={<ActionButton onClick={()=>location.reload()}>Recarregar identidade</ActionButton>}/>;
 return children;
}
export function CompanyJobHeading({fallbackName,fallbackLogo}:{fallbackName:string;fallbackLogo:string}){
 const value=useCompanyBranding(),theme=useContext(ThemeContext);return <><BrandAsset src={value?brandingLogo(value,theme):fallbackLogo} alt=""/><span>{value?.displayName||fallbackName}</span></>;
}
export function CompanyHomeBrand(){const value=useCompanyBranding(),theme=useContext(ThemeContext);return <div className="home-company-mark"><BrandAsset src={value?brandingLogo(value,theme):'/brand/jobforged-symbol.svg'} alt="Logo da empresa"/><span><small>Visão geral de</small><strong>{value?.displayName||'Sua empresa'}</strong></span></div>}
export function CompanyHomeBanners(){
 const value=useCompanyBranding(),theme=useContext(ThemeContext),[index,setIndex]=useState(0),items=value?.banners.filter(b=>b.status==='Ativo'&&b.placement!=='Portal')||[],count=items.length;
 useEffect(()=>{if(count<2)return;const timer=setInterval(()=>setIndex(i=>(i+1)%count),7000);return()=>clearInterval(timer)},[count]);
 if(!value?.structure.showBanners||!count)return null;const banner=items[index%count],href=banner.link&&!banner.link.startsWith('#')?publicNavigationHref(banner.link,false):undefined;
 return <section className="home-banner" aria-label="Destaques da organização"><div className="home-banner-copy"><h2>{banner.title}</h2><p>{banner.description}</p>{href&&<a className="jf-action jf-action--primary" href={href} target={href.startsWith('https://')?'_blank':undefined} rel={href.startsWith('https://')?'noopener noreferrer':undefined}>{banner.buttonText}<ChevronRight/></a>}</div><div className="home-banner-art" aria-hidden="true"><BrandAsset src={banner.image||brandingLogo(value,theme)} alt=""/></div>{count>1&&<div className="home-banner-controls"><button aria-label="Banner anterior" onClick={()=>setIndex(i=>(i-1+count)%count)}><ChevronLeft/></button><span>{index%count+1}/{count}</span><button aria-label="Próximo banner" onClick={()=>setIndex(i=>(i+1)%count)}><ChevronRight/></button></div>}</section>;
}
