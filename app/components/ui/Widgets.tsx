"use client";
import { useCallback, useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode } from "react";
import {DraftBoundary} from "./DraftBoundary";
import { ChevronDown, X } from "lucide-react";
import { ActionButton, StatusBadge } from "./AdminPrimitives";

import {popoverPosition} from "@/shared/popover-position.mjs";

const workspaceLocks = new WeakMap<HTMLElement, { count: number; previous: string }>();
function lockWorkspace(workspace: HTMLElement) {
 const lock = workspaceLocks.get(workspace) ?? { count: 0, previous: workspace.style.overflow };
 lock.count += 1; workspaceLocks.set(workspace, lock); workspace.style.overflow = "hidden";
 let released = false;
 return () => { if (released) return; released = true; lock.count -= 1; if (!lock.count) { workspace.style.overflow = lock.previous; workspaceLocks.delete(workspace); } };
}

export function WidgetGroup({variant="card",children,className=""}:{variant?:"card"|"outline"|"plain";children:ReactNode;className?:string}) {return <div className={`jf-widget jf-widget--${variant} ${className}`}>{children}</div>}
export function WidgetDivider({label}:{label?:string}) {return <div className="jf-widget-divider">{label&&<span>{label}</span>}</div>}
export function WidgetDialog({open,onClose,title,description,kind="modal",size="default",children,footer,sessionPrivate=false}:{open:boolean;onClose:()=>void;title:string;description?:string;kind?:"modal"|"drawer"|"sheet";size?:"default"|"wide";children:ReactNode;footer?:ReactNode;sessionPrivate?:boolean}) {
 const drafts=useRef(new Set<string>()),[closePrompt,setClosePrompt]=useState(false);
 const register=useCallback((key:string,dirty:boolean)=>{if(dirty)drafts.current.add(key);else drafts.current.delete(key);return()=>{drafts.current.delete(key)}},[]);
 const requestClose=()=>{if(drafts.current.size)setClosePrompt(true);else onClose()};
 useEffect(()=>{if(!open){const timer=setTimeout(()=>setClosePrompt(false),0);return()=>clearTimeout(timer)}},[open]);
 const ref=useRef<HTMLDialogElement>(null),id=useId(),drag=useRef({start:0,delta:0,time:0}),unlock=useRef<()=>void>(()=>{});
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  let timer:ReturnType<typeof setTimeout>;
  if(open){
   if(!dialog.open){dialog.showModal();const workspace=dialog.ownerDocument.querySelector<HTMLElement>('.admin-workspace');if(workspace)unlock.current=lockWorkspace(workspace)}
   dialog.dataset.state='open';dialog.style.removeProperty('--sheet-drag');dialog.focus({preventScroll:true});
  }else if(dialog.open){dialog.dataset.state='closing';timer=setTimeout(()=>{dialog.close();unlock.current()},dialog.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches?0:200)}
  return()=>clearTimeout(timer);
 },[open]);
 useEffect(()=>()=>{ref.current?.close();unlock.current()},[]);
 useEffect(()=>{const view=ref.current?.ownerDocument.defaultView;if(!open||!view)return;const update=()=>ref.current?.style.setProperty('--widget-viewport',`${view.visualViewport?.height??view.innerHeight}px`);update();view.visualViewport?.addEventListener('resize',update);return()=>view.visualViewport?.removeEventListener('resize',update)},[open]);
 function finishDrag(){const dialog=ref.current;if(!dialog)return;const {delta,time}=drag.current;dialog.removeAttribute('data-dragging');if(delta>80||(delta>28&&delta/Math.max(1,performance.now()-time)>.55))requestClose();else dialog.style.setProperty('--sheet-drag','0px')}
 return <dialog data-session-private={sessionPrivate||undefined} ref={ref} tabIndex={-1} className={`jf-widget-dialog jf-widget-dialog--${kind} jf-widget-dialog--${size}`} aria-labelledby={id} aria-describedby={description?`${id}-description`:undefined} onCancel={e=>{e.preventDefault();requestClose()}} onClick={e=>{if(e.target===e.currentTarget){const box=e.currentTarget.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)requestClose()}}}>
  {kind==='sheet'&&<button type="button" className="jf-sheet-grip" aria-label="Fechar painel; também é possível arrastar para baixo" onClick={e=>{if(drag.current.delta>4){e.preventDefault();return}requestClose()}} onPointerDown={e=>{drag.current={start:e.clientY,delta:0,time:performance.now()};e.currentTarget.setPointerCapture(e.pointerId);ref.current?.setAttribute('data-dragging','true')}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;drag.current.delta=Math.max(0,e.clientY-drag.current.start);ref.current?.style.setProperty('--sheet-drag',`${drag.current.delta}px`)}} onPointerUp={finishDrag} onPointerCancel={()=>{ref.current?.removeAttribute('data-dragging');ref.current?.style.setProperty('--sheet-drag','0px')}}><span className="jf-sheet-handle"/></button>}
  <header className="jf-widget-dialog__header"><div><h3 id={id}>{title}</h3>{description&&<p id={`${id}-description`}>{description}</p>}</div><ActionButton variant="quiet" aria-label="Fechar" onClick={requestClose}><X/></ActionButton></header><DraftBoundary.Provider value={register}>{(children!=null||closePrompt)&&<div className="jf-widget-dialog__body"><div hidden={closePrompt}>{children}</div>{closePrompt&&<section className="jf-workspace-stack" role="alert"><h4>Descartar alterações?</h4><p>Existem informações não salvas. Volte para continuar editando ou descarte antes de fechar.</p><div className="jf-form-actions__buttons"><ActionButton autoFocus variant="secondary" onClick={()=>setClosePrompt(false)}>Continuar editando</ActionButton><ActionButton variant="danger" onClick={()=>{setClosePrompt(false);onClose()}}>Descartar</ActionButton></div></section>}</div>}{footer&&!closePrompt&&<footer className="jf-widget-dialog__footer">{footer}</footer>}</DraftBoundary.Provider>
 </dialog>;
}

