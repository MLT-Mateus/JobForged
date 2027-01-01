import {menuDestinationError,menuSections} from './menu-destination.ts';
import type {Customization} from './personalization-types';
export type PortalActions={primary:string;culture:string;invitation:string};
export function portalActions(data:Customization):PortalActions{return {primary:'#vagas',culture:data.portal.presentation?.showCulture===false?'':'#cultura',invitation:'#vagas',...data.portal.actions}}
export function portalDestinationHref(data:Customization,value:string){return !value||menuDestinationError(value,menuSections(data))?undefined:value}
