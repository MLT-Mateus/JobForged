/** Run inside an ephemeral official Playwright container on the VPS.
 * JWT signing keys are read only there. No tokens, URLs with JWTs or raw errors are logged.
 * Synthetic camera/audio exercise actual TLS, XMPP and WebRTC/JVB transport.
 */
import {readFileSync} from 'node:fs';
import {createHmac,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire('/tmp/pw/package.json');
const {chromium}=require('playwright');
const env=Object.fromEntries(readFileSync('/run/jitsi.env','utf8').split('\n').filter(x=>x.includes('=')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1)]}));
const origin=new URL(env.PUBLIC_URL).origin,room='jbfdsmoke'+randomBytes(20).toString('hex');
function token(index){const now=Math.floor(Date.now()/1000);const parts=[{alg:'HS256',typ:'JWT'},{iss:env.JWT_APP_ID,aud:'jitsi',sub:new URL(origin).hostname,room,nbf:now-10,exp:now+300,context:{user:{id:'smoke-'+index,name:'Validação técnica '+index,moderator:index===0}}}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url'));const data=parts.join('.');return data+'.'+createHmac('sha256',env.JWT_APP_SECRET).update(data).digest('base64url')}
let browser,stage='launch';
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--auto-select-desktop-capture-source=Entire screen','--disable-dev-shm-usage']});
 const contexts=[],pages=[];
 const html='<!doctype html><html lang="pt-BR"><title>Validação técnica JobForged</title><body><main id="meeting"></main></body></html>';
 for(let i=0;i<3;i++){
  stage='join-'+i;
  const context=await browser.newContext({permissions:['camera','microphone'],viewport:{width:800,height:600}});contexts.push(context);
  await context.addInitScript(()=>{window.__rtc=[];const Original=window.RTCPeerConnection;window.RTCPeerConnection=class extends Original{constructor(...args){super(...args);window.__rtc.push(this)}}});
  const page=await context.newPage();pages.push(page);
  await page.route(origin+'/__jbfd_smoke',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.goto(origin+'/__jbfd_smoke');
  await page.addScriptTag({url:origin+'/external_api.js'});
  await page.evaluate(({domain,room,jwt})=>{
   window.__events=[];window.__api=new window.JitsiMeetExternalAPI(domain,{roomName:room,jwt,width:'100%',height:560,parentNode:document.querySelector('main'),configOverwrite:{prejoinConfig:{enabled:false},p2p:{enabled:false},startWithAudioMuted:false,startWithVideoMuted:false,disableDeepLinking:true,resolution:180,constraints:{video:{height:{ideal:180,max:180},frameRate:{ideal:5,max:5}}}}});
   for(const event of ['videoConferenceJoined','videoConferenceLeft','participantJoined','participantRoleChanged','screenSharingStatusChanged','errorOccurred'])window.__api.addListener(event,data=>window.__events.push({event,...data}));
  },{domain:new URL(origin).hostname,room,jwt:token(i)});
  await page.waitForFunction(()=>window.__events.some(e=>e.event==='videoConferenceJoined'),{},{timeout:90000});
 }
 stage='media';
 async function stats(page){for(const frame of page.frames()){if(!frame.url().includes('/'+room))continue;return frame.evaluate(async()=>{const value={audioIn:0,videoIn:0,audioOut:0,videoOut:0,connected:0};for(const pc of window.__rtc??[]){if(pc.connectionState==='connected')value.connected++;for(const r of(await pc.getStats()).values()){const kind=r.kind??r.mediaType;if(!['audio','video'].includes(kind))continue;if(r.type==='inbound-rtp')value[kind+'In']+=r.bytesReceived??0;if(r.type==='outbound-rtp')value[kind+'Out']+=r.bytesSent??0}}return value})}return null}
 let media;
 for(let i=0;i<30;i++){media=await Promise.all(pages.map(stats));if(media.every(x=>x?.connected>0&&x.audioIn>0&&x.videoIn>0&&x.audioOut>0&&x.videoOut>0))break;await new Promise(r=>setTimeout(r,1000))}
 if(!media.every(x=>x?.connected>0&&x.audioIn>0&&x.videoIn>0&&x.audioOut>0&&x.videoOut>0))throw Error('media');
 console.log(JSON.stringify({stage:'real-media',participants:3,p2p:false,media}));
 stage='roles';
 const roles=await Promise.all(pages.map(p=>p.evaluate(()=>window.__api.getParticipantsInfo())));
 console.log(JSON.stringify({stage:'roles',participants:roles.map(list=>list.map(x=>({role:x.role,displayName:x.displayName})))}));
 stage='screen';
 await pages[0].evaluate(()=>window.__api.executeCommand('toggleShareScreen'));
 await pages[0].waitForFunction(()=>window.__events.some(e=>e.event==='screenSharingStatusChanged'&&e.on===true),{},{timeout:20000});
 console.log(JSON.stringify({stage:'screen-share',started:true}));
 stage='end';
 await pages[0].evaluate(()=>window.__api.executeCommand('endConference'));
 await Promise.all(pages.map(p=>p.waitForFunction(()=>window.__events.some(e=>e.event==='videoConferenceLeft'),{},{timeout:20000})));
 console.log(JSON.stringify({stage:'global-end',allLeft:true}));
 for(const context of contexts)await context.close();
}catch{console.log(JSON.stringify({failedStage:stage}));process.exitCode=1}
finally{await browser?.close()}
