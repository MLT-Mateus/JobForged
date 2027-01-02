import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),results=[],errors=[];
const out=new URL('../../../outputs/job-chat-ui/',import.meta.url);
await fs.mkdir(out,{recursive:true});
async function prepare(viewport,theme='light'){
 const context=await browser.newContext({viewport,reducedMotion:'reduce'});
 await context.addInitScript(()=>{
  const visible=new EventTarget();Object.assign(visible,{width:innerWidth,height:innerHeight,offsetTop:0,offsetLeft:0,scale:1});Object.defineProperty(window,'visualViewport',{value:visible,configurable:true});window.__keyboard=bounds=>{Object.assign(visible,bounds);visible.dispatchEvent(new Event('resize'))};
  const original=window.fetch.bind(window);window.__chatQA={requests:[],mode:'success'};
  window.fetch=async(input,init)=>{
   if(String(input)!=='/api/company/jobs/assistant')return original(input,init);
   const qa=window.__chatQA;qa.requests.push(JSON.parse(init.body));
   if(qa.mode==='error')return Response.json({message:'Falha simulada. Sua mensagem foi preservada.'},{status:503});
   const reply=('Resposta de validação com várias linhas.\n'.repeat(10))+'https://example.invalid/'+('caminho-sem-espacos'.repeat(25));
   const done={type:'done',reply,patch:qa.mode==='proposal'?{title:'Analista de suporte',description:reply}:{},branches:[],coverage:{completed:[],missing:[]}};
   if(qa.mode==='stream')return new Response(new ReadableStream({start(controller){const encoder=new TextEncoder();controller.enqueue(encoder.encode(JSON.stringify({type:'reply',text:reply})+'\n'));qa.more=()=>controller.enqueue(encoder.encode(JSON.stringify({type:'reply',text:reply+'\nNovas informações.\n'.repeat(20)})+'\n'));qa.finish=()=>{controller.enqueue(encoder.encode(JSON.stringify(done)+'\n'));controller.close()}}}),{headers:{'Content-Type':'application/x-ndjson'}});
   return new Response(JSON.stringify(done)+'\n',{headers:{'Content-Type':'application/x-ndjson'}});
  };
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5191/chat-test?theme='+theme);await page.getByRole('button',{name:'Criar com IA',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Criar vaga com IA'});await dialog.waitFor();
 return {context,page,dialog,input:page.getByLabel('Mensagem',{exact:true}),send:page.getByRole('button',{name:'Enviar mensagem',exact:true})};
}
async function visibleControl(locator,page,min=0){
 const measured=await locator.evaluate((el,min)=>{const r=el.getBoundingClientRect(),v=visualViewport,f=el.closest('.jf-widget-dialog__footer'),b=f?.getBoundingClientRect();return {visible:r.left>=v.offsetLeft-1&&r.right<=v.offsetLeft+v.width+1&&r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1&&r.height>=min,unclipped:!b||(r.top>=b.top-1&&r.bottom<=b.bottom+1),id:el.id,label:el.getAttribute('aria-label'),rect:r.toJSON(),viewport:{top:v.offsetTop,left:v.offsetLeft,width:v.width,height:v.height}}},min);
 if(!measured.visible||!measured.unclipped){await page.screenshot({path:fileURLToPath(new URL('failure.png',out))});console.log(JSON.stringify(measured))}
 assert(measured.visible,'Control outside visible viewport');assert(measured.unclipped,'Control clipped by footer');
}

