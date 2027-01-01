// HTTPS cookie/redirect integration with the real compiled BFF and synthetic identities.
import assert from 'node:assert/strict';
import https from 'node:https';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ssoFixture,central,portal,otherPortal,nativeCookies} from '../fixtures/sso-fixture.mjs';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const certificateDirectory=await fs.mkdtemp(path.join(os.tmpdir(),'jbfd-sso-')),keyPath=path.join(certificateDirectory,'fixture.key'),certPath=path.join(certificateDirectory,'fixture.crt');
execFileSync(process.env.JBFD_OPENSSL||(process.platform==='win32'?'C:/Program Files/Git/usr/bin/openssl.exe':'openssl'),['req','-x509','-newkey','rsa:2048','-nodes','-keyout',keyPath,'-out',certPath,'-subj','/CN=*.fixture.invalid','-addext','subjectAltName=DNS:central.fixture.invalid,DNS:portal.fixture.invalid,DNS:other.fixture.invalid','-days','1'],{stdio:'ignore'});
const fixture=await ssoFixture(),allowed=new Set([central,portal,otherPortal]);
const server=https.createServer({key:await fs.readFile(keyPath),cert:await fs.readFile(certPath)},async(req,res)=>{
 try{
  const url=new URL('https://'+req.headers.host+req.url);if(!allowed.has(url.origin)){res.writeHead(404);res.end();return}
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const raw=Buffer.concat(chunks).toString('utf8');
  const init={method:req.method,headers:req.headers,...(raw?{body:JSON.parse(raw)}:{})};let response;
  if(!url.pathname.startsWith('/api/')){
   const session=await fixture.request(url.origin+'/api/auth/session',{headers:req.headers}),payload=await session.json(),role=payload.role||'guest';
   const action=payload.access?.workspace?.href||payload.access?.centralAccountUrl||'/api/auth/sso/start?intent=portal&slug=fixture-company&source='+encodeURIComponent(central);
   response=new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Validação isolada de acesso</title><h1 data-role="'+role+'">'+role+'</h1><a href="'+action+'">Abrir meu espaço</a></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
  }else response=await fixture.request(url.href,init);
  const outgoing=Object.fromEntries([...response.headers].filter(([key])=>key.toLowerCase()!=='set-cookie'));
  const cookies=response.headers.getSetCookie().flatMap(cookie=>cookie.split(/,(?=\s*[^ ;,]+=)/));if(cookies.length)outgoing['set-cookie']=cookies;
  if(process.env.JBFD_SSO_DEBUG)console.log(JSON.stringify({host:url.host,path:url.pathname,status:response.status,redirect:response.headers.get('Location')?new URL(response.headers.get('Location')).pathname:null}));
  res.writeHead(response.status,outgoing);res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500,{'Content-Type':'application/json'});res.end('{"message":"Isolated fixture failed"}');}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(443,'127.0.0.2',resolve)});
const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP *.fixture.invalid 127.0.0.2','--no-proxy-server']});

try{
 for(const width of [390,1280])for(const role of ['candidate','member','owner','admin','platform_admin']){
  const login=fixture.user(role),context=await browser.newContext({viewport:{width,height:844},ignoreHTTPSErrors:true});context.setDefaultTimeout(15000);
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
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));fixture.restore();await fs.unlink(keyPath);await fs.unlink(certPath);await fs.rmdir(certificateDirectory)}
