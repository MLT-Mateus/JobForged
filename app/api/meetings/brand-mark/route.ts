import type {NextRequest} from 'next/server';
import {GET as portalAsset} from '@/app/api/portals/[slug]/assets/[id]/route';
import {centralOrigin} from '@/app/api/auth/session-origin';
import {privateMeeting} from '../_server';
import {loadPublicPortal} from '@/app/lib/public-portal';
import {portalWordmark} from '@/app/components/personalization/portal-chrome';
import {isMeetingRoom} from '@/app/components/meetings/meeting-model';
import type {MeetingPresentation} from '../presentation';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 try{const room=new URL(request.url).searchParams.get('room');if(isMeetingRoom(room)){
  const details=await privateMeeting<MeetingPresentation|null>('public',{room}),data=details?.slug?await loadPublicPortal(details.slug):null,mark=data?portalWordmark(data,'light'):undefined;
  const match=mark?.match(/^\/api\/portals\/([a-z0-9-]+)\/assets\/([a-f0-9-]+)$/i);
  if(match&&match[1]===details?.slug){const image=await portalAsset(request,{params:Promise.resolve({slug:match[1],id:match[2]})});if(image.ok){image.headers.set('Cache-Control','no-store');return image}}
 }}catch{/* Missing or damaged company artwork falls back to the platform mark. */}
 return new Response(null,{status:302,headers:{Location:centralOrigin()+'/brand/jobforged-symbol.svg','Cache-Control':'no-store'}});
}
