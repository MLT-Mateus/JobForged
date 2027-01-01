"use client";
import {Bell,LogIn,UserRound} from 'lucide-react';
import {ActionButton} from './AdminPrimitives';
import './communications.css';
export function NotificationTrigger({authenticated,unread=0,busy=false,onClick,userName,accountLabel,sessionPrivate=false}:{sessionPrivate?:boolean;accountLabel?:string;userName?:string;authenticated:boolean;unread?:number;busy?:boolean;onClick:()=>void}){
 const firstName=userName?.trim().split(/\s+/)[0];
 const label=authenticated?(firstName?`${firstName} · ${accountLabel||'Notificações'}`:accountLabel||'Minhas notificações'):'Entrar';
 const count=Number.isSafeInteger(unread)&&unread>0?unread:0;
 return <ActionButton data-session-private={sessionPrivate||undefined} className="jf-notification-trigger" data-authenticated={authenticated} variant="secondary" disabled={busy} onClick={onClick} icon={authenticated?(accountLabel?<UserRound/>:<Bell/>):<LogIn/>} aria-label={authenticated?`${label}${count?` · ${count} não lidas`:''}`:'Entrar'}><span className="jf-notification-trigger__label">{busy?'Carregando...':label}</span>{authenticated&&count>0&&<span className="jf-notification-count" aria-hidden="true">{count>99?'99+':count}</span>}</ActionButton>;
}
