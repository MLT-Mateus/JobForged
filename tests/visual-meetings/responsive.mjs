import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),results=[];
const output=fileURLToPath(new URL('../../../outputs/meeting-evolution/',import.meta.url));await fs.mkdir(output,{recursive:true});
function viewport(){const v=new EventTarget();Object.assign(v,{width:innerWidth,height:innerHeight,offsetTop:0,offsetLeft:0,scale:1});Object.defineProperty(window,'visualViewport',{configurable:true,value:v});window.__keyboard=next=>{Object.assign(v,next);v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'))}}
async function fits(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow')}
try{
 for(const [width,height] of [[320,740],[390,844],[768,1024],[1280,900],[844,390]])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});await context.addInitScript(viewport);const p=await context.newPage();
  await p.goto(`http://127.0.0.1:5189/meeting-test?surface=workspace&theme=${theme}`);await p.getByRole('heading',{name:'Videochamadas',exact:true}).waitFor();await p.locator('.jf-meeting-card').first().waitFor();await fits(p);
  for(const button of await p.locator('.jf-touch-controls .jf-action').all())if(await button.isVisible())assert.ok(await button.evaluate(el=>el.getBoundingClientRect().height)>=44);
  await p.screenshot({path:output+`workspace-${width}-${theme}.png`,fullPage:true});
  await p.getByRole('button',{name:'Criar videochamada',exact:true}).click();const dialog=p.locator('dialog[open]');await dialog.waitFor();
  await dialog.getByLabel(/^Nome da reunião/).fill('Entrevista com a equipe de tecnologia e experiência do candidato');
  await dialog.getByLabel('Descrição (opcional)',{exact:true}).fill('Descrição longa para validar rolagem, foco e o acesso aos controles do formulário. '.repeat(12));
  await p.evaluate(({width,height})=>window.__keyboard({width:Math.min(width,390),height:Math.min(300,height-80),offsetTop:30,offsetLeft:0}),{width,height});
  await dialog.getByLabel('Duração prevista (minutos)',{exact:true}).fill('45');
  await p.waitForFunction(()=>{const r=document.querySelector('dialog[open]').getBoundingClientRect(),v=visualViewport;return r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1&&r.right<=v.width+1},{},{timeout:10000});
  const bounds=await dialog.evaluate(el=>{const r=el.getBoundingClientRect(),v=visualViewport;return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,view:{top:v.offsetTop,bottom:v.offsetTop+v.height,width:v.width}}});
  assert.ok(bounds.top>=bounds.view.top-1&&bounds.bottom<=bounds.view.bottom+1&&bounds.right<=bounds.view.width+1,JSON.stringify(bounds));
  const footer=dialog.getByRole('button',{name:'Criar videochamada',exact:true});await footer.focus();await new Promise(r=>setTimeout(r,80));assert.ok(await footer.evaluate(el=>{const r=el.getBoundingClientRect(),v=visualViewport;return r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1}));
  await p.screenshot({path:output+`keyboard-${width}-${theme}.png`});
  const popup=context.waitForEvent('page');await footer.dblclick();const child=await popup;await p.getByRole('heading',{name:'Videochamadas',exact:true}).waitFor();assert.match(p.url(),/meeting-test/);await child.waitForURL(/\/api\/meetings\/launch\?room=jf/);assert.equal(await child.evaluate(()=>window.opener),null);await child.close();
  results.push({width,height,theme,workspace:true,editor:true,keyboardSimulation:true});await context.close();
  const roomContext=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}),r=await roomContext.newPage();await r.goto(`http://127.0.0.1:5189/meeting-test?surface=room&theme=${theme}`);await r.getByRole('button',{name:'Continuar para a sala de espera'}).waitFor();await r.getByRole('link',{name:'Entrar',exact:true}).waitFor();assert.equal(await r.getByRole('link',{name:'Meu painel',exact:true}).count(),0);await fits(r);await r.getByLabel(/^Seu nome/).fill('Pessoa candidata com nome completo');await r.screenshot({path:output+`entry-${width}-${theme}.png`,fullPage:true});await roomContext.close();
 }
 console.log(JSON.stringify({cases:results.length,publicEntryCases:results.length,nativeKeyboard:false,passed:true}));await fs.writeFile(output+'matrix.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
