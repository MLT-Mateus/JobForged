"use client";
import {Bell,LogIn,UserRound} from 'lucide-react';
import {ActionButton} from './AdminPrimitives';
import {UnreadCount} from './UnreadCount';
import {knownUnread,unreadDescription} from './notification-model';
import './communications.css';
export function NotificationTrigger({authenticated,unread,busy=false,onClick,userName,accountLabel,sessionPrivate=false}:{sessionPrivate?:boolean;accountLabel?:string;userName?:string;authenticated:boolean;unread?:number;busy?:boolean;onClick:()=>void}){
 const firstName=userName?.trim().split(/\s+/)[0];
 const label=authenticated?(firstName?`${firstName} · ${accountLabel||'Notificações'}`:accountLabel||'Minhas notificações'):'Entrar';
 const count=knownUnread(unread),showCount=authenticated&&(count===null||count>0);
 return <ActionButton data-session-private={sessionPrivate||undefined} className="jf-notification-trigger" data-authenticated={authenticated} data-has-count={showCount||undefined} variant="secondary" disabled={busy} onClick={onClick} icon={authenticated?(accountLabel?<UserRound/>:<Bell/>):<LogIn/>} aria-label={authenticated?`${label} · ${unreadDescription(count)}`:'Entrar'}><span className="jf-notification-trigger__label">{busy?'Carregando...':label}</span>{authenticated&&<UnreadCount value={count} status={busy||count===null?'loading':'ready'}/>}</ActionButton>;
}
