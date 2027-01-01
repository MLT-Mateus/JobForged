"use client";
import {logoutEverywhere} from "../auth/session-lifecycle";
import {useState} from 'react';
import {LogOut} from 'lucide-react';
import {ActionButton,AppToast} from '../ui';
export function BackofficeLogout(){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function logout(){setBusy(true);setError('');try{
  const result=await logoutEverywhere();
  if(result.ok){window.location.replace('/login');return}
  throw Error();
 }catch{setError('Não foi possível encerrar a sessão. Confira sua conexão e tente novamente.');setBusy(false)}}
 return <><ActionButton variant="danger" className="jf-action--compact-mobile" aria-label={busy?'Saindo...':'Sair da conta'} title="Sair da conta" disabled={busy} onClick={()=>void logout()}><LogOut size={16}/><span>{busy?'Saindo...':'Sair da conta'}</span></ActionButton>{error&&<AppToast notice={{kind:'danger',title:'Sessão não encerrada',text:error}} onClose={()=>setError('')}/>}</>;
}
