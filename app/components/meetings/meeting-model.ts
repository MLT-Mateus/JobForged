export type MeetingAddress={slug?:string;hostname?:string|null;publicUrl?:string;nativeUrl?:string};
export type MeetingStatus='scheduled'|'waiting'|'active'|'ended'|'cancelled';
export type Meeting=MeetingAddress&{archivedAt?:string|null;id:string;companyId:string;name:string;description:string;room:string;createdBy:string;createdAt:string;scheduledAt:string|null;duration:number|null;access:'company'|'approval';status:MeetingStatus;startedAt:string|null;endedAt:string|null;updatedAt:string;version:number;revision:number;pending:'open'|'end'|'cancel'|'protect'|null;providerCheckedAt:string|null;providerError:boolean;participants:number};
export type MeetingDraft={name:string;description:string;scheduledAt:string|null;duration:number|null;access:'company'|'approval'};
export type MeetingDirectory={items:Meeting[];history?:Meeting[];integration:{pending:number;failed:number};enabled:boolean;providerAvailable:boolean;automationEnabled:boolean};
export type PublicMeeting=MeetingAddress&{name:string;companyName:string;companyId:string;room:string;status:MeetingStatus;access:'company'|'approval';ready:boolean;canModerate?:boolean;organizer?:boolean;scheduledAt:string|null;duration:number|null};
export const meetingLabels:Record<MeetingStatus,string>={scheduled:'Agendada',waiting:'Aguardando início',active:'Em andamento',ended:'Encerrada',cancelled:'Cancelada'};
export const isMeetingRoom=(value:unknown):value is string=>typeof value==='string'&&/^jf[a-f0-9]{64}$/.test(value);
export const meetingIsFinal=(meeting:Pick<Meeting,'status'>)=>meeting.status==='ended'||meeting.status==='cancelled';
export const meetingIsFresh=(meeting:Pick<Meeting,'revision'|'providerError'|'providerCheckedAt'>,now=Date.now())=>meeting.revision===0||!meeting.providerError&&!!meeting.providerCheckedAt&&now-Date.parse(meeting.providerCheckedAt)<45000;
export const meetingPath=(room:string)=>'/reuniao/'+room;
export function validateMeetingDraft(value:unknown):MeetingDraft{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Confira os dados da videochamada.');
 const d=value as Record<string,unknown>;
 if(Object.keys(d).some(k=>!['name','description','scheduledAt','duration','access'].includes(k))||typeof d.name!=='string'||d.name.trim().length<3||d.name.trim().length>140||typeof d.description!=='string'||d.description.length>2000||!['company','approval'].includes(String(d.access)))throw Error('Informe um nome de 3 a 140 caracteres e confira o tipo de acesso.');
 if(d.duration!==null&&(typeof d.duration!=='number'||!Number.isInteger(d.duration)||d.duration<5||d.duration>480))throw Error('Informe uma duração prevista de 5 a 480 minutos.');
 if(d.scheduledAt!==null&&(typeof d.scheduledAt!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(d.scheduledAt)||!Number.isFinite(Date.parse(d.scheduledAt))))throw Error('Confira a data e o horário do agendamento.');
 return {name:d.name.trim(),description:d.description.trim(),access:d.access as MeetingDraft['access'],duration:d.duration as number|null,scheduledAt:d.scheduledAt as string|null};
}
