import assert from 'node:assert/strict';
import test from 'node:test';
import {loadTs} from './load-ts-module.mjs';
const {emptyJob}=await loadTs(new URL('../app/components/jobs/job-types.ts',import.meta.url));
const {editorChecks,publicationIssues,normalizeJob,sectionIndex,applicationFeedback}=await loadTs(new URL('../app/components/jobs/job-editor-model.ts',import.meta.url));
const {jobService,getCompletion}=await loadTs(new URL('../app/components/jobs/job-service.ts',import.meta.url));
export const complete={...emptyJob('company'),title:'Analista',area:'Tecnologia',contractType:'Efetivo - CLT',modality:'Remoto',remoteScope:'Brasil',branchIds:['unit'],city:'Brasília',state:'DF',journey:'Flexível',description:'Atendimento a clientes.',attributions:'Responder chamados.',requirements:['Comunicação escrita'],lgpd:true,portalReady:true};
test('ten essentials; salary, level, benefits and accessibility are optional',()=>{
 assert.equal(editorChecks(complete).length,10);assert.deepEqual(publicationIssues(complete),[]);
 for(const key of ['title','area','contractType','modality','remoteScope','journey','description','attributions','requirements','positions']){const value=key==='requirements'?[]:key==='positions'?0:'';assert.equal(editorChecks({...complete,[key]:value}).filter(c=>!c.done).length,1,key)}
 assert.equal(editorChecks({...complete,requirements:[],noPrerequisites:true}).every(c=>c.done),true);
 assert.equal(editorChecks({...complete,modality:'Presencial',branchIds:[],city:'Brasília',state:'DF'}).find(c=>c.key==='branchIds').done,false);
 assert.equal(editorChecks({...complete,journey:'Escala',schedule:''}).find(c=>c.key==='journey').done,false);
 assert.equal(editorChecks({...complete,contractType:'invented'}).find(c=>c.key==='contractType').done,false);
 assert.equal(editorChecks({...complete,journey:'invented'}).find(c=>c.key==='journey').done,false);
 assert.equal(normalizeJob({...complete,contractType:'PJ'}).contractType,'Prestador de Serviço');
});
test('publication conditions are separate and malformed optional data can be removed',()=>{
 assert.deepEqual(publicationIssues({...complete,example:true,lgpd:false,portalReady:false}).map(i=>i.key),['lgpd','example','portal']);
 for(const patch of [{salaryMin:'2000',salaryMax:'1000'},{applicationDeadline:'2030-02-30'},{contactEmail:'invalid'},{contactPhone:'12'},{description:'<p>&nbsp;</p>'},{description:'\n\t '},{description:'x'.repeat(5001)},{careerPlan:'x'.repeat(5001)},{title:'x'.repeat(121)}])assert.ok(publicationIssues({...complete,...patch}).length);
 assert.deepEqual(publicationIssues({...complete,salaryMin:'',salaryMax:'',applicationDeadline:'',contactEmail:'',contactPhone:''}),[]);
});
test('normalization and feedback use applied content; legacy routes survive',()=>{
 const current=normalizeJob({...complete,description:'<b>Suporte</b>',attributions:'Responder\nOrientar',modality:'Home Office'});
 assert.equal(current.summary,'Suporte');assert.deepEqual(current.responsibilities,['Responder','Orientar']);assert.equal(current.modality,'Remoto');assert.deepEqual(current.stages,[]);
 assert.match(applicationFeedback(current),/10 dados essenciais/);assert.match(applicationFeedback({...current,requirements:[],noPrerequisites:false}),/requisitos/);
 assert.doesNotMatch(applicationFeedback(current),/falta.*salário/i);
 assert.deepEqual(['sobre','atribuicoes','beneficios','perfil','processo','revisao'].map(sectionIndex),[0,1,1,1,2,2]);
});

test('private vacancy reads keep legacy records usable when other records are malformed',async()=>{
 const company='20000000-0000-4000-8000-000000000001';
 const foreignCompany='20000000-0000-4000-8000-000000000002';
 const id='20000000-0000-4000-8000-000000000003';
 const currentId='20000000-0000-4000-8000-000000000004';
 const legacy={id,organizationId:company,status:'Rascunho',version:4,title:'Vaga antiga',summary:'Descrição anterior',responsibilities:['Primeira atividade'],requirements:['Requisito válido',null],benefits:null};
 const current={...complete,id:currentId,organizationId:company,version:7,status:'Publicada',publishedVersion:6,hasUnpublishedChanges:true};
 const originalFetch=globalThis.fetch;
 let payload=[legacy,null,{id,organizationId:company},current,{...current,id:'20000000-0000-4000-8000-000000000005',organizationId:foreignCompany}];
 globalThis.fetch=async()=>Response.json(payload);
 try{
  const {jobs,invalidCount}=await jobService.listJobs(company);
  assert.equal(invalidCount,2);
  assert.deepEqual(jobs.map(job=>job.id),[id,currentId]);
  const [restored,saved]=jobs;
  assert.equal(restored.description,legacy.summary);
  assert.equal(restored.attributions,legacy.responsibilities[0]);
  assert.deepEqual(restored.requirements,['Requisito válido']);
  assert.deepEqual(restored.benefits,[]);
  assert.equal(restored.version,4);
  assert.equal(restored.schemaVersion,undefined);
  assert.ok(getCompletion(restored).score>0);
  assert.ok(publicationIssues(restored).some(issue=>issue.key==='journey'));
  assert.equal(saved.description,current.description);
  assert.equal(saved.publishedVersion,6);
  assert.equal(saved.hasUnpublishedChanges,true);
  payload=legacy;
  assert.deepEqual(await jobService.getJobById(id),restored);
  await assert.rejects(jobService.listJobs(company),/lista de vagas/);
  payload=null;
  assert.equal(await jobService.getJobById(id),null);
  payload={...legacy,id:'invalid'};
  await assert.rejects(jobService.getJobById(id),/dados desta vaga/);
 }finally{globalThis.fetch=originalFetch;}
});
