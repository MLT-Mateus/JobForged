import type {NextRequest} from 'next/server';
import {readSession,requestDatabase,requireSameOrigin} from '@/app/api/auth/_server';
import {boundedJSON,meetingConfig,provider,reconcileMeeting} from '@/app/api/meetings/_server';
import {validateMeetingDraft,meetingIsFinal,type Meeting,type MeetingDirectory} from '@/app/components/meetings/meeting-model';
import {meetingLinks} from '@/app/api/meetings/presentation';
export const runtime='nodejs';
const uuid=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
async function handle(request:NextRequest,mutate=false){
 const headers=new Headers({'Cache-Control':'private, no-store',Vary:'Cookie'});
 const fail=(message:string,status:number)=>Response.json({message},{headers,status});
 if(mutate&&!requireSameOrigin(request))return fail('Origem inválida.',403);
 const session=await readSession(request,headers).catch(()=>null);
 if(!session?.company||session.platformAdmin)return fail('Acesso negado.',403);
 const config=meetingConfig();
 async function rpc(payload:Record<string,unknown>){
  const response=await requestDatabase('rpc/company_meetings_v1',session!.accessToken,payload,undefined,AbortSignal.timeout(10000));
  if(!response)throw {status:503,message:'Serviço indisponível.'};
  if(!response.ok){const {code,message}=await response.json().catch(()=>({})) as {code?:string;message?:string};throw {status:code==='42501'?403:code==='P0002'?404:code==='40001'||code==='PT409'?409:code==='54000'?429:422,message:code==='40001'||code==='PT409'&&['concurrent change','idempotency conflict'].includes(message||'')?'Esta videochamada mudou. Atualize a lista antes de tentar novamente.':code==='PT409'?'Esta ação não está disponível no estado atual. Confira a situação da reunião.':code==='42501'?'Você não tem permissão para esta operação.':code==='54000'?'O limite de Test foi atingido: até 2 salas abertas e 500 reuniões por empresa. Encerre uma sala ou arquive reuniões antigas.':'Confira os campos e o agendamento.'}}
  return response.json();
 }
 try{
  if(mutate){
   if(!config)return fail('As videochamadas ainda não estão habilitadas neste ambiente.',503);
   const body=await boundedJSON(request);
   if(body.companyId!==session.company.id)return fail('A empresa ativa mudou. Atualize a página.',409);
   if(!['create','update','start','end','cancel','protect','archive'].includes(String(body.operation))||!uuid(body.key)||body.operation!=='create'&&(!uuid(body.id)||typeof body.version!=='number'||!Number.isSafeInteger(body.version)||body.version<1))return fail('Dados da operação inválidos.',400);
   let document=body.document??null;
   if(body.operation==='create'||body.operation==='update')document=validateMeetingDraft(document);
   if(body.operation==='protect')document={access:'approval'};
   let meeting=await rpc({operation:body.operation,record_id:body.id??null,expected_version:body.version??null,request_key:body.key,document}) as Meeting;
   if(body.operation==='create'&&meeting.scheduledAt===null&&!meetingIsFinal(meeting))meeting=await rpc({operation:'start',record_id:meeting.id,expected_version:meeting.version,request_key:body.key}) as Meeting;
   meeting=await reconcileMeeting(meeting);
   return Response.json({meeting:{...meeting,...await meetingLinks(meeting)}},{headers});
  }
  const directory=await rpc({operation:'list'}) as Pick<MeetingDirectory,'items'|'integration'>;
  let available=false;
  if(config){available=await provider('health').then(()=>true,()=>false);if(available)directory.items=await Promise.all(directory.items.map(meeting=>reconcileMeeting(meeting)))}
  directory.items=await Promise.all(directory.items.map(async meeting=>({...meeting,...await meetingLinks(meeting)})));
  const history=(directory as MeetingDirectory).history;if(history)(directory as MeetingDirectory).history=await Promise.all(history.map(async meeting=>({...meeting,...await meetingLinks(meeting)})));
  return Response.json({...directory,enabled:!!config,providerAvailable:available,automationEnabled:!!config?.webhook},{headers});
 }catch(error){const e=error as {name?:string;message?:string;status?:number};if(e.name==='TimeoutError'||e.name==='AbortError')return fail('O serviço demorou para responder. Atualize a lista e tente novamente.',503);return fail(e.message||'Não foi possível concluir a operação.',e.status??400)}
}
export const GET=(request:NextRequest)=>handle(request);
export const POST=(request:NextRequest)=>handle(request,true);
