import test from 'node:test';
import assert from 'node:assert/strict';
test('company guest access is a login-first modal with text links; LP access stays standalone',async()=>{
 const {default:worker}=await import('../dist/server/index.js');
 const get=path=>worker.fetch(new Request('http://localhost'+path),{ASSETS:{fetch:()=>new Response('',{status:404})}},{waitUntil(){},passThroughOnException(){}});
 const widgets=await get('/design-system/widgets');assert.equal(widgets.status,200);const html=await widgets.text();
 assert.match(html,/Entre na sua conta/);assert.match(html,/jf-widget-dialog--modal/);assert.match(html,/Cadastre-se/);assert.match(html,/Esqueci minha senha/);assert.doesNotMatch(html,/Acesso à conta/);
 const login=await get('/login');assert.equal(login.status,200);const lp=await login.text();assert.match(lp,/auth-official-header/);assert.doesNotMatch(lp,/jf-portal-access-links/);
});

test('account confirmation and invitation share the approved header and theme selector',async()=>{
 const {default:worker}=await import('../dist/server/index.js');
 for(const path of ['/confirmar-email','/convite','/recuperar-senha']){
  const response=await worker.fetch(new Request('http://localhost'+path),{ASSETS:{fetch:()=>new Response('',{status:404})}},{waitUntil(){},passThroughOnException(){}});
  assert.equal(response.status,200,path);
  const html=await response.text();assert.match(html,/auth-official-header/,path);assert.match(html,/jf-theme-selector/,path);assert.match(html,/auth-card/,path);
 }
});


test('portal workspace routes use the deployment origin and respect account roles',async()=>{
 const {portalAccess}=await import('../app/lib/portal-access.ts');
 const origin='https://test.jobforged.com';
 assert.deepEqual(portalAccess(origin),{companyLoginUrl:origin+'/login?next=%2Fapp%2Fhome'});
 assert.equal(portalAccess(origin,{role:'candidate'}).workspace,undefined);
 assert.equal(portalAccess(origin,{role:'member'}).workspace,undefined);
 for(const role of ['owner','admin','member'])assert.equal(portalAccess(origin,{role,company:{id:'fixture'}}).workspace.href,origin+'/app/home');
 assert.equal(portalAccess(origin,{role:'platform_admin'}).workspace.href,origin+'/backoffice');
});
