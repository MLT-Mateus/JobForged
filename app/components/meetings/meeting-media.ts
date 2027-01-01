/** Keep the receiver budget aligned with the server's bounded last-N policy.
 * Audio remains available from everyone; video follows active/pinned speakers.
 */
export const meetingMediaPolicy={channelLastN:4,maxFullResolutionParticipants:2,videoQuality:{enableAdaptiveMode:true}};
export function meetingConnectionMessage(event:unknown){
 const outer=event&&typeof event==='object'?event as Record<string,unknown>:{};
 const data=outer.error&&typeof outer.error==='object'?outer.error as Record<string,unknown>:outer;
 if(data.name==='conference.iceFailed'||data.name==='connection.iceFailed')return 'Não foi possível conectar áudio e vídeo nesta rede. Tente reconectar ou usar outra rede. Se o problema continuar, peça ajuda ao suporte da sua empresa.';
 if(data.name==='connection.passwordRequired')return 'Sua autorização de entrada precisa ser renovada. Use Reconectar para solicitar um novo acesso à sala.';
 return 'A conexão com a sala foi interrompida. Tente reconectar. Sua saída não encerra a reunião para os demais participantes.';
}
