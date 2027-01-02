// Local fixtures only: no credentials, proxy, real tenants or outbound writes.
import {response as backofficeResponse} from '../visual-backoffice/fixtures.mjs';
import {response as recruitmentResponse,cid,jid,job,title} from '../visual-recruitment/fixtures.mjs';
export {cid,jid};
const uuid=n=>'81000000-0000-4000-8000-'+String(n).padStart(12,'0');
const now=()=>new Date().toISOString();
export const notifications=Array.from({length:43},(_,i)=>({id:uuid(i+1),title:['Candidatura recebida','Etapa da candidatura alterada','Entrevista com a equipe','Comunicado interno'][i%4],message:[title,'Entrevista técnica · Processo seletivo de atendimento','Reunião de alinhamento com a equipe de seleção','Manutenção programada: confira os detalhes antes de planejar as próximas atividades.\n'+('Informação complementar para leitura expandida. '.repeat(18))][i%4],link:['/app/candidaturas?application='+uuid(90),'/app/candidaturas','/app/agenda',''][i%4],dispatched_at:new Date(Date.now()-(i+1)*8*60000).toISOString(),read_at:i%3===2?now():null}));
const members=Array.from({length:18},(_,i)=>({id:uuid(200+i),full_name:i?'Pessoa da equipe '+(i+1):'Alexandra de Albuquerque Montenegro — validação',email:'pessoa.'+i+'@example.invalid',cpf:null,phone:null,role:i===0?'owner':i%2?'admin':'member',status:i%5?'active':'inactive',created_at:now()}));
const permissions=Object.fromEntries(['dashboards.view','jobs.view','jobs.create','jobs.edit','jobs.delete','branches.view','branches.manage','applications.view','applications.move','applications.decide','applications.notes','applications.resume','meetings.view','meetings.manage','agenda.view','agenda.manage','appearance.manage','admins.view','admins.manage','admins.permissions','settings.manage','finance.view'].map(k=>[k,true]));
const applications=Array.from({length:28},(_,i)=>({id:uuid(90+i),jobId:jid,jobTitle:title,name:'Pessoa candidata de validação '+(i+1),email:'candidato.'+i+'@example.invalid',stage:['Triagem','Entrevista','Aprovação','Contratação'][i%4],notes:'Anotação sintética para revisão.',reason:'',version:1,createdAt:now(),updatedAt:now(),resume:null,history:[]}));
const events=Array.from({length:14},(_,i)=>({id:uuid(140+i),application_id:applications[i].id,title:'Entrevista de acompanhamento e alinhamento '+(i+1),starts_at:i%5?new Date(Date.now()+i*86400000).toISOString():null,ends_at:i%5?new Date(Date.now()+i*86400000+3600000).toISOString():null,responsible_id:members[i%members.length].id,meeting_url:'',notes:'Dados fictícios da bancada.',status:i%5?'Agendada':'A agendar',version:1}));
export function publishedBrand(brand='default'){
 const base={displayName:'Horizonte — Soluções e Pessoas',shortName:'Horizonte',theme:{defaultMode:'light',allowSwitch:true}};
 if(!brand||brand==='default')return base;
 const dark=brand==='dark',saturated=brand==='saturated',surface=dark?'#141423':saturated?'#fff7fd':'#fffef9',background=dark?'#0b0b18':saturated?'#f5eaff':'#faf8ee',text=dark?'#f3f1ff':'#191426',button=dark?'#8075ff':saturated?'#a215b9':'#fff0ab',link=dark?'#d5cfff':saturated?'#72117d':'#63500b';
 const palette={primary:button,secondary:dark?'#7eddda':'#276e93',button,buttonHover:dark?'#b9b1ff':saturated?'#77138a':'#e7d483',link,background,surface,text,sidebar:surface,activeItem:background,portalBackground:background};
 return {...base,displayName:brand==='light'?'Aurora — Identidade muito clara':dark?'Órbita — Identidade escura':'Íris — Identidade saturada',palette,theme:{defaultMode:'light',allowSwitch:true,light:palette,dark:{...palette,background:'#100e1c',surface:'#201d30',sidebar:'#201d30',activeItem:'#29233d',portalBackground:'#100e1c',text:'#faf4ff',link:'#e0ccff',button:'#c995ff',buttonHover:'#dfbaff'}}};
}
export function response(u,method,b){
 const scenario=u.searchParams.get('__scenario')||'',role=u.searchParams.get('__role')||'owner';
 const access={companyId:cid,memberId:members[0].id,role,permissions:role==='member'?Object.fromEntries(Object.keys(permissions).map(k=>[k,k.endsWith('.view')])):permissions,version:1,limitsEnforced:false};
 if(u.pathname==='/api/auth/session')return scenario==='session-expired'?{status:401,data:{authenticated:false}}:{data:{authenticated:true,id:uuid(500),company:role==='platform'?null:{id:cid,name:'Horizonte — Validação'},email:'pessoa@example.invalid',fullName:'Pessoa de validação',role,platformAdmin:role==='platform'}};
 if(u.pathname==='/api/auth/session/status')return{data:{ok:true}};
 if(u.pathname==='/api/company/access')return{data:access};
 if(u.pathname==='/api/company/portal')return{data:{companyId:cid,slug:'horizonte-validacao',version:1,isPublic:true,brandingVersion:1,publishedAt:now()}};
 if(u.pathname==='/api/company/domain')return{data:{version:0,status:'none',targetHost:'test.jobforged.com'}};
 if(u.pathname==='/api/company/setup')return{data:{companyId:cid,canManage:role!=='member',profileComplete:true,emailConfirmed:true,companyComplete:true,brandingPublished:true,teamAdded:scenario!=='empty'}};
 if(u.pathname==='/api/communications'){
  if(u.searchParams.get('section')==='banners')return{data:{items:[]}};
  if(scenario==='inbox-error')return{status:503,data:{message:'Falha sintética de consulta.'}};
  if(method!=='GET'){if(scenario==='read-error')return{status:503,data:{message:'Falha sintética de gravação.'}};const item=notifications.find(n=>n.id===b?.id);if(item)item.read_at=now();return{data:{ok:true}}}
  const only=u.searchParams.get('unread')==='true',items=scenario==='empty'?[]:notifications.filter(n=>!only||!n.read_at),page=Number(u.searchParams.get('page'))||1;
  return{data:{items:items.slice((page-1)*20,page*20),hasNext:items.length>page*20,unread:scenario==='empty'?0:notifications.filter(n=>!n.read_at).length}};
 }
 if(u.pathname.startsWith('/api/backoffice')||u.pathname==='/api/platform/settings'){
  if(scenario==='empty'&&u.pathname==='/api/backoffice'&&u.searchParams.get('section')==='overview')return{data:{data:{companies:0,active_companies:0,suspended_companies:0,users:0,members:0,pending_invitations:0,expired_invitations:0}}};
  if(scenario==='empty'&&u.pathname==='/api/backoffice/communications')return{data:{banners:[],campaigns:[],total:0,page:1}};
  if(scenario==='empty'&&u.pathname==='/api/backoffice/integrations')return{data:[]};
  return backofficeResponse(u,method,b);
 }
 if(scenario==='error'&&u.pathname.startsWith('/api/company'))return{status:503,data:{message:'Serviço temporariamente indisponível. Tente novamente.'}};
 // Every non-inbox write is rejected intentionally, preserving form/error tests.
 if(method!=='GET'&&!['/api/company/jobs','/api/company/applications'].includes(u.pathname))return{status:503,data:{message:'Gravação recusada pela bancada isolada. Os dados devem permanecer editáveis.'}};
 if(u.pathname==='/api/company/branding')return{data:{companyId:cid,companyName:'Horizonte',editable:role!=='member',version:1,draft:publishedBrand(u.searchParams.get('__brand')),published:publishedBrand(u.searchParams.get('__brand')),publishedVersion:1,updatedAt:now(),publishedAt:now(),publishedBy:'Equipe sintética',history:[]}};
 if(u.pathname==='/api/company')return{data:{company:{id:cid,name:'Horizonte',cnpj:'11222333000181',phone:'11987654321',plan_id:'free',plan_status:'free',created_at:now()},members,audit:[{id:1,action:'company.created',created_at:now()}],role}};
 if(u.pathname==='/api/account')return{data:{memberId:members[0].id,fullName:'Pessoa de validação',cpf:null,phone:null,createdAt:now(),photoVersion:0}};
 if(u.pathname==='/api/company/operations')return{data:{companyId:cid,access,applications:scenario==='empty'?[]:applications,events:scenario==='empty'?[]:events,members:members.map(m=>({id:m.id,name:m.full_name,role:m.role})),jobs:scenario==='empty'?[]:[{id:jid,title,status:'Publicada',createdAt:now(),applications:28,options:{acceptApplications:true,resumeRequired:false,positions:2,notifyApplication:true,notifyStage:true},optionsVersion:1}],metrics:{published:scenario==='empty'?0:1,applications:scenario==='empty'?0:28,interviews:scenario==='empty'?0:14,hired:0,stages:{Triagem:7,Entrevista:7,Aprovação:7,Contratação:7}},preferencesVersion:1,preferences:{reminderDay:true,reminderTenMinutes:true},activity:[]}};
 if(u.pathname==='/api/company/branches')return{data:scenario==='empty'?[]:Array.from({length:8},(_,i)=>({id:uuid(600+i),name:i?'Unidade de atendimento '+(i+1):'Matriz — Espaço colaborativo de pessoas e tecnologia',type:'Escritório',status:'Ativo',postalCode:'70040900',street:'Rua de validação',number:'100',district:'Centro',city:'Brasília',state:'DF',jobIds:[jid],photos:[],description:'Espaço com descrição longa para validar a leitura em celular.',version:1}))};
 if(u.pathname==='/api/company/meetings')return{data:{items:scenario==='empty'?[]:['active','waiting','scheduled'].map((status,i)=>({id:uuid(700+i),companyId:cid,name:['Entrevista com o time de produto','Alinhamento da equipe de recrutamento','Conversa de acompanhamento'][i],description:'Dados sintéticos; não abre provedor.',room:'jf'+String(i+1).repeat(64),createdBy:members[0].full_name,createdAt:now(),scheduledAt:status==='scheduled'?new Date(Date.now()+86400000).toISOString():null,duration:30,access:'approval',status,startedAt:status==='active'?now():null,endedAt:null,updatedAt:now(),version:1,revision:status==='active'?1:0,pending:null,providerCheckedAt:now(),providerError:false,participants:status==='active'?2:0})),history:[],integration:{pending:0,failed:0},enabled:true,providerAvailable:true,automationEnabled:true}};
 if(u.pathname==='/api/company/member-permissions')return{data:access};
 if(/^\/api\/portals\/[^/]+\/jobs$/.test(u.pathname))return{data:scenario==='empty'?[]:[{...job,status:'Publicada',schemaVersion:2}]};
 return recruitmentResponse(u,method,b);
}
