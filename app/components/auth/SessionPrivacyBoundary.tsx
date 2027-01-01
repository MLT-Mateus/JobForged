"use client";
import Link from 'next/link';
import type {ReactNode} from 'react';
import {ActionButton,WorkspaceState} from '../ui';
import {logoutEverywhere,refreshIdentity,useSessionLifecycle} from './session-lifecycle';
export function SessionPrivacyBoundary({children,platformAdmin=false}:{children:ReactNode;platformAdmin?:boolean}){
 const state=useSessionLifecycle(),ready=state.phase==='active';
 if(ready&&platformAdmin&&!state.identity?.platformAdmin)return <main className="jf-session-state"><WorkspaceState title="Acesso restrito" description="Esta área é exclusiva da administração JobForged."/></main>;
 return <>{state.phase==='guest'?<main className="jf-session-state"><WorkspaceState title="Sua sessão terminou" description="Entre novamente para continuar com segurança." action={<Link className="jf-action jf-action--primary" href="/login">Entrar novamente</Link>}/></main>:<>
  {!ready&&<main className="jf-session-state"><WorkspaceState title={state.phase==='pending'?'Saída global pendente':state.phase==='offline'?'Confira sua conexão':'Validando seu acesso'} description={state.phase==='pending'?'Seus dados estão ocultos. Reconecte para concluir a saída em todos os portais.':'Seus dados ficam ocultos até confirmarmos a validade da sessão.'} action={state.phase==='checking'?undefined:<ActionButton onClick={()=>void(state.phase==='pending'?logoutEverywhere():refreshIdentity())}>Tentar novamente</ActionButton>}/></main>}
  <div data-session-private hidden={!ready} inert={!ready} key={state.epoch}>{children}</div>
 </>}</>;
}

export function SessionConnectionNotice(){
 const state=useSessionLifecycle();
 if(!['offline','pending'].includes(state.phase))return null;
 return <section className="jf-widget jf-widget--outline" role="alert"><p>{state.phase==='pending'?'Saída global pendente. Reconecte para encerrar o acesso em todos os portais.':'Não foi possível validar sua sessão. Seus dados estão ocultos.'}</p><ActionButton variant="secondary" onClick={()=>void(state.phase==='pending'?logoutEverywhere():refreshIdentity())}>Tentar novamente</ActionButton></section>;
}