try{
 for(const theme of ['light','dark'])for(const [width,height] of [[320,740],[390,844],[768,1024],[1280,900],[1756,910],[844,390]]){
  const {context,page,dialog,input,send}=await prepare({width,height},theme);
  await page.waitForFunction(()=>document.querySelector('dialog')?.getBoundingClientRect().right<=innerWidth+1);
  const box=await dialog.boundingBox();assert(Math.abs(box.width-Math.min(width,620))<2);assert(box.x>=-1&&box.x+box.width<=width+1);
  await visibleControl(page.getByRole('button',{name:'Fechar',exact:true}),page,44);assert(await send.isDisabled());
  await page.screenshot({path:fileURLToPath(new URL(`chat-${width}-${theme}.png`,out))});
  const initial=await input.evaluate(el=>el.clientHeight);await input.fill('Linha detalhada para a vaga.\n'.repeat(70));
  const grown=await input.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight,font:parseFloat(getComputedStyle(el).fontSize)}));assert(grown.height>initial||height<480);assert(grown.scroll>grown.height);assert(grown.font>=16);
  await visibleControl(input,page);await visibleControl(send,page,44);
  await input.fill('Primeira linha');await input.press('End');await input.press('Enter');await input.pressSequentially('Segunda linha');assert.equal(await input.inputValue(),'Primeira linha\nSegunda linha');assert.equal(await page.evaluate(()=>window.__chatQA.requests.length),0);
  await input.press('Control+Enter');await page.waitForFunction(()=>window.__chatQA.requests.length===1&&document.querySelector('.job-chat-log').getAttribute('aria-busy')==='false');assert.equal(await input.inputValue(),'');assert.equal(await page.evaluate(()=>window.__chatQA.requests[0].message),'Primeira linha\nSegunda linha');assert((await input.evaluate(el=>el.clientHeight))<=initial+1);
  assert(await page.locator('.job-chat-log').evaluate(el=>el.scrollWidth<=el.clientWidth+1));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await input.fill('Mensagem longa\n'.repeat(200));await page.evaluate(()=>window.__keyboard({height:280,offsetTop:20}));await page.waitForFunction(()=>Math.abs(document.querySelector('dialog').getBoundingClientRect().height-280)<1);
  await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('#job-chat-input')).maxHeight)<=56,{},{timeout:5000});
  await page.waitForFunction(()=>{const el=document.querySelector('#job-chat-input');return el.scrollHeight-el.clientHeight-el.scrollTop<=2});
  await visibleControl(input,page);await visibleControl(send,page,44);await visibleControl(page.getByRole('button',{name:'Fechar',exact:true}),page,44);await visibleControl(page.getByRole('button',{name:'Anexar arquivo',exact:true}),page,44);await visibleControl(page.getByRole('button',{name:'Gravar áudio',exact:true}),page,44);
  await page.screenshot({path:fileURLToPath(new URL(`keyboard-${width}-${theme}.png`,out))});
  await page.evaluate(()=>window.__keyboard({height:innerHeight,offsetTop:0}));await input.fill('Rascunho preservado');await page.getByRole('button',{name:'Fechar',exact:true}).click();await dialog.waitFor({state:'hidden'});await page.getByRole('button',{name:'Criar com IA',exact:true}).click();assert.equal(await input.inputValue(),'Rascunho preservado');
  results.push({width,height,theme,drawerWithinViewport:true,textareaGrowsAndResets:true,multilineAndExplicitSend:true,longTextWraps:true,keyboardControlsVisible:true,draftPreserved:true});await context.close();
 }
 const {context,page,dialog,input,send}=await prepare({width:1280,height:800});
 await page.evaluate(()=>window.__chatQA.mode='proposal');await input.fill('Gerar proposta de validação');await send.click();await page.getByText(/Revisar dados sugeridos/).click();await page.getByRole('button',{name:'Aplicar ao formulário',exact:true}).click();assert.equal(await page.getByLabel('Cargo aplicado').textContent(),'Analista de suporte');
 for(let i=0;i<3;i++){await input.fill('Outra mensagem '+i);await input.press('Control+Enter');await page.waitForFunction(()=>document.querySelector('.job-chat-log').getAttribute('aria-busy')==='false')}
 await page.evaluate(()=>window.__chatQA.mode='stream');await input.fill('Resposta em andamento');await send.click();await page.waitForFunction(()=>typeof window.__chatQA.more==='function');
 await page.locator('.job-chat-log').evaluate(el=>{el.scrollTop=0;el.dispatchEvent(new Event('scroll',{bubbles:true}))});await page.getByRole('button',{name:'Mensagens recentes',exact:true}).waitFor();const before=await page.locator('.job-chat-log').evaluate(el=>el.scrollTop);
 await page.evaluate(()=>window.__chatQA.more());await page.waitForTimeout(150);assert(Math.abs((await page.locator('.job-chat-log').evaluate(el=>el.scrollTop))-before)<2);await page.getByRole('button',{name:'Mensagens recentes',exact:true}).click();await page.waitForFunction(()=>{const el=document.querySelector('.job-chat-log');return el.scrollHeight-el.clientHeight-el.scrollTop<4});await page.evaluate(()=>window.__chatQA.finish());await page.waitForFunction(()=>document.querySelector('.job-chat-log').getAttribute('aria-busy')==='false');
 await page.evaluate(()=>window.__chatQA.mode='error');await input.fill('Texto que deve voltar após falha');await send.click();await page.getByRole('alert').waitFor();assert.equal(await input.inputValue(),'Texto que deve voltar após falha');
 await page.locator('input[type=file]').setInputFiles({name:'briefing-'+('arquivo-longo'.repeat(10))+'.txt',mimeType:'text/plain',buffer:Buffer.from('Descrição sintética de uma oportunidade.')});await page.locator('.job-chat-attachment').waitFor();assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await page.screenshot({path:fileURLToPath(new URL('attachments-error.png',out))});
 await page.getByRole('button',{name:/^Remover briefing-/}).click();await page.getByRole('button',{name:'Fechar',exact:true}).click();await dialog.waitFor({state:'hidden'});await page.getByRole('button',{name:'Painel padrão',exact:true}).click();const standard=await page.getByRole('dialog',{name:'Painel padrão'}).boundingBox();assert(Math.abs(standard.width-440)<2&&Math.abs(standard.x+standard.width-1280)<2);await context.close();
 const panned=await prepare({width:768,height:800});await panned.page.evaluate(()=>window.__keyboard({width:600,height:500,offsetLeft:28,offsetTop:30}));await panned.page.waitForFunction(()=>Math.abs(document.querySelector('dialog').getBoundingClientRect().left-28)<2);await visibleControl(panned.page.getByRole('button',{name:'Fechar',exact:true}),panned.page,44);await panned.context.close();
 const mobile=await prepare({width:390,height:844});await mobile.page.locator('input[type=file]').setInputFiles({name:'briefing-1.txt',mimeType:'text/plain',buffer:Buffer.from('Conteúdo sintético A')});await mobile.page.locator('.job-chat-attachment').waitFor();await mobile.page.locator('input[type=file]').setInputFiles({name:'briefing-2.txt',mimeType:'text/plain',buffer:Buffer.from('Conteúdo sintético B')});await mobile.page.waitForFunction(()=>document.querySelectorAll('.job-chat-attachment').length===2);await mobile.input.fill('Rascunho com anexos');const count=await mobile.page.evaluate(()=>window.__chatQA.requests.length);await mobile.input.dispatchEvent('keydown',{key:'Enter',ctrlKey:true,isComposing:true,keyCode:229});assert.equal(await mobile.page.evaluate(()=>window.__chatQA.requests.length),count);await mobile.page.evaluate(()=>window.__keyboard({height:280,offsetTop:20}));await mobile.page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('#job-chat-input')).maxHeight)<=56);await visibleControl(mobile.input,mobile.page);await visibleControl(mobile.send,mobile.page,44);await mobile.page.screenshot({path:fileURLToPath(new URL('mobile-attachments-keyboard.png',out))});await mobile.context.close();
 const zoomContext=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'}),zoomPage=await zoomContext.newPage();await zoomPage.goto('http://127.0.0.1:5191/chat-test');await zoomPage.getByRole('button',{name:'Criar com IA',exact:true}).click();const cdp=await zoomContext.newCDPSession(zoomPage);await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2});await zoomPage.waitForFunction(()=>visualViewport.scale>1.9&&document.querySelector('dialog').getBoundingClientRect().right<=visualViewport.offsetLeft+visualViewport.width+1);await visibleControl(zoomPage.getByLabel('Mensagem',{exact:true}),zoomPage);await visibleControl(zoomPage.getByRole('button',{name:'Fechar',exact:true}),zoomPage,44);await visibleControl(zoomPage.getByRole('button',{name:'Enviar mensagem',exact:true}),zoomPage,44);await zoomContext.close();
 assert.deepEqual(errors,[]);await fs.writeFile(new URL('matrix.json',out),JSON.stringify({passed:true,cases:results,streamDoesNotStealReading:true,reviewAndApply:true,errorPreservesDraft:true,longAttachmentWraps:true,mobileAttachmentsAndKeyboard:true,imeDoesNotSend:true,zoom200Percent:true,defaultDrawerPreserved:true,pannedViewport:true,pageErrors:errors},null,2));console.log(JSON.stringify({passed:true,responsiveCases:results.length,streamPreservesReading:true,explicitMultilineSend:true,mobileAttachmentsAndKeyboard:true,zoom200Percent:true,defaultDrawerPreserved:true}));
}finally{await browser.close()}
