"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {ActionButton,InlineNotice,Panel,StatusBadge,TextField,ThemeSelector,WorkspaceState} from '../ui';
import {useCompanyAuthSession} from '../auth/auth-service';
import {CandidateBrand,CandidateIdentity,useCandidateBrand} from '../personalization/CandidateBrand';
import {brandingDefaults} from '../personalization/branding-model';
import {PublicPortalAccount} from '../personalization/PublicPortalAccount';
import type {Customization} from '../personalization/personalization-types';
import {VideoConferenceFrame} from './VideoConferenceFrame';
import {meetingLabels,meetingIsFinal,meetingPath,type PublicMeeting} from './meeting-model';
import './meetings.css';
import type {MeetingMediaState} from './meeting-media';
export type MeetingTicketResponse={host:string;room:string;jwt:string;name:string;moderator:boolean;expiresAt:number};
type MeetingDetails=PublicMeeting&{slug?:string;configuration:Customization|null};
export default function MeetingRoomClient({room,initialLogin=false,autoJoin=false}:{room:string;initialLogin?:boolean;autoJoin?:boolean}){
 const [details,setDetails]=useState<MeetingDetails|null>(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
 useEffect(()=>{
  let active=true,request:AbortController|null=null;
  const load=async()=>{request?.abort();request=new AbortController();try{const r=await fetch('/api/meetings/room?room='+room,{cache:'no-store',headers:{'x-jf-session-mode':'passive'},signal:request.signal});const data=await r.json() as MeetingDetails&{message?:string};if(!r.ok)throw Error(data.message||'Reunião indisponível.');if(active){setDetails(data);setError('')}}catch(e){if(active&&!request.signal.aborted)setError((e as Error).message)}};
  void load();const update=()=>{if(document.visibilityState==='visible')void load()};const timer=setInterval(update,15000);window.addEventListener('jobforged-profile-updated',update);window.addEventListener('focus',update);
  return()=>{active=false;request?.abort();clearInterval(timer);window.removeEventListener('jobforged-profile-updated',update);window.removeEventListener('focus',update)};
 },[room,reload]);
 if(!details)return <main className="jf-meeting-entry"><WorkspaceState kind={error?'error':'loading'} title={error||'Conferindo videochamada...'} action={error?<ActionButton onClick={()=>setReload(x=>x+1)}>Tentar novamente</ActionButton>:undefined}/></main>;
 const branding=details.configuration??brandingDefaults('meeting:'+details.companyId,details.companyName);
 return <CandidateBrand data={branding} home={details.slug?'/'+details.slug:'/'} slug={details.slug}><MeetingRoom details={details} error={error} initialLogin={initialLogin} autoJoin={autoJoin} onRefresh={()=>setReload(x=>x+1)}/></CandidateBrand>;
}
function MeetingRoom({details,error,onRefresh,initialLogin,autoJoin}:{details:MeetingDetails;error:string;onRefresh:()=>void;initialLogin:boolean;autoJoin:boolean}){
 const auth=useCompanyAuthSession(),brand=useCandidateBrand(),[name,setName]=useState(''),[initialMedia,setInitialMedia]=useState<MeetingMediaState>({audioMuted:false,videoMuted:false}),[ticket,setTicket]=useState<MeetingTicketResponse|null>(null),[busy,setBusy]=useState(false),[joinError,setJoinError]=useState(''),[left,setLeft]=useState(false),[accountRequest,setAccountRequest]=useState(0);
 const pending=useRef(false),attempted=useRef(false),controller=useRef<AbortController|null>(null);
 const leave=useCallback((reason?:string)=>{setTicket(null);setLeft(true);setJoinError(reason??'')},[]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{const previous=document.title;document.title=details.name+' | '+details.companyName;return()=>{document.title=previous}},[details.name,details.companyName]);
 const closed=meetingIsFinal(details);
 const join=useCallback(async(media?:MeetingMediaState)=>{
  if(pending.current)return;pending.current=true;setInitialMedia(media??{audioMuted:false,videoMuted:false});setBusy(true);setJoinError('');setTicket(null);controller.current?.abort();const request=new AbortController();controller.current=request;
  try{
   const response=await fetch('/api/meetings/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:details.room,name:name.trim()||auth.fullName||'Participante'}),signal:request.signal});
   const data=await response.json() as MeetingTicketResponse&{message?:string};if(!response.ok)throw Error(data.message||'Não foi possível entrar na reunião.');
   if(!/^meet(?:\.test)?\.jobforged\.com$/.test(data.host)||data.room!==details.room||typeof data.jwt!=='string')throw Error('A sala não pôde ser validada.');
   setTicket(data);setLeft(false);
  }catch(e){if(!request.signal.aborted)setJoinError((e as Error).message)}finally{if(!request.signal.aborted){setBusy(false);pending.current=false}}
 },[details.room,name,auth.fullName]);
 useEffect(()=>{if(autoJoin&&!auth.checking&&details.canModerate&&details.ready&&!closed&&!ticket&&!left&&!attempted.current){attempted.current=true;void join()}},[autoJoin,auth.checking,details.canModerate,details.ready,closed,ticket,left,join]);
 const account=details.slug?<PublicPortalAccount slug={details.slug} initialLogin={initialLogin} showTrigger={false} openRequest={accountRequest} onAuthenticated={onRefresh}/>:null;
 return <main className={`jf-meeting-entry jf-touch-controls${ticket&&!closed?' jf-meeting-entry--immersive':''}`}>
  {(!ticket||closed)&&<header className="jf-meeting-entry__header"><><CandidateIdentity/><div>{!auth.authenticated&&brand?.data.theme.allowSwitch&&brand.changeTheme&&<ThemeSelector theme={brand.theme} onChange={brand.changeTheme}/>}<a className="jf-action jf-action--quiet" href={details.slug?'/'+details.slug:'/'}>{details.slug?'Página da empresa':'JobForged'}</a>{account?<ActionButton variant="secondary" onClick={()=>setAccountRequest(x=>x+1)}>{auth.authenticated?'Perfil':'Entrar'}</ActionButton>:<a className="jf-action jf-action--secondary" href={new URL(auth.authenticated?(auth.platformAdmin?'/backoffice':auth.role==='candidate'?'/candidato':'/app/videochamadas'):'/login?next='+encodeURIComponent(meetingPath(details.room)),details.nativeUrl??location.origin).href}>{auth.authenticated?'Meu painel':'Entrar'}</a>}</div></></header>}
  {account}
  {error&&(!ticket||closed)&&<InlineNotice tone="danger">Não foi possível atualizar a reunião. {error}</InlineNotice>}
  {ticket&&!closed?<VideoConferenceFrame key={ticket.jwt} ticket={ticket} title={details.name} brandName={details.companyName} initialMedia={initialMedia} onLeft={leave} onRetry={media=>void join(media)}/>:<Panel className="jf-meeting-entry__content"><StatusBadge tone={closed?'neutral':details.ready?'positive':'info'}>{meetingLabels[details.status]}</StatusBadge><h1>{details.name}</h1>
   {closed?<p>Esta reunião foi {details.status==='cancelled'?'cancelada':'encerrada'}. O acesso à sala está bloqueado. Entre em contato com o organizador para uma nova reunião.</p>:<>
    {left&&<InlineNotice>Você saiu da chamada. A reunião pode continuar para os demais participantes.</InlineNotice>}
    {details.scheduledAt&&<p>Agendada para {new Date(details.scheduledAt).toLocaleString('pt-BR',{dateStyle:'long',timeStyle:'short'})}.</p>}
    <p>{details.canModerate?'Você tem autorização para organizar esta chamada. Sua entrada será direta, com controles de moderação.':details.access==='company'?'Esta sala é restrita à equipe autorizada da empresa. Entre com sua conta empresarial para continuar.':'Você está entrando como convidado. Informe seu nome e aguarde a aprovação do moderador na sala de espera.'}</p>
    {!details.ready&&<InlineNotice>{details.access==='company'&&!auth.authenticated?'Entre com sua conta da empresa.':'Aguarde o organizador preparar a sala. Esta página é atualizada automaticamente.'}</InlineNotice>}
    {details.ready&&<form className="jf-workspace-stack" onSubmit={e=>{e.preventDefault();void join()}}>{!details.canModerate&&<TextField label="Seu nome" autoComplete="name" value={name||auth.fullName||''} onChange={e=>setName(e.target.value)} minLength={2} maxLength={80} required placeholder="Digite seu nome..." disabled={busy}/>} {joinError&&<InlineNotice tone="danger">{joinError}</InlineNotice>}<ActionButton type="submit" disabled={busy}>{busy?'Preparando entrada...':left?'Entrar novamente':details.canModerate?'Entrar como organizador':details.access==='approval'?'Continuar para a sala de espera':'Entrar na videochamada'}</ActionButton></form>}
    {details.duration!==null&&<p className="jf-field__help">Duração prevista: {details.duration} minutos. A chamada não será encerrada automaticamente.</p>}
    <p className="jf-field__help">Ao entrar, a sala solicita câmera e microfone. Cada recurso disponível e permitido começa ligado; você pode desligá-lo nos controles. Você pode aguardar a solicitação do navegador. A gravação e a transcrição não estão habilitadas.</p>
   </>}
  </Panel>}
 </main>;
}
