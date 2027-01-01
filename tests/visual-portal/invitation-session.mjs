import assert from 'node:assert/strict';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),base='http://127.0.0.1:5187';
try{for(const width of [390,1280]){
 const options={viewport:{width,height:900},extraHTTPHeaders:{'x-jbfd-fixture':'invitation-'+width+'-'+Date.now()},reducedMotion:'reduce'},context=await browser.newContext(options),remote=await browser.newContext(options),page=await context.newPage(),peer=await remote.newPage(),errors=[];
 for(const p of [page,peer]){p.on('pageerror',e=>errors.push(e.message));await p.clock.install()}
 await context.request.post(base+'/api/auth/confirmation/session',{data:{}});await context.request.post(base+'/api/auth/sign-in',{data:{}});
 await page.goto(base+'/candidate-test?invite=1');await peer.goto(base+'/candidate-test?invite=1');
 await page.bringToFront();await page.getByText('Empresa convite sintética',{exact:true}).waitFor();await peer.bringToFront();await peer.getByText('Empresa convite sintética',{exact:true}).waitFor().catch(async e=>{console.log(JSON.stringify({body:await peer.locator('body').innerText(),errors,privacy:await peer.evaluate(()=>({state:document.visibilityState,privacy:document.documentElement.dataset.sessionPrivacy}))}));throw e});await page.bringToFront();
 await context.request.post(base+'/api/fixture',{data:{outage:true}});await page.getByRole('button',{name:'Usar outra conta',exact:true}).click();await page.getByText(/Saída global pendente/).first().waitFor();
 assert.equal(await page.getByRole('main').getByText('journey@example.invalid',{exact:true}).isVisible(),false);
 await context.request.post(base+'/api/fixture',{data:{outage:false}});await page.getByRole('button',{name:'Tentar novamente',exact:true}).first().click();await page.getByRole('heading',{name:'Entre para continuar',exact:true}).waitFor();
 assert.equal(await page.getByText('Empresa convite sintética',{exact:true}).count(),0);
 await peer.bringToFront();await peer.clock.fastForward(16000);await peer.getByRole('heading',{name:'Entre para continuar',exact:true}).waitFor();assert.equal(await peer.getByRole('main').getByText('journey@example.invalid',{exact:true}).count(),0);
 await peer.getByRole('main').getByLabel(/^E-mail convidado/).fill('journey@example.invalid');await peer.getByRole('main').getByLabel(/^Senha/).fill('Fixture9!Example');await peer.locator('.auth-form').getByRole('button',{name:'Entrar',exact:true}).click();await peer.getByText('Empresa convite sintética',{exact:true}).waitFor();
 await remote.request.post(base+'/api/fixture',{data:{logout:true}});await peer.clock.fastForward(16000);await peer.getByRole('heading',{name:'Entre para continuar',exact:true}).waitFor();assert.equal(await peer.getByRole('main').getByLabel(/^E-mail convidado/).inputValue(),'');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({width,invitationLogoutGlobal:true,pendingPrivacy:true,remoteLogoutClearsInvitation:true,loginResynchronizes:true}));await context.close();await remote.close();
}}finally{await browser.close()}
