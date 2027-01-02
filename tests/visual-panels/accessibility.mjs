import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {panelSourceFingerprint} from '../../scripts/panel-ui-model.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER?{executablePath:process.env.TEST_BROWSER}:{})});
const axe=await fs.readFile(require.resolve('axe-core/axe.min.js'),'utf8'),base=process.env.PANELS_PREVIEW||'http://127.0.0.1:5192',out=process.env.PANELS_OUTPUT||'../outputs/panel-ux-review/accessibility';
await fs.mkdir(out,{recursive:true});
const results=[],sourceFingerprint=panelSourceFingerprint(),startedAt=new Date().toISOString();
const inventory=JSON.parse(await fs.readFile('docs/panel-ux-review/inventory.json','utf8'));
const cases=process.env.PANELS_A11Y==='all'?inventory.routes.filter(r=>r.entry!=='alternative').map(r=>({id:r.id,route:r.route,role:r.panel==='backoffice'?'platform':'owner'})):[{id:'E01',route:'/app/home',role:'owner'},{id:'E12',route:'/app/personalizacao',role:'owner'},{id:'B02',route:'/backoffice/empresas',role:'platform'},{id:'B04',route:'/backoffice/usuarios',role:'platform'}];
try{for(const scene of cases)for(const theme of ['light','dark']){
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});page.setDefaultTimeout(8000);const route=scene.route.replace('[jobId]','72000000-0000-4000-8000-000000000002').replace('[companyId]','99000000-0000-4000-8000-000000000001');
 await page.goto(base+route+'?'+new URLSearchParams({theme,role:scene.role}),{waitUntil:'domcontentloaded',timeout:60000});await page.waitForLoadState('networkidle',{timeout:12000}).catch(()=>{});await page.addScriptTag({content:axe});
 const audit=await page.evaluate(async()=>await window.axe.run(document.body,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
 results.push({id:scene.id,route,theme,scope:'page',method:'axe-automated-WCAG-tags',violations:audit.violations,incomplete:audit.incomplete.map(v=>({id:v.id,nodes:v.nodes.length}))});
 if(scene.id==='E01'||scene.id==='B02'){
  await page.getByTitle('Notificações',{exact:true}).click();await page.locator('dialog[open] .jf-notification-item').first().waitFor();
  const drawer=await page.evaluate(async()=>await window.axe.run(document.querySelector('dialog[open]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));results.push({id:scene.id,route,theme,scope:'inbox',method:'axe-automated-WCAG-tags',violations:drawer.violations,incomplete:drawer.incomplete.map(v=>({id:v.id,nodes:v.nodes.length}))});await page.screenshot({path:path.join(out,scene.id+'-'+theme+'-inbox.png')});
 }
 await page.close();await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results.filter(r=>r.id===scene.id&&r.theme===theme).map(r=>({id:r.id,theme:r.theme,scope:r.scope,violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))}))));
}}finally{const finalFingerprint=panelSourceFingerprint();await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({startedAt,finishedAt:new Date().toISOString(),sourceFingerprint,finalFingerprint,sameTree:sourceFingerprint===finalFingerprint,cases:results.length},null,2));await browser.close();if(sourceFingerprint!==finalFingerprint)process.exitCode=1}
if(results.some(r=>r.violations.length))process.exitCode=1;

