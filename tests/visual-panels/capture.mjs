import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER?{executablePath:process.env.TEST_BROWSER}:{})});
const base=process.env.PANELS_PREVIEW||'http://127.0.0.1:5192',out=process.env.PANELS_OUTPUT||'../outputs/panel-ux-review/before';
await fs.mkdir(out,{recursive:true});
const results=[];
try{
 for(const [context,route,role] of [['empresa','/app/home','owner'],['backoffice','/backoffice/empresas','platform']])for(const theme of ['light','dark'])for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Fixture runtime:',e.message)});page.setDefaultTimeout(12000);
  await page.goto(base+route+'?'+new URLSearchParams({role,theme}),{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('.admin-topbar').waitFor();
  const bell=page.locator('.admin-topbar').getByTitle(/^(Alertas|Notificações)$/);
  await bell.waitFor();
  await page.waitForTimeout(400);
  const key=`${context}-${theme}-${width}`;
  await page.screenshot({path:path.join(out,key+'-header.png')});
  await bell.click();
  await page.locator('dialog[open] .jf-notification-item').first().waitFor();
  await page.screenshot({path:path.join(out,key+'-inbox.png')});
  results.push({context,route,role,theme,width,errors,items:await page.locator('.jf-notification-item').count(),horizontalOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),method:'isolated-real-components-synthetic-data'});
  await page.close();
 }
}finally{await fs.writeFile(path.join(out,'captures.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));await browser.close()}

