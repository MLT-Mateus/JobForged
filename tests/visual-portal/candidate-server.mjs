// Local-only synthetic portal. Never connects to a tenant or production API.
import {candidateFixture} from './candidate-fixtures.mjs';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const root=process.cwd();
const server=await createServer({configFile:false,root,plugins:[react(),{name:'isolated-portal',configureServer(v){v.middlewares.use(async(req,res,next)=>{
 if(req.url.startsWith('/api/')){await candidateFixture(req,res);return}
 if(req.url.startsWith('/candidate-test')){res.setHeader('Content-Type','text/html');res.end(await v.transformIndexHtml(req.url,'<html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Portal — validação isolada</title></head><body><div id="root"></div><script type="module" src="/tests/visual-portal/candidate-main.tsx"></script></body></html>'));return}next();
 })}}],resolve:{alias:{'@':root,'next/navigation':path.join(root,'tests/visual-backoffice/navigation.jsx'),'next/image':path.join(root,'tests/visual-backoffice/image.jsx'),'next/link':path.join(root,'tests/visual-backoffice/link.jsx')}},server:{host:'127.0.0.1',port:5187,strictPort:true},publicDir:'public'});
await server.listen();console.log('Synthetic portal: http://127.0.0.1:5187/candidate-test');
