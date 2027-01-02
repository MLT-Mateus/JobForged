import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),results=[];
try{
 for(const scenario of ['blocked','unsupported','create-only','failure']){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  if(scenario==='blocked')await context.addInitScript(()=>{window.open=()=>null});
  if(scenario==='unsupported')await context.addInitScript(()=>{window.BroadcastChannel=undefined});
  const page=await context.newPage();await page.goto('http://127.0.0.1:5189/meeting-test?surface=workspace');await page.getByRole('button',{name:'Criar videochamada',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Criar videochamada',exact:true});await dialog.getByLabel(/^Nome da reunião/).fill('Validação da navegação');
  if(scenario==='create-only')await dialog.getByRole('checkbox',{name:'Criar e entrar em uma nova aba',exact:true}).uncheck();
  if(scenario==='failure')await page.evaluate(()=>window.__meetingFail=true);
  const popup=scenario==='failure'?context.waitForEvent('page'):null;
  await dialog.getByRole('button',{name:'Criar videochamada',exact:true}).dblclick();
  if(scenario==='failure'){
   const child=await popup;await child.getByText('Confira a página original',{exact:true}).waitFor();assert.match(await child.locator('body').innerText(),/não foi confirmada/);
   assert.equal(await dialog.getByLabel(/^Nome da reunião/).inputValue(),'Validação da navegação');await child.close();
  }else{
   const created=page.getByRole('dialog',{name:'Videochamada criada',exact:true});await created.waitFor();const link=created.getByRole('link',{name:'Abrir reunião em nova aba',exact:true});assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noopener noreferrer');assert.equal(context.pages().length,1);
  }
  assert.equal(await page.evaluate(()=>window.__meetingMutations),1);assert.match(page.url(),/meeting-test/);assert.equal(await page.locator('iframe').count(),0);results.push({scenario,passed:true,singleMutation:true,originPreserved:true,noCapture:true});await context.close();
 }
 await fs.writeFile(new URL('../../../outputs/meeting-evolution/navigation.json',import.meta.url),JSON.stringify({passed:true,results},null,2));console.log(JSON.stringify({passed:true,cases:results.length}));
}finally{await browser.close()}
