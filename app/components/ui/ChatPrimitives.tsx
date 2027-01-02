"use client";
import {forwardRef,useCallback,useImperativeHandle,useLayoutEffect,useRef,type ReactNode,type TextareaHTMLAttributes} from 'react';
import {BrandAsset} from '../BrandAsset';
import {InlineBrandLoader} from '../InlineBrandLoader';
import {fieldPlaceholder} from './field-copy';
export function ChatBubble({role,children}:{role:'assistant'|'user';children:ReactNode}){return <article className={'jf-chat-message is-'+role}>{role==='assistant'&&<span className="jf-chat-avatar"><BrandAsset src="/brand/jobforged-symbol.svg" width={30} height={30} alt=""/></span>}<div className="jf-chat-bubble"><span className="jf-chat-author">{role==='assistant'?'JobForged':'Você'}</span>{children}</div></article>}
export function ChatProcessing({label='Preparando sua resposta'}:{label?:string}){return <div className="jf-chat-processing" role="status"><InlineBrandLoader originalColors/><span>{label}<span className="jf-chat-dots" aria-hidden="true">...</span></span></div>}
export function ChatComposer({children}:{children:ReactNode}){return <div className="jf-chat-composer" onPointerDown={event=>{
 if(event.defaultPrevented||event.button!==0||(event.target as Element).closest('button,a,input,textarea,select,label,[contenteditable],[role="button"]'))return;
 const field=event.currentTarget.querySelector<HTMLTextAreaElement>('textarea:not(:disabled)');
 if(field){event.preventDefault();field.focus({preventScroll:true})}
 }}>{children}</div>}

/** Grow with the draft, then scroll inside the field at the shared viewport limit. */
export const ChatInput=forwardRef<HTMLTextAreaElement,TextareaHTMLAttributes<HTMLTextAreaElement>>(function ChatInput({value,rows=2,className='',...props},forwardedRef){
 const ref=useRef<HTMLTextAreaElement>(null),measured=useRef('');
 const fit=useCallback(()=>{
  const node=ref.current,view=node?.ownerDocument.defaultView;if(!node||!view||!node.clientWidth)return;
  const style=view.getComputedStyle(node),signature=[node.value,node.clientWidth,style.maxHeight,style.minHeight,style.font,style.lineHeight].join('\0');
  if(measured.current===signature)return;measured.current=signature;
  const scroll=node.scrollTop,atEnd=node.ownerDocument.activeElement===node&&node.selectionStart===node.selectionEnd&&node.selectionEnd===node.value.length;
  node.style.height='auto';node.style.height=`${node.scrollHeight}px`;node.scrollTop=atEnd?node.scrollHeight:scroll;
 },[]);
 useImperativeHandle(forwardedRef,()=>ref.current!,[]);
 useLayoutEffect(fit,[fit,value]);
 useLayoutEffect(()=>{
  const node=ref.current,view=node?.ownerDocument.defaultView;if(!node||!view)return;
  let active=true;const observer=new ResizeObserver(fit);observer.observe(node);view.addEventListener('resize',fit);view.visualViewport?.addEventListener('resize',fit);
  void node.ownerDocument.fonts.ready.then(()=>{if(active){measured.current='';fit()}});
  return()=>{active=false;observer.disconnect();view.removeEventListener('resize',fit);view.visualViewport?.removeEventListener('resize',fit)};
 },[fit]);
 return <textarea {...props} ref={ref} className={`jf-chat-input ${className}`} value={value} rows={rows} placeholder={fieldPlaceholder({label:'Mensagem',placeholder:props.placeholder,multiline:true,disabled:props.disabled,readOnly:props.readOnly})} onInput={e=>{fit();props.onInput?.(e)}}/>;
});
