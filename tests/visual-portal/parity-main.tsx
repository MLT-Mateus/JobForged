import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import '@fontsource-variable/montserrat';import '@fontsource-variable/open-sans';
import '../../app/globals.css';import '../../app/components/ui/ui.css';import '../../app/components/ui/widgets.css';
import {brandingDefaults,brandingScrollbarStyle} from '../../app/components/personalization/branding-model';
import {careerDefaults} from '../../app/components/personalization/career-defaults';
import {PreviewContent} from '../../app/components/personalization/AppearancePreview';
import {AppearancePreviewPanel} from '../../app/components/personalization/AppearancePreviewPanel';
import {PublicCompanyPortal} from '../../app/components/personalization/PublicCompanyPortal';
import {ViewportPreview,ActionButton,TextField,WidgetDialog} from '../../app/components/ui';
import {announcePortalPublication} from '../../app/components/personalization/portal-sync';
import type {AppearanceLayout,PreviewSurface} from '../../app/components/personalization/personalization-types';
const params=new URLSearchParams(location.search),initial=brandingDefaults('public:exemplo','Empresa Exemplo');initial.revision=1;
initial.portal.layout=(params.get('layout')||'classico') as AppearanceLayout;
initial.theme.defaultMode=params.get('theme')==='dark'?'dark':'light';
initial.banners[0]={...initial.banners[0],image:careerDefaults.cultureBanner,buttonText:'Nossa cultura',link:'#cultura'};
initial.banners.push({...initial.banners[0],id:'second',order:1,buttonText:'Conheça as vagas',link:'#vagas'});
function Fixture(){
 const [data,setData]=useState(initial),[theme,setTheme]=useState<'light'|'dark'>(params.get('theme')==='dark'?'dark':'light'),[surface,setSurface]=useState<PreviewSurface>('portal'),[device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('mobile');
 const [dialogOpen,setDialogOpen]=useState(true);
 const width=Number(params.get('width'))||390;
 if(params.has('dialog'))return <WidgetDialog open={dialogOpen} onClose={()=>setDialogOpen(false)} kind={params.get('dialog') as 'modal'|'drawer'|'sheet'} title="Formulário de exemplo" description="Demonstração de campos e ações em uma área visível reduzida." footer={<><ActionButton variant="secondary" onClick={()=>setDialogOpen(false)}>Cancelar exemplo</ActionButton><ActionButton onClick={()=>setDialogOpen(false)}>Concluir exemplo</ActionButton></>}><div className="jf-workspace-stack">{['Primeiro campo','Segundo campo','Último campo'].map(label=><TextField key={label} label={label} helpText="Campo demonstrativo para conferir foco e rolagem."/>)}</div></WidgetDialog>;
 if(params.get('mode')==='public')return <PublicCompanyPortal data={initial} slug="exemplo"/>;
 return <><section aria-label="Editor isolado"><TextField label="Título da página" value={data.portal.headline} onChange={e=>setData(d=>({...d,portal:{...d.portal,headline:e.target.value}}))}/><ActionButton onClick={async()=>{await fetch('/api/fixture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({configuration:{...data,revision:data.revision+1}})});announcePortalPublication('exemplo')}}>Publicar exemplo</ActionButton></section>{params.has('panel')?<AppearancePreviewPanel slug="exemplo" data={data} theme={theme} onThemeChange={setTheme} device={device} onDeviceChange={setDevice}/>:<ViewportPreview width={width} height={844} theme={theme} scrollbarStyle={brandingScrollbarStyle(data,theme)}><PreviewContent slug="exemplo" surface={surface} onSurfaceChange={setSurface} data={data} theme={theme} onThemeChange={setTheme}/></ViewportPreview>}</>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
