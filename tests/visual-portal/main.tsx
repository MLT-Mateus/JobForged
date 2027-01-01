import React from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource-variable/montserrat';
import '@fontsource-variable/open-sans';
import '../../app/globals.css';
import '../../app/components/ui/ui.css';
import '../../app/components/ui/widgets.css';
import '../../app/components/personalization/company-branding.css';
import {brandingDefaults,brandingStyle} from '../../app/components/personalization/branding-model';
import {CareerPortalPreview} from '../../app/components/personalization/CareerPortalPreview';
import {usePortalTheme} from '../../app/components/personalization/usePortalTheme';
import {PublicPortalAccount} from '../../app/components/personalization/PublicPortalAccount';
import type {AppearanceLayout} from '../../app/components/personalization/personalization-types';
const params=new URLSearchParams(location.search),data=brandingDefaults(params.get('company')||'visual-company','Empresa de validação');
data.portal.layout=(params.get('layout')||'classico') as AppearanceLayout;
data.theme.defaultMode=params.get('theme')==='dark'?'dark':'light';data.theme.allowSwitch=params.get('locked')!=='true';
data.portal.navigation=[{label:'Contato',href:'#contato'},{label:'Agência',href:'https://example.com'},{label:'Suporte',href:''}];
data.portal.footer!.links=[{label:'Vagas',href:'#vagas'},{label:'Agência',href:'https://example.com'},{label:'Suporte',href:''}];
if(params.has('long')){data.portal.navigation[1].label='Conheça nossa agência e as oportunidades de crescimento profissional';data.portal.footer!.links[1].label=data.portal.navigation[1].label;data.portal.headline='Oportunidades para construir um futuro compartilhado com pessoas e ideias diversas';}
if(params.has('noheader'))data.structure.showHeader=false;
if(params.has('hidden')){data.structure.showFooter=false;data.portal.presentation={showImage:false,imageAlt:'',showPhotoNotes:false,showHighlights:false,showCulture:false,showInvitation:true,jobsLayout:'cards'}}
function Example(){const {theme,changeTheme}=usePortalTheme(data);return <div className="company-branding" data-theme={theme} style={brandingStyle(data,theme)}><CareerPortalPreview data={data} theme={theme} onThemeChange={changeTheme} account={<PublicPortalAccount slug="example" demo showDemoBadge={false} demoUnread={3} demoRole={params.get('role')||'candidate'} demoSignedIn={!params.has('guest')}/>}/></div>}
createRoot(document.getElementById('root')!).render(<Example/>);
