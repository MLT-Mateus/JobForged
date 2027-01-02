export const dynamic='force-dynamic';
import {redirectWorkspaceRoute,type WorkspaceRouteProps} from '@/app/components/admin/workspace-route';
export {metadata} from '@/app/app/minha-conta/page';
export default function Page({searchParams}:WorkspaceRouteProps){return redirectWorkspaceRoute('minha-conta',searchParams)}