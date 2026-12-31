// Run against server.mjs with a separately installed Playwright; no account writes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
const base='http://127.0.0.1:5186/portal-test',results=[];
try{
 for(const layout of ['classico','equipe','panorama','vagas','essencial'])for(const width of [320,390,768,1280])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:900});
  await page.goto(`${base}?layout=${layout}&theme=${theme}&locked=true&long=1`);
  await page.locator('.jf-career-portal').waitFor();await page.evaluate(()=>document.fonts.ready);
  await page.waitForFunction(()=>document.querySelector('.company-branding')?.dataset.theme===document.documentElement.dataset.theme);
  assert.equal(await page.locator('.company-branding').getAttribute('data-theme'),theme);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`overflow ${layout} ${width} ${theme}`);
  for(const region of ['header','.footer-navigation']){
   const nav=page.locator(`.jf-career-portal ${region} .jf-adaptive-nav`).first();
   const inline=nav.locator(':scope > .jf-adaptive-nav__inline');
   const compact=!await inline.isVisible();
   if(compact){await nav.locator('summary').click();await nav.locator('details').evaluate(el=>{if(!el.open)throw Error('menu did not open')})}
   const links=nav.locator(compact?'.jf-adaptive-nav__list > .jf-nav-link':'.jf-adaptive-nav__inline > .jf-nav-link');
   const geometry=await links.evaluateAll(items=>items.map(el=>{const s=getComputedStyle(el);return ['fontFamily','fontSize','fontWeight','minHeight','padding','borderRadius'].map(k=>s[k])}));
   assert.equal(geometry.length,3);assert.deepEqual(geometry[0],geometry[1]);assert.deepEqual(geometry[1],geometry[2]);
   const colors=await links.evaluateAll(items=>items.map(el=>getComputedStyle(el).color));assert.equal(colors[0],colors[1]);assert.equal(colors[1],colors[2]);
   assert.equal(await links.nth(2).getAttribute('aria-disabled'),'true');assert.equal(await links.nth(2).getAttribute('href'),null);
   assert.equal(await links.nth(1).getAttribute('target'),'_blank');assert.match(await links.nth(1).getAttribute('rel'),/noopener/);
   await links.nth(0).focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');const focus=await links.nth(0).evaluate(el=>({outline:getComputedStyle(el).outlineStyle,bg:getComputedStyle(el).backgroundColor}));assert.notEqual(focus.outline,'none');
   await links.nth(0).hover();assert.equal(await links.nth(0).evaluate(el=>getComputedStyle(el).backgroundColor),focus.bg);
   if(compact){await page.keyboard.press('Escape');assert.equal(await nav.locator('details').getAttribute('open'),null);await nav.locator('summary').click()}
   await links.nth(0).click();assert.equal(await page.evaluate(()=>document.activeElement.id),region==='header'?'contato':'vagas');
   if(compact)assert.equal(await nav.locator('details').getAttribute('open'),null);
  }
  results.push({layout,width,theme,passed:true});
 }
 // Default/saved/locked themes are separate from platform and other companies.
 await page.goto(base+'?theme=dark&company=first');assert.equal(await page.locator('.company-branding').getAttribute('data-theme'),'dark');
 await page.evaluate(()=>localStorage.setItem('jobforged-portal-theme:first','light'));await page.reload();assert.equal(await page.locator('.company-branding').getAttribute('data-theme'),'light');
 await page.goto(base+'?theme=dark&company=second');assert.equal(await page.locator('.company-branding').getAttribute('data-theme'),'dark');
 await page.goto(base+'?theme=dark&company=first&locked=true');assert.equal(await page.locator('.company-branding').getAttribute('data-theme'),'dark');
 assert.deepEqual(errors,[]);
 if(process.env.JBFD_VISUAL_OUTPUT){await fs.mkdir(process.env.JBFD_VISUAL_OUTPUT,{recursive:true});await fs.writeFile(process.env.JBFD_VISUAL_OUTPUT+'/portal-matrix.json',JSON.stringify({results,errors},null,2));for(const width of [390,1280]){await page.setViewportSize({width,height:900});await page.goto(base+'?theme=light');await page.screenshot({path:process.env.JBFD_VISUAL_OUTPUT+`/portal-${width}.png`,fullPage:true})}}
 console.log(JSON.stringify({cases:results.length,errors,passed:true}));
}finally{await browser.close()}
