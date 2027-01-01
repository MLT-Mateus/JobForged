import type {ReactNode} from 'react';
import {publicNavigationHref} from '../ui/public-navigation';
export function PortalAction({href,children,className}:{href?:string;children:ReactNode;className:string}){const safe=href&&publicNavigationHref(href);return safe?<a className={className} href={safe} target={safe.startsWith('https://')?'_blank':undefined} rel={safe.startsWith('https://')?'noopener noreferrer':undefined}>{children}</a>:null}
