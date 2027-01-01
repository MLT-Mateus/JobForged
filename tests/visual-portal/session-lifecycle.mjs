// Real shared React controls, synthetic accounts only. No customer session is used.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),base='http://127.0.0.1:5187';
try{for(const width of [390,1280]){
 const fixture='lifecycle-'+width+'-'+Date.now(),options={viewport:{width,height:900},extraHTTPHeaders:{'x-jbfd-fixture':fixture},reducedMotion:'reduce'};
 const context=await browser.newContext(options),peerContext=await browser.newContext(options),page=await context.newPage(),peer=await peerContext.newPage(),errors=[];
 for(const p of [page,peer]){p.on('pageerror',error=>errors.push(error.message));await p.clock.install()}
 await context.request.post(base+'/api/auth/confirmation/session',{data:{}});await context.request.post(base+'/api/auth/sign-in',{data:{}});
 await page.goto(base+'/candidate-test');await peer.goto(base+'/candidate-test');
 const header=p=>p.locator('[data-testid=candidate-session-header]');
 await header(page).getByRole('button',{name:/Meu espaço/}).click();
 const label=await page.locator('dialog[open]').getAttribute('aria-labelledby'),dialog=page.locator('dialog[aria-labelledby="'+label+'"]'),name=dialog.getByLabel(/^Nome completo/);await name.fill('Rascunho privado');
 await context.request.post(base+'/api/fixture',{data:{outage:true}});await page.clock.fastForward(16000);
 await page.waitForFunction(()=>document.documentElement.dataset.sessionPrivacy==='blocked');assert.equal(await name.inputValue(),'Rascunho privado');assert.equal(await name.isVisible(),false);
 await context.request.post(base+'/api/fixture',{data:{outage:false}});await page.clock.fastForward(16000);
 await page.waitForFunction(()=>document.documentElement.dataset.sessionPrivacy==='ready');await name.waitFor({state:'visible'});assert.equal(await name.inputValue(),'Rascunho privado');
 // BFCache snapshots and a failed return-to-tab check must not reveal the profile.
 await context.request.post(base+'/api/fixture',{data:{outage:true}});await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await name.isVisible(),false);
 await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await page.getByRole('alert').first().waitFor();assert.equal(await name.isVisible(),false);
 await context.request.post(base+'/api/fixture',{data:{outage:false}});await page.clock.fastForward(16000);await name.waitFor({state:'visible'});
 // Logout failure remains pending through reload. The same request is retried after reconnect.
 await name.fill('Pessoa Jornada');await context.request.post(base+'/api/fixture',{data:{outage:true}});
 await dialog.getByRole('button',{name:'Sair da conta',exact:true}).click();await page.getByText(/Saída global pendente/).first().waitFor();
 assert.ok(await page.evaluate(()=>sessionStorage.getItem('jobforged-logout-request')));await page.reload();
 await page.getByText(/Saída global pendente/).first().waitFor();assert.equal(await page.locator('.jf-portal-identity').count(),0);
 await context.request.post(base+'/api/fixture',{data:{outage:false}});await page.clock.fastForward(16000);await header(page).getByRole('button',{name:'Entrar',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('jobforged-logout-request')),null);
 // Separate storage contexts model a remote domain: only server presence can notify this page.
 await peer.clock.fastForward(16000);await header(peer).getByRole('button',{name:'Entrar',exact:true}).waitFor();assert.equal(await peer.locator('.jf-portal-identity').count(),0);
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log(JSON.stringify({width,offlinePrivacy:true,draftPreserved:true,bfcacheMasked:true,pendingLogoutRetried:true,remoteExpiryClearsState:true}));
 await context.close();await peerContext.close();
}}finally{await browser.close()}

