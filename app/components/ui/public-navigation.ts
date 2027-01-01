import {isPublicDestination} from '../../../shared/public-link.mjs';

/** One destination contract for company header, footer and their previews. */
export function publicNavigationHref(value:string,publicOnly=true):string|undefined {
 if(publicOnly&&!isPublicDestination(value))return undefined;
 if(/^#(inicio|destaques|banners|vagas|cultura|convite|contato)$/.test(value)||/^\/(?!\/)[a-zA-Z0-9/_#?=.-]*$/.test(value))return value;
 try{const url=new URL(value);if(url.protocol==='https:'&&!url.username&&!url.password)return url.href}catch{}
 return undefined;
}