export function FocusPopover({label,children,triggerContent,triggerVariant="secondary",triggerClassName="",align="start",showCloseAction=true,closeOnAction=false}:{closeOnAction?:boolean;showCloseAction?:boolean;align?:"start"|"end";label:string;children:ReactNode;triggerContent?:ReactNode;triggerVariant?:"secondary"|"quiet";triggerClassName?:string}) {
 const [open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),id=useId();
 useLayoutEffect(()=>{
  if(!open||!panel.current||!trigger.current)return;
  const element=panel.current,button=trigger.current,doc=button.ownerDocument,view=doc.defaultView;if(!view)return;
  element.showPopover?.();
  const place=()=>{const vp=view.visualViewport;const placement=popoverPosition(button.getBoundingClientRect(),element.scrollHeight+2,{width:vp?.width??view.innerWidth,height:vp?.height??view.innerHeight,left:vp?.offsetLeft??0,top:vp?.offsetTop??0},align);
   Object.assign(element.style,{left:`${placement.left}px`,top:`${placement.top}px`,width:`${placement.width}px`,maxHeight:`${placement.maxHeight}px`,visibility:'visible'});element.dataset.side=placement.side;
  };
  let pending=0;const schedule=()=>{if(!pending)pending=view.requestAnimationFrame(()=>{pending=0;place()})};
  place();element.focus({preventScroll:true});const observer=new ResizeObserver(schedule);observer.observe(element);observer.observe(button);
  const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.focus({preventScroll:true})}};
  doc.addEventListener('pointerdown',outside);doc.addEventListener('keydown',key);doc.addEventListener('scroll',schedule,true);view.addEventListener('resize',schedule);view.visualViewport?.addEventListener('resize',schedule);view.visualViewport?.addEventListener('scroll',schedule);
  return()=>{observer.disconnect();view.cancelAnimationFrame(pending);element.hidePopover?.();doc.removeEventListener('pointerdown',outside);doc.removeEventListener('keydown',key);doc.removeEventListener('scroll',schedule,true);view.removeEventListener('resize',schedule);view.visualViewport?.removeEventListener('resize',schedule);view.visualViewport?.removeEventListener('scroll',schedule)};
 },[open,align]);
 return <div className={`jf-focus-group jf-focus-group--${align}`} ref={root} onBlur={e=>{if(e.relatedTarget&&'nodeType' in e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget as Node))setOpen(false)}}><button ref={trigger} type="button" className={`jf-action jf-action--${triggerVariant} ${triggerClassName}`} title={label} aria-label={label} aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={()=>setOpen(v=>!v)}>{triggerContent??label}</button>{open&&<div id={id} ref={panel} popover="manual" style={{visibility:"hidden"}} tabIndex={-1} onClick={event=>{
  if(closeOnAction && (event.target as Element).closest('button:not(:disabled), a[href]')){
   setOpen(false);
   trigger.current?.focus({preventScroll:true});
  }
 }} role="dialog" aria-label={label} className="jf-focus-group__panel">{children}{showCloseAction&&<ActionButton variant="quiet" onClick={()=>{setOpen(false);trigger.current?.focus()}}>Concluir</ActionButton>}</div>}</div>;
}

export function EditorAccordion({title,icon,badge,children,defaultOpen=false}:{title:string;icon?:ReactNode;badge?:ReactNode;children:ReactNode;defaultOpen?:boolean}) {
 const [open,setOpen]=useState(defaultOpen);
 return <details className="jf-editor-accordion" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>{icon}<span className="jf-editor-accordion__title">{title}</span>{badge&&<span className="jf-editor-accordion__badge">{badge}</span>}<ChevronDown aria-hidden="true"/></summary><div className="jf-editor-accordion__body">{children}</div></details>;
}
export function EditorWorkbench({editor,preview,previewDevice="desktop"}:{editor:ReactNode;preview:ReactNode;previewDevice?:"desktop"|"tablet"|"mobile"}) {
 const editorId=useId(),previewId=useId();
  return <div className="jf-editor-workbench-shell"><nav className="jf-editor-mobile-jump" aria-label="Navegação do editor"><a href={'#'+editorId}>Editor</a><a href={'#'+previewId}>Prévia e salvar</a></nav><div className={`jf-editor-workbench jf-editor-workbench--${previewDevice}`}><div id={editorId} className="jf-editor-workbench__form">{editor}</div><div id={previewId} className="jf-editor-workbench__preview">{preview}</div></div></div>;
}

export function EditorSection({title,description,action,children}:{title:string;description?:string;action?:ReactNode;children:ReactNode}){return <section className="jf-editor-section"><header><div><h3>{title}</h3>{description&&<p>{description}</p>}</div>{action}</header><div className="jf-editor-section__body">{children}</div></section>}

export function PreviewDock({label='Prévia',href='/app/personalizacao',floating=true}:{label?:string;href?:string;floating?:boolean}){return <aside className={`jf-preview-dock ${floating?'is-floating':''}`} aria-label="Contexto da prévia"><StatusBadge>{label}</StatusBadge><a className="jf-action jf-action--secondary" href={href}>Continuar editando</a></aside>}
