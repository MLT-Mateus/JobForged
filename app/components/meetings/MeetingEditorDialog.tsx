"use client";
import {useContext,useEffect,useId,useRef,useState} from 'react';
import {CheckboxField,DateField,FormActions,InlineNotice,SelectField,TextAreaField,TextField,WidgetDialog} from '../ui';
import {DraftBoundary} from '../ui/DraftBoundary';
import {validateMeetingDraft,type MeetingDraft} from './meeting-model';
import './meetings.css';

function localParts(value:string|null){if(!value)return {date:'',time:''};const d=new Date(value),pad=(n:number)=>String(n).padStart(2,'0');return {date:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,time:`${pad(d.getHours())}:${pad(d.getMinutes())}`}}
export function MeetingEditorDialog({open,onClose,initial,onSave,busy=false,error='',demo=false}:{open:boolean;onClose:()=>void;initial?:MeetingDraft;onSave:(draft:MeetingDraft,key:string,enter?:boolean)=>void;busy?:boolean;error?:string;demo?:boolean}){
 const id=useId();
 return <WidgetDialog sessionPrivate={!demo} open={open} onClose={onClose} closeDisabled={busy} title={initial?'Editar videochamada':'Criar videochamada'} description="Defina a reunião e escolha como as pessoas poderão entrar." footer={<FormActions form={id} busy={busy} onCancel={onClose} cancelLabel="Cancelar" saveLabel={demo?'Simular criação':initial?'Salvar alterações':'Criar videochamada'}/>}>
  {open&&<MeetingForm key={id} id={id} initial={initial} onSave={onSave} busy={busy} error={error} demo={demo}/>}
 </WidgetDialog>;
}
function MeetingForm({id,initial,onSave,busy,error,demo}:{id:string;initial?:MeetingDraft;onSave:(draft:MeetingDraft,key:string,enter?:boolean)=>void;busy:boolean;error:string;demo:boolean}){
 const parts=localParts(initial?.scheduledAt??null),[name,setName]=useState(initial?.name??''),[description,setDescription]=useState(initial?.description??''),[mode,setMode]=useState(initial?.scheduledAt?'schedule':'now'),[date,setDate]=useState(parts.date),[time,setTime]=useState(parts.time),[duration,setDuration]=useState(initial?.duration?.toString()??''),[access,setAccess]=useState<'company'|'approval'>(initial?.access??'company'),[localError,setLocalError]=useState(''),[enter,setEnter]=useState(true);
 const key=useRef<string|null>(null);
 const dirty=name!==(initial?.name??'')||description!==(initial?.description??'')||date!==parts.date||time!==parts.time||duration!==(initial?.duration?.toString()??'')||access!==(initial?.access??'company')||mode!==(initial?.scheduledAt?'schedule':'now');
 const boundary=useContext(DraftBoundary);
 useEffect(()=>boundary?.(id,dirty),[boundary,id,dirty]);
 function submit(){
  setLocalError('');
  try{
   let scheduledAt:string|null=null;
   if(mode==='schedule'){
    if(!date||!time)throw Error('Selecione a data e informe o horário.');
    const scheduled=new Date(date+'T'+time);
    if(!Number.isFinite(scheduled.getTime())||scheduled.getTime()<Date.now()||localParts(scheduled.toISOString()).date!==date||localParts(scheduled.toISOString()).time!==time)throw Error('Escolha uma data e um horário futuros e válidos.');
    scheduledAt=scheduled.toISOString();
   }
   const draft=validateMeetingDraft({name,description,scheduledAt,duration:duration===''?null:Number(duration),access});
   key.current??=crypto.randomUUID();onSave(draft,key.current,!initial&&mode==='now'&&enter);
  }catch(e){setLocalError((e as Error).message)}
 }
 return <form id={id} className="jf-workspace-stack jf-meeting-form" onSubmit={e=>{e.preventDefault();if(!busy)submit()}}>
  {demo&&<InlineNotice>Exemplo do Design System. Nenhuma reunião será criada.</InlineNotice>}
  {(localError||error)&&<InlineNotice tone="danger">{localError||error}</InlineNotice>}
  <fieldset disabled={busy} className="jf-meeting-fields">
   <TextField label="Nome da reunião" value={name} required minLength={3} maxLength={140} placeholder="Digite o nome..." onChange={e=>setName(e.target.value)}/>
   <TextAreaField label="Descrição (opcional)" value={description} maxLength={2000} placeholder="Descreva a reunião..." onChange={e=>setDescription(e.target.value)}/>
   <SelectField label="Quando acontecerá?" value={mode} onValueChange={setMode} options={[{value:'now',label:'Iniciar agora'},{value:'schedule',label:'Agendar para depois'}]}/>
   {mode==='schedule'&&<><div className="jf-meeting-form__pair"><DateField label="Data da reunião" value={date} onValueChange={setDate} requiredLabel="Obrigatório"/><TextField label="Horário" type="time" value={time} required onChange={e=>setTime(e.target.value)}/></div><p className="jf-field__help">Fuso horário deste dispositivo: {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p></>}
   <TextField label="Duração prevista (minutos)" type="number" min={5} max={480} step={1} value={duration} placeholder="Informe a duração..." helpText="Opcional, de 5 a 480 minutos. A duração é uma estimativa e não encerra a chamada." onChange={e=>setDuration(e.target.value)}/>
   <SelectField label="Quem pode entrar?" value={access} onValueChange={value=>setAccess(value as typeof access)} options={[{value:'company',label:'Somente a equipe autorizada'},{value:'approval',label:'Pessoas com o link, após aprovação'}]}/>
   <p className="jf-field__help">{access==='company'?'Exige conta ativa nesta empresa e permissão para ver videochamadas.':'Compartilhe o link com seus convidados. Eles informam o nome e aguardam a aprovação de um moderador na sala de espera.'}</p>
   {!initial&&mode==='now'&&<CheckboxField label="Criar e entrar em uma nova aba" checked={enter} onChange={event=>setEnter(event.target.checked)}/>}
   <p className="jf-field__help">{!initial&&mode==='now'&&enter?'Criar videochamada também abre a sala em uma nova aba. A página atual é preservada. ':''}Nenhum convite por e-mail ou notificação automática será enviado.</p>
  </fieldset>
 </form>;
}
