import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';

test('meeting APIs bind company, session, room credentials and provider-confirmed lifecycle',async()=>{
 const names=['APP_ENV','APP_PUBLIC_URL','SUPABASE_INTERNAL_URL','SUPABASE_ANON_KEY','JBFD_MEETINGS_ENABLED','JBFD_MEETINGS_URL','JBFD_MEETINGS_CONTROL_URL','JBFD_MEETINGS_JWT_SECRET','JBFD_MEETINGS_CONTROL_SECRET','JBFD_MEETINGS_N8N_WEBHOOK'];
 const saved=Object.fromEntries(names.map(k=>[k,process.env[k]])),fetcher=globalThis.fetch;
 Object.assign(process.env,{APP_ENV:'test',APP_PUBLIC_URL:'https://test.jobforged.com',SUPABASE_INTERNAL_URL:'http://meeting-gateway.fixture.invalid',SUPABASE_ANON_KEY:'fixture-public',JBFD_MEETINGS_ENABLED:'true',JBFD_MEETINGS_URL:'https://meet.test.jobforged.com',JBFD_MEETINGS_CONTROL_URL:'http://jbfd-meet-test-prosody:5280/jbfd-control',JBFD_MEETINGS_JWT_SECRET:'a'.repeat(96),JBFD_MEETINGS_CONTROL_SECRET:'b'.repeat(64)});
 delete process.env.JBFD_MEETINGS_N8N_WEBHOOK;
 const cid='85000000-0000-4000-8000-000000000011',person='85000000-0000-4000-8000-000000000001',room='jf'+'d'.repeat(64);
 let domainSlug=null,platform=false,restricted=false,code=null,providerDown=false,meeting=null,providerState=null,admit=true,ticket=null;const calls=[],providers=[];
 const base={id:randomUUID(),companyId:cid,name:'Reunião de validação',description:'Fixture de API',room,createdBy:'Fixture',createdAt:new Date().toISOString(),scheduledAt:null,duration:30,access:'company',status:'waiting',startedAt:null,endedAt:null,updatedAt:new Date().toISOString(),version:1,revision:0,pending:null,providerCheckedAt:null,providerError:false,participants:0};
 globalThis.fetch=async(url,init)=>{
  const address=String(url),body=typeof init?.body==='string'?JSON.parse(init.body):null;
  if(address.endsWith('/auth/v1/user'))return Response.json({id:person,email:'fixture@example.invalid',email_confirmed_at:'2027-01-01T00:00:00Z'});
  if(address.endsWith('/rpc/is_platform_admin'))return Response.json(platform);
  if(address.endsWith('/rpc/session_context_v1'))return Response.json({company_id:cid,role:restricted?'admin':'owner',full_name:'Fixture owner',companies:{id:cid,name:'Fixture company'}});
  if(address.endsWith('/rpc/resolve_company_domain'))return Response.json(domainSlug);
  if(address.endsWith('/rpc/read_public_company_portal'))return Response.json(null);
  if(address.endsWith('/rpc/company_meetings_v1')){
   calls.push(body);if(code==='timeout')throw new DOMException('private transport timeout','TimeoutError');if(code||restricted&&body.operation!=='list')return Response.json({code:code||'42501'},{status:400});
   if(body.operation==='list')return Response.json({items:meeting?[meeting]:[],integration:{pending:0,failed:0}});
   if(body.operation==='create'){meeting??={...base};return Response.json(meeting)}
   if(body.operation==='start'){if(!meeting.revision)meeting={...meeting,version:2,revision:1,pending:'open'};return Response.json(meeting)}
   if(body.operation==='end'){meeting={...meeting,version:meeting.version+1,revision:meeting.revision+1,pending:'end'};return Response.json(meeting)}
   throw Error('Unexpected meeting operation');
  }
  if(address.endsWith('/internal/meetings')){
   calls.push(body);
   if(body.operation==='observe'){
    if(body.payload.error){meeting={...meeting,providerError:true};return Response.json(null)}
    meeting={...meeting,status:body.payload.closed?'ended':body.payload.participants?'active':'waiting',version:meeting.version+1,pending:null,providerError:false,providerCheckedAt:new Date().toISOString()};return Response.json(meeting);
   }
   if(body.operation==='public')return Response.json({name:'Reunião de validação',companyName:'Fixture',slug:'fixture-company',canModerate:!!init.headers.Authorization,companyId:cid,room,status:meeting?.status??'waiting',access:'approval',ready:true,scheduledAt:null,duration:30});
   if(body.operation==='ticket'){ticket={room,companyId:cid,revision:meeting.revision,ticketId:randomUUID(),name:body.payload.name,moderator:!!init.headers.Authorization,expiresAt:Math.floor(Date.now()/1000)+120};return Response.json(ticket)}
   if(body.operation==='admit')return Response.json(admit);
   if(body.operation==='worker_verify')return Response.json(false);
   if(body.operation==='event_consume')return Response.json(null);
   throw Error('Unexpected private meeting operation');
  }
  if(address==='http://jbfd-meet-test-prosody:5280/jbfd-control'){
   providers.push(body);
   assert.equal(init.headers['x-jbfd-signature'],createHmac('sha256','b'.repeat(64)).update(init.body).digest('hex'));
   if(providerDown)return Response.json({}, {status:503});
   if(body.operation==='health')return Response.json({ok:true,protocol:1});
   if(body.operation==='open')providerState={room,known:true,revision:body.revision,closed:false,protected:body.protected,participants:0};
   if(body.operation==='end')providerState={...providerState,revision:body.revision,closed:true,participants:0,endedAt:Math.floor(Date.now()/1000)};
   return Response.json(providerState??{room,known:false});
  }
  throw Error('Unexpected isolated request');
 };
 try{
  const {default:worker}=await import('../dist/server/index.js');
  const request=(path,body,{cookie='jf_auth_access=fixture',origin='https://test.jobforged.com',headers={}}={})=>worker.fetch(new Request('http://localhost'+path,{method:body?'POST':'GET',headers:{host:'localhost','x-forwarded-host':'test.jobforged.com','x-forwarded-proto':'https',origin,cookie,'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})}),{ASSETS:{fetch:()=>new Response('',{status:404})}},{waitUntil(){},passThroughOnException(){}});
  assert.equal((await request('/api/company/meetings',null,{cookie:''})).status,403);
  platform=true;assert.equal((await request('/api/company/meetings')).status,403);platform=false;
  const create={operation:'create',companyId:cid,key:randomUUID(),document:{name:base.name,description:base.description,scheduledAt:null,duration:30,access:'company'}};
  assert.equal((await request('/api/company/meetings',create,{origin:'https://wrong.invalid'})).status,403);
  assert.equal((await request('/api/company/meetings',{...create,companyId:randomUUID()})).status,409);
  assert.equal((await request('/api/company/meetings',{...create,document:{...create.document,status:'ended'}})).status,400);
  restricted=true;assert.equal((await request('/api/company/meetings',create)).status,403);restricted=false;
  code='timeout';const timedOut=await request('/api/company/meetings',create);assert.equal(timedOut.status,503);assert.ok(!(await timedOut.text()).includes('private transport'));
  code='PT409';assert.equal((await request('/api/company/meetings',create)).status,409);code=null;
  const created=await request('/api/company/meetings',create);assert.equal(created.status,200);const result=await created.json();assert.equal(result.meeting.status,'waiting');assert.equal(result.meeting.pending,null);
  assert.equal(calls.find(x=>x.operation==='create').request_key,create.key);
  const ticketResponse=await request('/api/meetings/room',{room,name:'Fixture owner'});assert.equal(ticketResponse.status,200);
  const credentials=await ticketResponse.json(),[head,content,signature]=credentials.jwt.split('.'),claims=JSON.parse(Buffer.from(content,'base64url'));
  assert.equal(signature,createHmac('sha256','a'.repeat(96)).update(head+'.'+content).digest('base64url'));
  assert.equal(claims.room,room);assert.equal(claims.sub,'meet.test.jobforged.com');assert.equal(claims.context.user.companyId,cid);assert.equal(claims.context.user.moderator,true);assert.ok(claims.exp<=Date.now()/1000+121);assert.ok(!JSON.stringify(credentials).includes('fixture-public'));
  const guest=await request('/api/meetings/room',{room,name:'Convidado'},{cookie:''});assert.equal(guest.status,200);const gc=JSON.parse(Buffer.from((await guest.json()).jwt.split('.')[1],'base64url'));assert.equal(gc.context.user.moderator,false);
  assert.equal((await request('/api/meetings/room',{room:'*',name:'Convidado'})).status,404);
  const presentation=await (await request('/api/meetings/room?room='+room)).json();
  assert.equal(presentation.nativeUrl,'https://test.jobforged.com/reuniao/'+room);assert.equal(presentation.publicUrl,presentation.nativeUrl);
  const launch=await request('/api/meetings/launch?room='+room+'&join=1');assert.equal(launch.status,303);assert.equal(launch.headers.get('Location'),presentation.nativeUrl+'?join=1');
  const guestLaunch=await request('/api/meetings/launch?room='+room+'&join=1',undefined,{cookie:''});assert.equal(guestLaunch.headers.get('Location'),presentation.nativeUrl);
  const brandingResponse=await request('/api/meetings/branding?conferenceFqn='+room,undefined,{cookie:''}),branding=await brandingResponse.json();
  assert.equal(brandingResponse.status,200);assert.equal(brandingResponse.headers.get('Access-Control-Allow-Origin'),'https://meet.test.jobforged.com');
  for(const icon of ['IconMic','IconMicSlash','IconVideo','IconVideoOff','IconHangup','IconGear','IconScreenshare','IconUsers'])assert.match(branding.customIcons[icon],/<svg/);
  assert.ok(Object.keys(branding.customIcons).length>=70);assert.doesNotMatch(JSON.stringify(branding),/jwt|fixture-public|encryptedPassword/);
  assert.equal((await request('/api/meetings/branding?conferenceFqn=other')).status,404);
  const mark=await request('/api/meetings/brand-mark?room='+room);assert.equal(mark.status,302);assert.equal(mark.headers.get('Location'),'https://test.jobforged.com/brand/jobforged-symbol.svg');
  const customHeaders={'x-forwarded-host':'job.fixture.agency','x-forwarded-proto':'https'};
  domainSlug='other-company';const beforeTicket=calls.filter(c=>c.operation==='ticket').length;
  assert.equal((await request('/api/meetings/room?room='+room,undefined,{headers:customHeaders})).status,404);
  assert.equal((await request('/api/meetings/room',{room,name:'Convidado'},{headers:customHeaders,origin:'https://job.fixture.agency'})).status,404);
  assert.equal(calls.filter(c=>c.operation==='ticket').length,beforeTicket);
  domainSlug='fixture-company';assert.equal((await request('/api/meetings/room?room='+room,undefined,{headers:customHeaders})).status,200);
  const ready=await (await request('/api/meetings/domain-ready',undefined,{headers:customHeaders})).json();assert.deepEqual(ready,{ready:true,protocol:1,slug:'fixture-company'});
  domainSlug=null;

  const callback={room,ticketId:ticket.ticketId,phase:'heartbeat',protected:false,timestamp:Math.floor(Date.now()/1000)};
  assert.equal((await request('/api/meetings/provider/admit',callback)).status,403);
  const signed=value=>({'x-jbfd-signature':createHmac('sha256','b'.repeat(64)).update(JSON.stringify(value)).digest('hex')});
  assert.equal((await (await request('/api/meetings/provider/admit',callback,{headers:signed(callback)})).json()).allowed,true);
  admit=false;assert.equal((await (await request('/api/meetings/provider/admit',callback,{headers:signed(callback)})).json()).allowed,false);
  const expired={...callback,timestamp:callback.timestamp-90};assert.equal((await request('/api/meetings/provider/admit',expired,{headers:signed(expired)})).status,400);
  assert.equal((await request('/api/internal/meetings/tick',{token:'c'.repeat(64)})).status,403);
  assert.equal((await request('/api/meetings/events/consume',{token:'c'.repeat(64)})).status,403);
  providerDown=true;
  const end=await request('/api/company/meetings',{companyId:cid,operation:'end',id:meeting.id,version:meeting.version,key:randomUUID()});assert.equal(end.status,200);const unconfirmed=await end.json();assert.equal(unconfirmed.meeting.status,'waiting');assert.equal(unconfirmed.meeting.pending,'end');assert.equal(unconfirmed.meeting.providerError,true);
  providerDown=false;const listed=await (await request('/api/company/meetings')).json();assert.equal(listed.items[0].status,'ended');assert.equal(listed.items[0].pending,null);
  process.env.APP_ENV='live';const before=providers.length;const disabled=await (await request('/api/company/meetings')).json();assert.equal(disabled.enabled,false);assert.equal(providers.length,before);assert.equal((await request('/api/company/meetings',create)).status,503);
 }finally{globalThis.fetch=fetcher;for(const name of names){if(saved[name]===undefined)delete process.env[name];else process.env[name]=saved[name]}}
});
