import type {NextRequest} from 'next/server';
import {getSupabaseConfig,requestDatabase} from './_transport';
import {validCompanyHostname} from '@/app/lib/company-domain';
export const centralOrigin=()=>new URL(process.env.APP_PUBLIC_URL||'https://test.jobforged.com').origin;
export function exactOrigin(value:string){try{const url=new URL(value);return url.origin===value&&!url.username&&!url.password&&(url.protocol==='https:'||process.env.NODE_ENV!=='production'&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))?url.origin:null}catch{return null}}
export function requestOrigin(request:Pick<NextRequest,'headers'|'url'>){const host=request.headers.get('x-forwarded-host')||request.headers.get('host')||new URL(request.url).host,protocol=request.headers.get('x-forwarded-proto')||new URL(request.url).protocol.slice(0,-1);const origin=exactOrigin(protocol+'://'+host);if(!origin)throw new Error('Origem inválida.');return origin}
/** Only the deployment's central origin or a currently verified tenant host. */
export async function approvedOrigin(value:string):Promise<{origin:string;slug:string|null}|null>{
 const origin=exactOrigin(value);if(!origin)return null;if(origin===centralOrigin())return {origin,slug:null};
 const url=new URL(origin);if(!validCompanyHostname(url.hostname)||url.port)return null;const config=getSupabaseConfig();if(!config)return null;
 const response=await requestDatabase('rpc/resolve_company_domain',config.anonKey,{requested_hostname:url.hostname});if(!response?.ok)throw new Error('Não foi possível conferir o domínio.');const slug=await response.json();return typeof slug==='string'?{origin,slug}:null;
}
