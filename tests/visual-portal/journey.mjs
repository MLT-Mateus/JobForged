import assert from 'node:assert/strict';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),base='http://127.0.0.1:5186/portal-test';
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),page=await context.newPage();
 await page.goto(base+'?guest');await page.locator('header summary').tap();
 await page.locator('header .jf-adaptive-nav__list a').first().tap();assert.equal(await page.evaluate(()=>document.activeElement.id),'contato');
 await page.locator('header .jf-theme-selector__mobile').tap();assert.equal(await page.locator('.company-branding').first().getAttribute('data-theme'),'dark');await page.reload();assert.equal(await page.locator('.company-branding').first().getAttribute('data-theme'),'dark');
 // Search and expandable opportunity details use the same controls on touch.
 await page.getByRole('searchbox').fill('Product Designer');assert.equal(await page.locator('.jf-career-jobs>article').count(),1);await page.locator('.jf-career-jobs summary').tap();assert.notEqual(await page.locator('.jf-career-jobs details').getAttribute('open'),null);
 await page.setViewportSize({width:320,height:844});await page.locator('.jf-portal-access-inline,body>.jf-portal-access-float').getByRole('button',{name:'Entrar',exact:true}).tap();
 const dialog=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Entre na sua conta'})});await dialog.waitFor({state:'visible'});
 await dialog.getByRole('button',{name:'Cadastre-se'}).tap();await page.getByRole('heading',{name:'Crie sua conta'}).waitFor();
 await page.locator('dialog[open]').getByRole('button',{name:'Entrar',exact:true}).last().tap();await page.getByRole('button',{name:'Esqueci minha senha'}).tap();await page.getByRole('heading',{name:'Recupere sua senha'}).waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.goto(base+'?hidden&guest');await page.locator('.jf-career-portal').waitFor();assert.equal(await page.locator('footer.site-footer').count(),0);assert.equal(await page.locator('a[href="#contato"]').count(),0);assert.equal(await page.locator('a[href="#cultura"]').count(),0);
 console.log(JSON.stringify({touch:true,search:true,details:true,themePersistence:true,guestAccess:true,hiddenSections:true,passed:true}));
 await context.close();
}finally{await browser.close()}
