"use client";
import {useEffect,useRef,useState} from 'react';
import type {Customization} from './personalization-types';
const eventName='jobforged-portal-published',storageKey='jobforged:portal-published';
/** Announce a committed publication only. No draft, tenant data or credentials. */
export function announcePortalPublication(slug:string){
 const detail={slug,at:Date.now()};window.dispatchEvent(new CustomEvent(eventName,{detail}));
 try{localStorage.setItem(storageKey,JSON.stringify(detail))}catch{/* Other origins still refresh from the server. */}
}
/** Custom domains and /slug use the same public projection and monotonic revision. */
export function usePublishedPortal(initial:Customization,slug:string){
 const [current,setCurrent]=useState(initial),latest=useRef(initial);
 useEffect(()=>{let active=true;queueMicrotask(()=>{if(active&&(initial.organizationId!==latest.current.organizationId||initial.revision>=latest.current.revision)){latest.current=initial;setCurrent(initial)}});return()=>{active=false}},[initial,slug]);
 useEffect(()=>{
  let active=true,inFlight=false;let controller:AbortController|undefined;
  const refresh=async()=>{
   if(!active||inFlight||document.hidden)return;inFlight=true;controller=new AbortController();
   try{
    const response=await fetch('/api/portals/'+encodeURIComponent(slug)+'?revision='+latest.current.revision,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
    if(!response.ok)return;const {configuration}=await response.json() as {configuration?:Customization};
    if(active&&configuration?.organizationId==='public:'+slug&&configuration.revision>latest.current.revision){latest.current=configuration;setCurrent(configuration)}
   }catch{/* Preserve the last successful page during a transient outage. */}finally{inFlight=false}
  };
  const publication=(e:Event)=>{if((e as CustomEvent<{slug?:string}>).detail?.slug===slug)void refresh()};
  const storage=(e:StorageEvent)=>{if(e.key!==storageKey||!e.newValue)return;try{if(JSON.parse(e.newValue).slug===slug)void refresh()}catch{}};
  const focus=()=>void refresh(),timer=window.setInterval(focus,60000);
  window.addEventListener('focus',focus);window.addEventListener('pageshow',focus);document.addEventListener('visibilitychange',focus);window.addEventListener(eventName,publication);window.addEventListener('storage',storage);
  return()=>{active=false;controller?.abort();window.clearInterval(timer);window.removeEventListener('focus',focus);window.removeEventListener('pageshow',focus);document.removeEventListener('visibilitychange',focus);window.removeEventListener(eventName,publication);window.removeEventListener('storage',storage)};
 },[slug]);
 return current;
}
