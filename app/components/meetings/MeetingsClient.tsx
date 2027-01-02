"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {Copy,ExternalLink,Plus,RefreshCw,Video} from 'lucide-react';
import {useCompanyAuthSession} from '../auth/auth-service';
import {AdminShell} from '../admin/AdminModuleClient';
import {useCompanyAccess} from '../operations/access';
import {ActionButton,DisplayValue,EmptyState,FormActions,InlineNotice,MetricCard,Panel,SelectField,showAppToast,StatusBadge,TextField,WidgetDialog,WorkspacePageHeader,WorkspaceTabs,WorkspacePagination,WorkspaceState} from '../ui';
import {MeetingEditorDialog} from './MeetingEditorDialog';
import {meetingIsFinal,meetingIsFresh,meetingLabels,meetingPath,type Meeting,type MeetingDirectory,type MeetingDraft} from './meeting-model';
import {meetingCapacity} from './meeting-media';
import './meetings.css';
import {prepareMeetingLaunch} from './meeting-launch';

type Operation='start'|'end'|'cancel'|'protect'|'archive';
const format=(value:string|null)=>value?new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Não informado';
export default function MeetingsClient(){
 const auth=useCompanyAuthSession(),access=useCompanyAccess(auth.company?.id);
 if(auth.checking)return <WorkspaceState title="Validando acesso..."/>;
 if(!auth.company||!auth.authenticated||auth.platformAdmin)return <WorkspaceState kind="forbidden" title="Entre com sua conta empresarial"/>;
 return <AdminShell module="videochamadas" context={{organization:{id:auth.company.id,name:auth.company.name,shortName:auth.company.name,logo:'/brand/jobforged-symbol.svg'},user:{name:auth.fullName||auth.email||'Conta',role:auth.role||'',initials:(auth.fullName||'U').slice(0,2)}}}><MeetingsWorkspace companyId={auth.company.id} manage={!!access?.permissions['meetings.manage']}/></AdminShell>;
}

