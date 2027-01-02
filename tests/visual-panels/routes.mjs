import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {panelSourceFingerprint} from '../../scripts/panel-ui-model.mjs';
import {panelObservation} from './observation.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER?{executablePath:process.env.TEST_BROWSER}:{})});
const base=process.env.PANELS_PREVIEW||'http://127.0.0.1:5192',mode=process.env.PANELS_MATRIX||'smoke',out=process.env.PANELS_OUTPUT||'../outputs/panel-ux-review/'+mode;
await fs.mkdir(out,{recursive:true});
const inventory=JSON.parse(await fs.readFile('docs/panel-ux-review/inventory.json','utf8'));
const routes=inventory.routes.filter(r=>r.entry!=='alternative'&&(!process.env.PANELS_ROUTE||r.id===process.env.PANELS_ROUTE)&&(!process.env.PANELS_ROUTES||new RegExp(process.env.PANELS_ROUTES).test(r.id)));
const dimensions=mode==='full'?[[320,740],[390,844],[768,1024],[1280,900],[1600,1000],[844,390]]:[[390,844],[1280,900]];
const themes=mode==='smoke'?['light']:['light','dark'];
const cases=routes.flatMap(route=>dimensions.flatMap(([width,height])=>themes.map(theme=>({route,width,height,theme,scenario:mode==='states'?(process.env.PANELS_STATE||'error'):'default'}))));
const results=[],queue=[...cases];
const sourceFingerprint=panelSourceFingerprint(),startedAt=new Date().toISOString();
async function worker(){while(queue.length){const job=queue.shift(),{route,width,height,theme,scenario}=job,key=`${route.id}-${width}x${height}-${theme}-${scenario}`;const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[],errorStacks=[];page.on('pageerror',e=>{errors.push(e.message);errorStacks.push(e.stack)});page.setDefaultTimeout(8000);
 if(process.env.PANELS_TRACE_DOM)await page.addInitScript(()=>{window.__panelDomTrace=[];const remove=Node.prototype.removeChild;Node.prototype.removeChild=function(child){if(child.parentNode!==this)window.__panelDomTrace.push({parent:this.nodeName,child:child.nodeName,actualParent:child.parentNode?.nodeName,parentHtml:this.outerHTML?.slice(0,1500),childHtml:child.outerHTML?.slice(0,500),stack:new Error().stack});return remove.call(this,child)}});
 const actual=route.route.replace('[jobId]','72000000-0000-4000-8000-000000000002').replace('[companyId]','99000000-0000-4000-8000-000000000001');
 try{
  await page.goto(base+actual+'?'+new URLSearchParams({theme,scenario,role:process.env.PANELS_ROLE||(route.panel==='backoffice'?'platform':'owner')}),{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForLoadState('networkidle',{timeout:12000}).catch(()=>{});
  await page.locator('.admin-shell').waitFor({timeout:7000});
  const measurements=await page.evaluate(()=>{
   const shown=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden],[inert]')};
   const content=document.querySelector('.admin-content'),workspace=document.querySelector('.admin-workspace');
   const controls=[...(content?.querySelectorAll('button,a[href],input,select,textarea,summary,[role="switch"]')||[])].filter(shown).map(e=>{const target=e.matches('input[type=checkbox],input[type=radio],input[type=file]')?(e.closest('.jf-choice,.jf-switch,.jf-upload,.jf-multi-upload')||e):e.matches('input:not([type=color],[type=range]),textarea,select')?(e.closest('.jf-control')||e):e,b=target.getBoundingClientRect();return{tag:e.tagName,label:(e.getAttribute('aria-label')||e.getAttribute('title')||e.textContent||e.getAttribute('placeholder')||'').trim().slice(0,90),width:Math.round(b.width),height:Math.round(b.height),disabled:e.matches(':disabled'),className:typeof target.className==='string'?target.className:''}});
   const observed=new Set([...document.querySelectorAll('[data-jf-review],[data-jf-review-call]')].filter(shown).flatMap(e=>[e.getAttribute('data-jf-review'),e.getAttribute('data-jf-review-call')]).filter(Boolean));
   return{observed:[...observed],documentOverflow:document.documentElement.scrollWidth>innerWidth+1,workspaceOverflow:!!workspace&&workspace.scrollWidth>workspace.clientWidth+1,headings:[...document.querySelectorAll('.admin-content h1,.admin-content h2')].map(e=>e.textContent).slice(0,20),body:(content?.textContent||'').slice(0,300),controls,smallTargets:controls.filter(e=>!e.disabled&&(e.width<44||e.height<44))};
  });
  Object.assign(measurements,await page.evaluate(panelObservation));
  const first=key+'-first.png';await page.screenshot({path:path.join(out,first)});
  const scrolled=await page.locator('.admin-workspace').evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollTop>0});
  let last=null,tail=null;if(scrolled){last=key+'-last.png';await page.screenshot({path:path.join(out,last)});tail=await page.evaluate(panelObservation)}
  const domTrace=process.env.PANELS_TRACE_DOM?await page.evaluate(()=>window.__panelDomTrace):undefined;
  results.push({...job,route:route.route,id:route.id,actual,method:'isolated-rendered-components',errors,...(errors.length?{errorStacks}:{}),...(domTrace?{domTrace}:{}),...measurements,tail,evidence:[first,...(last?[last]:[])],result:errors.length||measurements.documentOverflow||measurements.workspaceOverflow||measurements.smallTargets.length?'failed':'passed'});
 }catch(error){await page.screenshot({path:path.join(out,key+'-failure.png')}).catch(()=>{});results.push({...job,route:route.route,id:route.id,actual,method:'isolated-rendered-components',result:'failed',error:String(error),errors,errorStacks,evidence:[key+'-failure.png']})}
 finally{await page.close();await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({done:results.length,total:cases.length,id:route.id,width,theme,result:results.at(-1).result,errors:results.at(-1).errors,smallTargets:results.at(-1).smallTargets?.length}))}
}}
try{await Promise.all(Array.from({length:Math.max(1,Math.min(2,Number(process.env.PANELS_WORKERS)||2))},()=>worker()))}finally{const finalFingerprint=panelSourceFingerprint();await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({startedAt,finishedAt:new Date().toISOString(),sourceFingerprint,finalFingerprint,sameTree:sourceFingerprint===finalFingerprint,cases:results.length,method:'isolated-real-components-synthetic-data'},null,2));if(sourceFingerprint!==finalFingerprint)process.exitCode=1;await browser.close()}
if(results.some(r=>r.result!=='passed'))process.exitCode=1;
