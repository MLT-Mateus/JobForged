"use client";
import {useLayoutEffect,type RefObject} from 'react';
import {popoverPosition} from '@/shared/popover-position.mjs';
/** Shared geometry only: each owner keeps its focus and dismissal semantics. */
export function useAnchoredPopover(open:boolean,trigger:RefObject<HTMLElement|null>,panel:RefObject<HTMLElement|null>,align:'start'|'end'='start'){
 useLayoutEffect(()=>{
  const element=panel.current,button=trigger.current,view=button?.ownerDocument.defaultView;if(!open||!element||!button||!view)return;
  element.showPopover?.();let frame=0;
  const place=()=>{const viewport=view.visualViewport,placement=popoverPosition(button.getBoundingClientRect(),element.scrollHeight+2,{width:viewport?.width??view.innerWidth,height:viewport?.height??view.innerHeight,left:viewport?.offsetLeft??0,top:viewport?.offsetTop??0},align);element.style.setProperty('left',`${placement.left}px`);element.style.setProperty('top',`${placement.top}px`);element.style.setProperty('width',`${placement.width}px`);element.style.setProperty('max-height',`${placement.maxHeight}px`);element.style.setProperty('visibility','visible');element.setAttribute('data-side',placement.side)};
  const schedule=()=>{if(!frame)frame=view.requestAnimationFrame(()=>{frame=0;place()})};place();const observer=new ResizeObserver(schedule);observer.observe(element);observer.observe(button);const document=button.ownerDocument;
  document.addEventListener('scroll',schedule,true);view.addEventListener('resize',schedule);view.visualViewport?.addEventListener('resize',schedule);view.visualViewport?.addEventListener('scroll',schedule);
  return()=>{observer.disconnect();view.cancelAnimationFrame(frame);element.hidePopover?.();element.style.setProperty('visibility','hidden');document.removeEventListener('scroll',schedule,true);view.removeEventListener('resize',schedule);view.visualViewport?.removeEventListener('resize',schedule);view.visualViewport?.removeEventListener('scroll',schedule)};
 },[open,align,trigger,panel]);
}