async function responseJSON<T>(response:Response):Promise<T>{const data=await response.json() as T&{message?:string};if(!response.ok)throw Error(data.message||'Não foi possível concluir a operação.');return data}
export function MeetingsWorkspace({companyId,manage}:{companyId:string;manage:boolean}){
 const [data,setData]=useState<MeetingDirectory|null>(null),[error,setError]=useState(''),[editing,setEditing]=useState<Meeting|'new'|null>(null),[editError,setEditError]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState(''),[view,setView]=useState<'active'|'planned'|'history'>('active'),[page,setPage]=useState(1),[created,setCreated]=useState<Meeting|null>(null),[confirm,setConfirm]=useState<{meeting:Meeting;operation:Operation;key:string}|null>(null);
 const pending=useRef(false),read=useRef<AbortController|null>(null),alive=useRef(true);
 const load=useCallback(async(passive=false)=>{
  read.current?.abort();const controller=new AbortController();read.current=controller;
  try{const next=await fetch('/api/company/meetings',{cache:'no-store',headers:passive?{'x-jf-session-mode':'passive'}:undefined,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])}).then(responseJSON<MeetingDirectory>);if(!controller.signal.aborted&&alive.current){setData(next);setError('')}}
  catch(e){if(!controller.signal.aborted&&alive.current)setError((e as Error).message)}
 },[]);
 useEffect(()=>{alive.current=true;const initialLoad=setTimeout(()=>void load(),0);const tick=()=>{if(document.visibilityState==='visible'&&!pending.current)void load(true)};const timer=setInterval(tick,15000);document.addEventListener('visibilitychange',tick);return()=>{alive.current=false;clearTimeout(initialLoad);read.current?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[load,companyId]);
 async function mutate(operation:string,key:string,meeting?:Meeting,draft?:MeetingDraft){
  if(pending.current)return null;pending.current=true;setBusy(true);setEditError('');read.current?.abort();
  try{
   const {meeting:saved}=await fetch('/api/company/meetings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({companyId,operation,key,id:meeting?.id,version:meeting?.version,document:draft}),signal:AbortSignal.timeout(45000)}).then(responseJSON<{meeting:Meeting}>);
   if(!alive.current)return null;
   setEditing(null);setConfirm(null);
   showAppToast({kind:saved.pending||saved.providerError?'warning':'success',title:saved.pending?'Ação registrada':'Videochamada atualizada',text:saved.pending?'O servidor está confirmando a operação. O estado será atualizado automaticamente.':operation==='archive'?'Reunião arquivada. O histórico foi preservado.':operation==='create'?'Reunião criada. Copie o link ou abra a sala.':'Alterações confirmadas.'});
   await load();return saved;
  }catch(e){if(alive.current){const message=(e as Error).message;setEditError(message);showAppToast({kind:'danger',title:'Não foi possível confirmar',text:message})}return null}
  finally{pending.current=false;if(alive.current)setBusy(false)}
 }
 async function copy(meeting:Meeting){try{await navigator.clipboard.writeText(meeting.publicUrl||new URL(meetingPath(meeting.room),location.origin).href);showAppToast({kind:'success',title:'Link copiado',text:meeting.access==='approval'?'Envie para seus convidados. A entrada exige aprovação.':'Somente pessoas autorizadas da equipe poderão entrar.'})}catch{showAppToast({kind:'danger',title:'Não foi possível copiar',text:'Abra a reunião e copie o endereço do navegador.'})}}
 const items=data?.items??[],source=view==='history'?(data?.history??items.filter(meetingIsFinal)):items.filter(m=>view==='active'?m.status==='active':!meetingIsFinal(m)&&m.status!=='active'),filtered=source.filter(m=>(!filter||m.status===filter)&&(!query.trim()||[m.name,m.description,m.createdBy].join(' ').toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')))),currentPage=Math.min(page,Math.max(1,Math.ceil(filtered.length/9)));
 const initial=editing&&editing!=='new'?{name:editing.name,description:editing.description,scheduledAt:editing.scheduledAt,duration:editing.duration,access:editing.access}:undefined;
 return <section className="jf-workspace-stack jf-touch-controls">
  <WorkspacePageHeader section="Painel / Videochamadas" title="Videochamadas" description="Crie, agende e acompanhe reuniões da sua empresa." action={<><ActionButton variant="secondary" icon={<RefreshCw size={17}/>} disabled={busy} onClick={()=>void load()}>Atualizar</ActionButton>{manage&&<ActionButton icon={<Plus size={17}/>} disabled={!data?.enabled||!data.providerAvailable||busy} onClick={()=>{setEditing('new');setEditError('')}}>Criar videochamada</ActionButton>}</>}/>
  {error&&<InlineNotice tone="danger">{error}</InlineNotice>}
  {!data&&!error?<WorkspaceState title="Carregando videochamadas..."/>:data&&<>
   {!data.enabled?<InlineNotice>As videochamadas ainda não estão habilitadas neste ambiente. Seus registros permanecem preservados.</InlineNotice>:!data.providerAvailable&&<InlineNotice tone="danger">Não foi possível confirmar a disponibilidade das salas. Os estados anteriores são mantidos até a reconexão.</InlineNotice>}
   <div className="jf-metric-grid jf-metric-grid--balanced"><MetricCard label="Agendadas" value={items.filter(m=>m.status==='scheduled').length}/><MetricCard label="Em andamento" value={items.filter(m=>m.status==='active'&&meetingIsFresh(m)).length} detail="Confirmadas pelo servidor nos últimos 45 segundos"/><MetricCard label="Encerradas" value={items.filter(m=>m.status==='ended').length}/></div>
   <p className="jf-field__help">Capacidade atual: até {meetingCapacity.rooms} salas abertas e {meetingCapacity.participants} pessoas no total, incluindo a sala de espera e somando as salas do ambiente. A duração prevista não encerra a reunião.</p>
   {data.integration.pending>0&&<InlineNotice>{data.automationEnabled?`${data.integration.pending} evento(s) aguardando confirmação da integração. As reuniões continuam funcionando.`:'Os eventos ficam registrados enquanto a integração de automações é configurada.'}</InlineNotice>}
   <WorkspaceTabs label="Visualização das videochamadas" value={view} onValueChange={next=>{setView(next);setFilter('');setPage(1)}} items={[{id:'active',label:'Em andamento'},{id:'planned',label:'Agendadas e preparadas'},{id:'history',label:'Histórico'}]}/>
   {view==='history'&&<p className="jf-field__help">Até 200 registros encerrados mais recentes, incluindo arquivados. O histórico é preservado; os links encerrados não permitem novas entradas.</p>}
   <Panel className="jf-meetings-directory"><div className="jf-meetings-filters"><TextField type="search" label="Buscar videochamadas" placeholder="Busque uma reunião..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/><SelectField label="Status" value={filter} onValueChange={v=>{setFilter(v);setPage(1)}} options={[{value:'',label:'Todos os status'},...Object.entries(meetingLabels).filter(([status])=>view==='active'?status==='active':view==='history'?['ended','cancelled'].includes(status):['scheduled','waiting'].includes(status)).map(([value,label])=>({value,label}))]}/></div>
    <p className="jf-field__help" role="status">{filtered.length} {filtered.length===1?'reunião encontrada':'reuniões encontradas'}</p>
    {filtered.length?<><div className="jf-meetings-grid">{filtered.slice((currentPage-1)*9,currentPage*9).map(meeting=><MeetingCard key={meeting.id} meeting={meeting} manage={manage} busy={busy} onCopy={()=>void copy(meeting)} onEdit={()=>{setEditError('');setEditing(meeting)}} onAction={operation=>{setEditError('');setConfirm({meeting,operation,key:crypto.randomUUID()})}}/>)}</div><WorkspacePagination page={currentPage} pageSize={9} total={filtered.length} onPage={setPage}/></>:<EmptyState variant="compact" icon={Video} title={items.length?'Nenhuma reunião encontrada':'Sua próxima conversa começa aqui'} description={items.length?'Ajuste a busca ou o status.':'Crie uma videochamada agora ou organize um horário para depois.'}/>}
   </Panel>
  </>}
  <MeetingEditorDialog open={editing!==null} onClose={()=>setEditing(null)} initial={initial} busy={busy} error={editError} onSave={(draft,key,enter)=>{if(pending.current)return;const launch=editing==='new'&&!draft.scheduledAt&&enter?prepareMeetingLaunch():null;void mutate(editing==='new'?'create':'update',key,editing&&editing!=='new'?editing:undefined,draft).then(saved=>{launch?.finish(saved?.room);if(saved&&editing==='new')setCreated(saved)})}}/>
  <WidgetDialog open={!!created} onClose={()=>setCreated(null)} title="Videochamada criada" description="A página original foi preservada. Se a nova aba não abriu, use Abrir reunião." footer={<><ActionButton variant="secondary" onClick={()=>created&&void copy(created)} icon={<Copy size={17}/>}>Copiar link</ActionButton>{created&&<a className="jf-action jf-action--primary" href={'/api/meetings/launch?room='+created.room+'&join=1'} aria-label="Abrir reunião em nova aba" target="_blank" rel="noopener noreferrer">Abrir reunião <ExternalLink size={17}/></a>}</>}>
   {created&&<><h4>{created.name}</h4><p>{created.scheduledAt?'Agendada para '+format(created.scheduledAt):created.pending?'A sala está sendo preparada. Aguarde a confirmação do servidor.':'Acesse a sala para iniciar sua conversa.'}</p><p>{created.access==='company'?'O link exige uma conta da equipe com permissão de acesso.':'Os convidados com o link aguardam sua aprovação na sala de espera.'}</p></>}
  </WidgetDialog>
  <WidgetDialog open={!!confirm} onClose={()=>setConfirm(null)} closeDisabled={busy} title={confirm?{start:'Iniciar videochamada?',end:'Encerrar para todos?',cancel:'Cancelar videochamada?',protect:'Permitir convidados por aprovação?',archive:'Arquivar reunião?'}[confirm.operation]:''} description={confirm?.meeting.name} footer={<FormActions busy={busy} onCancel={()=>setConfirm(null)} cancelLabel="Voltar" saveLabel={confirm?.operation==='start'?'Iniciar e entrar':'Confirmar'} saveVariant={confirm?.operation==='start'||confirm?.operation==='protect'?'primary':'danger'} onSave={()=>{if(confirm&&!pending.current){const launch=confirm.operation==='start'?prepareMeetingLaunch():null;void mutate(confirm.operation,confirm.key,confirm.meeting).then(saved=>{launch?.finish(saved?.room);if(saved&&confirm.operation==='start')setCreated(saved)})}}}/>}>
   {editError&&<InlineNotice tone="danger">{editError}</InlineNotice>}
   <p>{confirm?.operation==='start'?'A sala ficará disponível para a equipe e os convidados autorizados. Confirmar também abre a reunião em uma nova aba, preservando esta página.':confirm?.operation==='protect'?'Pessoas com o link poderão solicitar entrada. Um moderador precisará aprová-las na sala de espera. Quem já está na chamada permanecerá conectado.':confirm?.operation==='archive'?'A reunião sairá da listagem. Seu histórico operacional será preservado.':'O acesso será bloqueado, e todos os participantes serão retirados. O estado final só será exibido após confirmação do servidor.'}</p>
  </WidgetDialog>
 </section>;
}
export function MeetingCard({meeting:m,manage,busy,onCopy,onEdit,onAction}:{meeting:Meeting;manage:boolean;busy:boolean;onCopy:()=>void;onEdit:()=>void;onAction:(operation:Operation)=>void}){
 const final=meetingIsFinal(m),fresh=meetingIsFresh(m),pending=m.pending!==null;
 return <Panel as="article" className="jf-meeting-card"><header><StatusBadge tone={m.status==='active'&&fresh?'positive':m.status==='cancelled'?'danger':m.status==='scheduled'?'info':'neutral'}>{!fresh&&!final?'Último estado: ':''}{m.archivedAt?'Arquivada':meetingLabels[m.status]}</StatusBadge><h2>{m.name}</h2></header>
  <dl><div><dt>Quando</dt><dd>{m.scheduledAt?format(m.scheduledAt):'Reunião imediata'}</dd></div><div><dt>Acesso</dt><dd>{m.access==='company'?'Equipe autorizada':'Link com aprovação'}</dd></div><div><dt>Organizador</dt><dd>{m.createdBy}</dd></div><div><dt>Duração prevista</dt><dd><DisplayValue value={m.duration===null?null:m.duration+' minutos'}/></dd></div>{m.status==='active'&&fresh&&<div><dt>Na sala</dt><dd>{m.participants} pessoa(s)</dd></div>}</dl>
  {m.startedAt&&<p className="jf-field__help">Início: {format(m.startedAt)}</p>}{m.description&&<details className="jf-meeting-details"><summary>Descrição</summary><p>{m.description}</p></details>}
  <details className="jf-meeting-details"><summary>Identificador e histórico</summary><code>{m.room}</code>{m.nativeUrl&&<p><a href={m.nativeUrl} target="_blank" rel="noopener noreferrer">Endereço nativo alternativo (nova aba)</a></p>}<dl><div><dt>Cadastro</dt><dd>{format(m.createdAt)}</dd></div><div><dt>Início confirmado</dt><dd>{format(m.startedAt)}</dd></div><div><dt>Encerramento</dt><dd>{format(m.endedAt)}</dd></div><div><dt>Última confirmação</dt><dd>{format(m.providerCheckedAt)}</dd></div></dl></details>
  {pending&&<InlineNotice>{m.pending==='end'||m.pending==='cancel'?'Encerramento pendente de confirmação. Novas entradas estão bloqueadas.':'Preparando a sala. A confirmação será atualizada automaticamente.'}</InlineNotice>}
  {!fresh&&!final&&<InlineNotice tone="danger">Estado sem confirmação recente. Aguarde a reconexão do serviço.</InlineNotice>}
  <div className="jf-meeting-card__actions"><ActionButton variant="secondary" onClick={onCopy} icon={<Copy size={16}/>}>Copiar link</ActionButton>{!final&&m.revision>0&&!pending&&<a className="jf-action jf-action--primary" href={'/api/meetings/launch?room='+m.room+'&join=1'} aria-label="Entrar na reunião em nova aba" target="_blank" rel="noopener noreferrer">Entrar <ExternalLink size={16}/></a>}
   {manage&&!pending&&<>{!final&&m.revision===0&&<><ActionButton disabled={busy} onClick={()=>onAction('start')}>Iniciar</ActionButton><ActionButton variant="secondary" disabled={busy} onClick={onEdit}>Editar</ActionButton></>}{!final&&m.revision>0&&<ActionButton variant="danger" disabled={busy} onClick={()=>onAction('end')}>Encerrar para todos</ActionButton>}{!final&&m.revision>0&&m.access==='company'&&<ActionButton variant="secondary" disabled={busy} onClick={()=>onAction('protect')}>Convidar com aprovação</ActionButton>}{!final&&<ActionButton variant="quiet" disabled={busy} onClick={()=>onAction('cancel')}>Cancelar reunião</ActionButton>}{final&&!m.archivedAt&&<ActionButton variant="quiet" disabled={busy} onClick={()=>onAction('archive')}>Arquivar</ActionButton>}</>}
  </div>
 </Panel>;
}
