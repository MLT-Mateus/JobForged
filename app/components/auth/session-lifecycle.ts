"use client";
import {useEffect,useSyncExternalStore} from 'react';
import {sessionScopeChanged} from './session-scope';
import type {PortalAccess} from '@/app/lib/portal-access';

export type SessionIdentity={authenticated:true;id:string;email:string;role:string;platformAdmin?:boolean;company?:{id:string;name:string}|null;fullName?:string;access?:PortalAccess};
type Snapshot={phase:'checking'|'active'|'guest'|'offline'|'pending';identity:SessionIdentity|null;epoch:number;access?:PortalAccess};
const initial:Snapshot={phase:'checking',identity:null,epoch:0};
let snapshot=initial,generation=0,started=false,suspended=false,pageAway=false,inflight:Promise<SessionIdentity|null>|null=null,logoutFlight:Promise<{ok:boolean;message?:string}>|null=null;
const listeners=new Set<()=>void>(),pendingKey='jobforged-logout-request',hintKey='jobforged-session-hint';
type Pending={requestId:string;expectedUserId?:string};let pending:Pending|null=null;
function publish(next:Snapshot){snapshot=next;document.documentElement.dataset.sessionPrivacy=next.phase==='active'&&!suspended?'ready':'blocked';for(const listener of listeners)listener()}
function ended(access?:PortalAccess){publish({phase:'guest',identity:null,epoch:snapshot.epoch+(snapshot.identity?1:0),access:access??snapshot.access})}
function persist(value:Pending|null){pending=value;try{if(value)sessionStorage.setItem(pendingKey,JSON.stringify(value));else sessionStorage.removeItem(pendingKey)}catch{/* Retry remains available for this document. */}}
function hint(){try{localStorage.setItem(hintKey,crypto.randomUUID())}catch{/* Polling and focus checks still work. */}}
export function refreshIdentity(force=false):Promise<SessionIdentity|null>{
 if(pending)return Promise.resolve(null);if(!force&&inflight)return inflight;inflight=null;const version=++generation;
 publish({...snapshot,phase:'checking'});
 inflight=(async()=>{try{
  const response=await fetch('/api/auth/session',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
  const payload=await response.json() as Partial<SessionIdentity>&{access?:PortalAccess};if(version!==generation)return null;
  if(response.status===401){ended(payload.access);return null}if(!response.ok)throw Error();
  const identity=payload as SessionIdentity;if(snapshot.identity&&snapshot.identity.id!==identity.id){window.location.reload();return null}publish({phase:'active',identity,access:identity.access,epoch:snapshot.epoch+(sessionScopeChanged(snapshot.identity,identity)?1:0)});return identity;
 }catch{if(version===generation)publish({...snapshot,phase:'offline'});return null}finally{if(version===generation)inflight=null}})();return inflight;
}
async function presence(){
 if(suspended||document.visibilityState!=='visible'||inflight)return;if(pending){await logoutEverywhere();return}if(!snapshot.identity){if(snapshot.phase==='offline')await refreshIdentity();return}
 const version=generation;
 try{const response=await fetch('/api/auth/session/status',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)});if(version!==generation||pending)return;
  if(response.status===401){generation++;ended();return}if(response.status===409){publish({...snapshot,phase:'offline'});return}if(!response.ok)throw Error();
  publish({...snapshot,phase:'active'});
 }catch{if(version===generation)publish({...snapshot,phase:'offline'})}
}
export async function logoutEverywhere():Promise<{ok:boolean;message?:string}>{
 if(logoutFlight)return logoutFlight;
 if(!pending)persist({requestId:crypto.randomUUID(),...(snapshot.identity?{expectedUserId:snapshot.identity.id}:{})});
 generation++;inflight=null;publish({...snapshot,phase:'pending'});
 logoutFlight=(async()=>{try{
  const response=await fetch('/api/auth/sign-out',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending),signal:AbortSignal.timeout(15000)});
  const body=await response.json() as {message?:string;code?:string;localSessionChanged?:boolean};if(!response.ok){if(response.status===401&&body.code==='SESSION_ENDED'){persist(null);ended();hint();return {ok:false,message:body.message}}if(response.status===409){persist(null);inflight=null;publish({...snapshot,identity:null,phase:'checking',epoch:snapshot.epoch+1});window.location.reload()}return {ok:false,message:body.message||'A saída global ainda não foi confirmada. Tente novamente.'}}
  persist(null);inflight=null;generation++;if(body.localSessionChanged){publish({...snapshot,identity:null,phase:'checking',epoch:snapshot.epoch+1});window.location.reload();return {ok:false,message:'O acesso mudou nesta aba. Confira a conta atual.'}}
  ended();hint();return {ok:true};
 }catch{return {ok:false,message:'A saída global está pendente. Reconecte e tente novamente.'}}finally{logoutFlight=null}})();return logoutFlight;
}
/** Re-read after credentials changed; another account in this browser stays independent. */
export function announceCredentialChange(){generation++;inflight=null;hint();return refreshIdentity(true)}
function start(){
 if(started)return;started=true;
 try{const value=JSON.parse(sessionStorage.getItem(pendingKey)||'null');if(value&&typeof value.requestId==='string')pending=value}catch{/* No pending logout. */}
 const conceal=()=>{suspended=true;generation++;inflight=null;document.documentElement.dataset.sessionPrivacy='blocked'};
 const check=()=>{if(pageAway)return;if(document.visibilityState!=='visible'){conceal();return}suspended=false;if(pending)void logoutEverywhere();else void refreshIdentity()};
 window.addEventListener('focus',check);window.addEventListener('pageshow',()=>{pageAway=false;check()});window.addEventListener('online',check);document.addEventListener('visibilitychange',check);
 window.addEventListener('pagehide',()=>{pageAway=true;conceal()});
 window.addEventListener('storage',event=>{if(event.key===hintKey)check()});
 window.addEventListener('jobforged-candidate-session-change',check);window.addEventListener('jobforged-profile-updated',check);
 window.setInterval(()=>void presence(),15000);check();
}
export function useSessionLifecycle(enabled=true){
 useEffect(()=>{if(enabled){start();if(!pending)void refreshIdentity()}},[enabled]);
 return useSyncExternalStore(listener=>{if(!enabled)return()=>{};listeners.add(listener);return()=>listeners.delete(listener)},()=>enabled?snapshot:initial,()=>initial);
}
