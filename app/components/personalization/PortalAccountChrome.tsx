"use client";
import {createContext,useContext,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {LogIn} from 'lucide-react';
import {ThemeSelector} from '../ui';
import {useCandidateBrand} from './CandidateBrand';
import {brandingStyle} from './branding-model';
import './portal-account.css';
const HeaderContext=createContext(false);
export const usePortalAccountSlot=()=>useContext(HeaderContext);
/** One shared account slot for the portal, vacancy and responsive previews. */
export function PortalAccountSlot({children}:{children?:ReactNode}){return <HeaderContext.Provider value={true}>{children??<PortalGuestChrome><span className="jf-action jf-action--secondary" aria-disabled="true"><LogIn size={16}/>Entrar</span></PortalGuestChrome>}</HeaderContext.Provider>}
export function PortalGuestChrome({children}:{children:ReactNode}){
 const brand=useCandidateBrand(),[host,setHost]=useState<HTMLSpanElement|null>(null);
 return <>{brand?.data.theme.allowSwitch&&brand.changeTheme&&<ThemeSelector theme={brand.theme} onChange={brand.changeTheme}/>}<span hidden ref={setHost}/>{host&&createPortal(<div className="company-branding jf-portal-access-float" data-theme={brand?.theme} style={brand?brandingStyle(brand.data,brand.theme):undefined}>{children}</div>,host.ownerDocument.body)}</>;
}
