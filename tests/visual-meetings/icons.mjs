import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.JBFD_PLAYWRIGHT_MODULE||'playwright');
const icons=JSON.parse(await fs.readFile(new URL('../../app/components/ui/meeting-icons.json',import.meta.url),'utf8'));
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 // Reproduce the pinned native renderer's root fill/label attributes and default CSS.
 // This is a renderer compatibility fixture, not a native conference/media test.
 const markup=Object.entries(icons).map(([name,svg])=>{assert.doesNotMatch(svg,/aria-hidden=/);return `<div class="jitsi-icon">${svg.replace('<svg',`<svg role="img" aria-label="${name}" fill="#eff8f6"`)}</div>`}).join('');
 await page.setContent(`<html><head><link rel="stylesheet" href="http://127.0.0.1:5189/brand/meeting-native.css"/><style>.jitsi-icon{color:#eff8f6}.jitsi-icon svg{fill:#eff8f6}body{background:#142321;display:grid;grid-template-columns:repeat(12,1fr);gap:16px}svg{width:24px;height:24px}</style></head><body>${markup}</body></html>`);
 await page.locator('svg.lucide').last().waitFor();await page.waitForFunction(()=>[...document.styleSheets].length>=2);
 const shapes=page.locator('.jitsi-icon svg :is(path,circle,rect,polygon,polyline,ellipse,line)');
 assert.equal(await page.getByRole('img').count(),Object.keys(icons).length);
 assert(await shapes.evaluateAll(elements=>elements.every(el=>getComputedStyle(el).fill==='none'&&getComputedStyle(el).stroke!=='none')));
 for(const name of ['IconMicSlash','IconVideoOff','IconNoiseSuppressionOff','IconHangup'])assert(await page.getByRole('img',{name,exact:true}).isVisible());
 await page.screenshot({path:fileURLToPath(new URL('../../../outputs/meeting-evolution/icons.png',import.meta.url))});
 await fs.writeFile(new URL('../../../outputs/meeting-evolution/icons.json',import.meta.url),JSON.stringify({passed:true,icons:Object.keys(icons).length,strokePreserved:true,nativeLabelsPreserved:true,nativeMedia:false},null,2));console.log(JSON.stringify({passed:true,icons:Object.keys(icons).length}));
}finally{await browser.close()}
