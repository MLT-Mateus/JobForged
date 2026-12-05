"use client";
import {editorChecks,normalizeJob,publicationIssues,type PublicationIssue} from './job-editor-model';
import {readJobRecord,type Job,type JobStatus} from './job-types';
export class JobRequestError extends Error{constructor(message:string,public issues:PublicationIssue[]=[]){super(issues.length?message+" "+issues.map(i=>i.message).join(" "):message)}}
async function request<T>(id?:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/company/jobs'+(id?'?id='+encodeURIComponent(id):''),{method:body?'POST':'GET',cache:'no-store',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 const data=await response.json().catch(()=>{throw new JobRequestError('O serviço de vagas retornou uma resposta inválida. Tente novamente.');}) as T&{message?:string;issues?:PublicationIssue[]};
 if(!response.ok)throw new JobRequestError(data?.message||'Não foi possível concluir a operação de vagas.',data?.issues);
 return data;
}
async function requestJob(id?:string,body?:unknown){
 const data=await request<unknown>(id,body);
 const job=readJobRecord(data);
 if(!job)throw new JobRequestError('Não foi possível ler os dados desta vaga. Tente novamente.');
 return job;
}
function document(job:Job){const {id,organizationId,createdAt,updatedAt,status,applicationsCount,version,colorToken,hasUnpublishedChanges,publishedVersion,portalReady,...fields}=normalizeJob(job);void [id,organizationId,createdAt,updatedAt,status,applicationsCount,version,colorToken,hasUnpublishedChanges,publishedVersion,portalReady];return fields;}
export const jobService={
 async listJobs(organizationId:string){
  const data=await request<unknown>();
  if(!Array.isArray(data))throw new JobRequestError('Não foi possível ler a lista de vagas. Tente novamente.');
  const jobs:Job[]=[];
  const seen=new Set<string>();
  let invalidCount=0;
  for(const entry of data){
   const job=readJobRecord(entry);
   if(!job){invalidCount++;continue;}
   if(job.organizationId!==organizationId||seen.has(job.id))continue;
   seen.add(job.id);
   jobs.push(job);
  }
  return {jobs,invalidCount};
 },
 async getJobById(id:string){
  const data=await request<unknown>(id);
  if(data===null)return null;
  const job=readJobRecord(data);
  if(!job||job.id.toLowerCase()!==id.toLowerCase())throw new JobRequestError('Não foi possível ler os dados desta vaga. Tente novamente.');
  return job;
 },
 async context(companyId:string){return request<{portalReady:boolean}>(undefined,{operation:'context',companyId})},
 async validate(job:Job){return request<{issues:PublicationIssue[];canPublish:boolean}>(undefined,{operation:'validate',companyId:job.organizationId,id:job.id||undefined,document:document(job)})},
 async createJob(job:Job){return requestJob(undefined,{operation:'save',companyId:job.organizationId,document:document(job)})},
 async updateJob(id:string,job:Job){return requestJob(undefined,{operation:'save',id,companyId:job.organizationId,version:job.version,document:document(job)})},
 async setColor(job:Job,colorToken:number){return requestJob(undefined,{operation:'color',id:job.id,companyId:job.organizationId,version:job.version,document:{colorToken}})},
 async publish(job:Job){return requestJob(undefined,{operation:'publish',id:job.id,companyId:job.organizationId,version:job.version})},
 async duplicateJob(id:string){const source=await this.getJobById(id);if(!source)throw Error('Vaga não encontrada.');return this.createJob({...source,id:'',title:('Cópia de '+source.title).slice(0,120),status:'Rascunho',lgpd:false,applicationDeadline:'',currentStep:0})},
 async changeJobStatus(id:string,status:JobStatus,observed?:Job){const job=observed||await this.getJobById(id);if(!job)throw Error('Vaga não encontrada.');return requestJob(undefined,{operation:'status',id,companyId:job.organizationId,version:job.version,status})},
 async archiveJob(id:string){return this.changeJobStatus(id,'Arquivada')},
 async deleteJob(id:string,observed?:Job){const job=observed||await this.getJobById(id);if(!job)throw Error('Vaga não encontrada.');await request(undefined,{operation:'delete',id,companyId:job.organizationId,version:job.version})},
};
export function getCompletion(job:Job){const required=editorChecks(job),optional=[job.experience,job.weeklyHours,job.benefits.length,job.teamDescription,job.education];const score=Math.round(required.filter(c=>c.done).length/required.length*100);return {score,optionalDone:optional.filter(Boolean).length,optionalTotal:optional.length,requiredDone:required.filter(c=>c.done).length,requiredTotal:required.length,quality:score===100?'Completa':'Em preparação',canPublish:publicationIssues(job).length===0};}
