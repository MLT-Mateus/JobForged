import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs/promises';
import {pageCatalogPlugin} from '../../build/page-catalog.ts';
import {panelCoverage} from './coverage-plugin.mjs';
const root=process.cwd(),port=Number(process.env.PANELS_PORT)||5192;
const server=await createServer({configFile:false,root,define:{'process.env.APP_ENV':JSON.stringify('test')},cacheDir:path.join(root,'outputs/vite-panels'),optimizeDeps:{entries:['tests/visual-panels/main.tsx']},plugins:[panelCoverage(root),pageCatalogPlugin(),react(),{name:'isolated-panel-review',configureServer(v){v.middlewares.use(async(req,res,next)=>{
 const u=new URL(req.url,'http://127.0.0.1:'+port);
 if(u.pathname==='/api/company/operations'&&u.searchParams.get('operation')==='resume'){res.setHeader('Content-Type','application/pdf');res.end(await fs.readFile(path.join(root,'tests/fixtures/resume-two-pages.pdf')));return}
 if(u.pathname.startsWith('/api/')){let body='';for await(const chunk of req)body+=chunk;const referer=new URL(req.headers.referer||'http://localhost');for(const key of ['scenario','brand','role'])u.searchParams.set('__'+key,referer.searchParams.get(key)||'');try{const {response}=await v.ssrLoadModule('/tests/visual-panels/fixtures.mjs');const answer=response(u,req.method,body?JSON.parse(body):null);res.statusCode=answer.status||200;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(answer.data))}catch(error){res.statusCode=500;res.end(JSON.stringify({message:String(error)}))}return}
 if(req.headers.accept?.includes('text/html')){res.setHeader('Content-Type','text/html');res.end(await v.transformIndexHtml(u.pathname,'<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>JobForged — revisão isolada dos painéis</title></head><body><div id="root"></div><script type="module" src="/tests/visual-panels/main.tsx"></script></body></html>'));return}next();
 })}}],resolve:{alias:{'@':root,'next/navigation':path.join(root,'tests/visual-backoffice/navigation.jsx'),'next/image':path.join(root,'tests/visual-backoffice/image.jsx'),'next/link':path.join(root,'tests/visual-backoffice/link.jsx')}},server:{host:'127.0.0.1',port,strictPort:true},publicDir:'public'});
await server.listen();console.log('Isolated panels: http://127.0.0.1:'+port+'/app/home');
