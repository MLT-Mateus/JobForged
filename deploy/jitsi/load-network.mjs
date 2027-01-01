/** Bounded Test-only media probes. Credentials and native sessions stay in memory.
 * Caller supplies app-issued tickets just in time; the organizer joins first.
 * Synthetic devices must be selected on the dedicated browser at launch.
 */
import assert from 'node:assert/strict';
import {meetingMediaPolicy} from '../../app/components/meetings/meeting-media.ts';
const TEST_HOST='meet.test.jobforged.com';
export async function openParticipant({browser,ticket,network='normal',height=360,fps=15,loadMode=false}){
 assert.equal(ticket.host,TEST_HOST);assert.match(ticket.room,/^jf[a-f0-9]{64}$/);
 assert(ticket.expiresAt>Date.now()/1000,'Fresh app ticket required');
 assert(['normal','relay','blocked'].includes(network));
 const context=await browser.newContext({permissions:['camera','microphone'],viewport:{width:800,height:600}});
 try{
  await context.addInitScript(({network})=>{
   window.__rtc=[];
   const Original=window.RTCPeerConnection;
   function policy(config={}){return network==='normal'?config:{...config,iceTransportPolicy:'relay',...(network==='blocked'?{iceServers:[]}:{})}}
   window.RTCPeerConnection=class extends Original{
    constructor(config,...args){super(policy(config),...args);window.__rtc.push(this)}
    setConfiguration(config){return super.setConfiguration(policy(config))}
   };
  },{network});
  const page=await context.newPage(),harness='https://test.jobforged.com/__jbfd_load_probe';
  await page.route(harness,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="pt-BR"><title>QA sintético isolado</title><body><main></main></body></html>'}));
  await page.goto(harness);await page.addScriptTag({url:'https://'+TEST_HOST+'/external_api.js'});
  await page.evaluate(({ticket,height,fps,policy,loadMode})=>{
   window.__events=[];window.__api=new window.JitsiMeetExternalAPI(ticket.host,{roomName:ticket.room,jwt:ticket.jwt,parentNode:document.querySelector('main'),width:'100%',height:560,lang:'pt-BR',userInfo:{displayName:ticket.name},configOverwrite:{...policy,...(loadMode?{testing:{noAutoPlayVideo:true},disableAudioLevels:true}:{}),prejoinConfig:{enabled:false,showAudioTest:false},p2p:{enabled:false},startWithAudioMuted:false,startWithVideoMuted:false,startAudioMuted:99,startVideoMuted:99,disableDeepLinking:true,disableThirdPartyRequests:true,resolution:height,constraints:{video:{height:{ideal:height,max:height},frameRate:{ideal:fps,max:fps}}}}});
   for(const event of ['videoConferenceJoined','videoConferenceLeft','participantRoleChanged','errorOccurred'])window.__api.addListener(event,data=>window.__events.push({event,...data}));
  },{ticket,height,fps,policy:meetingMediaPolicy,loadMode});
  return {page,context,room:ticket.room,network,close:()=>context.close()};
 }catch{await context.close();throw Error('Synthetic participant could not be prepared; raw details suppressed')}
}
export async function participantStats(client){
 const frame=client.page.frames().find(f=>f.url().startsWith('https://'+TEST_HOST+'/'+client.room));
 if(!frame)return null;
 const stats=await frame.evaluate(async()=>{
  const out={audioIn:0,videoIn:0,audioOut:0,videoOut:0,packetsReceived:0,packetsLost:0,framesDecoded:0,framesDropped:0,framesEncoded:0,jitterMaxMs:0,rttMaxMs:0,connected:0,pairs:[],videoCodecs:[]};
  for(const pc of new Set(window.__rtc??[])){
   if(pc.connectionState==='connected')out.connected++;
   const report=await pc.getStats();
   for(const r of report.values()){
    const kind=r.kind??r.mediaType;
    if(r.type==='inbound-rtp'&&['audio','video'].includes(kind)){out[kind+'In']+=r.bytesReceived??0;out.packetsReceived+=r.packetsReceived??0;out.packetsLost+=r.packetsLost??0;out.framesDecoded+=r.framesDecoded??0;out.framesDropped+=r.framesDropped??0;out.jitterMaxMs=Math.max(out.jitterMaxMs,(r.jitter??0)*1000)}
    if(r.type==='outbound-rtp'&&['audio','video'].includes(kind)){out[kind+'Out']+=r.bytesSent??0;out.framesEncoded+=r.framesEncoded??0;if(kind==='video'&&r.bytesSent>0){const mime=report.get(r.codecId)?.mimeType;if(mime&&!out.videoCodecs.includes(mime))out.videoCodecs.push(mime)}}
    if(r.type==='transport'&&r.selectedCandidatePairId){const pair=report.get(r.selectedCandidatePairId),local=report.get(pair?.localCandidateId),remote=report.get(pair?.remoteCandidateId);if(!pair||!local)continue;out.rttMaxMs=Math.max(out.rttMaxMs,(pair.currentRoundTripTime??0)*1000);out.pairs.push({localType:local.candidateType,protocol:local.protocol,relayProtocol:local.relayProtocol??null,remoteType:remote?.candidateType,remotePort:remote?.port,turnUrl:local.url?.replace(/\/\/[^/@]+@/,'//')??null})}
   }
  }
  return out;
 });
 const events=await client.page.evaluate(()=>{const joined=window.__events.find(e=>e.event==='videoConferenceJoined');return {joined:Boolean(joined),left:window.__events.some(e=>e.event==='videoConferenceLeft'),role:window.__events.filter(e=>e.event==='participantRoleChanged'&&e.id===joined?.id).at(-1)?.role??null,errors:window.__events.filter(e=>e.event==='errorOccurred').map(e=>String(e.error?.name??e.name??e.type??'connection-error'))}});
 return {...stats,...events};
}
export function hasMedia(s){return Boolean(s?.connected&&s.audioIn>0&&s.videoIn>0&&s.audioOut>0&&s.videoOut>0)}
export function sampleDelta(before,after,seconds){
 assert(seconds>0);const diff={};for(const key of ['audioIn','videoIn','audioOut','videoOut','packetsReceived','packetsLost','framesDecoded','framesDropped','framesEncoded'])diff[key]=Math.max(0,(after?.[key]??0)-(before?.[key]??0));
 return {...diff,receiveKbps:8*(diff.audioIn+diff.videoIn)/seconds/1000,sendKbps:8*(diff.audioOut+diff.videoOut)/seconds/1000,lossPercent:100*diff.packetsLost/Math.max(1,diff.packetsLost+diff.packetsReceived),decodedFps:diff.framesDecoded/seconds};
}
export async function waitMedia(clients,{timeout=45000,expected=true}={}){
 const until=Date.now()+timeout;let stats=[];do{stats=await Promise.all(clients.map(participantStats));if(stats.every(hasMedia))return {media:true,stats};await new Promise(r=>setTimeout(r,1000))}while(Date.now()<until);
 if(expected)throw Error('Bidirectional RTP did not stabilize within the bounded window');
 return {media:stats.every(hasMedia),stats};
}
