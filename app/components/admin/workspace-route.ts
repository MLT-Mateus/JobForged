import {redirect} from 'next/navigation';
import {workspaceDestinations as destinations} from '@/shared/workspace-location.mjs';
type WorkspaceDestination=typeof destinations[number];
export type WorkspaceSearch=Record<string,string|string[]|undefined>;
export type WorkspaceRouteProps={searchParams?:Promise<WorkspaceSearch>|WorkspaceSearch};
/** Canonicalize old panel bookmarks without dropping search or return context. */
export async function redirectWorkspaceRoute(destination:WorkspaceDestination,searchParams:WorkspaceRouteProps['searchParams']){
 if(!destinations.includes(destination))throw Error('Destino de painel inválido.');
 const params=await searchParams,query=new URLSearchParams();
 for(const [name,value] of Object.entries(params||{}))for(const item of Array.isArray(value)?value:value===undefined?[]:[value])query.append(name,item);
 const suffix=query.toString();
 redirect('/app/'+destination+(suffix?'?'+suffix:''));
}
