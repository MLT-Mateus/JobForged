declare global{interface Window{__meetingTickets?:number;__meetingTitle?:string;__meetingMutations?:number;__meetingFail?:boolean}}
import React from 'react';
import PreparingMeeting from '../../app/reuniao/preparar/page';
import {createRoot} from 'react-dom/client';
import '../../app/globals.css';
import '../../app/components/ui/ui.css';
import '../../app/components/ui/widgets.css';
import '../../app/components/admin/admin.css';
import {AppToastHost} from '../../app/components/ui';
import {CandidateBrand} from '../../app/components/personalization/CandidateBrand';
import {brandingDefaults} from '../../app/components/personalization/branding-model';
import {MeetingEditorPreview} from '../../app/components/meetings/MeetingEditorPreview';
import {MeetingsWorkspace} from '../../app/components/meetings/MeetingsClient';
import MeetingRoomClient from '../../app/components/meetings/MeetingRoomClient';
const params=new URLSearchParams(location.search),theme=params.get('theme')==='dark'?'dark':'light',brand=brandingDefaults('ui-meeting','Empresa de validação com nome longo e identidade própria');brand.theme.defaultMode=theme;brand.theme.allowSwitch=false;
const room='jf'+'a'.repeat(64);
const rows=['scheduled','waiting','active','ended','cancelled'].map((status,i)=>({id:'85000000-0000-4000-8000-00000000003'+i,companyId:'fixture',name:'Conversa técnica com uma equipe multidisciplinar e um nome extenso para validar a quebra de texto',description:'Descrição detalhada da reunião. '.repeat(20),room:'jf'+String(i).repeat(64),createdBy:'Pessoa organizadora com nome completo muito extenso',createdAt:new Date().toISOString(),scheduledAt:i===0?new Date(Date.now()+86400000).toISOString():null,duration:i===1?null:45,access:i%2?'approval':'company',status,startedAt:i>1?new Date().toISOString():null,endedAt:i>2?new Date().toISOString():null,updatedAt:new Date().toISOString(),version:1,revision:i===0?0:1,pending:null,providerCheckedAt:new Date().toISOString(),providerError:false,participants:i===2?3:0}));
const original=window.fetch.bind(window);
window.fetch=async(input,init)=>{
 const url=String(input);if(!url.startsWith('/api/'))return original(input,init);
 if(url.startsWith('/api/auth/session'))return Response.json({authenticated:false},{status:401});
 if(url.startsWith('/api/meetings/room')&&init?.method==='POST'){window.__meetingTickets=(window.__meetingTickets??0)+1;return Response.json({host:'meet.test.jobforged.com',room,jwt:'isolated-fixture-'+window.__meetingTickets,name:'Organizador de teste',moderator:params.get('surface')==='call',expiresAt:Date.now()/1000+120})}
 if(url.startsWith('/api/meetings/room'))return Response.json({name:window.__meetingTitle??'Entrevista com a equipe de tecnologia e experiência do candidato',companyName:brand.displayName,companyId:'fixture',room,canModerate:params.get('surface')==='call',organizer:params.get('surface')==='call',status:params.has('closed')?'ended':'waiting',access:'approval',ready:!params.has('closed'),scheduledAt:null,duration:45,configuration:brand});
 if(url.startsWith('/api/company/meetings')){
  if(init?.method==='POST'){window.__meetingMutations=(window.__meetingMutations??0)+1;if(window.__meetingFail)return Response.json({message:'Falha sintética ao criar.'},{status:503});const body=JSON.parse(String(init.body));return Response.json({meeting:{...rows[1],...body.document,name:body.document?.name??rows[1].name}})}
  return Response.json({items:rows,history:rows.filter(r=>['ended','cancelled'].includes(r.status)),integration:{pending:0,failed:0},enabled:true,providerAvailable:true,automationEnabled:true});
 }
 return Response.json({message:'Only isolated UI fixture endpoints are available.'},{status:404});
};
createRoot(document.getElementById('root')!).render(<><AppToastHost/>{location.pathname==='/reuniao/preparar'?<PreparingMeeting/>:['room','call'].includes(params.get('surface')??'')?<MeetingRoomClient room={room} autoJoin={params.get('surface')==='call'||params.has('forceJoin')}/>:<CandidateBrand data={brand} home="/meeting-test"><div className="jf-meeting-entry">{params.get('surface')==='editor'?<MeetingEditorPreview/>:<MeetingsWorkspace companyId="fixture" manage/>}</div></CandidateBrand>}</>);
