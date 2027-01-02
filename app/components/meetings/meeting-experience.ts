/** Official native settings shared with the persistent Test branding installer. */
import policy from '../../../deploy/jitsi/branding-policy.json' with {type:'json'};
export const meetingExperienceConfig=policy.config;
export const meetingInterfaceConfig=policy.interface;
export function meetingDeviceMessage(device:'camera'|'microphone',event:unknown){
 const e=event&&typeof event==='object'?event as {type?:string;name?:string;error?:{name?:string}}:{};
 const type=String(e.type??e.error?.name??e.name??'').toLowerCase();
 const label=device==='camera'?'câmera':'microfone',article=device==='camera'?'a':'o',access=device==='camera'?'à câmera':'ao microfone';
 if(/timeout|pending/.test(type))return `A inicialização de ${label} ainda não foi concluída. Se o navegador estiver pedindo autorização, você pode continuar aguardando. Isso não significa que o acesso foi recusado.`;
 if(/permission|notallowed|denied|security/.test(type))return `O acesso ${access} foi bloqueado ou revogado. Nas permissões do navegador para a sala, permita o dispositivo e ative-o novamente nos controles da chamada.`;
 if(/notfound|not_found|notfound|devices_not_found|notavailable/.test(type))return `Nenhum dispositivo de ${label} foi encontrado. Conecte um dispositivo e selecione-o nas configurações da chamada.`;
 if(/notreadable|track_start|busy|in_use/.test(type))return `${article.toUpperCase()} ${label} pode estar em uso por outro aplicativo. Feche o outro uso e selecione o dispositivo novamente nas configurações da chamada.`;
 return `Não foi possível iniciar ${article} ${label}. Confira a conexão do dispositivo e as permissões do navegador. Você pode continuar na chamada e ajustar os dispositivos nas configurações.`;
}
/** Observe the media origin through the official API, never a second capture. */
export function createPermissionObserver(notify:(message:string)=>void){
 const states=new Map<string,{state:string;reason?:string}>();
 return (event:unknown)=>{
  const permissions=(event as {permissions?:Record<string,{state?:string;reason?:string}>}|null)?.permissions;
  if(!permissions||typeof permissions!=='object')return;
  for(const kind of ['audio','video']){
   const next=permissions[kind];if(!next||!['granted','denied','prompt'].includes(next.state??''))continue;
   const previous=states.get(kind);
   states.set(kind,{state:next.state!,reason:next.state==='prompt'&&(previous?.state==='granted'||previous?.reason==='reset')?'reset':next.reason});
  }
  const messages:string[]=[],resetDevices:string[]=[];
  for(const [kind,value] of states){
   if(value.state==='prompt'&&value.reason==='reset'){resetDevices.push(kind==='audio'?'microfone':'câmera');continue;}
   if(value.state!=='denied')continue;
   const device=kind==='audio'?'microphone':'camera',access=kind==='audio'?'ao microfone':'à câmera';
   messages.push(value.reason==='os'?`O acesso ${access} está bloqueado no sistema. Confira os ajustes de privacidade do dispositivo para este navegador.`:value.reason==='policy'?`O acesso ${access} foi bloqueado pela política da página. Abra a sala em um navegador atualizado ou contate o suporte da empresa.`:meetingDeviceMessage(device,{type:'NotAllowedError'}));
  }
  if(resetDevices.length)messages.push(`O navegador redefiniu a permissão de ${resetDevices.join(' e ')}. A chamada pode continuar com a mídia atual. Se um dispositivo parar, permita o acesso novamente ou reconecte os dispositivos.`);
  notify(messages.join(' '));
 };
}
/** Each native lobby request sounds once in the lifetime of this call. */
export function createKnockNotifier(notify:(id:string)=>void){
 const seen=new Set<string>();
 return (event:unknown)=>{const id=(event as {participant?:{id?:unknown}}|null)?.participant?.id;
  if(typeof id!=='string'||!id||id.length>512||seen.has(id))return false;
  seen.add(id);notify(id);return true;
 };
}
