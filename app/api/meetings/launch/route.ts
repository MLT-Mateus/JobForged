import type {NextRequest} from 'next/server';
import {readSession} from '@/app/api/auth/_server';
import {centralOrigin} from '@/app/api/auth/session-origin';
import {isMeetingRoom,meetingPath} from '@/app/components/meetings/meeting-model';
import {privateMeeting} from '../_server';
import {meetingLinks,meetingHostAllowed,type MeetingPresentation} from '../presentation';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 const headers=new Headers({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',Vary:'Cookie'});
 try{const query=new URL(request.url).searchParams,room=query.get('room');if(!isMeetingRoom(room))return new Response('Reunião indisponível.',{status:404,headers});
  const session=await readSession(request,headers),details=await privateMeeting<MeetingPresentation|null>('public',{room},session?.accessToken);
  if(!details||!await meetingHostAllowed(request,details))return new Response('Reunião indisponível.',{status:404,headers});
  const links=await meetingLinks(details),target=new URL(links.publicUrl),join=query.get('join')==='1'&&details.canModerate;
  if(target.origin!==centralOrigin()&&session&&details.slug){const returnPath=meetingPath(room)+(join?'?join=1':'');target.pathname='/api/auth/sso/start';target.search=new URLSearchParams({source:centralOrigin(),slug:details.slug,return:returnPath}).toString()}
  else if(join)target.searchParams.set('join','1');
  headers.set('Location',target.href);return new Response(null,{status:303,headers});
 }catch{return new Response('Não foi possível abrir a reunião. Volte à página original e tente novamente.',{status:503,headers})}
}
