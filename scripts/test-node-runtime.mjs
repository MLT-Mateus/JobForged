import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { setTimeout } from "node:timers/promises";

async function pages(directory = "app", segments = []) {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  if (entries.some((entry) => entry.name === "page.tsx")) {
    result.push(`/${segments.join("/")}`);
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith("[") || entry.name.startsWith("@")) continue;
    const next = entry.name.startsWith("(") ? segments : [...segments, entry.name];
    result.push(...await pages(`${directory}/${entry.name}`, next));
  }
  return result;
}

async function availablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForHealth(base, environment) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(3000) });
      assert.equal(response.status, 200);
      const health = await response.json();
      assert.equal(health.status, "ok");
      assert.equal(health.environment, environment);
      assert.equal(health.version, "0.00");
      return;
    } catch {
      await setTimeout(300);
    }
  }
  throw new Error(`Health não respondeu corretamente: ${environment}`);
}

const external = process.argv.slice(2);
assert.ok(external.length === 0 || external.length === 2, "Informe URL Test e URL Live, ou nenhuma URL");
const children = [];
try {
  const targets = [];
  for (const [index, environment] of ["test", "live"].entries()) {
    let base = external[index];
    if (!base) {
      const port = await availablePort();
      const child = spawn(process.execPath, ["server.js"], {
        cwd: "dist/standalone",
        env: { ...process.env, NODE_ENV: "production", HOST: "127.0.0.1", PORT: String(port), APP_ENV: environment, APP_COMMIT: "smoke-test" },
        stdio: ["ignore", "ignore", "pipe"],
      });
      child.stderr.on("data", (data) => process.stderr.write(data));
      children.push(child);
      base = `http://127.0.0.1:${port}`;
    }
    targets.push({ base, environment });
  }
  await Promise.all(targets.map(({ base, environment }) => waitForHealth(base, environment)));
  if(process.env.JBFD_TEST_RETAINED_ASSETS==='1'){
    for(const {base} of targets){
      const asset=await fetch(`${base}/assets/historical-AbCd1234.js`);
      assert.equal(asset.status,200);assert.equal(await asset.text(),'export const historical=true;');
      assert.equal(asset.headers.get('x-jbfd-asset-source'),'retained');
      assert.match(asset.headers.get('cache-control'),/immutable/);
      for(const name of ['missing-AbCd1234.js','debug-AbCd1234.js.map','secret-AbCd1234.env'])assert.equal((await fetch(`${base}/assets/${name}`)).status,404);
    }
  }
  const routes = [...new Set([
    ...await pages(),
    "/design-system/fundamentos",
    "/blackfriday",
    "/black-friday",
    "/app/vagas/job-customer-success",
    "/app/vagas/job-customer-success/editar",
    "/app/vagas/job-customer-success/preview",
  ])];
  for (const { base, environment } of targets) {
    // Loading the upload route also verifies sharp's native runtime in the standalone image.
    for (const path of ['/api/company/branding','/api/company/branding/assets']) {
      const denied=await fetch(`${base}${path}`,{method:'POST',headers:{Origin:base},signal:AbortSignal.timeout(15000)});
      assert.equal(denied.status,403,`${environment}${path} must reject a visitor`);
    }
    // Public Origin differs from the upstream Host behind the security gateway.
    // Binary uploads must reach API authorization instead of multipart Server Action CSRF.
    for(const path of ['/api/company/branding/assets','/api/backoffice/communications/assets']){
      const host=environment==='live'?'jobforged.com':'test.jobforged.com';
      for(const origin of [`https://${host}`,'https://foreign.example']){
        const denied=await fetch(`${base}${path}`,{method:'POST',headers:{Origin:origin,'X-Forwarded-Host':host,'X-Forwarded-Proto':'https','Content-Type':'image/png','X-Upload-Name':'probe.png'},body:Buffer.from([137,80,78,71,13,10,26,10]),signal:AbortSignal.timeout(15000)});
        assert.equal(denied.status,403,`${environment}${path} must retain authorization`);
        assert.match(denied.headers.get('content-type')||'',/application\/json/);
        assert.equal(typeof (await denied.json()).message,'string');
      }
    }
    for (const route of routes) {
      const response = await fetch(`${base}${route}`, { signal: AbortSignal.timeout(15_000) });
      const stateCode = /^\/(401|403|404|500|503)$/.exec(route);
      const removed = route === "/blackfriday" || route === "/black-friday";
      const expected = removed || (route === "/lp" && environment === "live") ? 404
        : stateCode ? Number(stateCode[1]) : /^(?:\/backoffice(?:\/|$)|\/candidato$)/.test(route) ? 401 : 200;
      assert.equal(response.status, expected, `${environment}: ${route}`);
      assert.match(response.headers.get("content-type") ?? "", /text\/html/);
      const html = await response.text();
      assert.match(html, /<html/);
      if (route === "/lp" && environment === "test") {
        assert.match(html, /Recrutar é conhecer/);
        for (const name of ["radar-marina", "radar-rafael", "radar-camila", "radar-joao", "radar-luiza", "entrevista", "decisao"]) {
          const asset = `/landing-pessoas/${name}.webp`;
          assert.ok(html.includes(asset));
          assert.equal((await fetch(base + asset)).status, 200, asset);
        }
      }
      if (route === "/") {
        const officialOrigin=environment==='live'?'https://jobforged.com':'https://test.jobforged.com';
        assert.match(html,/<title>JobForged \| ATS para recrutamento e seleção<\/title>/);
        assert.match(html,/<link(?=[^>]*rel="icon")(?=[^>]*href="[^"]*\/favicon-96x96\.png")(?=[^>]*sizes="96x96")[^>]*>/);
        for(const [path,type] of [['/favicon-96x96.png','image/png'],['/favicon.ico','image/'],['/apple-touch-icon.png','image/png']]){
          const icon=await fetch(`${base}${path}`,{headers:{'User-Agent':'Googlebot-Image/1.0'},signal:AbortSignal.timeout(15000)});
          assert.equal(icon.status,200,`${environment}${path}`);assert.ok(icon.headers.get('content-type')?.startsWith(type));assert.ok((await icon.arrayBuffer()).byteLength>100);
        }
        assert.ok(html.includes(`href="${officialOrigin}/"`),'Home canonical must use the current environment');
        const robots=html.match(/<meta[^>]*name="robots"[^>]*>/g)?.join('')||'';
        if(environment==='test'){
          assert.match(robots,/noindex/);assert.match(response.headers.get('x-robots-tag')||'',/noindex/);
        }else{
          assert.doesNotMatch(robots,/noindex/);assert.equal(response.headers.get('x-robots-tag'),null);
        }
        const assets = [...html.matchAll(/(?:src|href)="([^" ]+\.(?:js|css))"/g)].map((match) => match[1]);
        assert.ok(assets.length > 0, "Página sem assets JS/CSS");
        for (const asset of assets) {
          const file = await fetch(new URL(asset, base), { signal: AbortSignal.timeout(15_000) });
          assert.equal(file.status, 200, asset);
        }
      }
    }
    const sitemap=await (await fetch(`${base}/sitemap.xml`)).text();
    assert.equal(sitemap.includes('<loc>'),environment==='live');
    assert.ok(!sitemap.includes('/design-system'));assert.ok(!sitemap.includes('<lastmod>'));
    const robotsFile=await (await fetch(`${base}/robots.txt`)).text();
    assert.equal(robotsFile.includes('Sitemap:'),environment==='live');
    console.log(`${environment}: ${routes.length} rotas, SEO e assets passaram`);
  }
} finally {
  for (const child of children) child.kill("SIGTERM");
}
