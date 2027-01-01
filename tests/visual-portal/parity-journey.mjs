import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const runId=Date.now().toString(36);
const browser=await chromium.launch({headless:true}),origin='http://127.0.0.1:5190',output=process.env.JBFD_PARITY_OUTPUT||'../outputs/portal-parity';await fs.mkdir(output,{recursive:true});
const metrics=()=>{
 const selectors=['.jf-portal-access-region','.jf-portal-access-inline','.jf-public-header-inner','.mock-hero','.mock-hero h1','.jf-career-hero-actions .jf-action','.jf-career-banner-region','.jf-career-search','.jf-career-jobs article','.jf-career-jobs article .jf-action'];
 return {overflow:document.documentElement.scrollWidth>innerWidth+1,items:selectors.map(selector=>{const e=document.querySelector(selector);if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {selector,text:selector.includes('h1')?e.textContent:undefined,width:Math.round(r.width),height:Math.round(r.height),color:s.color,background:s.backgroundColor,font:s.fontFamily,size:s.fontSize}})};
};
try{
 let cases=0;
 if(process.env.JBFD_PARITY_SECTION!=='access')for(const theme of ['light','dark'])for(const layout of ['classico','equipe','vagas','essencial','panorama'])for(const width of [320,390,820,1200]){
  console.log(JSON.stringify({checking:{theme,layout,width}}));
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',extraHTTPHeaders:{'x-jbfd-fixture':`parity-${runId}-${theme}-${layout}-${width}`}}),pub=await context.newPage(),pre=await context.newPage();await pre.setViewportSize({width:1400,height:1000});
  context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(20000);const errors=[];for(const p of [pub,pre])p.on('pageerror',e=>errors.push(e.message));
  const query=`theme=${theme}&layout=${layout}`;await pub.goto(`${origin}/parity-test?mode=public&${query}`,{waitUntil:'domcontentloaded'});await pre.goto(`${origin}/parity-test?width=${width}&${query}`,{waitUntil:'domcontentloaded'});
  await pub.locator('.jf-career-jobs article').waitFor();await pre.locator('iframe').waitFor();const frame=pre.frames().find(f=>f.parentFrame());await frame.locator('.jf-career-jobs article').waitFor();
  for(const surface of [pub,frame]){await surface.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,5000))]));await surface.locator('.jf-career-banner-region').scrollIntoViewIfNeeded();await surface.evaluate(async()=>{for(const i of document.images)i.loading='eager';await Promise.race([Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))),new Promise(resolve=>setTimeout(resolve,5000))])});}
  await pub.waitForTimeout(150);const actual=await pub.evaluate(metrics),preview=await frame.evaluate(metrics);
  assert.equal(actual.overflow,false,`public overflow ${query} ${width}`);assert.equal(preview.overflow,false,`preview overflow ${query} ${width}`);assert.deepEqual(preview.items,actual.items,`${query} ${width}`);
  // The same section handler owns focus and scroll inside either document.
  await frame.locator('.jf-career-hero-actions a').first().click();assert.equal(await frame.evaluate(()=>document.activeElement?.id),'vagas');
  const parentUrl=pre.url();await frame.getByRole('button',{name:'Lista',exact:true}).click();assert.equal(pre.url(),parentUrl,'Preview filters must not change the editor URL');
  await frame.getByRole('link',{name:'Ver vaga',exact:true}).click();await frame.locator('.public-vacancy h1').waitFor();assert.equal(await frame.locator('.public-vacancy h1').textContent(),'Pessoa de Produto');if(width<=680){const access=frame.locator('.public-vacancy>.jf-portal-access-region .jf-portal-access-inline');await access.waitFor();assert.equal(await access.evaluate(el=>getComputedStyle(el).position),'static');assert.equal(await frame.locator('body>.jf-portal-access-float').count(),0)}
  await frame.getByRole('button',{name:'Candidatar-me',exact:true}).click();await frame.locator('dialog[open]').waitFor();assert.equal(await frame.locator('dialog[open]').count(),1);await frame.locator('dialog[open]').getByRole('button',{name:'Fechar',exact:true}).click();await frame.locator('dialog[open]').waitFor({state:'hidden'});
  await frame.getByRole('link',{name:'← Todas as vagas',exact:true}).click();await frame.locator('.jf-career-jobs article').waitFor();
  if(layout==='classico'&&[390,1200].includes(width)){await frame.evaluate(()=>scrollTo(0,0));await pre.screenshot({path:`${output}/preview-${width}-${theme}.png`,fullPage:false});}
  assert.deepEqual(errors,[]);cases++;await context.close();
 }
 if(cases)console.log(JSON.stringify({parityCases:cases,sharedJobs:true,sectionFocus:true,isolatedAccount:true,editorUrlPreserved:true}));
 // Role-dependent shortcuts and a candidate's dedicated application tab.
 for(const role of ['guest','candidate','member','platform_admin'])for(const width of [320,1200]){
  console.log(JSON.stringify({checkingRole:role,width}));const context=await browser.newContext({viewport:{width,height:844},extraHTTPHeaders:{'x-jbfd-fixture':`role-${runId}-${role}-${width}`,'x-jbfd-role':role}});context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(20000);const p=await context.newPage();await p.goto(origin+'/parity-test?mode=public',{waitUntil:'domcontentloaded'});await p.locator('.jf-career-jobs article').waitFor();await p.waitForFunction(()=>!document.querySelector('.jf-notification-trigger')?.disabled);
  if(role==='guest'){await p.getByRole('button',{name:'Entrar',exact:true}).filter({visible:true}).first().click();await p.locator('dialog[open]').getByRole('link',{name:'Acessar painel empresarial'}).waitFor();}
  else{
   await p.getByRole('button',{name:/Perfil/}).filter({visible:true}).first().click();
   const dialog=p.locator('dialog[open]');await dialog.getByRole('button',{name:role==='candidate'?'Perfil e currículo':'Minha conta'}).waitFor();
   if(role==='candidate'){await dialog.getByRole('button',{name:'Candidaturas',exact:true}).click();await dialog.getByRole('heading',{name:'Minhas candidaturas',exact:true}).waitFor();assert.equal(await p.getByRole('link',{name:'Painel da empresa'}).count(),0)}
   else{const link=dialog.getByRole('link',{name:role==='platform_admin'?'BackOffice':'Painel da empresa',exact:true});assert.equal(await link.getAttribute('href'),'https://test.jobforged.com'+(role==='platform_admin'?'/backoffice':'/app/home'));}
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await p.waitForTimeout(350);const box=await p.locator('dialog[open]').boundingBox();assert.ok(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=845,'Account dialog fits the viewport');await p.screenshot({path:`${output}/account-${role}-${width}.png`});await context.close();
 }
 // A committed publication updates another tab, preserving an open dialog/draft.
 const context=await browser.newContext({viewport:{width:1200,height:844},extraHTTPHeaders:{'x-jbfd-fixture':'sync-'+runId,'x-jbfd-role':'candidate'}});context.setDefaultTimeout(15000);const pub=await context.newPage(),editor=await context.newPage();await pub.goto(origin+'/parity-test?mode=public',{waitUntil:'domcontentloaded'});await editor.goto(origin+'/parity-test?panel=1',{waitUntil:'domcontentloaded'});await pub.getByRole('button',{name:/Perfil/}).first().click();await pub.locator('dialog[open]').getByLabel(/^Nome completo/).fill('Nome em edição');await editor.getByLabel('Título da página').fill('Publicação sincronizada');await editor.getByRole('button',{name:'Publicar exemplo',exact:true}).click();await pub.bringToFront();await pub.getByRole('heading',{name:'Publicação sincronizada',exact:true}).waitFor();assert.equal(await pub.locator('dialog[open]').getByLabel(/^Nome completo/).inputValue(),'Nome em edição');
 await context.request.post(origin+'/api/fixture',{data:{failRefresh:true}});await pub.evaluate(()=>window.dispatchEvent(new Event('focus')));await pub.waitForTimeout(150);await pub.getByRole('heading',{name:'Publicação sincronizada',exact:true}).waitFor();console.log(JSON.stringify({roleCases:8,publishedTabSync:true,unsavedAccountPreserved:true,transientFailurePreserved:true}));await context.close();
}finally{await browser.close()}
