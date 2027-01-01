import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch(),results=[];
try{for(const width of [320,390,768,1280])for(const theme of ['light','dark'])for(const role of ['guest','candidate','admin','member','platform_admin']){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:5186/portal-test?theme=${theme}&role=${role}${role==='guest'?'&guest=1':''}`);await page.locator('.jf-career-portal').waitFor();await page.evaluate(()=>document.fonts.ready);
 const header=page.locator('.jf-career-portal>header');
 const geometry=await header.locator('.jf-public-header-inner').evaluate(el=>[...el.children].map(child=>{const r=child.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width}}));assert.ok(geometry.every(r=>r.left>=0&&r.right<=width),JSON.stringify(geometry));
 assert.equal(await header.locator('.jf-portal-workspace-link:not(dialog *)').count(),0);
 if(role==='guest'){
  assert.equal(await header.locator('.jf-notification-trigger').count(),0);assert.equal(await header.getByRole('group',{name:'Escolha o tema visual'}).count(),1);
  const entry=page.locator('.jf-portal-access-inline,body>.jf-portal-access-float');await entry.getByRole('button',{name:'Entrar',exact:true}).waitFor();const rect=await entry.boundingBox();assert.ok(rect&&rect.y+rect.height<=900);assert.equal(await entry.evaluate(el=>getComputedStyle(el).position),width<=680?'static':'fixed');
  await entry.getByRole('button',{name:'Entrar',exact:true}).click();await page.locator('dialog[open]').getByRole('heading',{name:'Entre na sua conta'}).waitFor();
 }else{
  assert.equal(await header.locator('.jf-notification-trigger').count(),1);assert.equal(await header.locator('.jf-theme-selector:not(dialog *)').count(),0);assert.equal(await page.locator('.jf-portal-access-inline,body>.jf-portal-access-float').count(),0);assert.equal(await page.locator('.jf-portal-access-region').evaluate(el=>el.getBoundingClientRect().height),0);
  await header.getByRole('button',{name:/^Perfil/}).click();const drawer=page.locator('dialog[open]');
  const link=drawer.locator('.jf-portal-workspace-link');assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),role==='candidate'?'/candidato':role==='platform_admin'?'/backoffice':'/app/home');
  await drawer.getByRole('button',{name:'Notificações',exact:true}).click();await drawer.getByRole('checkbox',{name:'Somente não lidos'}).waitFor();
  await drawer.getByRole('button',{name:'Preferências',exact:true}).click();const next=theme==='light'?'Escuro':'Claro';await drawer.getByRole('button',{name:next,exact:true}).click();assert.equal(await page.locator('.jf-career-portal').evaluate(el=>el.closest('[data-theme]').dataset.theme),theme==='light'?'dark':'light');
  assert.equal(await drawer.getByRole('button',{name:next,exact:true}).getAttribute('aria-pressed'),'true');
  if(width===390&&theme==='light'&&role==='candidate'&&process.env.JBFD_VISUAL_OUTPUT)await page.screenshot({path:process.env.JBFD_VISUAL_OUTPUT+'/profile-drawer-mobile.png'});
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${role} ${width}`);assert.deepEqual(errors,[]);results.push({width,theme,role,passed:true});await page.close();
}
for(const guest of [true,false]){const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto(`http://127.0.0.1:5186/portal-test?locked=true${guest?'&guest=1':''}`);await page.locator('.jf-career-portal').waitFor();assert.equal(await page.locator('.jf-theme-selector').count(),0);if(!guest){await page.getByRole('button',{name:/^Perfil/}).click();assert.equal(await page.locator('dialog[open]').getByRole('button',{name:'Preferências',exact:true}).count(),0)}await page.close()}
console.log(JSON.stringify({cases:results.length,locked:2,passed:true}));if(process.env.JBFD_VISUAL_OUTPUT)await fs.writeFile(process.env.JBFD_VISUAL_OUTPUT+'/profile-matrix.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
