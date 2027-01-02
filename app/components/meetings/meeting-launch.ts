import {isMeetingRoom} from './meeting-model';
/** The new tab has no opener and cannot create a meeting. It receives only a public room identifier. */
export function prepareMeetingLaunch(){
 if(typeof BroadcastChannel==='undefined')return {finish:(room?:string)=>{void room}};
 const id=crypto.randomUUID(),channel=new BroadcastChannel('jf-meeting-launch:'+id);let room:string|undefined,failed=false,ready=false;
 const send=()=>{if(ready)channel.postMessage(failed?{failed:true}:room?{room}:{});};
 const timer=setTimeout(()=>channel.close(),120000);
 channel.onmessage=event=>{if(event.data?.ready){ready=true;send()}if(event.data?.received){clearTimeout(timer);channel.close()}};
 window.open('/reuniao/preparar#'+id,'_blank','noopener,noreferrer');
 return {finish:(next?:string)=>{room=isMeetingRoom(next)?next:undefined;failed=!room;send()}};
}
