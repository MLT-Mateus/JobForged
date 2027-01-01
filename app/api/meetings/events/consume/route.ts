import {boundedJSON,hash,meetingConfig,privateMeeting} from '../../_server';
export const runtime='nodejs';
export async function POST(request:Request){
 const headers={'Cache-Control':'no-store'};
 try{
  if(!meetingConfig())return new Response(null,{status:404});
  const {token}=await boundedJSON(request,512);
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return new Response(null,{status:403});
  const event=await privateMeeting('event_consume',{hash:hash(token)});
  return event?Response.json(event,{headers}):new Response(null,{status:403});
 }catch{return new Response(null,{status:503,headers})}
}
