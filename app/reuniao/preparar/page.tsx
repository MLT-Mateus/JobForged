"use client";
import {useEffect,useState} from 'react';
import {ActionButton,WorkspaceState} from '@/app/components/ui';
import {isMeetingRoom} from '@/app/components/meetings/meeting-model';
export default function PreparingMeeting(){
 const [error,setError]=useState('');
 useEffect(()=>{
  const id=location.hash.slice(1);if(!/^[a-f0-9-]{36}$/.test(id)||typeof BroadcastChannel==='undefined'){const invalid=setTimeout(()=>setError('Volte à página original e use Abrir reunião.'),0);return()=>clearTimeout(invalid)}
  const channel=new BroadcastChannel('jf-meeting-launch:'+id),timer=setTimeout(()=>setError('A confirmação está demorando. Acompanhe o resultado na página original e use Abrir reunião.'),30000);
  channel.onmessage=event=>{if(event.data?.failed){setError('A operação não foi confirmada. Volte à página original para revisar e tentar novamente.');clearTimeout(timer)}else if(isMeetingRoom(event.data?.room)){channel.postMessage({received:true});location.replace('/api/meetings/launch?room='+event.data.room+'&join=1')}};
  channel.postMessage({ready:true});return()=>{clearTimeout(timer);channel.close()};
 },[]);
 return <main className="jf-meeting-entry"><WorkspaceState kind={error?'error':'loading'} title={error?'Confira a página original':'Preparando sua reunião...'} description={error||'A criação continua na página original. Esta aba abrirá a sala quando a operação for confirmada.'} action={error?<ActionButton onClick={()=>window.close()}>Fechar esta aba</ActionButton>:undefined}/></main>;
}
