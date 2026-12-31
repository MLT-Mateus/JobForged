"use client";
import {useCallback,useEffect,useSyncExternalStore} from 'react';
import {resolvePortalTheme,type PortalTheme} from './portal-theme';
import type {Customization} from './personalization-types';
const EVENT='jobforged-portal-theme-change';
const choices=new Map<string,PortalTheme>();
export function usePortalTheme(data:Customization){
 const key='jobforged-portal-theme:'+data.organizationId;
 const read=useCallback(()=>{let saved:unknown=choices.get(key);try{saved=localStorage.getItem(key)??saved}catch{}
  return resolvePortalTheme(data.theme,saved,matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
 },[key,data.theme]);
 const subscribe=useCallback((update:()=>void)=>{const media=matchMedia('(prefers-color-scheme: dark)'),storage=(event:StorageEvent)=>{if(event.key===key||event.key===null){choices.delete(key);update()}};window.addEventListener(EVENT,update);window.addEventListener('storage',storage);media.addEventListener('change',update);return()=>{window.removeEventListener(EVENT,update);window.removeEventListener('storage',storage);media.removeEventListener('change',update)}},[key]);
 const theme=useSyncExternalStore(subscribe,read,()=>resolvePortalTheme(data.theme,null,'light'));
 const changeTheme=(next:PortalTheme)=>{if(!data.theme.allowSwitch)return;choices.set(key,next);try{localStorage.setItem(key,next)}catch{}window.dispatchEvent(new Event(EVENT))};
 useEffect(()=>{const root=document.documentElement,previous=root.dataset.theme,scheme=root.style.colorScheme;root.dataset.theme=theme;root.style.colorScheme=theme;return()=>{if(previous===undefined)delete root.dataset.theme;else root.dataset.theme=previous;root.style.colorScheme=scheme}},[theme]);
 return {theme,changeTheme};
}
