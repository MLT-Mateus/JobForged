import {EventEmitter} from 'node:events';
import {meetingHostReady} from '../app/lib/company-domain-readiness.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {isMeetingRoom,meetingIsFinal,meetingIsFresh,validateMeetingDraft} from '../app/components/meetings/meeting-model.ts';
import {safeReturnPath} from '../app/components/system/safe-return.ts';
import {meetingConnectionMessage} from '../app/components/meetings/meeting-media.ts';
import {createKnockNotifier,createPermissionObserver,meetingDeviceMessage,meetingExperienceConfig} from '../app/components/meetings/meeting-experience.ts';

test('media permission changes distinguish initial prompt, revocation, OS and page policy',()=>{
 const messages=[],observe=createPermissionObserver(text=>messages.push(text));
 observe({permissions:{video:{state:'prompt'}}});assert.equal(messages.at(-1),'');
 observe({permissions:{video:{state:'granted'}}});observe({permissions:{video:{state:'prompt'}}});assert.match(messages.at(-1),/redefiniu a permissão/);assert.doesNotMatch(messages.at(-1),/bloqueado ou revogado/);
 observe({permissions:{video:{state:'granted'},audio:{state:'denied',reason:'os'}}});assert.match(messages.at(-1),/ajustes de privacidade/);
 observe({permissions:{audio:{state:'denied',reason:'policy'}}});assert.match(messages.at(-1),/política da página/);
 observe({permissions:{audio:{state:'granted'}}});assert.equal(messages.at(-1),'');
 for(const event of [null,{}, {permissions:{video:{state:'private raw error'}}}])observe(event);
 assert.doesNotMatch(messages.join(' '),/private raw error/);
});

test('a permission reset can coexist with current media and never claims a denial',()=>{
 const messages=[],observe=createPermissionObserver(text=>messages.push(text));
 observe({permissions:{video:{state:'granted'},audio:{state:'granted'}}});
 observe({permissions:{video:{state:'prompt'},audio:{state:'prompt'}}});
 assert.match(messages.at(-1),/redefiniu a permissão/);assert.match(messages.at(-1),/câmera/);assert.match(messages.at(-1),/microfone/);
 assert.match(messages.at(-1),/pode continuar com a mídia atual/);
 assert.doesNotMatch(messages.at(-1),/bloqueado|revogado/);
 observe({permissions:{video:{state:'prompt'}}});assert.match(messages.at(-1),/redefiniu/);
 observe({permissions:{video:{state:'granted'},audio:{state:'denied',reason:'os'}}});
 assert.match(messages.at(-1),/bloqueado no sistema/);assert.doesNotMatch(messages.at(-1),/redefiniu/);
 observe({permissions:{audio:{state:'granted'}}});assert.equal(messages.at(-1),'');
});

test('native lobby attention is deduplicated and device errors never expose raw details',()=>{
 const seen=[],notify=createKnockNotifier(id=>seen.push(id));
 assert.equal(notify({participant:{id:'guest-1'}}),true);
 assert.equal(notify({participant:{id:'guest-1',name:'Changed name'}}),false);
 assert.equal(notify({participant:{id:'guest-2'}}),true);
 for(const event of [null,{}, {participant:{id:4}}])assert.equal(notify(event),false);
 assert.deepEqual(seen,['guest-1','guest-2']);
 assert.equal(meetingExperienceConfig.prejoinConfig.enabled,false);
 assert.ok(meetingExperienceConfig.disabledSounds.includes('KNOCKING_PARTICIPANT_SOUND'));
 for(const code of ['NotAllowedError','gum.permission_denied'])assert.match(meetingDeviceMessage('camera',{type:code,message:'private token'}),/bloqueado ou revogado/);
 assert.match(meetingDeviceMessage('microphone',{type:'NotFoundError'}),/Nenhum dispositivo/);
 assert.match(meetingDeviceMessage('camera',{type:'NotReadableError'}),/outro aplicativo/);
 assert.doesNotMatch(meetingDeviceMessage('camera',{message:'private token'}),/private token/);
});

test('native connection failures have safe actionable copy for nested and flat events',()=>{
 for(const value of [{error:{name:'conference.iceFailed',message:'private token'}},{name:'connection.iceFailed',credentials:'private token'}]){
  assert.match(meetingConnectionMessage(value),/áudio e vídeo nesta rede/);
  assert.doesNotMatch(meetingConnectionMessage(value),/private token/);
 }
 assert.match(meetingConnectionMessage({error:{name:'connection.passwordRequired',credentials:'private token'}}),/renovada/);
 assert.match(meetingConnectionMessage({error:{name:'conference.max_users'}}),/limite de participantes/);
 for(const value of [undefined,null,{},'unsafe raw error'])assert.match(meetingConnectionMessage(value),/Tente reconectar/);
});

