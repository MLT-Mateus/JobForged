import type {NextRequest} from 'next/server';
import {readSession,requireSameOrigin} from '@/app/api/auth/_server';
import {boundedJSON,meetingConfig,privateMeeting,signMeetingTicket,type MeetingTicket} from '../_server';
import {isMeetingRoom} from '@/app/components/meetings/meeting-model';
import {loadPublicPortal} from '@/app/lib/public-portal';
import {meetingHostAllowed,meetingLinks,type MeetingPresentation} from '../presentation';
export const runtime='nodejs';
async function handle(request:NextRequest,join=false){
 const headers=new Headers({'Cache-Control':'private, no-store',Vary:'Cookie','Referrer-Policy':'no-referrer'});
 const fail=(message:string,status:number)=>Response.json({message},{headers,status});
 if(join&&!requireSameOrigin(request))return fail('Origem inválida.',403);
 const config=meetingConfig();if(!config)return fail('Videochamadas indisponíveis neste ambiente.',503);
 try{
  const body=join?await boundedJSON(request,2000):{room:new URL(request.url).searchParams.get('room')};
  if(!isMeetingRoom(body.room))return fail('Reunião indisponível.',404);
  const session=await readSession(request,headers);
  const data=await privateMeeting<MeetingPresentation|null>('public',{room:body.room},session?.accessToken);
  if(!data||!await meetingHostAllowed(request,data))return fail('Reunião indisponível.',404);
  if(!join){const configuration=data.slug?await loadPublicPortal(data.slug):null;return Response.json({...data,...await meetingLinks(data),configuration},{headers})}
  if(typeof body.name!=='string'||body.name.trim().length<2||body.name.trim().length>80)return fail('Informe seu nome, com 2 a 80 caracteres.',422);
  const ticket=await privateMeeting<MeetingTicket|null>('ticket',{room:body.room,name:body.name.trim()},session?.accessToken);
  if(!ticket)return fail('Aguarde o organizador iniciar. Se a sala foi encerrada, peça um novo convite.',409);
  return Response.json({host:config.host,jwt:signMeetingTicket(ticket),room:ticket.room,name:ticket.name,moderator:ticket.moderator,expiresAt:ticket.expiresAt},{headers});
 }catch(error){return fail(error instanceof Error?error.message:'Não foi possível acessar a reunião.',403)}
}
export const GET=(request:NextRequest)=>handle(request);
export const POST=(request:NextRequest)=>handle(request,true);
