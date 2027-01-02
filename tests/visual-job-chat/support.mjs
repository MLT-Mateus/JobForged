import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const out=new URL('../../../outputs/'+(process.env.JBFD_CHAT_QA_FOLDER||'job-chat-ui')+'/',import.meta.url);
export async function prepare(browser,viewport,theme='light'){
 const context=await browser.newContext({viewport,reducedMotion:'reduce'});
 await context.addInitScript(()=>{
  const visible=new EventTarget();Object.assign(visible,{width:innerWidth,height:innerHeight,offsetTop:0,offsetLeft:0,scale:1});Object.defineProperty(window,'visualViewport',{value:visible,configurable:true});window.__keyboard=bounds=>{Object.assign(visible,bounds);visible.dispatchEvent(new Event('resize'))};
  const original=window.fetch.bind(window);window.__chatQA={requests:[],mediaRequests:[],mode:'success',transcript:'Precisamos de uma pessoa analista de suporte.',mediaMode:'success',micDenied:false,micStops:0};
  window.fetch=async(input,init)=>{
   if(String(input)==='/api/company/jobs/assistant/media'){
    const qa=window.__chatQA;qa.mediaRequests.push({type:init.headers['Content-Type'],size:init.body.size});
    if(qa.mediaMode==='error')return Response.json({message:'Transcrição indisponível. Tente novamente.'},{status:503});
    if(qa.mediaMode==='empty')return Response.json({text:''});
    if(qa.mediaMode==='deferred')return new Promise(resolve=>{qa.resolveMedia=()=>resolve(Response.json({text:qa.transcript}))});
    return Response.json({text:qa.transcript});
   }
   if(String(input)!=='/api/company/jobs/assistant')return original(input,init);
   const qa=window.__chatQA;qa.requests.push(JSON.parse(init.body));
   if(qa.mode==='error')return Response.json({message:'Falha simulada. Sua mensagem foi preservada.'},{status:503});
   const reply=('Resposta de validação com várias linhas.\n'.repeat(10))+'https://example.invalid/'+('caminho-sem-espacos'.repeat(25));
   const done={type:'done',reply,patch:qa.mode==='proposal'?{title:'Analista de suporte',description:reply}:{},branches:[],coverage:{completed:[],missing:[]}};
   if(qa.mode==='stream')return new Response(new ReadableStream({start(controller){const encoder=new TextEncoder();controller.enqueue(encoder.encode(JSON.stringify({type:'reply',text:reply})+'\n'));qa.more=()=>controller.enqueue(encoder.encode(JSON.stringify({type:'reply',text:reply+'\nNovas informações.\n'.repeat(20)})+'\n'));qa.finish=()=>{controller.enqueue(encoder.encode(JSON.stringify(done)+'\n'));controller.close()}}}),{headers:{'Content-Type':'application/x-ndjson'}});
   return new Response(JSON.stringify(done)+'\n',{headers:{'Content-Type':'application/x-ndjson'}});
  };
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{if(window.__chatQA.micDenied)throw new DOMException('Synthetic denial','NotAllowedError');let stopped=false;return {getTracks:()=>[{stop(){if(!stopped){stopped=true;window.__chatQA.micStops++}}}]}}}});
  window.MediaRecorder=class{
   static isTypeSupported(){return true}
   constructor(){this.state='inactive'}
   start(){this.state='recording'}pause(){this.state='paused'}resume(){this.state='recording'}
   stop(){if(this.state==='inactive')return;this.state='inactive';queueMicrotask(()=>{this.ondataavailable?.({data:new Blob([new Uint8Array([26,69,223,163]),'synthetic'.repeat(30)])});this.onstop?.()})}
  };
 });
 const page=await context.newPage();
 await page.goto('http://127.0.0.1:5191/chat-test?theme='+theme);await page.getByRole('button',{name:'Criar com IA',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Criar vaga com IA'});await dialog.waitFor();
 return {context,page,dialog,input:page.getByLabel('Mensagem',{exact:true}),send:page.getByRole('button',{name:'Enviar mensagem',exact:true})};
}
export async function visibleControl(locator,page,min=0){
 const measured=await locator.evaluate((el,min)=>{const r=el.getBoundingClientRect(),v=visualViewport,f=el.closest('.jf-widget-dialog__footer'),b=f?.getBoundingClientRect();return {visible:r.left>=v.offsetLeft-1&&r.right<=v.offsetLeft+v.width+1&&r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1&&r.height>=min,unclipped:!b||(r.top>=b.top-1&&r.bottom<=b.bottom+1),id:el.id,label:el.getAttribute('aria-label'),rect:r.toJSON(),viewport:{top:v.offsetTop,left:v.offsetLeft,width:v.width,height:v.height}}},min);
 if(!measured.visible||!measured.unclipped){await page.screenshot({path:fileURLToPath(new URL('failure.png',out))});console.log(JSON.stringify(measured))}
 assert(measured.visible,'Control outside visible viewport');assert(measured.unclipped,'Control clipped by footer');
}
