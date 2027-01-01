import {createHash,randomBytes} from 'node:crypto';
import {sessionClaimHints} from './policy.mjs';

const operations=new Set(['worker_verify','due','events_lease','event_consume','event_finish','admit','observe','public','ticket']);
export async function meetingRuntime(req,res,{allowed,upstream,pool,fetcher=fetch}){
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 if(!allowed||req.method!=='POST')return send(403,{message:'Private service'});
 try{
  const parts=[];let size=0;for await(const part of req){size+=part.length;if(size>16384)return send(413,{message:'Request too large'});parts.push(part)}
  const input=JSON.parse(Buffer.concat(parts).toString('utf8'));
  if(!operations.has(input?.operation)||!input.payload||typeof input.payload!=='object'||Array.isArray(input.payload))return send(400,{message:'Invalid operation'});
  let person=null,sid=null;
  if(['ticket','public'].includes(input.operation)&&req.headers.authorization){
   const hints=sessionClaimHints(req.headers.authorization);if(!hints)return send(401,{message:'Session required'});
   const response=await fetcher(new URL('/auth/v1/user',upstream),{headers:{Authorization:req.headers.authorization,apikey:req.headers.apikey||''},redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!response.ok||(await response.json()).id!==hints.person)return send(401,{message:'Session required'});
   person=hints.person;sid=hints.session;
  }
  const result=await pool.query('select app_private.meeting_runtime_v1($1,$2::jsonb,$3::uuid,$4::uuid) outcome',[input.operation,JSON.stringify(input.payload),person,sid]);
  return send(200,result.rows[0]?.outcome??null);
 }catch(error){const code=error?.code;return send(code==='42501'?403:code==='54000'?429:code==='22023'||code==='22P02'?400:503,{message:code==='42501'?'Acesso não autorizado.':code==='54000'?'Aguarde antes de tentar novamente.':'Não foi possível concluir a operação.'})}
}

/** Durable queue leases authorize one bounded worker call; no reusable public cron secret. */
export function startMeetingTicker({pool,applicationUpstream,applicationHost,fetcher=fetch,interval=15000}){
 if(!['test.jobforged.com','jobforged.com'].includes(applicationHost))throw Error('Unexpected meeting application host');
 let running=false,stopped=false;
 const tick=async()=>{
  if(running||stopped)return;running=true;
  try{
   const ready=await pool.query("select to_regprocedure('app_private.meeting_runtime_v1(text,jsonb,uuid,uuid)') is not null available");
   if(!ready.rows[0]?.available)return;
   const token=randomBytes(32).toString('hex'),hash=createHash('sha256').update(token).digest('hex');
   const lease=await pool.query("select app_private.meeting_runtime_v1('worker_issue',$1::jsonb) outcome",[JSON.stringify({hash})]);
   if(lease.rows[0]?.outcome!==true)return;
   await fetcher(new URL('/api/internal/meetings/tick',applicationUpstream),{method:'POST',headers:{'Content-Type':'application/json','x-forwarded-host':applicationHost,'x-forwarded-proto':'https'},body:JSON.stringify({token}),redirect:'error',signal:AbortSignal.timeout(20000)});
  }catch{/* An unconsumed lease expires; durable commands/events remain queued. No payload or credential logs. */}
  finally{running=false}
 };
 const timer=setInterval(()=>void tick(),interval);timer.unref();
 return()=>{stopped=true;clearInterval(timer)};
}
