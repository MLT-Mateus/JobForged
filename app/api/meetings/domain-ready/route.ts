import type {NextRequest} from 'next/server';
import {approvedOrigin,requestOrigin} from '@/app/api/auth/session-origin';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 const headers={'Cache-Control':'no-store'};
 try{const host=await approvedOrigin(requestOrigin(request));if(!host?.slug)return Response.json({ready:false},{status:404,headers});return Response.json({ready:true,protocol:1,slug:host.slug},{headers})}catch{return Response.json({ready:false},{status:503,headers})}
}
