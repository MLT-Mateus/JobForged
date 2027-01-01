"use client";
import {useState,type ReactNode} from 'react';
import {Monitor,Tablet,Smartphone} from 'lucide-react';
import {ActionButton,SelectField,ViewportPreview} from '../ui';
import {brandingScrollbarStyle} from './branding-model';
import {PreviewContent} from './AppearancePreview';
import type {Customization,PreviewSurface} from './personalization-types';
import './personalization.css';
const devices=[{id:'desktop',label:'Desktop',width:1200,height:800,icon:Monitor},{id:'tablet',label:'Tablet',width:820,height:1024,icon:Tablet},{id:'mobile',label:'Celular',width:390,height:844,icon:Smartphone}];
const surfaces:[PreviewSurface,string][]=[['portal','Página da empresa'],['vaga','Detalhe da vaga']];
export function AppearancePreviewPanel({data,theme,onThemeChange,device,onDeviceChange,actions,slug}:{slug?:string;actions?:ReactNode;device:"desktop"|"tablet"|"mobile";onDeviceChange:(device:"desktop"|"tablet"|"mobile")=>void;data:Customization;theme:'light'|'dark';onThemeChange:(theme:'light'|'dark')=>void}){
 const [preview,setPreview]=useState<PreviewSurface>('portal');
 return <aside className="appearance-preview-panel"><header><div><b>Prévia do candidato</b><span>Mesmos componentes do portal publicado</span></div></header><div className="appearance-preview-controls"><div role="group" aria-label="Dispositivo da prévia">{devices.map(({id,label,icon:Icon})=><ActionButton variant="quiet" aria-pressed={device===id} onClick={()=>onDeviceChange(id as "desktop"|"tablet"|"mobile")} key={id} aria-label={`Visualizar em ${label}`}><Icon/>{label}</ActionButton>)}</div><SelectField className="jf-field--compact-label" label="Página da prévia" value={preview} onValueChange={value=>setPreview(value as PreviewSurface)} options={surfaces.map(([value,label])=>({value,label}))}/></div><ViewportPreview scrollbarStyle={brandingScrollbarStyle(data,theme)} width={devices.find(item=>item.id===device)?.width??1200} height={devices.find(item=>item.id===device)?.height??800} theme={theme}><PreviewContent key={slug||'example'} surface={preview} onSurfaceChange={setPreview} slug={slug} data={data} theme={theme} onThemeChange={onThemeChange}/></ViewportPreview><p className="jf-field__help">Conteúdo em edição. As vagas são as publicadas; sem vagas, o detalhe usa um exemplo. O acesso e as candidaturas são demonstrativos.</p>{actions}</aside>;
}
