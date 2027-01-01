import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import {meetingRuntime,startMeetingTicker} from './meetings.mjs';
async function invoke(input,{allowed=true,authorization,pool={query:()=>{throw Error('Unexpected query')}},fetcher=()=>{throw Error('Unexpected provider request')}}={}){
 const req=Readable.from([Buffer.from(typeof input==='string'?input:JSON.stringify(input))]);req.method='POST';req.headers=authorization?{authorization,apikey:'fixture-public-key'}:{};
 let status,body;const res={writeHead:value=>{status=value},end:value=>{body=JSON.parse(value)}};
 await meetingRuntime(req,res,{allowed,upstream:new URL('http://identity.fixture.invalid'),pool,fetcher});return {status,body};
}
test('meeting coordination rejects untrusted peers, unexposed operations and oversized bodies',async()=>{
 assert.equal((await invoke({operation:'due',payload:{}},{allowed:false})).status,403);
 assert.equal((await invoke({operation:'worker_issue',payload:{}})).status,400);
 assert.equal((await invoke({operation:'due',payload:[]})).status,400);
 assert.equal((await invoke('x'.repeat(17000))).status,413);
});
test('ticket identities come from a verified native token, never from caller-selected fields',async()=>{
 const person='85000000-0000-4000-8000-000000000001',session='85000000-0000-4000-8000-000000000099';
 const authorization='Bearer fixture.'+Buffer.from(JSON.stringify({sub:person,session_id:session})).toString('base64url')+'.fixture';
 const input={operation:'ticket',payload:{person:'attacker-selected',room:'jf'+'a'.repeat(64),name:'Fixture'}};
 assert.equal((await invoke(input,{authorization,fetcher:async()=>Response.json({id:'different'})})).status,401);
 const calls=[];const response=await invoke(input,{authorization,fetcher:async()=>Response.json({id:person}),pool:{query:async(...args)=>{calls.push(args);return {rows:[{outcome:{moderator:false}}]}}}});
 assert.equal(response.status,200);assert.equal(response.body.moderator,false);assert.equal(calls[0][1][2],person);assert.equal(calls[0][1][3],session);
 assert.equal((await invoke(input,{authorization:'Bearer invalid'})).status,401);
});
test('guest ticket coordination does not invent an authenticated user or return raw SQL errors',async()=>{
 const pool={query:async(_sql,args)=>{assert.equal(args[2],null);assert.equal(args[3],null);return {rows:[{outcome:null}]}}};
 const response=await invoke({operation:'ticket',payload:{name:'Convidado'}},{pool});assert.equal(response.status,200);assert.equal(response.body,null);
 const denied=await invoke({operation:'due',payload:{}},{pool:{query:async()=>{throw Object.assign(Error('private credential SQL detail'),{code:'42501'})}}});
 assert.equal(denied.status,403);assert.ok(!JSON.stringify(denied).includes('credential'));
});
test('worker remains idle without meetings schema and stops cleanly',async()=>{
 let calls=0;const stop=startMeetingTicker({pool:{query:async()=>{calls++;return {rows:[{available:false}]}}},applicationUpstream:new URL('http://app.fixture.invalid'),applicationHost:'test.jobforged.com',interval:10,fetcher:()=>{throw Error('Unexpected worker')}});
 await new Promise(r=>setTimeout(r,45));stop();const snapshot=calls;await new Promise(r=>setTimeout(r,25));assert.ok(snapshot>0);assert.equal(calls,snapshot);
});
test('worker only sends a transient capability whose digest was leased in the database',async()=>{
 let leasedHash,seen=false;const stop=startMeetingTicker({pool:{query:async(sql,args)=>{if(sql.includes('to_regprocedure'))return {rows:[{available:true}]};leasedHash=JSON.parse(args[0]).hash;return {rows:[{outcome:true}]}}},applicationUpstream:new URL('http://app.fixture.invalid'),applicationHost:'test.jobforged.com',interval:10,fetcher:async(url,init)=>{assert.equal(String(url),'http://app.fixture.invalid/api/internal/meetings/tick');assert.equal(init.headers['x-forwarded-host'],'test.jobforged.com');assert.equal(init.headers['x-forwarded-proto'],'https');const {token}=JSON.parse(init.body);assert.equal(createHash('sha256').update(token).digest('hex'),leasedHash);seen=true;return Response.json({ok:true})}});
 await new Promise(r=>setTimeout(r,35));stop();assert.equal(seen,true);
});
