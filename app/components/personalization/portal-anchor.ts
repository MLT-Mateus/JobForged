import type {MouseEvent} from 'react';
/** Scope section navigation to this portal, including embedded editor previews. */
export function followPortalAnchor(event:MouseEvent<HTMLDivElement>){
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const link=(event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
 if(!link||!/^#(inicio|destaques|banners|vagas|cultura|convite|contato)$/.test(link.hash))return;
 const target=event.currentTarget.querySelector<HTMLElement>('[id="'+link.hash.slice(1)+'"]');
 if(!target)return;
 event.preventDefault();const menu=link.closest('details');if(menu)menu.open=false;
 target.scrollIntoView({behavior:target.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
 if(!target.hasAttribute('tabindex')){target.tabIndex=-1;target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true})}
 target.focus({preventScroll:true});
}
