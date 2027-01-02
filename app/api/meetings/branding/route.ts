import type {NextRequest} from 'next/server';
import {meetingConfig,privateMeeting} from '../_server';
import {isMeetingRoom} from '@/app/components/meetings/meeting-model';
import {meetingBranding} from '@/app/components/meetings/meeting-branding';
import {brandingDefaults} from '@/app/components/personalization/branding-model';
import {loadPublicPortal} from '@/app/lib/public-portal';
import {centralOrigin} from '@/app/api/auth/session-origin';
import type {MeetingPresentation} from '../presentation';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 const config=meetingConfig(),headers=new Headers({'Cache-Control':'no-store','Referrer-Policy':'no-referrer',Vary:'Origin'});
 if(!config)return Response.json({}, {status:503,headers});
 headers.set('Access-Control-Allow-Origin','https://'+config.host);
 headers.set('Link',`<${centralOrigin()}/brand/meeting-icons-ISC.txt>; rel="license"`);
 const room=new URL(request.url).searchParams.get('conferenceFqn');
 if(!isMeetingRoom(room))return Response.json({}, {status:404,headers});
 try{const details=await privateMeeting<MeetingPresentation|null>('public',{room});if(!details)return Response.json({}, {status:404,headers});
  const data=details.slug?await loadPublicPortal(details.slug):null;
  return Response.json({...meetingBranding(data??brandingDefaults(details.companyId,details.companyName),centralOrigin(),details.slug?'/'+details.slug:'/'),logoImageUrl:centralOrigin()+'/api/meetings/brand-mark?room='+room},{headers});
 }catch{return Response.json({}, {status:503,headers})}
}
