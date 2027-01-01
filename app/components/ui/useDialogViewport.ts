"use client";
import {useLayoutEffect,type RefObject} from 'react';
/** Follow the visible viewport, including keyboard panning, in this dialog's document. */
export function useDialogViewport(ref:RefObject<HTMLDialogElement|null>,open:boolean){
 useLayoutEffect(()=>{
  const dialog=ref.current,view=dialog?.ownerDocument.defaultView;if(!open||!dialog||!view)return;
  const viewport=view.visualViewport;let frame=0,focusFrame=0;
  const revealFocus=()=>{
   const active=dialog.ownerDocument.activeElement;if(!active||!dialog.contains(active))return;
   const scroll=active.closest<HTMLElement>('.jf-widget-dialog__body,.jf-widget-dialog__footer');if(!scroll||scroll.closest('dialog')!==dialog)return;
   const bounds=scroll.getBoundingClientRect(),control=(active.closest('.jf-control,.jf-choice')??active).getBoundingClientRect(),label=active.closest('.jf-field')?.querySelector('.jf-field__label')?.getBoundingClientRect();
   const visibleTop=Math.max(bounds.top,viewport?.offsetTop??0),visibleBottom=Math.min(bounds.bottom,(viewport?.offsetTop??0)+(viewport?.height??view.innerHeight));
   const fieldTop=label&&control.bottom-label.top<=visibleBottom-visibleTop?Math.min(label.top,control.top):control.top,fieldHeight=control.bottom-fieldTop;
   const gap=Math.min(8,Math.max(0,(visibleBottom-visibleTop-fieldHeight)/2)),top=visibleTop+gap,bottom=visibleBottom-gap;
   // Keep the label when it fits; scroll only this dialog, preserving page and draft.
   if(fieldHeight>bottom-top){if(fieldTop<top||fieldTop>=bottom)scroll.scrollTop+=fieldTop-top}
   else if(control.bottom>bottom)scroll.scrollTop+=control.bottom-bottom;
   else if(fieldTop<top)scroll.scrollTop+=fieldTop-top;
  };
  const update=()=>{
   dialog.style.setProperty('--widget-viewport',`${viewport?.height??view.innerHeight}px`);
   dialog.style.setProperty('--widget-viewport-width',`${viewport?.width??view.innerWidth}px`);
   dialog.style.setProperty('--widget-viewport-top',`${viewport?.offsetTop??0}px`);
   dialog.style.setProperty('--widget-viewport-left',`${viewport?.offsetLeft??0}px`);
   dialog.toggleAttribute('data-viewport-compact',(viewport?.height??view.innerHeight)<480);
   view.cancelAnimationFrame(focusFrame);focusFrame=view.requestAnimationFrame(revealFocus);
  };
  const schedule=()=>{if(!frame)frame=view.requestAnimationFrame(()=>{frame=0;update()})};
  update();viewport?.addEventListener('resize',schedule);viewport?.addEventListener('scroll',schedule);view.addEventListener('resize',schedule);dialog.addEventListener('focusin',schedule);
  return()=>{viewport?.removeEventListener('resize',schedule);viewport?.removeEventListener('scroll',schedule);view.removeEventListener('resize',schedule);dialog.removeEventListener('focusin',schedule);view.cancelAnimationFrame(frame);view.cancelAnimationFrame(focusFrame);for(const key of ['--widget-viewport','--widget-viewport-width','--widget-viewport-top','--widget-viewport-left'])dialog.style.removeProperty(key);dialog.removeAttribute('data-viewport-compact')};
 },[ref,open]);
}
