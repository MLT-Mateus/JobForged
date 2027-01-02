// Actual components with synthetic APIs. This is not a physical keyboard/device test.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {panelSourceFingerprint} from '../../scripts/panel-ui-model.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER?{executablePath:process.env.TEST_BROWSER}:{})});
const base=process.env.PANELS_PREVIEW||'http://127.0.0.1:5192',out=process.env.PANELS_OUTPUT||'../outputs/panel-ux-review/contexts',axe=await fs.readFile(require.resolve('axe-core/axe.min.js'),'utf8');
await fs.mkdir(out,{recursive:true});
const results=[],sourceFingerprint=panelSourceFingerprint(),startedAt=new Date().toISOString();
function installViewport(){const viewport=new EventTarget();Object.assign(viewport,{height:innerHeight,width:innerWidth,offsetTop:0,offsetLeft:0,scale:1});Object.defineProperty(window,'visualViewport',{configurable:true,value:viewport});window.__keyboard=next=>{Object.assign(viewport,next);viewport.dispatchEvent(new Event('resize'));viewport.dispatchEvent(new Event('scroll'))}}
const scenes=[{id:'E01',route:'/app/home',open:page=>page.getByTitle('Notificações',{exact:true}).click()},{id:'E09',route:'/app/candidaturas',open:page=>page.getByRole('button',{name:'Abrir',exact:true}).first().click()},{id:'E14',route:'/app/administradores',open:page=>page.getByRole('button',{name:'Ver detalhes de Pessoa da equipe 2',exact:true}).click()},{id:'B02',route:'/backoffice/empresas',open:page=>page.getByTitle('Notificações',{exact:true}).click()}];
async function observed(page){return page.evaluate(()=>[...new Set([...document.querySelectorAll('[data-jf-review],[data-jf-review-call]')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&!e.closest('[hidden],[inert]')}).flatMap(e=>[e.getAttribute('data-jf-review'),e.getAttribute('data-jf-review-call')]).filter(Boolean))])}
async function run(job){const page=await browser.newPage({viewport:{width:job.width,height:job.height||844},reducedMotion:'reduce'}),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(installViewport);const evidence=job.key+'.png';
 try{await page.goto(base+job.scene.route+'?'+new URLSearchParams({role:job.scene.id.startsWith('B')?'platform':'owner',theme:job.theme,brand:job.brand||'default'}),{waitUntil:'domcontentloaded',timeout:60000});await page.locator('.admin-shell').waitFor();await page.waitForLoadState('networkidle',{timeout:15000}).catch(()=>{});await job.scene.open(page);await page.locator('dialog[open]').last().waitFor();
  if(job.kind==='palette'){
   await page.addScriptTag({content:axe});const audit=await page.evaluate(async()=>await window.axe.run(document.querySelector('dialog[open]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
   assert.deepEqual(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],'Acessibilidade da camada empresarial');
   const shell=page.locator('.admin-shell');assert.equal(await shell.getAttribute('data-theme'),job.theme);
   if(job.scene.id==='B02')assert.equal(await shell.evaluate(e=>e.classList.contains('company-branding')),false,'BackOffice mantém a marca da plataforma');
  }else{
   await page.evaluate(({width,height})=>window.__keyboard({width,height:Math.min(300,height-70),offsetTop:30,offsetLeft:0}),{width:job.width,height:job.height||844});
   await page.locator('dialog[open][data-viewport-compact]').last().waitFor();
   const dialog=page.locator('dialog[open]').last();
   if(job.scene.id==='E04')await dialog.locator('textarea').fill('Rascunho mantido com teclado aberto.');
   if(job.scene.id==='B07')await dialog.getByRole('textbox',{name:'Nome da plataforma',exact:true}).fill('Rascunho mantido com teclado aberto.');
   const targets=await dialog.locator('input:not([type=file],[type=hidden]),textarea,button:not(:disabled)').all();
   for(const target of targets){if(!await target.isVisible())continue;await target.focus();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const visible=await target.evaluate(e=>{const box=(e.closest('.jf-control,.jf-choice')||e).getBoundingClientRect(),container=e.closest('.jf-widget-dialog__body,.jf-widget-dialog__footer,.jf-widget-dialog__header')?.getBoundingClientRect(),v=visualViewport;return box.left>=v.offsetLeft-1&&box.right<=v.offsetLeft+v.width+1&&box.top>=Math.max(container?.top||0,v.offsetTop)-1&&box.bottom<=Math.min(container?.bottom||Infinity,v.offsetTop+v.height)+1});assert.ok(visible,'Campo/ação focalizado deve permanecer na área visível')}
   const bounds=await dialog.boundingBox();assert.ok(bounds.x>=-1&&bounds.x+bounds.width<=job.width+1&&bounds.y>=29&&bounds.y+bounds.height<=Math.min(300,(job.height||844)-70)+31,'Diálogo dentro do viewport visual');
  }
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:path.join(out,evidence)});results.push({...job,scene:job.scene.id,route:job.scene.route,result:'passed',evidence,observed:await observed(page),method:job.kind==='palette'?'isolated-brand-layer-and-axe':'simulated-visual-viewport-and-keyboard-focus'});
 }catch(error){await page.screenshot({path:path.join(out,evidence)}).catch(()=>{});results.push({...job,scene:job.scene.id,route:job.scene.route,result:'failed',error:String(error),errors,evidence})}
 finally{await page.close();await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({done:results.length,key:job.key,result:results.at(-1).result,error:results.at(-1).error}))}
}
const palettes=scenes.flatMap(scene=>[390,1280].flatMap(width=>['light','dark'].flatMap(theme=>['default','light','dark','saturated'].map(brand=>({key:`${scene.id}-${width}-${theme}-${brand}`,scene,width,theme,brand,kind:'palette'})))));
const keyboardScenes=[scenes[0],scenes[1],{id:'E04',route:'/app/vagas/nova',open:page=>page.getByRole('button',{name:'Criar com IA',exact:true}).click()},{id:'B07',route:'/backoffice/configuracoes',open:page=>page.getByRole('button',{name:'Editar configurações',exact:true}).click()}];
const keyboards=keyboardScenes.flatMap(scene=>[[320,740],[390,844],[768,1024],[1280,900],[844,390]].flatMap(([width,height])=>['light','dark'].map(theme=>({key:`${scene.id}-${width}-${theme}-keyboard`,scene,width,height,theme,kind:'keyboard'}))));
const queue=(process.env.PANELS_CONTEXT==='keyboard'?keyboards:process.env.PANELS_CONTEXT==='palette'?palettes:[...palettes,...keyboards]).filter(job=>!process.env.PANELS_CASE||new RegExp(process.env.PANELS_CASE).test(job.key));
async function worker(){while(queue.length)await run(queue.shift())}
try{await Promise.all(Array.from({length:Math.max(1,Math.min(2,Number(process.env.PANELS_WORKERS)||2))},()=>worker()))}finally{const finalFingerprint=panelSourceFingerprint();await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({startedAt,finishedAt:new Date().toISOString(),sourceFingerprint,finalFingerprint,sameTree:sourceFingerprint===finalFingerprint,cases:results.length},null,2));await browser.close();if(sourceFingerprint!==finalFingerprint)process.exitCode=1}
if(results.some(r=>r.result!=='passed'))process.exitCode=1;
