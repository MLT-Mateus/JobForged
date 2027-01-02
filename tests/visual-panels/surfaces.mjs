// Read-only exploration of presentation branches. Never submits a form or toggles media.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {panelSourceFingerprint} from '../../scripts/panel-ui-model.mjs';
import {panelObservation} from './observation.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER?{executablePath:process.env.TEST_BROWSER}:{})});
const base=process.env.PANELS_PREVIEW||'http://127.0.0.1:5192',out=process.env.PANELS_OUTPUT||'../outputs/panel-ux-review/surfaces',sourceFingerprint=panelSourceFingerprint(),startedAt=new Date().toISOString(),results=[];
await fs.mkdir(out,{recursive:true});const inventory=JSON.parse(await fs.readFile('docs/panel-ux-review/inventory.json','utf8'));
const queue=inventory.routes.filter(r=>r.entry!=='alternative'&&(!process.env.PANELS_ROUTES||new RegExp(process.env.PANELS_ROUTES).test(r.id))).flatMap(route=>[390,1280].flatMap(width=>['light','dark'].map(theme=>({route,width,theme}))));
const opener=/^(?:Editar(?: cadastro| dados| configurações| empresa)?|Ver detalhes(?: de .+)?|Detalhes|Novo compromisso|Nova filial|Criar com IA|Criar videochamada|Convidar|Alterar senha|Alterar e-mail|Adicionar banner|Novo comunicado|Configurar)$/;
async function observe(page){return page.evaluate(()=>{const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],[inert]')};return{observed:[...new Set([...document.querySelectorAll('[data-jf-review],[data-jf-review-call]')].filter(visible).flatMap(e=>[e.getAttribute('data-jf-review'),e.getAttribute('data-jf-review-call')]).filter(Boolean))],overflow:document.documentElement.scrollWidth>innerWidth+1,headings:[...document.querySelectorAll('h1,h2,h3')].filter(visible).map(e=>e.textContent).slice(0,30)}})}
async function worker(){while(queue.length){const {route,width,theme}=queue.shift(),page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'}),errors=[],steps=[],key=`${route.id}-${width}-${theme}`;page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 const record=async label=>{const evidence=key+'-'+steps.length+'.png';await page.screenshot({path:path.join(out,evidence)});steps.push({label,evidence,...await observe(page),...await page.evaluate(panelObservation)})};
 const scope=async()=>{const modal=page.locator('dialog[open]:is(:focus,:has(:focus))');return await modal.count()?modal:page.locator('.admin-content')};
 const details=async()=>{for(let i=0;i<30;i++){const closed=(await scope()).locator('details:not([open])>summary');let opened=false;for(const item of await closed.all()){if(await item.isVisible()){const detailLabel=(await item.textContent()).slice(0,100);await item.click();await record('Detalhe: '+detailLabel);opened=true;break}}if(!opened)break}};
 const menus=async()=>{const candidates=(await scope()).locator(':is(.jf-select__control,.jf-multiselect__control,.jf-date__control,.jf-focus-group>button,.jf-status-help__trigger)'),seen=new Set();for(const item of await candidates.all()){if(!await item.isVisible()||!await item.isEnabled())continue;const name=await item.getAttribute('aria-label')||await item.textContent();if(seen.has(name))continue;seen.add(name);await item.click();await record('Opções: '+name.slice(0,100));await page.keyboard.press('Escape')}};
 try{
  const actual=route.route.replace('[jobId]','72000000-0000-4000-8000-000000000002').replace('[companyId]','99000000-0000-4000-8000-000000000001');await page.goto(base+actual+'?'+new URLSearchParams({role:route.panel==='backoffice'?'platform':'owner',theme}),{waitUntil:'domcontentloaded',timeout:60000});await page.locator('.admin-shell').waitFor();await page.waitForLoadState('networkidle',{timeout:12000}).catch(()=>{});
  await record('Estado inicial');
  // Capture every internal tab/step in the initial route, then its disclosure and options.
  const initialTabs=await page.locator('.admin-content .jf-workspace-tabs>button,.job-editor-aside nav>button').all();
  if(!initialTabs.length){await details();await menus()}
  for(const tab of initialTabs){if(!await tab.isVisible()||!await tab.isEnabled())continue;const name=(await tab.textContent()).trim();await tab.click();await page.waitForLoadState('networkidle',{timeout:5000}).catch(()=>{});await record('Aba/etapa: '+name);await details();await menus()}
  const actions=page.locator('.admin-content button:not(dialog *)');const names=[...new Set((await actions.all()).length?await actions.evaluateAll((buttons)=>buttons.filter(e=>!e.disabled&&e.getBoundingClientRect().height>0).map(e=>(e.getAttribute('aria-label')||e.textContent||'').trim())):[])].filter(name=>opener.test(name));
  for(const name of names){const button=page.getByRole('button',{name,exact:true}).first();if(!await button.isVisible()||!await button.isEnabled())continue;await button.click();await page.waitForLoadState('networkidle',{timeout:5000}).catch(()=>{});await record('Abrir: '+name);await details();await menus();if(await page.locator('dialog[open]').count()){await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'})}}
  results.push({id:route.id,route:route.route,width,theme,method:'isolated-read-only-disclosures-tabs-and-popovers',result:errors.length||steps.some(s=>s.overflow)?'failed':'passed',errors,steps});
 }catch(error){await record('Falha').catch(()=>{});results.push({id:route.id,route:route.route,width,theme,result:'failed',error:String(error),errors,steps})}
 finally{await page.close();await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({done:results.length,id:route.id,width,theme,result:results.at(-1).result,steps:steps.length,error:results.at(-1).error?.slice(0,150)}))}
}}
try{await Promise.all(Array.from({length:Math.max(1,Math.min(2,Number(process.env.PANELS_WORKERS)||1))},()=>worker()))}finally{const finalFingerprint=panelSourceFingerprint();await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({startedAt,finishedAt:new Date().toISOString(),sourceFingerprint,finalFingerprint,sameTree:sourceFingerprint===finalFingerprint,cases:results.length},null,2));await browser.close();if(sourceFingerprint!==finalFingerprint)process.exitCode=1}
if(results.some(r=>r.result!=='passed'))process.exitCode=1;
