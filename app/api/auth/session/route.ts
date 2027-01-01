import type { NextRequest } from "next/server";
import { readSession } from "../_server";
import {portalAccess} from '@/app/lib/portal-access';
import {requestOrigin} from '../session-origin';
import {sessionSsoEnabled} from '../session-crypto';
import {ensureBrowserSession,sharedKey} from '../shared-session';

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const headers = new Headers({ "Cache-Control": "no-store", Vary: "Cookie" });
  try{
  const session = await readSession(request, headers);
  const enabled=sessionSsoEnabled();
  if(session&&enabled&&!sharedKey(request))await ensureBrowserSession(request,headers,session);
  const access=portalAccess(process.env.APP_PUBLIC_URL||'https://test.jobforged.com',session,enabled?requestOrigin(request):undefined,enabled);
  if (!session) return Response.json({ authenticated: false,access }, { status: 401, headers });
  return Response.json({ authenticated: true, id: session.id, email: session.email,
    access,
    platformAdmin: session.platformAdmin, company: session.company, role: session.role,
    originSlug:"originSlug" in session?session.originSlug:undefined, fullName: "fullName" in session ? session.fullName : undefined }, { headers });
  }catch{return Response.json({message:'Não foi possível conferir sua sessão. Tente novamente.'},{status:503,headers})}
}
