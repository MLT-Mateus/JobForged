/** Official native settings shared with the persistent Test branding installer. */
import policy from '../../../deploy/jitsi/branding-policy.json' with {type:'json'};
export const meetingExperienceConfig=policy.config;
export const meetingInterfaceConfig=policy.interface;
export function meetingDeviceMessage(device:'camera'|'microphone',event:unknown){
 const e=event&&typeof event==='object'?event as {type?:string;name?:string;error?:{name?:string}}:{};
 const type=String(e.type??e.error?.name??e.name??'').toLowerCase();
 const label=device==='camera'?'câmera':'microfone';
 if(/permission|notallowed|denied|security/.test(type))return `O acesso à ${label} foi bloqueado ou revogado. Nas permissões do navegador para a sala, permita o dispositivo e ative-o novamente nos controles da chamada.`;
 if(/notfound|not_found|notfound|devices_not_found|notavailable/.test(type))return `Nenhum dispositivo de ${label} foi encontrado. Conecte um dispositivo e selecione-o nas configurações da chamada.`;
 if(/notreadable|track_start|busy|in_use/.test(type))return `A ${label} pode estar em uso por outro aplicativo. Feche o outro uso e selecione o dispositivo novamente nas configurações da chamada.`;
 return `Não foi possível iniciar a ${label}. Confira a conexão do dispositivo e as permissões do navegador. Você pode continuar na chamada e ajustar os dispositivos nas configurações.`;
}
/** Each native lobby request sounds once in the lifetime of this call. */
export function createKnockNotifier(notify:(id:string)=>void){
 const seen=new Set<string>();
 return (event:unknown)=>{const id=(event as {participant?:{id?:unknown}}|null)?.participant?.id;
  if(typeof id!=='string'||!id||id.length>512||seen.has(id))return false;
  seen.add(id);notify(id);return true;
 };
}
