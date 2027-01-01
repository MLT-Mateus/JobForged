"use client";
import {useCallback,useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {useDocumentScope} from './DocumentScope';
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react';
import {publicNavigationHref} from './public-navigation';
import {ActionButton,Panel} from './AdminPrimitives';
import {ProportionalImage,type PhotoMasks} from './ProportionalImage';
import './communications.css';
export type BannerSlide={id:string;title:string;description:string;image:string;mobileImage?:string;link?:string;actionLabel?:string;duration_seconds?:number;masks?:PhotoMasks};
export function CommunicationBanner({items,view="responsive",label="Comunicados JobForged",format="platform",density="standard"}:{density?:"standard"|"compact";format?:"platform"|"company";label?:string;items:BannerSlide[];view?:"responsive"|"desktop"|"mobile"}){
 const scoped=useDocumentScope();
 const subscribeMotion=useCallback((update:()=>void)=>{const query=(scoped?.defaultView||window).matchMedia('(prefers-reduced-motion: reduce)');query.addEventListener('change',update);return()=>query.removeEventListener('change',update)},[scoped]);
 const subscribePageReady=useCallback((update:()=>void)=>{const view=scoped?.defaultView||window;view.addEventListener('jobforged-page-ready',update);view.addEventListener('load',update);return()=>{view.removeEventListener('jobforged-page-ready',update);view.removeEventListener('load',update)}},[scoped]);
 const [selected,setSelected]=useState(0),[loaded,setLoaded]=useState<string[]>([]),[available,setAvailable]=useState(false);
 const [paused,setPaused]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
 const reduced=useSyncExternalStore(subscribeMotion,()=>(scoped?.defaultView||window).matchMedia('(prefers-reduced-motion: reduce)').matches,()=>true);
 const pageReady=useSyncExternalStore(subscribePageReady,()=>{const doc=scoped||document;return doc.readyState==='complete'&&doc.documentElement.dataset.pageReady==='true'},()=>false);
 const root=useRef<HTMLElement>(null),count=items.length,index=count?selected%count:0,item=items[index];
 const imageReady=loaded.includes(`${item?.id}:${item?.image}`);
 const seconds=item?.duration_seconds,duration=typeof seconds==='number'&&Number.isInteger(seconds)&&seconds>=5&&seconds<=120?seconds:8;
 useEffect(()=>{
  const element=root.current;if(!element||count<2)return;
  let visible=false;
  const doc=element.ownerDocument,update=()=>setAvailable(visible&&!doc.hidden);
  const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true;update()});
  observer.observe(element);doc.addEventListener('visibilitychange',update);
  return()=>{observer.disconnect();doc.removeEventListener('visibilitychange',update);};
 },[count]);
 useEffect(()=>{
  let active=true;const images=Array.from(root.current?.querySelectorAll<HTMLImageElement>('.jf-communication-banner__slide:not([hidden]) img')||[]),key=`${item?.id}:${item?.image}`;
  void Promise.all(images.map(image=>image.decode().catch(()=>{}))).then(()=>{if(active&&images.some(image=>image.complete&&image.naturalWidth>0))setLoaded(value=>value.includes(key)?value:[...value,key])});
  return()=>{active=false};
 },[item?.id,item?.image,item?.mobileImage,view]);
 useEffect(()=>{
  if(count<2||!available||!pageReady||!imageReady||paused||hovered||focused||reduced)return;
  const timer=window.setTimeout(()=>setSelected(value=>(value+1)%count),duration*1000);
  return()=>window.clearTimeout(timer);
 },[count,item?.id,selected,duration,available,pageReady,imageReady,item?.image,paused,hovered,focused,reduced]);
 if(!item)return null;
 const activeHref=item.link&&publicNavigationHref(item.link,format==='company');
 const renderImage=(slide:BannerSlide)=><ProportionalImage src={view==='mobile'?(slide.mobileImage||slide.image):slide.image} compactSrc={view==='responsive'?slide.mobileImage:undefined} masks={view==='mobile'&&slide.mobileImage?undefined:slide.masks} alt={slide.title} loading={slide.id===items[0]?.id?'eager':'lazy'} onLoad={()=>setLoaded(value=>value.includes(`${slide.id}:${slide.image}`)?value:[...value,`${slide.id}:${slide.image}`])}/>;
 return <Panel className="jf-communication-banner" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setFocused(false)}} data-density={density} style={format==="company"?{"--jf-banner-ratio":"1600 / 540"} as CSSProperties:undefined} data-preview-view={view} aria-label={label} aria-roledescription="carrossel">
 <div ref={element=>{root.current=element}} className="jf-communication-banner__image">{items.map((slide,i)=>{const href=slide.link&&publicNavigationHref(slide.link,format==='company'),external=href?.startsWith('https://');return <div key={slide.id} hidden={i!==index} className="jf-communication-banner__slide">{href?<a href={href} target={external?'_blank':undefined} rel={external?'noopener noreferrer':undefined} aria-label={slide.actionLabel||slide.title} tabIndex={slide.actionLabel?-1:undefined} aria-hidden={slide.actionLabel?true:undefined}>{renderImage(slide)}</a>:renderImage(slide)}</div>})}</div>
 {(count>1||activeHref&&item.actionLabel)&&<div className="jf-communication-banner__controls">{count>1&&<nav className="jf-communication-banner__navigation" aria-label="Navegar pelos banners"><ActionButton type="button" variant="secondary" aria-label="Banner anterior" onClick={()=>setSelected((index-1+count)%count)}><ChevronLeft aria-hidden="true"/></ActionButton>{!reduced&&<ActionButton type="button" variant="secondary" aria-label={paused?'Retomar banners':'Pausar banners'} aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?<Play size={16}/>:<Pause size={16}/>}</ActionButton>}<ActionButton type="button" variant="secondary" aria-label="Próximo banner" onClick={()=>setSelected((index+1)%count)}><ChevronRight aria-hidden="true"/></ActionButton></nav>}{activeHref&&item.actionLabel&&<a className="jf-action jf-action--primary jf-communication-banner__cta" href={activeHref} target={activeHref.startsWith('https://')?'_blank':undefined} rel={activeHref.startsWith('https://')?'noopener noreferrer':undefined}>{item.actionLabel}</a>}</div>}
 </Panel>;
}
