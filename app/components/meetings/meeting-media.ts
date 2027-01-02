/** Keep the receiver budget aligned with the server's bounded last-N policy.
 * Audio remains available from everyone; video follows active/pinned speakers.
 */
export const meetingMediaPolicy={channelLastN:4,maxFullResolutionParticipants:2,videoQuality:{codecPreferenceOrder:['VP8','H264','VP9','AV1']}};
export const meetingCapacity={rooms:2,participants:6};
export type MeetingMediaState={audioMuted:boolean;videoMuted:boolean};
export function meetingConnectionMessage(event:unknown){
 const outer=event&&typeof event==='object'?event as Record<string,unknown>:{};
 const data=outer.error&&typeof outer.error==='object'?outer.error as Record<string,unknown>:outer;
 // The native lobby uses a recoverable members-only event while approval is pending.
 if(['conference.connectionError.membersOnly','conference.membersOnlyError','conference.membersOnly'].includes(String(data.name)))return '';
 if(data.name==='conference.iceFailed'||data.name==='connection.iceFailed')return 'Não foi possível conectar áudio e vídeo nesta rede. Tente reconectar ou usar outra rede. Se o problema continuar, peça ajuda ao suporte da sua empresa.';
 if(data.name==='connection.passwordRequired')return 'Sua autorização de entrada precisa ser renovada. Entre novamente para solicitar um novo acesso à sala.';
 if(data.name==='conference.maxUsers'||data.name==='conference.max_users'||data.name==='conference.videobridgeNotAvailable')return 'Não foi possível reservar uma conexão para esta entrada. A sala pode estar no limite de participantes. Tente novamente mais tarde ou fale com o organizador.';
 return 'A conexão com a sala foi interrompida. Tente reconectar. Sua saída não encerra a reunião para os demais participantes.';
}
