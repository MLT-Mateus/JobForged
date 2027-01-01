import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright'),browser=await chromium.launch(),results=[];
const intersect=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
try{
 const sizes=[[320,844],[390,844],[768,1024],[1280,900],[844,390]];
 for(const layout of ['classico','equipe','panorama','vagas','essencial'])for(const [width,height] of sizes)for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:5186/portal-test?guest=1&layout=${layout}&theme=${theme}`);await page.locator('.jf-career-portal').waitFor();await page.evaluate(()=>document.fonts.ready);
  const inline=width<=680||height<=500,entry=page.locator(inline?'.jf-portal-access-inline':'body>.jf-portal-access-float');await entry.getByRole('button',{name:'Entrar',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Entrar',exact:true}).count(),1);
  assert.equal(await entry.evaluate(el=>getComputedStyle(el).position),inline?'static':'fixed');
  const colors=await entry.evaluate(el=>{const s=getComputedStyle(el);return ['--jf-ui-brand','--jf-ui-font-body'].map(k=>s.getPropertyValue(k))}),portalColors=await page.locator('.jf-career-portal').evaluate(el=>{const s=getComputedStyle(el);return ['--jf-ui-brand','--jf-ui-font-body'].map(k=>s.getPropertyValue(k))});assert.deepEqual(colors,portalColors);
  if(inline){
   for(const fraction of [0,.5,1]){
    await page.evaluate(n=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*n),fraction);
    const [a,b,c]=await Promise.all([entry.evaluate(el=>el.getBoundingClientRect().toJSON()),page.locator('.jf-career-portal>main').evaluate(el=>el.getBoundingClientRect().toJSON()),page.locator('footer.site-footer').evaluate(el=>el.getBoundingClientRect().toJSON())]);assert.ok(!intersect(a,b)&&!intersect(a,c));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const footer=page.locator('.footer-navigation');if(!await footer.locator('.jf-adaptive-nav__inline').isVisible())await footer.locator('summary').click();await footer.getByRole('link',{name:'Vagas',exact:true}).filter({visible:true}).focus();assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Vagas');await page.keyboard.press('Escape');
   await page.evaluate(()=>scrollTo(0,0));await entry.getByRole('button',{name:'Entrar',exact:true}).focus();assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Entrar');await page.keyboard.press('Enter');await page.locator('dialog[open]').getByRole('heading',{name:'Entre na sua conta'}).waitFor();await page.locator('dialog[open]').getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]);results.push({layout,width,height,theme,inline,passed:true});
  if(layout==='panorama'&&width===390&&theme==='light'&&process.env.JBFD_VISUAL_OUTPUT){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:process.env.JBFD_VISUAL_OUTPUT+'/mobile-access-top.png'});await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await page.screenshot({path:process.env.JBFD_VISUAL_OUTPUT+'/mobile-access-footer.png'})}
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await page.goto('http://127.0.0.1:5186/portal-test?guest=1&noheader=1');await page.locator('.jf-portal-access-inline').waitFor();assert.equal(await page.locator('.jf-career-theme-float').evaluate(el=>getComputedStyle(el).position),'static');await page.setViewportSize({width:1280,height:900});await page.locator('body>.jf-portal-access-float').waitFor();assert.equal(await page.locator('.jf-portal-access-inline').count(),0);await page.setViewportSize({width:390,height:844});await page.locator('.jf-portal-access-inline').waitFor();assert.equal(await page.locator('body>.jf-portal-access-float').count(),0);assert.equal(await page.getByRole('button',{name:'Entrar',exact:true}).count(),1);await page.close();
 if(process.env.JBFD_VISUAL_OUTPUT)await fs.writeFile(process.env.JBFD_VISUAL_OUTPUT+'/mobile-access-matrix.json',JSON.stringify(results,null,2));console.log(JSON.stringify({cases:results.length,scrollPositions:3,resize:true,noHeader:true,brandMatches:true,keyboard:true,passed:true}));
}finally{await browser.close()}
