import {isMeetingRoom} from '@/app/components/meetings/meeting-model';
import {privateMeeting,verifyProviderBody} from '../../_server';
export const runtime='nodejs';
export async function POST(request:Request){
 const headers={'Cache-Control':'no-store'};
 try{
  const reader=request.body?.getReader();let size=0;const parts:Uint8Array[]=[];
  if(reader)while(true){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>2048){await reader.cancel();return new Response(null,{status:413})}parts.push(p.value)}
  const text=Buffer.concat(parts).toString('utf8');if(!verifyProviderBody(text,request.headers.get('x-jbfd-signature')))return new Response(null,{status:403});
  const data=JSON.parse(text);
  if(!isMeetingRoom(data.room)||!['join','heartbeat'].includes(data.phase)||typeof data.protected!=='boolean'||typeof data.ticketId!=='string'||!/^[a-f0-9-]{36}$/.test(data.ticketId)||!Number.isInteger(data.timestamp)||Math.abs(Date.now()/1000-data.timestamp)>30)return new Response(null,{status:400});
  const allowed=await privateMeeting<boolean>('admit',{room:data.room,ticketId:data.ticketId,phase:data.phase,protected:data.protected,continuation:data.continuation===true});
  return Response.json({allowed:allowed===true},{headers});
 }catch{return Response.json({allowed:false},{status:503,headers})}
}
