"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {CheckboxField,ActionButton,WidgetDialog,NotificationPanel,AppToast,createToastNotice} from '../ui';
import {NotificationButton} from '../ui/NotificationButton';
import {knownUnread} from '../ui/notification-model';
import type {ToastNotice} from '../ui';
import type {InboxItem} from '@/app/lib/communication-types';
import '../ui/communications.css';
type Query={page:number;unreadOnly:boolean};
type Inbox={items:InboxItem[];unread:number;hasNext:boolean};
const queryKey=(q:Query)=>`${q.page}:${q.unreadOnly}`;
export function NotificationBell(){
 const [open,setOpen]=useState(false),[query,setQuery]=useState<Query>({page:1,unreadOnly:false});
 const [data,setData]=useState<(Inbox&{key:string})|null>(null),[unread,setUnread]=useState<number|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[readingId,setReadingId]=useState<string|null>(null);
 const [notice,setNotice]=useState<ToastNotice|null>(null),[countError,setCountError]=useState(false);
 const request=useRef<AbortController|null>(null),foreground=useRef(false),currentQuery=useRef(query),reading=useRef(false);
 const load=useCallback(async(target:Query,passive=false)=>{
  if(passive&&(document.hidden||foreground.current))return;
  request.current?.abort();const controller=new AbortController();request.current=controller;
  if(!passive){foreground.current=true;setLoading(true)}
  try{
   const response=await fetch(`/api/communications?page=${target.page}&unread=${target.unreadOnly}`,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),headers:passive?{'x-jf-session-mode':'passive'}:undefined});
   if(!response.ok)throw Error();const value=await response.json() as Inbox;
   if(!Array.isArray(value.items)||knownUnread(value.unread)===null)throw Error();
   if(controller.signal.aborted)return;
   setUnread(value.unread);setCountError(false);
   if(!passive){
    if(!value.items.length&&target.page>1){const next={...target,page:target.page-1};currentQuery.current=next;setQuery(next);return}
    setData({...value,key:queryKey(target)});setError('');
   }
  }catch{if(!controller.signal.aborted){setCountError(true);if(!passive)setError('Não foi possível atualizar suas notificações. Tente novamente.')}}
  finally{if(request.current===controller){foreground.current=false;if(!passive)setLoading(false)}}
 },[]);
 useEffect(()=>{currentQuery.current=query;const timer=setTimeout(()=>void load(query),0);return()=>{clearTimeout(timer);request.current?.abort()}},[load,query,open]);
 useEffect(()=>{const refresh=()=>void load(currentQuery.current,true);window.addEventListener('focus',refresh);const timer=setInterval(refresh,60000);return()=>{window.removeEventListener('focus',refresh);clearInterval(timer);request.current?.abort()}},[load]);
 async function read(id:string){
  if(reading.current)return;reading.current=true;setReadingId(id);
  try{
   const response=await fetch('/api/communications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id}),signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error();
   // Only update after confirmation; the next read returns the authoritative total.
   setData(previous=>previous?{...previous,items:previous.items.map(item=>item.id===id?{...item,read_at:new Date().toISOString()}:item)}:previous);
   await load(currentQuery.current);
  }catch{setNotice(createToastNotice({kind:'danger',title:'Notificação não atualizada',text:'Não foi possível marcar como lida. Tente novamente no mesmo item.'}))}
  finally{reading.current=false;setReadingId(null)}
 }
 const items=data?.key===queryKey(query)?data.items:null;
 const countStatus=countError?'error':unread===null?'loading':'ready';
 return <>
  <NotificationButton unread={unread} status={countStatus} open={open} onClick={()=>setOpen(true)}/>
  <WidgetDialog open={open} onClose={()=>setOpen(false)} title="Notificações" kind="drawer" size="reading" controls={<div className="jf-inbox-controls"><CheckboxField label="Somente não lidas" checked={query.unreadOnly} onChange={event=>{const next={page:1,unreadOnly:event.target.checked};currentQuery.current=next;setQuery(next)}}/><ActionButton variant="quiet" disabled={loading} icon={<RefreshCw aria-hidden="true" size={16}/>} aria-label="Atualizar notificações" title="Atualizar notificações" onClick={()=>void load(query)}/></div>}>
   <NotificationPanel hasNext={data?.key===queryKey(query)?data.hasNext:false} items={items} error={error} page={query.page} unreadOnly={query.unreadOnly} refreshing={loading} busy={!!readingId} readingId={readingId} onRetry={()=>void load(query)} onRead={id=>void read(id)} onPage={page=>{const next={...query,page};currentQuery.current=next;setQuery(next)}}/>
  </WidgetDialog>
  {notice&&<AppToast notice={notice} onClose={()=>setNotice(null)}/>}
 </>;
}
