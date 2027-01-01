import test from 'node:test';
import assert from 'node:assert/strict';
import {ssoFixture,central,portal,otherPortal} from './fixtures/sso-fixture.mjs';

test('recovery carries only verified company context through the central email landing',async()=>{
 const fixture=await ssoFixture(),deliveries=fixture.recoveries;fixture.missingPortals.add('missing-company');
 try{
  const request=(origin,body,headers)=>fixture.request(origin+'/api/auth/recover',{method:'POST',body,headers});
  assert.equal((await request(portal,{email:'invalid'})).status,400);assert.equal(deliveries.length,0);
  assert.equal((await request(portal,{email:'person@example.invalid',slug:'wrong-company',portalOrigin:'https://evil.example.invalid'})).status,200,JSON.stringify(fixture.calls.map(c=>c.path)) );
  let target=new URL(deliveries.at(-1).searchParams.get('redirect_to'));assert.equal(target.origin,central);assert.equal(target.pathname,'/redefinir-senha');assert.equal(target.searchParams.get('empresa'),'fixture-company');assert.equal(target.searchParams.get('origem'),portal);
  assert.equal((await request(central,{email:'person@example.invalid',slug:'fixture-company',portalOrigin:otherPortal})).status,200);
  target=new URL(deliveries.at(-1).searchParams.get('redirect_to'));assert.equal(target.searchParams.get('origem'),otherPortal);
  assert.equal((await request(central,{email:'person@example.invalid',slug:'fixture-company',portalOrigin:'https://evil.example.invalid'})).status,200);
  target=new URL(deliveries.at(-1).searchParams.get('redirect_to'));assert.equal(target.searchParams.get('origem'),central);
  const before=deliveries.length;assert.equal((await request(central,{email:'person@example.invalid',slug:'missing-company'})).status,503);assert.equal(deliveries.length,before);
  assert.equal((await request(portal,{email:'person@example.invalid'},{origin:central})).status,403);
  const page=await fixture.request(portal+'/recuperar-senha');assert.equal(page.status,200);assert.match(await page.text(),/Empresa sintética/);
  const context=central+'/redefinir-senha?empresa=fixture-company&origem='+encodeURIComponent(portal);
  const reset=await fixture.request(central+'/redefinir-senha?type=recovery&token_hash=synthetic-token-hash&contexto='+encodeURIComponent(context));assert.equal(reset.status,200);const html=await reset.text();assert.match(html,/Empresa sintética/);assert.match(html,/https:\/\/portal\.fixture\.invalid\/\?acesso=entrar/);
  const malicious=await fixture.request(central+'/redefinir-senha?empresa=fixture-company&origem='+encodeURIComponent('https://evil.example.invalid'));const links=[...(await malicious.text()).matchAll(/<a[^>]*href="([^"]+)"/g)].map(m=>m[1]);assert.ok(links.every(link=>!link.includes('evil.example.invalid')));assert.ok(links.some(link=>link.startsWith('/recuperar-senha?empresa=fixture-company')));
 }finally{fixture.restore()}
});
