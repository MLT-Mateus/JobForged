"use client";
import {useLayoutEffect,useRef} from 'react';
import {Bell,BriefcaseBusiness,CalendarDays,Check,CheckCheck,ExternalLink,UsersRound,Video} from 'lucide-react';
import {ActionButton,EmptyState,InlineNotice} from './AdminPrimitives';
import {WorkspaceState} from './WorkspacePatterns';
import {notificationDestination,notificationTime} from './notification-model';
import type {InboxItem} from '@/app/lib/communication-types';
import './communications.css';
const icons={applications:UsersRound,calendar:CalendarDays,meetings:Video,jobs:BriefcaseBusiness,message:Bell};
export function NotificationPanel({items,error='',page=1,busy=false,readingId,hasNext,unreadOnly=false,refreshing=false,onRetry,onRead,onPage}:{items:InboxItem[]|null;error?:string;page?:number;busy?:boolean;readingId?:string|null;hasNext?:boolean;unreadOnly?:boolean;refreshing?:boolean;onRetry:()=>void;onRead:(id:string)=>void;onPage:(page:number)=>void}){
 const root=useRef<HTMLDivElement>(null),readControl=useRef<HTMLButtonElement|null>(null);
 useLayoutEffect(()=>{const previous=readControl.current;if(!previous||!items||busy||refreshing)return;if(!previous.isConnected){if(document.activeElement===document.body)root.current?.focus({preventScroll:true});readControl.current=null}},[items,busy,refreshing]);
 const next=hasNext??(!!items&&items.length>=20);
 const pagination=items&&(page>1||next);
 return <div ref={root} className="jf-notification-panel" role="region" aria-label="Lista de notificações" tabIndex={-1} aria-busy={refreshing||undefined}>
  {error&&items&&<InlineNotice>{error} <ActionButton variant="quiet" onClick={onRetry}>Tentar novamente</ActionButton></InlineNotice>}
  <div className="jf-notification-panel__content">{error&&!items?<WorkspaceState kind="error" title="Não foi possível carregar as notificações" description={error} action={<ActionButton variant="secondary" onClick={onRetry}>Tentar novamente</ActionButton>}/>:!items?<WorkspaceState title="Carregando notificações..."/>:!items.length?<EmptyState icon={Bell} variant="compact" title={unreadOnly?'Nenhuma notificação não lida':page===1?'Nenhuma notificação recebida':'Nenhuma notificação nesta página'} description={unreadOnly?'Você está em dia. Desative o filtro para consultar as notificações já lidas.':'As notificações da sua conta aparecerão aqui.'}/>:<ul className="jf-notification-list" aria-label="Notificações recebidas">{items.map(item=>{
   const destination=notificationDestination(item.link),Icon=icons[destination?.kind||'message'],time=notificationTime(item.dispatched_at),unread=!item.read_at,long=item.message.length>220;
   return <li key={item.id}><article className={`jf-notification-item ${unread?'is-unread':''}`} aria-label={item.title}>
    <span className="jf-notification-item__icon" aria-hidden="true"><Icon/></span>
    <div className="jf-notification-item__heading"><h3>{item.title}</h3><span className="sr-only">{unread?'Não lida':'Lida'}</span></div>
    <div className="jf-notification-item__meta"><time dateTime={time.valid?item.dispatched_at:undefined} title={time.full}><span aria-hidden="true">{time.compact}</span><span className="sr-only">{time.full}</span></time>{unread&&<span className="jf-notification-item__dot" aria-hidden="true"/>}</div>
    <div className="jf-notification-item__message">{long?<details className="jf-notification-message"><summary><span className="jf-notification-item__excerpt">{item.message.slice(0,180)}…</span><span className="jf-notification-message__closed">Ler mensagem</span><span className="jf-notification-message__open">Recolher mensagem</span></summary><p>{item.message}</p></details>:item.message&&<p>{item.message}</p>}</div>
    <div className="jf-notification-item__actions">{destination&&<a href={destination.href} target={destination.external?'_blank':undefined} rel={destination.external?'noopener noreferrer':undefined} className="jf-action jf-action--quiet" aria-label={`${destination.label}: ${item.title}${destination.external?' (abre em nova aba)':''}`}>{destination.label}{destination.external&&<ExternalLink aria-hidden="true" size={14}/>}</a>}{unread?<ActionButton variant="quiet" className="jf-notification-item__read" disabled={busy} aria-label={`Marcar como lida: ${item.title}`} title={readingId===item.id?'Marcando como lida...':'Marcar como lida'} onClick={event=>{readControl.current=event.currentTarget;onRead(item.id)}}>{readingId===item.id?<span className="jf-notification-item__pending" aria-hidden="true"/>:<Check aria-hidden="true"/>}</ActionButton>:<span className="jf-notification-item__read jf-notification-item__read--done" title="Lida"><CheckCheck aria-hidden="true"/><span className="sr-only">Notificação lida</span></span>}</div>
   </article></li>;
  })}</ul>}</div>
  {pagination&&<nav className="jf-notification-panel__pagination" aria-label="Paginação das notificações"><ActionButton variant="secondary" disabled={busy||refreshing||page===1} onClick={()=>onPage(page-1)}>Anterior</ActionButton><span>Página {page}</span><ActionButton variant="secondary" disabled={busy||refreshing||!next} onClick={()=>onPage(page+1)}>Próxima</ActionButton></nav>}
 </div>;
}
