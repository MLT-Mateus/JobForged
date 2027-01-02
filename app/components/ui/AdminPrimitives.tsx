"use client";

import { Children, isValidElement, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import {useAnchoredPopover} from './useAnchoredPopover';
import { Inbox, type LucideIcon } from "lucide-react";
import Link from "next/link";
import {DisplayValue,type ValueState} from "./DisplayValue";
import { ArrowLeft } from "lucide-react";

export function ActionButton({ variant = "primary", icon, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "quiet" | "danger" | "accent" | "inverse"; icon?: ReactNode }) {
  return <button {...props} className={`jf-action jf-action--${variant} ${props.className ?? ""}`.trim()}>{icon}{children}</button>;
}

export function StatusBadge({ tone = "neutral", children, description }: { tone?: "positive" | "warning" | "danger" | "info" | "neutral"; children: ReactNode; description?: string }) {
  const id=useId(),[open,setOpen]=useState(false),root=useRef<HTMLSpanElement>(null),trigger=useRef<HTMLButtonElement>(null),popup=useRef<HTMLSpanElement>(null);
  useAnchoredPopover(open&&!!description,trigger,popup);
  useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[open]);
  const badge=<span className={`jf-status jf-status--${tone}`}>{children}</span>;
  if(!description)return badge;
  return <span ref={root} className="jf-status-help" onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)} onFocus={()=>setOpen(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOpen(false)}} onKeyDown={event=>{if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();setOpen(false)}}}>
    <button ref={trigger} type="button" className="jf-status-help__trigger" aria-describedby={id} onClick={()=>setOpen(true)}>{badge}</button>
    <span ref={popup} id={id} popover="manual" role="tooltip" className="jf-status-help__popup">{description}</span>
  </span>;
}

export function EmptyStateVisual({icon:Icon=Inbox,variant="circle",compact=false}:{icon?:LucideIcon;variant?:"circle"|"tile";compact?:boolean}){
 return <span className={`jf-empty__icon jf-empty__icon--${variant} ${compact?'jf-empty__icon--small':''}`} aria-hidden="true">{variant==='circle'&&<i/>}<Icon strokeWidth={1.8}/></span>;
}
export type EmptyStateVariant = "standard" | "compact" | "inline";
export function EmptyState({ title, description, action, icon:Icon=Inbox, variant="standard" }: { title: ReactNode; description: ReactNode; action?: ReactNode; icon?: LucideIcon; variant?: EmptyStateVariant }) {
  return <div className={`jf-empty jf-empty--${variant}`} role="status"><EmptyStateVisual icon={Icon}/><div className="jf-empty__content"><strong>{title}</strong><p>{description}</p>{action&&<div className="jf-empty__action">{action}</div>}</div></div>;
}

export function DataTable({ headers, children, label, layout='list' }: { headers: string[]; children: ReactNode; label: string;layout?:'list'|'blocks'|'board' }) {
  if(layout==='blocks')return <div className="jf-data-blocks" role="list" aria-label={label}>{Children.toArray(children).map((row,index)=>isValidElement<{children:ReactNode}>(row)?<article role="listitem" key={row.key??index}><dl>{Children.toArray(row.props.children).map((cell,column)=>isValidElement<{children:ReactNode}>(cell)?<div key={cell.key??column}><dt>{headers[column]}</dt><dd>{cell.props.children}</dd></div>:null)}</dl></article>:null)}</div>;
  return <div className="jf-table-wrap"><table className="jf-table" aria-label={label}><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export function MetricCard({ label, value, detail, state }: { label: string; value: ReactNode; detail?: string; state?: ValueState }) {
  return <article className="jf-metric" data-state={state||'ready'}><span>{label}</span><strong><DisplayValue value={value} state={state}/></strong>{detail && <small>{detail}</small>}</article>;
}

export function Panel({as:Tag="section",className="",...props}:HTMLAttributes<HTMLElement>&{as?:"section"|"article"|"aside"}) {
 return <Tag {...props} className={`jf-panel ${className}`.trim()}/>;
}

export function WorkspacePageHeader({ section, title, description, action, back, meta }: { section: string; title: string; description?: string; action?: ReactNode; back?: { href: string; label: string }; meta?: ReactNode }) {
  return <header className="jf-page-head"><div>{back && <Link className="jf-page-head__back" href={back.href}><ArrowLeft size={16}/>{back.label}</Link>}{section&&<span className="jf-page-head__section">{section}</span>}{meta && <div className="jf-page-head__meta">{meta}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="jf-page-head__actions">{action}</div>}</header>;
}

export function PanelHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="jf-panel-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</header>;
}

export function InlineNotice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "danger" | "success" }) {
  return <p className={`jf-inline-notice jf-inline-notice--${tone}`} role={tone === "danger" ? "alert" : "status"}>{children}</p>;
}
