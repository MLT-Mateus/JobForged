"use client";
import {createContext,useCallback,useContext,useState,useSyncExternalStore,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {LogIn} from 'lucide-react';
import {ThemeSelector} from '../ui';
import {useCandidateBrand} from './CandidateBrand';
import {brandingStyle} from './branding-model';
import './portal-account.css';
const HeaderContext=createContext(false);
const AccessContext=createContext<{target:HTMLDivElement|null;setTarget:(target:HTMLDivElement|null)=>void}|null>(null);
const INLINE_ACCESS_QUERY='(max-width: 680px), (max-height: 500px)';
export const usePortalAccountSlot=()=>useContext(HeaderContext);
/** An in-flow destination prevents the guest entry from covering mobile content. */
export function PortalAccessLayout({children}:{children:ReactNode}){const [target,setTarget]=useState<HTMLDivElement|null>(null);return <AccessContext.Provider value={{target,setTarget}}>{children}</AccessContext.Provider>}
export function PortalAccessRegion(){const access=useContext(AccessContext);return <div className="jf-portal-access-region" ref={access?.setTarget}/>}
/** One shared account slot for the portal, vacancy and responsive previews. */
export function PortalAccountSlot({children}:{children?:ReactNode}){return <HeaderContext.Provider value={true}>{children??<PortalGuestChrome><span className="jf-action jf-action--secondary" aria-disabled="true"><LogIn size={16}/>Entrar</span></PortalGuestChrome>}</HeaderContext.Provider>}
export function PortalGuestChrome({children}:{children:ReactNode}){
 const brand=useCandidateBrand(),access=useContext(AccessContext),[host,setHost]=useState<HTMLSpanElement|null>(null),view=host?.ownerDocument.defaultView;
 const subscribe=useCallback((update:()=>void)=>{const media=view?.matchMedia(INLINE_ACCESS_QUERY);media?.addEventListener('change',update);return()=>media?.removeEventListener('change',update)},[view]);
 const read=useCallback(()=>view?.matchMedia(INLINE_ACCESS_QUERY).matches??false,[view]);
 const inline=useSyncExternalStore(subscribe,read,()=>false),target=inline?access?.target:host?.ownerDocument.body;
 return <>{brand?.data.theme.allowSwitch&&brand.changeTheme&&<ThemeSelector theme={brand.theme} onChange={brand.changeTheme}/>}<span hidden ref={setHost}/>{target&&createPortal(<div className={`company-branding ${inline?'jf-portal-access-inline':'jf-portal-access-float'}`} data-theme={brand?.theme} style={brand?brandingStyle(brand.data,brand.theme):undefined}>{inline&&<span>Já tem uma conta?</span>}{children}</div>,target)}</>;
}
