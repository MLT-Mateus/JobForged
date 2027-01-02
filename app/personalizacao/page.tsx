export const dynamic='force-dynamic';
import {redirectWorkspaceRoute,type WorkspaceRouteProps} from '@/app/components/admin/workspace-route';
export {metadata} from '@/app/app/personalizacao/page';
export default function Page({searchParams}:WorkspaceRouteProps){return redirectWorkspaceRoute('personalizacao',searchParams)}