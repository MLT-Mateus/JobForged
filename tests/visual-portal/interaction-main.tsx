import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import '@fontsource-variable/montserrat';import '@fontsource-variable/open-sans';
import '../../app/globals.css';import '../../app/components/ui/ui.css';import '../../app/components/ui/widgets.css';
import {brandingDefaults,brandingStyle,brandingIssue,brandContent} from '../../app/components/personalization/branding-model';
import {CareerPortalPreview} from '../../app/components/personalization/CareerPortalPreview';
import {MenuDestinationField} from '../../app/components/personalization/MenuDestinationField';
import {menuSections} from '../../app/components/personalization/menu-destination';
import {portalActions} from '../../app/components/personalization/portal-actions';
import {careerDefaults} from '../../app/components/personalization/career-defaults';
import {ActionButton} from '../../app/components/ui';
import type {AppearanceLayout} from '../../app/components/personalization/personalization-types';
const params=new URLSearchParams(location.search),initial=brandingDefaults('interaction-fixture','Empresa de exemplo');
initial.portal.layout=(params.get('layout')||'classico') as AppearanceLayout;
initial.banners[0]={...initial.banners[0],buttonText:'Conhecer a cultura da empresa',link:'#cultura'};
initial.banners.push({...initial.banners[0],id:'second',image:careerDefaults.cultureBanner,order:1,buttonText:'Conhecer oportunidades e descobrir novos caminhos profissionais com a empresa',link:'https://example.com/opportunities'});
function Fixture(){const [data,setData]=useState(initial),[theme,setTheme]=useState<'light'|'dark'>(params.get('theme')==='dark'?'dark':'light'),[saved,setSaved]=useState(false);return <div><section className="jf-workspace-stack" aria-label="Editor sintético"><MenuDestinationField optional emptyLabel="Ocultar botão" name="portal.actions.primary" label="botão principal" value={portalActions(data).primary} sections={menuSections(data)} onChange={primary=>{setSaved(false);setData(d=>({...d,portal:{...d.portal,actions:{...portalActions(d),primary}}}))}}/><MenuDestinationField optional name="banners.0.link" label="banner 1" value={data.banners[0].link} sections={menuSections(data)} onChange={link=>{setSaved(false);setData(d=>({...d,banners:d.banners.map((b,i)=>i?b:{...b,link})}))}}/><ActionButton onClick={()=>setSaved(!brandingIssue(brandContent(data)))}>Salvar exemplo</ActionButton><output data-testid="saved">{saved?'Salvo':'Pendente'}</output></section><div className="company-branding" style={brandingStyle(data,theme)}><CareerPortalPreview data={data} theme={theme} onThemeChange={setTheme}/></div></div>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
