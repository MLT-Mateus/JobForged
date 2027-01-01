import MeetingRoomClient from '@/app/components/meetings/MeetingRoomClient';
export const metadata={title:'JobForged | Videochamada',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params}:{params:Promise<{room:string}>}){const {room}=await params;return <MeetingRoomClient room={room}/>}
