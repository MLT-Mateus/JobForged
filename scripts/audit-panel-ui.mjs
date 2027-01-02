// Reconcile discovered routes and JSX definitions with the review ledger.
// Reachability is deliberately conservative; it is not proof of visual coverage.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import ts from 'typescript';
import {panelJsxDefinitions,writePanelLedger} from './panel-ui-model.mjs';
const folder='docs/panel-ux-review',ledgerFile=folder+'/coverage.json';
const slash=p=>p.replaceAll('\\','/'),read=p=>fs.readFileSync(p,'utf8');
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
function walk(folder){return fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(folder+'/'+entry.name):[folder+'/'+entry.name])}
const files=[...walk('app'),...walk('shared')].filter(p=>/\.(tsx?|mjs)$/.test(p));
const fileSet=new Set(files),asts=new Map(),edges=new Map();
function ast(file){if(!asts.has(file))asts.set(file,ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS));return asts.get(file)}
function resolve(from,spec){if(!spec.startsWith('.')&&!spec.startsWith('@/'))return null;const base=slash(path.normalize(spec.startsWith('@/')?spec.slice(2):path.join(path.dirname(from),spec)));return [base,...['.tsx','.ts','.mjs','/index.ts','/index.tsx'].map(ext=>base+ext)].find(p=>fileSet.has(p))||null}
function reexport(file,name,seen=new Set()){
 const key=file+':'+name;if(seen.has(key))return[];seen.add(key);
 for(const node of ast(file).statements)if(ts.isExportDeclaration(node)&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier)){
  const target=resolve(file,node.moduleSpecifier.text);if(!target)continue;
  if(node.exportClause&&ts.isNamedExports(node.exportClause)){const found=node.exportClause.elements.find(e=>e.name.text===name);if(found)return reexport(target,found.propertyName?.text||name,seen)}
 }
 return[file];
}
for(const file of files){const deps=new Set();for(const node of ast(file).statements){if(ts.isImportDeclaration(node)&&ts.isStringLiteral(node.moduleSpecifier)&&!node.importClause?.isTypeOnly){const target=resolve(file,node.moduleSpecifier.text);if(!target)continue;const named=node.importClause?.namedBindings;if(named&&ts.isNamedImports(named)){for(const item of named.elements)if(!item.isTypeOnly)for(const p of reexport(target,item.propertyName?.text||item.name.text))deps.add(p)}if(node.importClause?.name||!named)deps.add(target)}else if(ts.isExportDeclaration(node)&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier)){const target=resolve(file,node.moduleSpecifier.text);if(target)deps.add(target)}}edges.set(file,[...deps])}
const routeFiles=files.filter(f=>/^app\/app\/.*\/page\.tsx$/.test(f));
const routes=routeFiles.map((source,i)=>({id:'E'+String(i+1).padStart(2,'0'),panel:'empresa',route:'/'+source.slice(4,-9),source,entry:'canonical'}));
const order=['/app/home','/app/dashboards','/app/vagas','/app/vagas/nova','/app/vagas/[jobId]','/app/vagas/[jobId]/editar','/app/vagas/[jobId]/preview','/app/filiais','/app/candidaturas','/app/agenda','/app/videochamadas','/app/personalizacao','/app/personalizacao/previa','/app/administradores','/app/financeiro','/app/configuracoes','/app/minha-conta'];
routes.sort((a,b)=>(order.indexOf(a.route)<0?999:order.indexOf(a.route))-(order.indexOf(b.route)<0?999:order.indexOf(b.route)));routes.forEach((r,i)=>r.id='E'+String(i+1).padStart(2,'0'));
const bo=read('app/components/admin/backoffice-model.ts').split('] as const;')[0];
for(const [i,route] of [...bo.matchAll(/path:\s*'([^']*)'/g)].map(m=>'/backoffice'+m[1]).entries())routes.push({id:'B'+String(i+1).padStart(2,'0'),panel:'backoffice',route,source:route==='/backoffice'?'app/backoffice/page.tsx':'app/backoffice/[...path]/page.tsx',entry:'configured-section'});
routes.push({id:'B10',panel:'backoffice',route:'/backoffice/empresas/[companyId]',source:'app/backoffice/[...path]/page.tsx',entry:'configured-detail'});
const backofficeOrder=['/backoffice','/backoffice/empresas','/backoffice/empresas/[companyId]','/backoffice/usuarios','/backoffice/convites','/backoffice/comunicacao-interna','/backoffice/configuracoes','/backoffice/auditoria','/backoffice/seguranca','/backoffice/integracoes'];
routes.filter(route=>route.panel==='backoffice').forEach(route=>{route.id='B'+String(backofficeOrder.indexOf(route.route)+1).padStart(2,'0')});
for(const name of ['home','dashboards','vagas','agenda','candidaturas','administradores','financeiro','configuracoes','minha-conta','personalizacao','filiais']){const source='app/'+name+'/page.tsx';if(fileSet.has(source)){const code=read(source);routes.push({id:'A'+String(routes.filter(r=>r.entry==='alternative').length+1).padStart(2,'0'),panel:'empresa',route:'/'+name,source,entry:'alternative',classification:/redirect(?:WorkspaceRoute)?\(/.test(code)?'redirect':/export\s*\{[^}]*default[^}]*\}\s*from/.test(code)?'shared-implementation':'independent-entry',classificationEvidence:source})}}
function closure(file,found=new Set()){if(found.has(file))return found;found.add(file);for(const next of edges.get(file)||[])closure(next,found);return found}
function routeClosure(source){const found=closure(source);let directory=path.posix.dirname(source);while(directory&&directory!=='.'){const layout=directory+'/layout.tsx';if(fileSet.has(layout))closure(layout,found);directory=path.posix.dirname(directory)}return found}
const reachable=new Map(routes.map(route=>[route.id,routeClosure(route.source)]));
const relevant=new Set([...reachable.values()].flatMap(s=>[...s]));
const definitions=[];
for(const file of [...relevant].sort())for(const definition of panelJsxDefinitions(file,read(file)))definitions.push({...Object.fromEntries(Object.entries(definition).filter(([key])=>key!=='insert')),sourceHash:digest(read(file)),potentialConsumers:routes.filter(r=>reachable.get(r.id).has(file)).map(r=>r.id)});
fs.mkdirSync(folder,{recursive:true});
const prior=fs.existsSync(ledgerFile)?JSON.parse(read(ledgerFile)):{routes:[],instances:[]},oldRoutes=new Map(prior.routes.map(r=>[r.id,r])),oldInstances=new Map(prior.instances.map(i=>[i.id,i]));
const inventory={schemaVersion:1,baseRevision:'5a5406cee72cbf83227369c1e00fd4cfbfc97da7',revision,routes:routes.map(r=>({...r,dependencies:[...reachable.get(r.id)].filter(f=>f.endsWith('.tsx'))})),definitions};
const coverage={schemaVersion:1,revision,notes:'Source reachability is conservative. Source inspection, isolated rendering and authenticated validation are different methods. Pending/blocked entries remain in totals.',routes:routes.map(route=>({...route,...oldRoutes.get(route.id),...route,decision:oldRoutes.get(route.id)?.decision||null,verification:oldRoutes.get(route.id)?.verification||'pending',evidence:oldRoutes.get(route.id)?.evidence||[]})),instances:definitions.map(def=>{const previous=oldInstances.get(def.id),stale=previous&&previous.sourceHash!==def.sourceHash;return {...def,decision:previous?.decision||null,reason:previous?.reason||'',verification:stale?'pending':previous?.verification||'pending',evidence:stale?[]:previous?.evidence||[],...(stale?{reopened:'Source changed since last evidence'}:{})}}),removedInstanceIds:prior.instances.filter(i=>!definitions.some(d=>d.id===i.id)).map(i=>i.id)};
writePanelLedger(folder+'/inventory.json',inventory);writePanelLedger(ledgerFile,coverage);
const pending=coverage.instances.filter(i=>i.verification==='pending'),missing=coverage.routes.filter(r=>!r.evidence.length);
console.log(JSON.stringify({routes:routes.length,company:routes.filter(r=>r.panel==='empresa'&&r.entry!=='alternative').length,backoffice:routes.filter(r=>r.panel==='backoffice').length,alternatives:routes.filter(r=>r.entry==='alternative').length,sourceDefinitions:definitions.length,pendingInstances:pending.length,routesWithoutEvidence:missing.map(r=>r.id)}));
if(process.argv.includes('--require-complete')&&(pending.length||missing.length||coverage.instances.some(i=>i.verification!=='not-applicable-dom'&&i.visualAcceptance!=='approved')||coverage.routes.some(r=>r.fullAcceptance!=='approved')))process.exitCode=1;
