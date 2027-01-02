"use client";
import {useEffect,useRef,useState} from 'react';
import {ActionButton,InlineNotice,WorkspaceState} from '../ui';
import type {MeetingTicketResponse} from './MeetingRoomClient';
import {meetingConnectionMessage,meetingMediaPolicy,type MeetingMediaState} from './meeting-media';
import {createKnockNotifier,createPermissionObserver,meetingDeviceMessage,meetingExperienceConfig,meetingInterfaceConfig} from './meeting-experience';
import {playStatusSound} from '../ui/status-sound';

type JitsiEvent={on?:boolean;role?:string;id?:string;muted?:boolean};
type JitsiInstance={addListener:(event:string,callback:(data:JitsiEvent)=>void)=>void;executeCommand:(command:string,...args:unknown[])=>void;isAudioMuted?:()=>Promise<boolean>;isVideoMuted?:()=>Promise<boolean>;dispose:()=>void;getIFrame:()=>HTMLIFrameElement};
declare global{interface Window{JitsiMeetExternalAPI?:new(host:string,options:Record<string,unknown>)=>JitsiInstance}}
const scripts=new WeakMap<Document,Promise<void>>();
function loadJitsi(doc:Document,host:string){
 const found=scripts.get(doc);if(found)return found;
 const promise=new Promise<void>((resolve,reject)=>{const script=doc.createElement('script');script.src=`https://${host}/external_api.js`;script.async=true;script.referrerPolicy='no-referrer';script.onload=()=>resolve();script.onerror=()=>{scripts.delete(doc);script.remove();reject(Error('Não foi possível carregar a sala.'))};doc.head.appendChild(script)});
 scripts.set(doc,promise);return promise;
}
/** Credentials stay in component memory. Leaving disposes tracks; it never claims global end. */
export function VideoConferenceFrame({ticket,title,brandName='JobForged',initialMedia={audioMuted:false,videoMuted:false},onLeft,onRetry}:{ticket:MeetingTicketResponse;title:string;brandName?:string;initialMedia?:MeetingMediaState;onLeft:(reason?:string)=>void;onRetry:(state?:MeetingMediaState)=>void}){
 const container=useRef<HTMLDivElement>(null),api=useRef<JitsiInstance|null>(null),initialTitle=useRef(title),initialBrand=useRef(brandName),initialPreferences=useRef(initialMedia),media=useRef(initialMedia),recoveryLock=useRef(false),[joined,setJoined]=useState(false),[error,setError]=useState(''),[deviceErrors,setDeviceErrors]=useState<Record<string,string>>({}),deviceError=Object.values(deviceErrors).join(' '),[permissionError,setPermissionError]=useState(''),[deviceRecovery,setDeviceRecovery]=useState(false),[moderator,setModerator]=useState(false);
 async function retry(){
  if(recoveryLock.current)return;recoveryLock.current=true;const instance=api.current;let state={...media.current};let timer:ReturnType<typeof setTimeout>|undefined;
  try{if(instance){const snapshot=Promise.all([instance.isAudioMuted?.(),instance.isVideoMuted?.()]).then(([audio,video])=>({audioMuted:typeof audio==='boolean'?audio:state.audioMuted,videoMuted:typeof video==='boolean'?video:state.videoMuted}));state=await Promise.race([snapshot,new Promise<MeetingMediaState>(resolve=>{timer=setTimeout(()=>resolve(state),1500)})]);if(api.current!==instance)return}onRetry(state)}catch{if(api.current===instance)onRetry(state)}finally{clearTimeout(timer);recoveryLock.current=false}
 }
 useEffect(()=>{
  const node=container.current;if(!node)return;let disposed=false,finished=false,localId:string|undefined,lastError='',confirmedModerator=false;const roles=new Map<string,string>();const doc=node.ownerDocument,view=doc.defaultView,surface=node.closest('main');
  const finish=()=>{if(disposed||finished)return;finished=true;onLeft(lastError||undefined)};
  const knock=createKnockNotifier(()=>{const until=Date.now()+30000;playStatusSound('warning',()=>!disposed&&confirmedModerator&&Date.now()<until)});
  const permissions=createPermissionObserver(message=>{if(!disposed){setPermissionError(message);if(message)setDeviceRecovery(true)}});
  const resize=()=>{surface?.style.setProperty('--jf-call-height',`${view?.visualViewport?.height??view?.innerHeight??600}px`);surface?.style.setProperty('--jf-call-top',`${view?.visualViewport?.offsetTop??0}px`)};resize();view?.visualViewport?.addEventListener('resize',resize);view?.visualViewport?.addEventListener('scroll',resize);view?.addEventListener('resize',resize);
  void loadJitsi(doc,ticket.host).then(()=>{
   if(disposed||!view?.JitsiMeetExternalAPI)return;
   const instance=new view.JitsiMeetExternalAPI(ticket.host,{roomName:ticket.room,jwt:ticket.jwt,parentNode:node,width:'100%',height:'100%',userInfo:{displayName:ticket.name},lang:'pt-BR',
    configOverwrite:{...meetingMediaPolicy,...meetingExperienceConfig,startWithAudioMuted:initialPreferences.current.audioMuted,startWithVideoMuted:initialPreferences.current.videoMuted,subject:initialTitle.current,hideConferenceSubject:false},
    interfaceConfigOverwrite:{...meetingInterfaceConfig,APP_NAME:initialBrand.current,NATIVE_APP_NAME:initialBrand.current}});
   api.current=instance;const frame=instance.getIFrame();frame.title='Videochamada: '+initialTitle.current;frame.referrerPolicy='no-referrer';frame.allow=`camera https://${ticket.host}; microphone https://${ticket.host}; display-capture https://${ticket.host}; autoplay https://${ticket.host}; fullscreen https://${ticket.host}; clipboard-write https://${ticket.host}`;
   instance.addListener('videoConferenceJoined',data=>{localId=data.id;lastError='';if(!disposed){confirmedModerator=!!ticket.moderator&&roles.get(localId??'')==='moderator';setModerator(confirmedModerator);setJoined(true);setError('')}});
   instance.addListener('participantRoleChanged',data=>{if(data.id&&data.role)roles.set(data.id,data.role);if(!disposed&&ticket.moderator&&localId&&data.id===localId){confirmedModerator=data.role==='moderator';setModerator(confirmedModerator)}});
   instance.addListener('videoConferenceLeft',finish);
   instance.addListener('readyToClose',finish);
   instance.addListener('knockingParticipant',data=>{if(ticket.moderator&&confirmedModerator)knock(data)});
   instance.addListener('cameraError',data=>{if(!disposed){setDeviceErrors(previous=>({...previous,camera:meetingDeviceMessage('camera',data)}));setDeviceRecovery(true)}});
   instance.addListener('micError',data=>{if(!disposed){setDeviceErrors(previous=>({...previous,microphone:meetingDeviceMessage('microphone',data)}));setDeviceRecovery(true)}});
   instance.addListener('devicePermissionsChanged',permissions);
   instance.addListener('audioMuteStatusChanged',data=>{if(typeof data.muted==='boolean')media.current={...media.current,audioMuted:data.muted}});
   instance.addListener('videoMuteStatusChanged',data=>{if(typeof data.muted==='boolean')media.current={...media.current,videoMuted:data.muted}});
   instance.addListener('errorOccurred',event=>{lastError=meetingConnectionMessage(event);if(!disposed)setError(lastError)});
  }).catch(()=>{if(!disposed)setError('Não foi possível carregar a sala. Confira sua conexão e tente novamente.')});
  return()=>{disposed=true;api.current?.dispose();api.current=null;view?.visualViewport?.removeEventListener('resize',resize);view?.visualViewport?.removeEventListener('scroll',resize);view?.removeEventListener('resize',resize);surface?.style.removeProperty('--jf-call-height');surface?.style.removeProperty('--jf-call-top')};
 },[ticket,onLeft]);
 return <section className="jf-meeting-call" aria-label="Sala de videochamada">
  {!joined&&!error&&<div className="jf-meeting-call__preparing"><WorkspaceState title="Preparando sua entrada..." description="Permita câmera e microfone na sala. Seus dispositivos podem ser ajustados nos controles da chamada."/></div>}
  {(error||permissionError||deviceError||deviceRecovery)&&<div className="jf-meeting-call__device">
   {error&&<InlineNotice tone="danger">{error}</InlineNotice>}
   {(permissionError||deviceError||deviceRecovery)&&<InlineNotice>{permissionError||deviceError||'Permissões atualizadas. Se a câmera ou o microfone não retomarem, reconecte os dispositivos. Convidados precisarão de nova aprovação.'}</InlineNotice>}
   <div className="jf-meeting-call__device-actions"><ActionButton variant="secondary" onClick={()=>void retry()}>{error?'Reconectar':'Reconectar dispositivos'}</ActionButton>{error?<ActionButton variant="quiet" onClick={()=>{api.current?.dispose();api.current=null;onLeft()}}>Voltar à entrada</ActionButton>:<ActionButton variant="quiet" onClick={()=>{setDeviceErrors({});setPermissionError('');setDeviceRecovery(false)}}>Entendi</ActionButton>}</div>
  </div>}
  <div ref={container} className="jf-meeting-call__frame"/>
  <span className="jf-sr-only" role="status">{joined?(moderator?'Moderação confirmada. ':'')+'Use os controles da reunião para sair. Sair não encerra para todos.':''}</span>
 </section>;
}
