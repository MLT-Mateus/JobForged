// Real browser HTTPS cookie/redirect behavior against the actual compiled BFF.
// Every identity, domain and provider transport is synthetic. No external requests.
import assert from 'node:assert/strict';
import {ssoFixture,central,portal,otherPortal,nativeCookies} from '../fixtures/sso-fixture.mjs';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const fixture=await ssoFixture(),browser=await chromium.launch({headless:true});
const allowed=new Set([central,portal,otherPortal]);
async function routeContext(context){
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());if(!allowed.has(url.origin)){await route.abort();return}
  const headers=await request.allHeaders();
  const init={method:request.method(),headers,body:request.postData()?JSON.parse(request.postData()):undefined};
  let response;
  if(!url.pathname.startsWith('/api/')){
   const session=await fixture.request(url.origin+'/api/auth/session',{headers}),payload=await session.json(),role=payload.role||'guest';
   const action=payload.access?.workspace?.href||payload.access?.centralAccountUrl||'/api/auth/sso/start?intent=portal&slug=fixture-company&source='+encodeURIComponent(central);
   response=new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Validação isolada de acesso</title><h1 data-role="'+role+'">'+role+'</h1><a href="'+action+'">Abrir meu espaço</a></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
  }else response=await fixture.request(request.url(),init);
  if(process.env.JBFD_SSO_DEBUG)console.log(JSON.stringify({host:url.host,path:url.pathname,status:response.status,redirect:response.headers.get('Location')?new URL(response.headers.get('Location')).pathname:null}));
  const outgoing=Object.fromEntries([...response.headers].filter(([key])=>key.toLowerCase()!=='set-cookie'));
  const cookies=response.headers.getSetCookie().flatMap(cookie=>cookie.split(/,(?=\s*[^ ;,]+=)/));if(cookies.length)outgoing['set-cookie']=cookies.join('\n');
  await route.fulfill({status:response.status,headers:outgoing,body:Buffer.from(await response.arrayBuffer())});
 });
}
try{
 for(const width of [390,1280])for(const role of ['candidate','member','owner','admin','platform_admin']){
  const login=fixture.user(role),context=await browser.newContext({viewport:{width,height:844}});context.setDefaultTimeout(15000);await routeContext(context);
  await context.addCookies(Object.entries(nativeCookies(login)).map(([name,value])=>({name,value,url:portal+'/',httpOnly:true,secure:true,sameSite:'Lax'})));
  const page=await context.newPage();await page.goto(portal+'/');await page.getByRole('link',{name:'Abrir meu espaço'}).click();
  try{await page.waitForURL(central+(role==='candidate'?'/candidato':role==='platform_admin'?'/backoffice':'/app/home'))}catch(error){console.log(JSON.stringify({failedPath:new URL(page.url()).pathname,body:await page.locator('body').innerText(),cookieNames:(await context.cookies()).map(c=>({name:c.name,domain:c.domain}))}));throw error}assert.equal(await page.locator('h1').getAttribute('data-role'),role);
  const shared=(await context.cookies()).filter(c=>c.name==='__Host-jf_shared_session');assert.equal(shared.length,2);assert.notEqual(shared[0].value,shared[1].value);for(const c of shared){assert.ok(c.secure&&c.httpOnly);assert.equal(c.sameSite,'Lax');assert.ok(!c.domain.startsWith('.'))}
  assert.equal((await context.cookies()).filter(c=>c.name.startsWith('__Host-jf_sso_pending_')).length,0);
  await page.goto(otherPortal+'/api/auth/sso/start?intent=portal&slug=fixture-company&source='+encodeURIComponent(central));await page.waitForURL(otherPortal+'/?acesso=entrar');assert.equal(await page.locator('h1').getAttribute('data-role'),role);
  const peer=await context.newPage();await peer.goto(central+'/');fixture.expireAccess();const before=fixture.refreshCount();const replies=await Promise.all([page,peer].map(p=>p.evaluate(async()=>{const r=await fetch('/api/auth/session');return {status:r.status,payload:await r.json()}})));assert.deepEqual(replies.map(r=>r.status),[200,200]);assert.equal(fixture.refreshCount()-before,1);
  const logout=await peer.evaluate(async()=>{const r=await fetch('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return r.status});assert.equal(logout,200);assert.equal(await page.evaluate(async()=>(await fetch('/api/auth/session')).status),401);
  console.log(JSON.stringify({role,width,portalToCentral:true,centralToPortal:true,hostOnlyCookies:true,sharedRefresh:true,sharedLogout:true}));await context.close();
 }
}finally{await browser.close();fixture.restore()}
