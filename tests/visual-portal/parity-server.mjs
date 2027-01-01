// Isolated stateful fixture. No tenant, external API or real credentials.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const root=process.cwd(),states=new Map();
const jobs=[{id:'fixture-job',title:'Pessoa de Produto',area:'Produto',level:'Pleno',contractType:'CLT',modality:'Remoto',city:'São Paulo',state:'SP',summary:'Construa uma experiência consistente com o time.',responsibilities:['Colaborar com o time.'],requirements:['Boa comunicação.'],benefits:[],teamDescription:'',salaryMin:'',salaryMax:'',currency:'BRL'}];
const server=await createServer({configFile:false,root,cacheDir:path.join(root,'node_modules/.vite-parity'),plugins:[react(),{name:'isolated-parity',configureServer(v){v.middlewares.use(async(req,res,next)=>{
 if(req.url.startsWith('/api/')){
  const key=req.headers['x-jbfd-fixture'];if(!key){res.statusCode=403;res.end('{}');return}
  const state=states.get(key)||{configuration:null,role:req.headers['x-jbfd-role']||'guest'};states.set(key,state);
  const url=new URL(req.url,'http://localhost');let raw='';for await(const chunk of req)raw+=chunk;const body=raw?JSON.parse(raw):{};
  const send=(data,status=200)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data))};
  const access={companyLoginUrl:'https://test.jobforged.com/login?next=%2Fapp%2Fhome'};
  if(state.role!=='candidate'&&state.role!=='guest')access.workspace={label:state.role==='platform_admin'?'BackOffice':'Painel da empresa',href:'https://test.jobforged.com'+(state.role==='platform_admin'?'/backoffice':'/app/home')};
  if(url.pathname==='/api/fixture'){Object.assign(state,body);return send({ok:true})}
  if(url.pathname==='/api/portals/exemplo/jobs')return send(jobs);
  if(url.pathname==='/api/portals/exemplo')return state.failRefresh?send({},503):send(state.configuration&&String(state.configuration.revision)!==url.searchParams.get('revision')?{configuration:state.configuration}:{unchanged:true});
  if(url.pathname==='/api/auth/sign-in'){state.role=req.headers['x-jbfd-role-after-login']||'candidate';return send({ok:true})}
  if(url.pathname==='/api/auth/session')return send({authenticated:state.role!=='guest',role:state.role,email:'pessoa@example.invalid',fullName:'Pessoa Exemplo',access},state.role==='guest'?401:200);
  if(url.pathname==='/api/portal/account')return send({role:state.role,fullName:'Pessoa Exemplo',items:[],profile:{fullName:'Pessoa Exemplo',version:0,slug:'exemplo'},resume:null});
  if(url.pathname==='/api/portal/applications')return send([]);
  return send({},403);
 }
 if(req.url.startsWith('/parity-test')){res.setHeader('Content-Type','text/html');res.end(await v.transformIndexHtml(req.url,'<!doctype html><html lang="pt-BR" data-page-ready="true"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Paridade isolada</title></head><body><div id="root"></div><script type="module" src="/tests/visual-portal/parity-main.tsx"></script></body></html>'));return}next();
 })}}],resolve:{alias:{'@':root,'next/navigation':path.join(root,'tests/visual-backoffice/navigation.jsx'),'next/image':path.join(root,'tests/visual-backoffice/image.jsx'),'next/link':path.join(root,'tests/visual-backoffice/link.jsx')}},server:{host:'127.0.0.1',port:5190,strictPort:true,hmr:false},publicDir:'public'});
await server.listen();console.log('Isolated parity: http://127.0.0.1:5190/parity-test');
