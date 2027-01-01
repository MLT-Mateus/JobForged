import MeetingRoomClient from '@/app/components/meetings/MeetingRoomClient';
export const metadata={title:'JobForged | Videochamada',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params,searchParams}:{params:Promise<{room:string}>;searchParams:Promise<{acesso?:string;join?:string}>}){const [{room},query]=await Promise.all([params,searchParams]);return <MeetingRoomClient room={room} initialLogin={query.acesso==='entrar'} autoJoin={query.join==='1'}/>}
