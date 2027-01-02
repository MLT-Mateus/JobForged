"use client";
import {useMemo,useState} from 'react';
import {ActionButton,CheckboxField,NotificationButton,NotificationPanel,Panel,SelectField,ThemeSelector,WidgetDialog} from '../components/ui';
import {brandingDefaults,brandingStyle} from '../components/personalization/branding-model';
import {readableColor} from '../components/ui/color-contrast';
import type {InboxItem} from '../lib/communication-types';
const examples:InboxItem[]=[
 {id:'demo-1',title:'Candidatura recebida',message:'Designer de Produto · Equipe de experiência',link:'/app/candidaturas?application=demo',dispatched_at:'2027-01-02T14:52:00Z',read_at:null},
 {id:'demo-2',title:'Candidatura atualizada',message:'Entrevista técnica · Desenvolvimento de produto',link:'/app/candidaturas',dispatched_at:'2027-01-02T14:25:00Z',read_at:null},
 {id:'demo-3',title:'Lembrete de compromisso',message:'Conversa com a equipe de seleção',link:'/app/agenda',dispatched_at:'2027-01-02T14:00:00Z',read_at:'2027-01-02T14:10:00Z'},
 {id:'demo-4',title:'Comunicado interno',message:'Manutenção programada para os serviços de apoio. '+('As informações complementares ficam disponíveis ao expandir a mensagem. '.repeat(8)),link:'',dispatched_at:'2027-01-01T14:00:00Z',read_at:null},
];
export function NotificationPatternsDemo(){
 const [brand,setBrand]=useState('default'),[theme,setTheme]=useState<'light'|'dark'>('light'),[status,setStatus]=useState<'ready'|'loading'|'error'>('ready'),[open,setOpen]=useState(false),[unreadOnly,setUnreadOnly]=useState(false),[items,setItems]=useState(examples);
 const configuration=useMemo(()=>{const value=brandingDefaults('notification-pattern-demo','Empresa demonstrativa');if(brand!=='default'){const dark=brand==='dark';Object.assign(value.palette,{primary:dark?'#a195ff':brand==='light'?'#fff1ab':'#ad18bb',button:dark?'#a195ff':brand==='light'?'#fff1ab':'#ad18bb',buttonHover:dark?'#c8c0ff':brand==='light'?'#e9d58a':'#7b1385',link:dark?'#ded7ff':'#54245c',text:dark?'#f3f0ff':'#201624',background:dark?'#0e0c19':'#f9f5fc',surface:dark?'#1e192e':'#fffaff',sidebar:dark?'#1e192e':'#fffaff',activeItem:dark?'#29223e':'#f2eaf8'});Object.assign(value.theme.light,{background:value.palette.background,surface:value.palette.surface,text:value.palette.text});Object.assign(value.theme.dark,{primary:value.palette.primary,button:value.palette.button,buttonHover:value.palette.buttonHover,link:readableColor(value.palette.button,[value.theme.dark.surface,value.theme.dark.background,value.theme.dark.activeItem,value.theme.dark.sidebar])})}return value},[brand]);
 const content=<NotificationPanel items={status==='loading'?null:items.filter(item=>!unreadOnly||!item.read_at)} error={status==='error'?'Falha demonstrativa; os itens confirmados são preservados.':''} unreadOnly={unreadOnly} hasNext={false} onRetry={()=>setStatus('ready')} onRead={id=>setItems(previous=>previous.map(item=>item.id===id?{...item,read_at:new Date().toISOString()}:item))} onPage={()=>{}}/>;
 return <div className="jf-workspace-stack">
  <p>Sino, contador e lista usados nos dois painéis. A contagem completa permanece no nome acessível; a novidade usa cor informativa. Demonstração local, sem consultas ou gravações.</p>
  <div className="jf-workspace-grid"><SelectField label="Paleta demonstrativa" value={brand} onValueChange={setBrand} options={[{value:'default',label:'JobForged'},{value:'light',label:'Muito clara'},{value:'dark',label:'Muito escura'},{value:'saturated',label:'Saturada'}]}/><SelectField label="Estado demonstrativo" value={status} onValueChange={value=>setStatus(value as typeof status)} options={[{value:'ready',label:'Carregado'},{value:'loading',label:'Carregando'},{value:'error',label:'Erro e nova tentativa'}]}/></div>
  <div className="company-branding jf-notification-pattern" data-theme={theme} style={brandingStyle(configuration,theme)}>
   <div className="jf-notification-pattern__toolbar"><strong>Mesmo conteúdo, outra marca</strong><ThemeSelector variant="expanded" theme={theme} onChange={setTheme}/></div>
   <div className="jf-notification-pattern__counts" aria-label="Exemplos de contagem">{[0,1,9,10,99,100,1250].map(count=><span key={count} data-demo-count={count}><NotificationButton unread={status==='ready'?count:null} status={status} open={open} onClick={()=>setOpen(true)}/><small>{count.toLocaleString('pt-BR')}</small></span>)}</div>
   <Panel><div className="jf-panel-body">{content}</div></Panel>
   <WidgetDialog open={open} onClose={()=>setOpen(false)} kind="drawer" size="reading" title="Notificações" controls={<CheckboxField label="Somente não lidas" checked={unreadOnly} onChange={event=>setUnreadOnly(event.target.checked)}/>}>{content}</WidgetDialog>
  </div>
  <p>Leitura: 560 px. Detalhe contextual: 440 px. No celular ambos ocupam a largura útil. Cabeçalho, controles opcionais, corpo rolável e rodapé opcional compartilham o mesmo eixo. Use rodapé apenas para ações do conjunto.</p>
  <ActionButton variant="secondary" onClick={()=>setItems(examples)}>Restaurar exemplos de leitura</ActionButton>
 </div>;
}
