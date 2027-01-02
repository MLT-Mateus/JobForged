/** Presentation derives only the destination/module, never an event from prose. */
export function notificationDestination(link:string){
 if(!link)return null;
 try{
  if(link.startsWith('//')||!link.startsWith('/')&&!/^(?:https?:|mailto:|tel:)/i.test(link))return null;
  const url=new URL(link,'https://jobforged.invalid');
  if(!['https:','http:','mailto:','tel:'].includes(url.protocol)||url.username||url.password)return null;
  const internal=link.startsWith('/');
  const path=internal?url.pathname:'';
  if(/^\/app\/candidaturas(?:\/|$)/.test(path))return{href:link,external:false,kind:'applications' as const,label:url.searchParams.has('application')?'Ver candidatura':'Ver candidaturas'};
  if(/^\/app\/agenda(?:\/|$)/.test(path))return{href:link,external:false,kind:'calendar' as const,label:'Ver agenda'};
  if(/^\/app\/videochamadas(?:\/|$)/.test(path))return{href:link,external:false,kind:'meetings' as const,label:'Ver videochamadas'};
  if(/^\/app\/vagas(?:\/|$)/.test(path))return{href:link,external:false,kind:'jobs' as const,label:'Ver vagas'};
  return{href:link,external:!internal&&['https:','http:'].includes(url.protocol),kind:'message' as const,label:internal?'Ver detalhes':'Abrir link'};
 }catch{return null}
}
export function knownUnread(value:unknown):number|null{return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null}
export function unreadDescription(value:unknown){const count=knownUnread(value);return count===null?'Contagem indisponível':count===0?'Nenhuma notificação não lida':`${count.toLocaleString('pt-BR')} ${count===1?'notificação não lida':'notificações não lidas'}`}
export function notificationTime(value:string,now=Date.now()){
 const timestamp=Date.parse(value);if(!Number.isFinite(timestamp))return{compact:'Data indisponível',full:'Data de envio indisponível',valid:false};
 const date=new Date(timestamp),seconds=Math.round((timestamp-now)/1000),absolute=Math.abs(seconds);
 const full=date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'full',timeStyle:'short'})+' (Brasília)';
 const relative=new Intl.RelativeTimeFormat('pt-BR',{numeric:'auto',style:'short'});
 const compact=absolute<60?'Agora':absolute<3600?relative.format(Math.trunc(seconds/60),'minute'):absolute<86400?relative.format(Math.trunc(seconds/3600),'hour'):absolute<604800?relative.format(Math.trunc(seconds/86400),'day'):date.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'short',...(date.getFullYear()!==new Date(now).getFullYear()?{year:'numeric'}:{})});
 return{compact,full,valid:true};
}
