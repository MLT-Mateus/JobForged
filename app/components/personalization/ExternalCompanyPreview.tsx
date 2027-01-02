"use client";
import {useEffect,useState} from 'react';
import {AdminShell} from '../admin/AdminModuleClient';
import {useCompanyAuthSession} from '../auth/auth-service';
import {ActionButton,WorkspacePageHeader,WorkspaceState} from '../ui';
import {AppearancePreviewPanel} from './AppearancePreviewPanel';
import {customizationService} from './personalization-service';
import {portalService} from './portal-service';
import type {Customization} from './personalization-types';
/** Authenticated saved draft; the preview renderer never publishes or submits. */
export function ExternalCompanyPreview(){
 const auth=useCompanyAuthSession(),[draft,setDraft]=useState<Customization|null>(null),[slug,setSlug]=useState(''),[error,setError]=useState(false),[revision,setRevision]=useState(0),[device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[theme,setTheme]=useState<'light'|'dark'>('light');
 useEffect(()=>{if(!auth.company?.id)return;const companyId=auth.company.id;let active=true;void Promise.all([customizationService.load(),portalService.load()]).then(([value,portal])=>{if(!active)return;if(value.draft.organizationId!==companyId||portal.companyId!==companyId)throw Error('Contexto alterado');setDraft(value.draft);setSlug(portal.slug);setError(false);setTheme(value.draft.theme.defaultMode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):value.draft.theme.defaultMode)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[auth.company?.id,revision]);
 if(auth.checking)return <WorkspaceState title="Validando acesso..."/>;
 if(!auth.company||!auth.authenticated||auth.platformAdmin)return <WorkspaceState kind="forbidden" title="Entre com sua conta empresarial para abrir a prévia"/>;
 const name=auth.fullName||auth.email||'Conta';
 return <AdminShell module="personalizacao" context={{organization:{id:auth.company.id,name:auth.company.name,shortName:auth.company.name,logo:'/brand/jobforged-symbol.svg'},user:{name,role:auth.role||'',initials:name.slice(0,2)}}}>
  <WorkspacePageHeader section="Painel / Personalização / Prévia" title="Prévia privada" description="Rascunho salvo. Esta visualização não publica alterações nem envia candidaturas." back={{href:'/app/personalizacao',label:'Voltar ao editor'}}/>
  {error?<WorkspaceState kind="error" title="Não foi possível carregar a prévia" description="Seu rascunho permanece salvo. Tente novamente ou volte ao editor." action={<ActionButton onClick={()=>setRevision(value=>value+1)}>Tentar novamente</ActionButton>}/>:draft?.organizationId===auth.company.id?<AppearancePreviewPanel data={draft} slug={slug||undefined} theme={theme} onThemeChange={setTheme} device={device} onDeviceChange={setDevice}/>:<WorkspaceState title="Carregando rascunho salvo..."/>}
 </AdminShell>;
}
