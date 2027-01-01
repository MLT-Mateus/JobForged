"use client";
import {useLayoutEffect,type RefObject} from 'react';
import {dialogViewportBounds,dialogViewportViews} from './dialog-viewport';
/** Follow the visible viewport, including keyboard panning, in this dialog's document. */
export function useDialogViewport(ref:RefObject<HTMLDialogElement|null>,open:boolean){
 useLayoutEffect(()=>{
  const dialog=ref.current,view=dialog?.ownerDocument.defaultView;if(!open||!dialog||!view)return;
  let visible=dialogViewportBounds(view),frame=0,focusFrame=0;
  const revealFocus=()=>{
   const active=dialog.ownerDocument.activeElement;if(!active||!dialog.contains(active))return;
   const scroll=active.closest<HTMLElement>('.jf-widget-dialog__body,.jf-widget-dialog__footer');if(!scroll||scroll.closest('dialog')!==dialog)return;
   const bounds=scroll.getBoundingClientRect(),control=(active.closest('.jf-control,.jf-choice')??active).getBoundingClientRect(),label=active.closest('.jf-field')?.querySelector('.jf-field__label')?.getBoundingClientRect();
   const visibleTop=Math.max(bounds.top,visible.top),visibleBottom=Math.min(bounds.bottom,visible.top+visible.height);
   const fieldTop=label&&control.bottom-label.top<=visibleBottom-visibleTop?Math.min(label.top,control.top):control.top,fieldHeight=control.bottom-fieldTop;
   const gap=Math.min(8,Math.max(0,(visibleBottom-visibleTop-fieldHeight)/2)),top=visibleTop+gap,bottom=visibleBottom-gap;
   // Keep the label when it fits; scroll only this dialog, preserving page and draft.
   if(fieldHeight>bottom-top){if(fieldTop<top||fieldTop>=bottom)scroll.scrollTop+=fieldTop-top}
   else if(control.bottom>bottom)scroll.scrollTop+=control.bottom-bottom;
   else if(fieldTop<top)scroll.scrollTop+=fieldTop-top;
  };
  const update=()=>{
   visible=dialogViewportBounds(view);
   dialog.style.setProperty('--widget-viewport',`${visible.height}px`);
   dialog.style.setProperty('--widget-viewport-width',`${visible.width}px`);
   dialog.style.setProperty('--widget-viewport-top',`${visible.top}px`);
   dialog.style.setProperty('--widget-viewport-left',`${visible.left}px`);
   dialog.toggleAttribute('data-viewport-compact',visible.height<480);
   view.cancelAnimationFrame(focusFrame);focusFrame=view.requestAnimationFrame(revealFocus);
  };
  const schedule=()=>{if(!frame)frame=view.requestAnimationFrame(()=>{frame=0;update()})};
  const cleanup:Array<()=>void>=[],observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);
  for(const current of dialogViewportViews(view)){
   const viewport=current.visualViewport;viewport?.addEventListener('resize',schedule);viewport?.addEventListener('scroll',schedule);current.addEventListener('resize',schedule);
   if(current!==view)current.document.addEventListener('scroll',schedule,true);
   cleanup.push(()=>{viewport?.removeEventListener('resize',schedule);viewport?.removeEventListener('scroll',schedule);current.removeEventListener('resize',schedule);if(current!==view)current.document.removeEventListener('scroll',schedule,true)});
   try{const frame=current.frameElement;if(frame){observer?.observe(frame);if(frame.parentElement)observer?.observe(frame.parentElement)}}catch{/* Cross-origin frames use their own viewport. */}
  }
  update();dialog.addEventListener('focusin',schedule);
  return()=>{for(const release of cleanup)release();observer?.disconnect();dialog.removeEventListener('focusin',schedule);view.cancelAnimationFrame(frame);view.cancelAnimationFrame(focusFrame);for(const key of ['--widget-viewport','--widget-viewport-width','--widget-viewport-top','--widget-viewport-left'])dialog.style.removeProperty(key);dialog.removeAttribute('data-viewport-compact')};
 },[ref,open]);
}
