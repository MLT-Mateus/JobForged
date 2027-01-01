import {boundedJSON,dispatchMeetingEvents,hash,meetingConfig,privateMeeting,reconcileMeeting} from '@/app/api/meetings/_server';
import type {Meeting} from '@/app/components/meetings/meeting-model';
export const runtime='nodejs';
export async function POST(request:Request){
 const headers={'Cache-Control':'no-store'};
 try{
  if(!meetingConfig())return new Response(null,{status:404});
  const {token}=await boundedJSON(request,512);
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!await privateMeeting<boolean>('worker_verify',{hash:hash(token)}))return new Response(null,{status:403});
  const meetings=await privateMeeting<Meeting[]>('due',{});
  await Promise.all(meetings.map(reconcileMeeting));await dispatchMeetingEvents();
  return Response.json({ok:true},{headers});
 }catch{return Response.json({ok:false},{status:503,headers})}
}
