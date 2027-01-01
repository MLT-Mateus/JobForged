"use client";
import {useEffect,useRef,useState} from 'react';
import {ActionButton,InlineNotice,WorkspaceState} from '../ui';
import type {MeetingTicketResponse} from './MeetingRoomClient';
import {meetingConnectionMessage,meetingMediaPolicy} from './meeting-media';

type JitsiEvent={on?:boolean;role?:string;id?:string};
type JitsiInstance={addListener:(event:string,callback:(data:JitsiEvent)=>void)=>void;executeCommand:(command:string,...args:unknown[])=>void;dispose:()=>void;getIFrame:()=>HTMLIFrameElement};
declare global{interface Window{JitsiMeetExternalAPI?:new(host:string,options:Record<string,unknown>)=>JitsiInstance}}
const scripts=new WeakMap<Document,Promise<void>>();
function loadJitsi(doc:Document,host:string){
 const found=scripts.get(doc);if(found)return found;
 const promise=new Promise<void>((resolve,reject)=>{const script=doc.createElement('script');script.src=`https://${host}/external_api.js`;script.async=true;script.referrerPolicy='no-referrer';script.onload=()=>resolve();script.onerror=()=>{scripts.delete(doc);script.remove();reject(Error('Não foi possível carregar a sala.'))};doc.head.appendChild(script)});
 scripts.set(doc,promise);return promise;
}
/** Credentials stay in component memory. Leaving disposes tracks; it never claims global end. */
export function VideoConferenceFrame({ticket,title,onLeft,onRetry}:{ticket:MeetingTicketResponse;title:string;onLeft:(reason?:string)=>void;onRetry:()=>void}){
 const container=useRef<HTMLDivElement>(null),api=useRef<JitsiInstance|null>(null),[joined,setJoined]=useState(false),[error,setError]=useState(''),[moderator,setModerator]=useState(false);
 useEffect(()=>{
  const node=container.current;if(!node)return;let disposed=false,localId:string|undefined,lastError='';const doc=node.ownerDocument,view=doc.defaultView;
  const resize=()=>node.style.setProperty('--jf-call-viewport',`${view?.visualViewport?.height??view?.innerHeight??600}px`);resize();view?.visualViewport?.addEventListener('resize',resize);view?.addEventListener('resize',resize);
  void loadJitsi(doc,ticket.host).then(()=>{
   if(disposed||!view?.JitsiMeetExternalAPI)return;
   const instance=new view.JitsiMeetExternalAPI(ticket.host,{roomName:ticket.room,jwt:ticket.jwt,parentNode:node,width:'100%',height:'100%',userInfo:{displayName:ticket.name},lang:'pt-BR',
    configOverwrite:{...meetingMediaPolicy,prejoinConfig:{enabled:true,showAudioTest:false},p2p:{enabled:false},disableDeepLinking:true,disableInviteFunctions:true,disableThirdPartyRequests:true,subject:title,enableWelcomePage:false,hideConferenceSubject:false,toolbarButtons:['microphone','camera','desktop','chat','participants-pane','tileview','settings','hangup']},
    interfaceConfigOverwrite:{APP_NAME:'JobForged',SHOW_JITSI_WATERMARK:false,SHOW_BRAND_WATERMARK:false,MOBILE_APP_PROMO:false}});
   api.current=instance;const frame=instance.getIFrame();frame.title='Videochamada: '+title;frame.referrerPolicy='no-referrer';
   instance.addListener('videoConferenceJoined',data=>{localId=data.id;lastError='';if(!disposed){setJoined(true);setError('')}});
   instance.addListener('participantRoleChanged',data=>{if(!disposed&&ticket.moderator&&localId&&data.id===localId)setModerator(data.role==='moderator')});
   instance.addListener('videoConferenceLeft',()=>{if(!disposed)onLeft(lastError||undefined)});
   instance.addListener('readyToClose',()=>{if(!disposed)onLeft(lastError||undefined)});
   instance.addListener('errorOccurred',event=>{lastError=meetingConnectionMessage(event);if(!disposed)setError(lastError)});
  }).catch(()=>{if(!disposed)setError('Não foi possível carregar a sala. Confira sua conexão e tente novamente.')});
  return()=>{disposed=true;api.current?.dispose();api.current=null;view?.visualViewport?.removeEventListener('resize',resize);view?.removeEventListener('resize',resize)};
 },[ticket,title,onLeft]);
 return <section className="jf-meeting-call" aria-label="Sala de videochamada">
  {!joined&&!error&&<WorkspaceState title="Preparando sua entrada..." description="Permita o acesso à câmera e ao microfone no navegador. Você poderá revisá-los antes de entrar."/>}
  {error&&<InlineNotice tone="danger">{error}</InlineNotice>}
  <div ref={container} className="jf-meeting-call__frame"/>
  <div className="jf-meeting-call__bar"><p>{ticket.moderator?'Organizador autorizado':'Participante'}{moderator?' · Moderação confirmada na sala':''}. Sair desta tela não encerra a reunião para todos.</p><div className="jf-form-actions__buttons">{error&&<ActionButton variant="secondary" onClick={onRetry}>Reconectar</ActionButton>}<ActionButton variant="secondary" onClick={()=>{api.current?.dispose();api.current=null;onLeft()}}>Sair da chamada</ActionButton></div></div>
 </section>;
}
