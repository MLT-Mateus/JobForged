// Isolated presentation fixture; no provider, tenant or environment credentials.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const root=process.cwd();
const server=await createServer({configFile:false,root,plugins:[react(),{name:'meeting-ui-fixture',configureServer(v){v.middlewares.use(async(req,res,next)=>{
 if(req.url.startsWith('/api/meetings/launch')){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Sala de validação</title><h1>Reunião pronta</h1>');return}
 if(req.url.startsWith('/meeting-test')||req.url.startsWith('/reuniao/preparar')){res.setHeader('Content-Type','text/html');res.end(await v.transformIndexHtml(req.url,'<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Videochamadas — validação isolada</title></head><body><div id="root"></div><script type="module" src="/tests/visual-meetings/main.tsx"></script></body></html>'));return}next();
})}}],resolve:{alias:{'@':root,'next/navigation':path.join(root,'tests/visual-backoffice/navigation.jsx'),'next/image':path.join(root,'tests/visual-backoffice/image.jsx'),'next/link':path.join(root,'tests/visual-backoffice/link.jsx')}},server:{host:'127.0.0.1',port:5189,strictPort:true},publicDir:'public'});
await server.listen();console.log('Isolated meeting UI: http://127.0.0.1:5189/meeting-test');
