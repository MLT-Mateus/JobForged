import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../../app/globals.css';
import '../../app/components/ui/ui.css';
import '../../app/components/ui/widgets.css';
import '../../app/components/admin/admin.css';
import {ActionButton,WidgetDialog} from '../../app/components/ui';
import {FormInputGuide} from '../../app/design-system/FormInputGuide';
import {JobAssistant} from '../../app/components/jobs/JobAssistant';
import {emptyJob} from '../../app/components/jobs/job-types';
const params=new URLSearchParams(location.search);document.documentElement.dataset.theme=params.get('theme')??'light';
function Fixture(){const [open,setOpen]=useState(false),[job,setJob]=useState(()=>emptyJob('85000000-0000-4000-8000-000000000001'));return <main className="admin-shell" style={{display:'block',padding:24}}><h1>Nova vaga</h1><p>Defina a oportunidade e revise antes de publicar.</p><output aria-label="Cargo aplicado">{job.title||'Não informado'}</output><JobAssistant job={job} onApply={patch=>setJob(current=>({...current,...patch}))} onNotice={()=>{}}/><ActionButton onClick={()=>setOpen(true)}>Painel padrão</ActionButton><WidgetDialog kind="drawer" open={open} onClose={()=>setOpen(false)} title="Painel padrão"><p>Verificação de largura padrão.</p></WidgetDialog>{params.has('guide')&&<FormInputGuide/>}</main>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
