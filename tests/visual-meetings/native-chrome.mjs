import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const css=await fs.readFile(new URL('../../public/brand/meeting-native.css',import.meta.url),'utf8');
const symbol=await fs.readFile(new URL('../../public/brand/jobforged-symbol.svg',import.meta.url),'utf8');
const image='data:image/svg+xml;base64,'+Buffer.from(symbol).toString('base64');
const browser=await chromium.launch();const results=[];
try{
 for(const [width,height] of [[320,740],[390,844],[768,1024],[1280,900],[844,390],[390,340]])for(const linked of [true,false]){
  const page=await browser.newPage({viewport:{width,height}});
  // Pinned Watermarks.tsx applies the same class to anchor and inner div;
  // NotificationsContainer.tsx supplies this inline-equivalent sizing.
  const mark=`<div class="watermark leftwatermark" style="position:${linked?'static':'absolute'};background-image:url('${image}')"></div>`;
  await page.setContent(`<style>html,body{margin:0;height:100%}.watermark{position:absolute;width:70px;height:70px;background-size:contain;background-repeat:no-repeat}.leftwatermark{left:32px;top:32px;max-width:140px;max-height:70px}#notifications-container{position:absolute;left:16px;bottom:84px;width:320px;max-width:100%}.notice{padding:8px 16px 8px 20px;background:white;border:1px solid #ddd}body{background:#15302c}${css}</style>${linked?`<a class="watermark leftwatermark" href="#company" aria-label="Página da empresa">${mark}</a>`:mark}<div id="notifications-container"><div class="notice">Mensagem da pessoa participante com nome longo. A entrada continua aguardando a aprovação do organizador.</div></div>`);
  const boxes=await page.evaluate(()=>{const all=[...document.querySelectorAll('.leftwatermark')],first=all[0],r=first.getBoundingClientRect(),inner=all[1]?.getBoundingClientRect(),n=document.querySelector('#notifications-container').getBoundingClientRect();return {outer:{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom},inner:inner?{x:inner.x,y:inner.y,w:inner.width,h:inner.height,right:inner.right,bottom:inner.bottom}:null,whiteSurfaces:all.filter(el=>getComputedStyle(el).backgroundColor==='rgb(255, 255, 255)').length,notification:{x:n.x,y:n.y,right:n.right,bottom:n.bottom},scrollWidth:document.documentElement.scrollWidth}});
  assert.equal(boxes.whiteSurfaces,1);assert(boxes.outer.w>=44&&boxes.outer.h>=44);assert(boxes.outer.right<=width&&boxes.outer.bottom<=height);
  if(linked){assert.equal(boxes.inner.x,boxes.outer.x+8);assert.equal(boxes.inner.y,boxes.outer.y+8);assert(boxes.inner.right<=boxes.outer.right-8&&boxes.inner.bottom<=boxes.outer.bottom-8)}
  assert(boxes.notification.x>=16&&boxes.notification.right<=width-16&&boxes.notification.bottom<=height);assert(boxes.scrollWidth<=width);
  results.push({width,height,linked,...boxes});await page.screenshot({path:fileURLToPath(new URL(`../../../outputs/meeting-evolution/chrome-${linked?'linked':'plain'}-${width}x${height}.png`,import.meta.url))});await page.close();
 }
 await fs.writeFile(new URL('../../../outputs/meeting-evolution/native-chrome-fixture.json',import.meta.url),JSON.stringify({passed:true,nativeMedia:false,cases:results},null,2));console.log(JSON.stringify({passed:true,cases:results.length,oneBrandSurface:true,notificationsInsideViewport:true,nativeMedia:false}));
}finally{await browser.close()}
