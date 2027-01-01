/** Real external-client media acceptance using short-lived tickets issued by the app.
 * Supply {tickets:[...]} through stdin only. Never save tickets or raw errors.
 * Exported runner accepts tickets/browser held in the operator's memory.
 */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
export async function runMediaSmoke({tickets,browser:providedBrowser,end=true}){
 assert.ok(Array.isArray(tickets)&&tickets.length>=2&&tickets.length<=3,'Use two or three authorized Test tickets');
 const room=tickets[0].room;assert.match(room,/^jf[a-f0-9]{64}$/);
 for(const t of tickets){assert.equal(t.host,'meet.test.jobforged.com');assert.equal(t.room,room);assert.ok(typeof t.jwt==='string'&&t.jwt.length>100&&t.expiresAt>Date.now()/1000,'Fresh app tickets required')}
 assert.equal(tickets[0].moderator,true);assert.ok(tickets.slice(1).every(t=>t.moderator===false),'Include ordinary participants');
 let browser=providedBrowser;const contexts=[],pages=[];
 try{
  if(!browser){const require=createRequire(process.env.JBFD_PLAYWRIGHT_PACKAGE||import.meta.url),{chromium}=require('playwright');browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--auto-select-desktop-capture-source=Entire screen']})}
  for(const ticket of tickets){
   const context=await browser.newContext({permissions:['camera','microphone'],viewport:{width:800,height:600}});contexts.push(context);
   await context.addInitScript(()=>{
    window.__rtc=[];const Original=window.RTCPeerConnection;window.RTCPeerConnection=class extends Original{constructor(...args){super(...args);window.__rtc.push(this)}};
    // A synthetic display track exercises actual JVB transport without capturing
    // the operator's desktop or automating the operating system's screen picker.
    if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{
     const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d');let frame=0;
     const draw=()=>{ctx.fillStyle=frame++%2?'#123456':'#234567';ctx.fillRect(0,0,640,360);ctx.fillStyle='#ffffff';ctx.font='24px sans-serif';ctx.fillText('JobForged QA: tela sintética',30,180)};draw();
     const timer=setInterval(draw,200),stream=canvas.captureStream(5);stream.getVideoTracks()[0].addEventListener('ended',()=>clearInterval(timer),{once:true});return stream;
    }});
   });
   const page=await context.newPage();pages.push(page);const harness='https://test.jobforged.com/__jbfd_meeting_media_test';
   await page.route(harness,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="pt-BR"><title>Validação técnica JobForged</title><body><main></main></body></html>'}));
   await page.goto(harness);await page.addScriptTag({url:'https://'+ticket.host+'/external_api.js'});
   await page.evaluate(t=>{
    window.__events=[];window.__api=new window.JitsiMeetExternalAPI(t.host,{roomName:t.room,jwt:t.jwt,parentNode:document.querySelector('main'),width:'100%',height:560,userInfo:{displayName:t.name},configOverwrite:{prejoinConfig:{enabled:false},p2p:{enabled:false},startWithAudioMuted:false,startWithVideoMuted:false,disableDeepLinking:true,resolution:180,constraints:{video:{height:{ideal:180,max:180},frameRate:{ideal:5,max:5}}}}});
    for(const name of ['videoConferenceJoined','videoConferenceLeft','participantRoleChanged','screenSharingStatusChanged'])window.__api.addListener(name,data=>window.__events.push({event:name,...data}));
   },ticket);
   await page.waitForFunction(()=>window.__events.some(e=>e.event==='videoConferenceJoined'),{},{timeout:60000});
  }
  async function stats(page){for(const frame of page.frames())if(frame.url().includes('/'+room))return frame.evaluate(async()=>{const value={audioIn:0,videoIn:0,audioOut:0,videoOut:0,connected:0};for(const pc of window.__rtc??[]){if(pc.connectionState==='connected')value.connected++;for(const r of(await pc.getStats()).values()){const kind=r.kind??r.mediaType;if(!['audio','video'].includes(kind))continue;if(r.type==='inbound-rtp')value[kind+'In']+=r.bytesReceived??0;if(r.type==='outbound-rtp')value[kind+'Out']+=r.bytesSent??0}}return value});return null}
  let media;for(let i=0;i<30;i++){media=await Promise.all(pages.map(stats));if(media.every(x=>x?.connected>0&&x.audioIn>0&&x.videoIn>0&&x.audioOut>0&&x.videoOut>0))break;await new Promise(r=>setTimeout(r,1000))}
  assert.ok(media.every(x=>x?.connected>0&&x.audioIn>0&&x.videoIn>0&&x.audioOut>0&&x.videoOut>0),'Bidirectional real RTP required');
  const roles=await Promise.all(pages.map(p=>p.evaluate(()=>{const local=window.__events.find(e=>e.event==='videoConferenceJoined');return window.__events.filter(e=>e.event==='participantRoleChanged'&&e.id===local?.id).at(-1)?.role??null})));
  assert.equal(roles[0],'moderator');assert.ok(roles.slice(1).every(role=>role==='participant'),'Participants must not become moderators');
  await pages[0].evaluate(()=>window.__api.executeCommand('toggleShareScreen'));await pages[0].waitForFunction(()=>window.__events.some(e=>e.event==='screenSharingStatusChanged'&&e.on===true),{},{timeout:20000});
  let remoteScreen=false;
  for(let i=0;i<20&&!remoteScreen;i++){
   const receiving=await Promise.all(pages.slice(1).map(async p=>{
    for(const frame of p.frames())if(frame.url().includes('/'+room))return frame.evaluate(async()=>{
     for(const pc of window.__rtc??[])for(const r of(await pc.getStats()).values())if(r.type==='inbound-rtp'&&(r.kind??r.mediaType)==='video'&&r.frameHeight>=300&&r.framesDecoded>0)return true;return false;
    });return false;
   }));remoteScreen=receiving.every(Boolean);if(!remoteScreen)await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(remoteScreen,'Remote decoding of the synthetic screen track required');
  if(end){await pages[0].evaluate(()=>window.__api.executeCommand('endConference'));await Promise.all(pages.map(p=>p.waitForFunction(()=>window.__events.some(e=>e.event==='videoConferenceLeft'),{},{timeout:20000})))}
  return {participants:tickets.length,p2p:false,media,roles,screenSharing:true,remoteScreenDecoded:true,screenSource:'synthetic canvas',globalEnd:end};
 }finally{for(const context of contexts)await context.close();if(!providedBrowser)await browser?.close()}
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>16000)throw Error('Input too large')}console.log(JSON.stringify(await runMediaSmoke(JSON.parse(input))))}catch{console.log(JSON.stringify({passed:false,reason:'Media acceptance did not complete; inspect Test services without exporting tickets'}));process.exitCode=1}}
