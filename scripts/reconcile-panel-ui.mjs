// Reconcile evidence without converting source reachability into visual approval.
import fs from 'node:fs';
import path from 'node:path';
import {panelDigest,panelSourceFingerprint,writePanelLedger} from './panel-ui-model.mjs';
const folder='docs/panel-ux-review',root=process.env.PANELS_EVIDENCE||'../outputs/panel-ux-review';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8')),fingerprint=panelSourceFingerprint();
const coverage=read(folder+'/coverage.json'),inventory=read(folder+'/inventory.json');
const batches=['final-full','final-full-b09','final-error','final-empty','final-journeys','final-interactions','final-surfaces','final-contexts','final-notifications','final-controls','final-accessibility'];
const scenarios=[],rejected=[],batchIndex=[],observations=new Map(),knownIds=new Set(inventory.definitions.map(d=>d.id)),unmapped=new Set();
const idsOf=value=>[...new Set([...(value.observed||[]),...(value.tail?.observed||[])])];
function addObservation(ids,ref,routeId,visibility){for(const id of ids){if(!knownIds.has(id)){unmapped.add(id);continue}if(!observations.has(id))observations.set(id,[]);observations.get(id).push({ref,routeId,visibility})}}
for(const batch of batches){
 const base=path.join(root,batch),manifestFile=path.join(base,'manifest.json'),resultFile=path.join(base,'results.json');
 if(!fs.existsSync(manifestFile)||!fs.existsSync(resultFile)){rejected.push({batch,reason:'Batch absent or incomplete'});continue}
 const manifest=read(manifestFile);
 if(!manifest.sameTree||manifest.sourceFingerprint!==fingerprint||manifest.finalFingerprint!==fingerprint){rejected.push({batch,reason:'Source fingerprint does not match the reviewed tree'});continue}
 const raw=read(resultFile),results=Array.isArray(raw)?raw:raw.results;batchIndex.push({batch,...manifest,resultsDigest:panelDigest(fs.readFileSync(resultFile)),artifactLocation:path.relative('.',base).replaceAll('\\','/')});
 for(const [index,result]of results.entries()){
  const ref=batch+'/'+index,id=result.key||result.id||result.name||result.kind||'shared',routeId=String(result.scene||id).match(/^[EB]\d\d/)?.[0]||null;
  const evidence=[...(Array.isArray(result.evidence)?result.evidence:result.evidence?[result.evidence]:[]),...(result.steps||[]).flatMap(s=>s.evidence?[s.evidence]:[])];
  for(const file of evidence)if(!fs.existsSync(path.join(base,file)))throw Error('Evidence missing: '+batch+'/'+file);
  const resultStatus=result.result||(result.violations?(result.violations.length?'failed':'passed'):result.passed===false?'failed':'passed');
  scenarios.push({ref,batch,id,routeId,route:result.route||result.scene?.route,width:result.width,height:result.height,theme:result.theme,brand:result.brand,role:result.role,scenario:result.scenario||result.kind,method:result.method||'isolated-automated-check',result:resultStatus,...(batch==='final-full-b09'?{diagnosticOnly:true}:{}),...(result.error?{error:result.error}:{}),...(result.errors?.length?{errors:result.errors}:{}),evidence});
  if(resultStatus!=='passed')continue;
  // Versions 1/2 incorrectly clipped fixed shells against zero-height body boxes.
  // Retain functional metrics, but never admit their observations as viewport proof.
  const validViewport=result.observationVisibility==='viewport-and-scroll-clips-v3-root-viewport';
  if(!result.observationVisibility||validViewport)addObservation(idsOf(result),ref,routeId,validViewport?'viewport-clipped-v3':'rendered-dom-may-be-offscreen');
  for(const [stepIndex,step]of(result.steps||[]).entries()){
   const viewport=step.observationVisibility==='viewport-and-scroll-clips-v3-root-viewport';
   if(!step.observationVisibility||viewport)addObservation(idsOf(step),ref+'/step/'+stepIndex,routeId,viewport?'viewport-clipped-v3':'rendered-dom-may-be-offscreen');
  }
 }
}
// Preserve unsuccessful attempts, replacing only their effective status by an
// exact same-source retry of the same key; never count the retry as a new case.
const retryMap=new Map(scenarios.filter(s=>s.batch==='final-contexts-retry').map(s=>[s.id,s]));
for(const scenario of scenarios)if(scenario.batch==='final-contexts'&&scenario.result!=='passed'){
 const retry=retryMap.get(scenario.id);if(retry?.result==='passed'){scenario.resolvedBy=retry.ref;scenario.originalResult=scenario.result;scenario.result='passed-after-retry'}
}
const effective=scenarios.filter(s=>s.batch!=='final-contexts-retry'&&!s.diagnosticOnly),passed=s=>['passed','passed-after-retry'].includes(s.result);
coverage.sourceFingerprint=fingerprint;coverage.schemaVersion=2;
coverage.methodology={denominator:'Conservative JSX source definitions, not DOM rows or imported-file approval.',approval:'Observed and automated checks are not a full visual/authenticated acceptance.',viewportObserver:'v3 excludes root/body layout boxes from clipping; prior v2 observation IDs rejected.',authenticated:'Pending post-publication, authorized sessions only. No permission grants or account changes.'};
for(const instance of coverage.instances){
 const refs=observations.get(instance.id)||[],structural=/(?:^|\.)(?:Fragment|Provider|Consumer|Suspense)$/.test(instance.element);
 instance.decision=structural?'structural-wrapper':refs.length?'shared-pattern-observed':'pending-conditional-or-callsite';
 instance.verification=structural?'not-applicable-dom':refs.length?'isolated-observed':'pending';
 instance.reason=structural?'React wrapper has no visual DOM of its own; descendants remain in the denominator.':refs.length?'Rendered source definition observed in synthetic scenarios; each potential consumer still requires its own evidence.':'Not observed in admitted scenarios; may be conditional, unused through this import, or a component call without forwarded data attributes. Not approved by import reachability.';
 instance.evidence=[...new Set(refs.map(r=>r.ref))];
 instance.observedConsumers=[...new Set(refs.map(r=>r.routeId).filter(Boolean))];
 instance.viewportObserved=refs.some(r=>r.visibility==='viewport-clipped-v3');
 instance.pendingConsumers=instance.potentialConsumers.filter(id=>!instance.observedConsumers.includes(id)&&!id.startsWith('A'));
 instance.visualAcceptance='pending-full-consumer-reconciliation';
 instance.authenticatedAcceptance='pending';
}
for(const route of coverage.routes){
 const represented=effective.filter(s=>s.routeId===route.id),ok=represented.filter(passed);
 route.evidence=ok.map(s=>s.ref);route.verification=route.entry==='alternative'?'source-and-http-redirect-tested':ok.length?'isolated-checked':'pending';
 route.decision=route.entry==='alternative'?'canonical-redirect-preserving-query':'retain-approved-structure-with-shared-corrections';
 route.scenarios={passed:ok.length,total:represented.length,failed:represented.filter(s=>!passed(s)).length};
 route.authenticatedAcceptance='pending';route.fullAcceptance='pending-conditional-and-authenticated-states';
 if(route.entry==='alternative')route.evidence=['tests/workspace-route.test.mjs','tests/rendered-html.test.mjs','../outputs/panel-ux-check-accepted.log'];
}
const panels=['empresa','backoffice'].map(panel=>{
 const routes=coverage.routes.filter(r=>r.panel===panel&&r.entry!=='alternative'),ids=new Set(routes.map(r=>r.id)),definitions=coverage.instances.filter(i=>i.potentialConsumers.some(id=>ids.has(id))),cases=effective.filter(s=>ids.has(s.routeId));
 return {panel,routes:{isolatedChecked:routes.filter(r=>r.verification==='isolated-checked').length,total:routes.length,fullyAccepted:0,authenticatedAccepted:0},instances:{total:definitions.length,structural:definitions.filter(i=>i.verification==='not-applicable-dom').length,isolatedObserved:definitions.filter(i=>i.verification==='isolated-observed').length,viewportObserved:definitions.filter(i=>i.viewportObserved).length,pending:definitions.filter(i=>i.verification==='pending').length,fullyAccepted:0},scenarios:{passed:cases.filter(passed).length,total:cases.length,failed:cases.filter(s=>!passed(s)).length}};
});
coverage.summary={panels,totalDefinitions:coverage.instances.length,pending:coverage.instances.filter(i=>i.verification==='pending').length,unmappedObservedIds:[...unmapped],rejectedBatches:rejected,fullCoverage:false};
coverage.openIssues=effective.filter(s=>!passed(s)).map(s=>({id:s.ref,routeId:s.routeId,state:'investigation-open',error:s.error||s.errors,evidence:s.evidence,diagnostic:scenarios.filter(r=>r.diagnosticOnly&&r.routeId===s.routeId).map(r=>r.ref),note:'An exact same-source rerun does not establish the cause or erase the unsuccessful attempt.'}));
writePanelLedger(folder+'/coverage.json',coverage);
writePanelLedger(folder+'/scenario-index.json',{schemaVersion:1,sourceFingerprint:fingerprint,artifactRoot:path.relative('.',root).replaceAll('\\','/'),batches:batchIndex,rejected,scenarios});
console.log(JSON.stringify(coverage.summary,null,2));
if(effective.some(s=>!passed(s)))process.exitCode=1;
