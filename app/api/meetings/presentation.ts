import {centralOrigin,approvedOrigin,requestOrigin} from '@/app/api/auth/session-origin';
import {meetingHostReady} from '@/app/lib/company-domain-readiness';
import {meetingPath,type PublicMeeting} from '@/app/components/meetings/meeting-model';
import type {NextRequest} from 'next/server';
export type MeetingPresentation=PublicMeeting&{slug?:string;hostname?:string|null};
/** An established binding is still checked for THIS tenant on every request. */
export async function meetingHostAllowed(request:NextRequest,details:MeetingPresentation){
 const origin=requestOrigin(request);if(origin===centralOrigin()||process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1'].includes(new URL(origin).hostname))return true;
 const host=await approvedOrigin(origin);return !!host?.slug&&host.slug===details.slug;
}
/** Reuse the domain service's fixed ingress IP. No DNS rebinding or redirects to internal services. */
export async function meetingLinks(details:Pick<MeetingPresentation,'room'|'hostname'|'slug'>){
 const nativeUrl=new URL(meetingPath(details.room),centralOrigin()).href;
 const eligible=details.hostname&&details.slug&&await meetingHostReady(details.hostname,details.slug);
 return {nativeUrl,publicUrl:eligible?`https://${details.hostname}${meetingPath(details.room)}`:nativeUrl};
}