test('meeting editor validates explicit access, optional duration and scheduling without accepting server fields',()=>{
 const draft={name:'  Reunião técnica  ',description:'Contexto',scheduledAt:null,duration:null,access:'company'};
 assert.equal(validateMeetingDraft(draft).name,'Reunião técnica');
 for(const patch of [{name:'x'},{access:'public'},{duration:1},{duration:481},{duration:12.5},{duration:'30'},{scheduledAt:'amanhã'},{scheduledAt:0},{description:null},{companyId:'other'},{status:'ended'},{moderator:true}])assert.throws(()=>validateMeetingDraft({...draft,...patch}));
 assert.equal(validateMeetingDraft({...draft,scheduledAt:'2027-02-01T12:30:00.000Z',duration:480,access:'approval'}).duration,480);
});
test('public room identifiers and login returns accept only exact scoped paths',()=>{
 const room='jf'+'a'.repeat(64);assert.ok(isMeetingRoom(room));assert.equal(safeReturnPath('/reuniao/'+room),'/reuniao/'+room);
 for(const value of ['*','room-name','jf'+'a'.repeat(63),'JF'+'a'.repeat(64),room+'/other'])assert.equal(isMeetingRoom(value),false);
 for(const path of ['https://outside.invalid/reuniao/'+room,'//outside.invalid','/reuniao/'+room+'?jwt=secret','/reuniao/%2e%2e','/reuniao/other'])assert.equal(safeReturnPath(path),null);
});
test('unconfirmed or stale provider state never counts as confirmed active media',()=>{
 const now=Date.now();assert.equal(meetingIsFresh({revision:1,providerError:false,providerCheckedAt:new Date(now-46000).toISOString()},now),false);
 assert.equal(meetingIsFresh({revision:1,providerError:true,providerCheckedAt:new Date(now).toISOString()},now),false);
 assert.equal(meetingIsFresh({revision:1,providerError:false,providerCheckedAt:new Date(now-1000).toISOString()},now),true);
 assert.equal(meetingIsFinal({status:'waiting'}),false);assert.equal(meetingIsFinal({status:'ended'}),true);
});

test('meeting domains require valid TLS at the pinned ingress and the exact tenant routing protocol',async()=>{
 let index=0;
 for(const fixture of [{status:200,body:{protocol:1,slug:'fixture'},ok:true},{status:200,body:{protocol:1,slug:'other'},ok:false},{status:200,body:{ready:true},ok:false},{status:302,body:{protocol:1,slug:'fixture'},ok:false},{status:200,raw:'not json',ok:false},{status:200,raw:'x'.repeat(1025),ok:false},{error:true,ok:false}]){
  const hostname='job'+index+++'.fixture.agency';let options;
  const transport=(opts,callback)=>{options=opts;const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{if(fixture.error){req.emit('error',Error('synthetic TLS failure'));return}const response=new EventEmitter();response.statusCode=fixture.status;response.resume=()=>{};callback(response);response.emit('data',Buffer.from(fixture.raw??JSON.stringify(fixture.body)));response.emit('end')};return req};
  assert.equal(await meetingHostReady(hostname,'fixture',transport),fixture.ok);
  assert.equal(options.hostname,'187.77.229.27');assert.equal(options.servername,hostname);assert.equal(options.headers.Host,hostname);assert.equal(options.rejectUnauthorized,true);assert.equal(options.path,'/api/meetings/domain-ready');
 }
 let called=false;assert.equal(await meetingHostReady('127.0.0.1','fixture',()=>{called=true}),false);assert.equal(called,false);
 for(const key of ['startWithAudioMuted','startWithVideoMuted','startSilent','startLowBandwidthMode'])assert.equal(meetingExperienceConfig[key],false);
 assert.equal(meetingExperienceConfig.startAudioMuted,-1);assert.equal(meetingExperienceConfig.startVideoMuted,-1);
 assert.match(meetingDeviceMessage('camera',{type:'gum.timeout'}),/não significa.*recusado/);
});

test('native lobby approval is a recoverable waiting state, while real connection errors remain visible',()=>{
 for(const name of ['conference.connectionError.membersOnly','conference.membersOnlyError','conference.membersOnly'])assert.equal(meetingConnectionMessage({error:{name}}),'');
 assert.match(meetingConnectionMessage({error:{name:'conference.iceFailed'}}),/rede/);
 assert.notEqual(meetingConnectionMessage({error:{name:'conference.connectionError.other'}}),'');
});
