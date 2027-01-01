import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {getSupabaseConfig} from '@/app/api/auth/_transport';
import {isMeetingRoom,meetingIsFinal,type Meeting} from '@/app/components/meetings/meeting-model';

export function meetingConfig(){
 const environment=process.env.APP_ENV;
 if(process.env.JBFD_MEETINGS_ENABLED!=='true'||!['test','live'].includes(environment||''))return null;
 const host=environment==='test'?'meet.test.jobforged.com':'meet.jobforged.com';
 const control=`http://jbfd-meet-${environment}-prosody:5280/jbfd-control`;
 if(process.env.JBFD_MEETINGS_URL!==`https://${host}`||process.env.JBFD_MEETINGS_CONTROL_URL!==control||!/^[a-f0-9]{96}$/.test(process.env.JBFD_MEETINGS_JWT_SECRET||'')||!/^[a-f0-9]{64}$/.test(process.env.JBFD_MEETINGS_CONTROL_SECRET||''))return null;
 return {host,control,issuer:'jbfd-'+environment,jwtKey:process.env.JBFD_MEETINGS_JWT_SECRET!,controlKey:process.env.JBFD_MEETINGS_CONTROL_SECRET!,
  webhook:process.env.JBFD_MEETINGS_N8N_WEBHOOK===`https://n8n.jobforged.com/webhook/jbfd-${environment}-meeting-events`?process.env.JBFD_MEETINGS_N8N_WEBHOOK:null};
}
export const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
export async function boundedJSON(request:Request,max=16000):Promise<Record<string,unknown>>{
 const reader=request.body?.getReader(),parts:Uint8Array[]=[];let size=0;
 if(reader)while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>max){await reader.cancel();throw Error('Conteúdo muito grande.')}parts.push(part.value)}
 const value=JSON.parse(Buffer.concat(parts).toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Dados inválidos.');return value;
}
export async function privateMeeting<T>(operation:string,payload:Record<string,unknown>,accessToken?:string):Promise<T>{
 const config=getSupabaseConfig();if(!config)throw Error('Serviço indisponível.');
 const response=await fetch(config.url+'/internal/meetings',{method:'POST',headers:{'Content-Type':'application/json',apikey:config.anonKey,...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:JSON.stringify({operation,payload}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(response.status===403?'Você não tem autorização para entrar nesta reunião.':response.status===429?'Aguarde um minuto antes de tentar novamente.':'Não foi possível consultar a videochamada.');return response.json() as Promise<T>;
}
type ProviderState={room:string;known:boolean;revision:number;closed:boolean;protected:boolean;participants:number;startedAt?:number;endedAt?:number};
export async function provider(operation:'health'|'status'|'open'|'end',payload:Record<string,unknown>={}){
 const config=meetingConfig();if(!config)throw Error('Videochamadas indisponíveis.');
 const body=JSON.stringify({operation,...payload,timestamp:Math.floor(Date.now()/1000),nonce:Buffer.from(randomBytes(16)).toString('hex')});
 const response=await fetch(config.control,{method:'POST',headers:{'Content-Type':'application/json','x-jbfd-signature':createHmac('sha256',config.controlKey).update(body).digest('hex')},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw Error('Não foi possível confirmar o estado da sala.');
 const data=await response.json() as Record<string,unknown>;
 if(operation==='health'){if(data.ok!==true||data.protocol!==1)throw Error('Controle indisponível.');return data as {ok:true;protocol:1}}
 if(data.room!==payload.room||typeof data.known!=='boolean'||data.known&&(typeof data.closed!=='boolean'||!Number.isInteger(data.revision)||typeof data.participants!=='number'||!Number.isInteger(data.participants)||data.participants<0||data.participants>12))throw Error('Resposta inválida do serviço de videochamadas.');
 return data as ProviderState;
}
export async function reconcileMeeting(meeting:Meeting){
 if(meeting.revision<1||meetingIsFinal(meeting))return meeting;
 try{
  const payload={room:meeting.room,revision:meeting.revision,companyId:meeting.companyId,protected:meeting.access==='approval'};
  let state:ProviderState;
  try{state=await provider(meeting.pending==='end'||meeting.pending==='cancel'?'end':meeting.pending?'open':'status',payload) as ProviderState}
  catch{state=await provider('status',{room:meeting.room}) as ProviderState}
  if(!state.known&&!meeting.pending)state=await provider('open',payload) as ProviderState;
  if(state.known&&!state.closed&&state.revision===meeting.revision&&state.protected!==payload.protected&&meeting.pending!=='end'&&meeting.pending!=='cancel')state=await provider('open',payload) as ProviderState;
  if(!state.known||state.revision!==meeting.revision)throw Error('Estado pendente.');
  return await privateMeeting<Meeting|null>('observe',{...state})??meeting;
 }catch{await privateMeeting('observe',{room:meeting.room,revision:meeting.revision,error:true}).catch(()=>null);return {...meeting,providerError:true}}
}
export async function dispatchMeetingEvents(){
 const config=meetingConfig();if(!config?.webhook)return;
 for(let i=0;i<2;i++){
  const token=Buffer.from(randomBytes(32)).toString('hex'),digest=hash(token);
  const event=await privateMeeting<{id:string;attempt:number}|null>('events_lease',{hash:digest});if(!event)return;
  let ok=false;
  try{const response=await fetch(config.webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),redirect:'error',signal:AbortSignal.timeout(6000)});const ack=await response.json() as {eventId?:unknown;accepted?:unknown};ok=response.ok&&ack.eventId===event.id&&ack.accepted===true}catch{/* Durable retry, no event body in logs. */}
  await privateMeeting('event_finish',{id:event.id,hash:digest,ok});
  if(!ok)return;
 }
}
export type MeetingTicket={room:string;companyId:string;revision:number;ticketId:string;name:string;moderator:boolean;expiresAt:number};
export function signMeetingTicket(ticket:MeetingTicket){
 const config=meetingConfig();if(!config||!isMeetingRoom(ticket.room)||!Number.isInteger(ticket.revision)||!Number.isInteger(ticket.expiresAt)||ticket.expiresAt<=Date.now()/1000)throw Error('Autorização indisponível.');
 const parts=[{alg:'HS256',typ:'JWT'},{iss:config.issuer,aud:'jitsi',sub:config.host,room:ticket.room,nbf:Math.floor(Date.now()/1000)-5,exp:ticket.expiresAt,jti:ticket.ticketId,
  context:{user:{id:ticket.ticketId,name:ticket.name,moderator:ticket.moderator,companyId:ticket.companyId,meetingRevision:ticket.revision,expiresAt:ticket.expiresAt,ticketId:ticket.ticketId}}}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url'));
 const content=parts.join('.');return content+'.'+createHmac('sha256',config.jwtKey).update(content).digest('base64url');
}
export function verifyProviderBody(body:string,signature:string|null){
 const config=meetingConfig();if(!config||!signature||!/^[a-f0-9]{64}$/.test(signature))return false;
 const expected=createHmac('sha256',config.controlKey).update(body).digest();return timingSafeEqual(expected,Buffer.from(signature,'hex'));
}
