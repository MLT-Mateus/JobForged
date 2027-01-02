import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {panelSourceFingerprint} from '../../scripts/panel-ui-model.mjs';
import {panelScenarios} from './scenarios.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER?{executablePath:process.env.TEST_BROWSER}:{})});
const base=process.env.PANELS_PREVIEW||'http://127.0.0.1:5192',out=process.env.PANELS_OUTPUT||'../outputs/panel-ux-review/interactions';
await fs.mkdir(out,{recursive:true});
const sourceFingerprint=panelSourceFingerprint(),startedAt=new Date().toISOString(),results=[],queue=panelScenarios.filter(scene=>!process.env.PANELS_SCENARIO||new RegExp(process.env.PANELS_SCENARIO).test(scene.id)).flatMap(scene=>[390,1280].flatMap(width=>['light','dark'].map(theme=>({scene,width,theme}))));
async function observe(page){return page.evaluate(()=>{const visible=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],[inert]')},open=[...document.querySelectorAll('dialog[open],[popover]:popover-open')];return{observed:[...new Set([...document.querySelectorAll('[data-jf-review],[data-jf-review-call]')].filter(visible).flatMap(e=>[e.getAttribute('data-jf-review'),e.getAttribute('data-jf-review-call')]).filter(Boolean))],layers:open.map(e=>({title:e.getAttribute('aria-label')||e.querySelector('h3')?.textContent,width:Math.round(e.getBoundingClientRect().width),height:Math.round(e.getBoundingClientRect().height)})),documentOverflow:document.documentElement.scrollWidth>innerWidth+1,focus:document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent?.slice(0,80)}})}
async function worker(){while(queue.length){const {scene,width,theme}=queue.shift(),key=`${scene.id}-${width}-${theme}`,page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'}),errors=[],steps=[];page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base+scene.route+'?'+new URLSearchParams({theme,role:scene.id.startsWith('B')?'platform':'owner',scenario:scene.scenario||'default'}),{waitUntil:'domcontentloaded',timeout:60000});await page.waitForLoadState('networkidle',{timeout:10000}).catch(()=>{});await page.locator('.admin-shell').waitFor();
  for(const [index,step] of scene.steps.entries()){
   if(step.maxWidth&&width>step.maxWidth)continue;
   const root=step.scope==='dialog'?page.locator('dialog[open]:is(:focus,:has(:focus))'):page;
   const locator=step.css?root.locator(step.css):step.label?root.getByRole('textbox',{name:step.label,exact:true}):root.getByRole(step.role||'button',{name:step.name,exact:typeof step.name==='string'});
   if(step.action==='click')await locator.nth(step.index||0).click();else if(step.action==='fill')await locator.nth(step.index||0).fill(step.value);
   else if(step.action==='press')await page.keyboard.press(step.key);
   else if(step.action==='visible')await (step.text?root.getByText(step.text,{exact:true}):locator).nth(step.index||0).waitFor({state:'visible'});
   else if(step.action==='value'&&await locator.nth(step.index||0).inputValue()!==step.value)throw Error('O rascunho foi alterado/perdido.');
   await page.waitForLoadState('networkidle',{timeout:3000}).catch(()=>{});
   const evidence=`${key}-${index+1}.png`;await page.screenshot({path:path.join(out,evidence)});steps.push({index,action:step.action,target:String(step.name||step.label||step.css),...await observe(page),evidence});
  }
  if(!steps.length){const evidence=key+'-state.png';await page.screenshot({path:path.join(out,evidence)});steps.push({...await observe(page),evidence})}
  results.push({id:scene.id,route:scene.route,width,theme,scenario:scene.scenario||'default',method:'isolated-interaction-synthetic-API',result:errors.length||steps.some(s=>s.documentOverflow)?'failed':'passed',steps,errors});
 }catch(error){const evidence=key+'-failure.png';await page.screenshot({path:path.join(out,evidence)}).catch(()=>{});const controls=await page.locator('button,a[role=button]').allTextContents().catch(()=>[]);results.push({id:scene.id,route:scene.route,width,theme,method:'isolated-interaction-synthetic-API',result:'failed',error:String(error),steps,errors,controls,evidence})}
 finally{await page.close();await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({done:results.length,id:scene.id,width,theme,result:results.at(-1).result,error:results.at(-1).error?.slice(0,120)}))}
}}
try{await Promise.all(Array.from({length:Math.max(1,Math.min(2,Number(process.env.PANELS_WORKERS)||2))},()=>worker()))}finally{const finalFingerprint=panelSourceFingerprint();await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({startedAt,finishedAt:new Date().toISOString(),sourceFingerprint,finalFingerprint,sameTree:sourceFingerprint===finalFingerprint,cases:results.length},null,2));await browser.close();if(finalFingerprint!==sourceFingerprint)process.exitCode=1}
if(results.some(r=>r.result!=='passed'))process.exitCode=1;
