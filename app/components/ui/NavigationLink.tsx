import type {ReactNode} from 'react';
import {publicNavigationHref} from './public-navigation';

/** Disabled drafts keep the same geometry without pretending to be clickable. */
export function NavigationLink({href,children,publicOnly=true}:{href:string;children:ReactNode;publicOnly?:boolean}){
 const safe=publicNavigationHref(href,publicOnly),external=safe?.startsWith('https://');
 return safe?<a className="jf-nav-link" href={safe} target={external?'_blank':undefined} rel={external?'noopener noreferrer':undefined}>{children}</a>:<span className="jf-nav-link" aria-disabled="true" title="Link indisponível">{children}</span>;
}
