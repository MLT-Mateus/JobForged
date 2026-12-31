import {headers} from 'next/headers';
import {getSupabaseConfig,requestDatabase} from '@/app/api/auth/_server';
import {loadPublicPortal} from './public-portal';
/** Presentation only. A supplied slug never grants access or changes token validation. */
export async function candidateAuthBrand(slug?:string){
 try{const h=await headers(),host=(h.get('x-forwarded-host')||h.get('host')||'').split(':')[0],primary=new URL(process.env.APP_PUBLIC_URL||'https://test.jobforged.com').hostname;
  if(host&&![primary,'localhost','127.0.0.1'].includes(host)){const config=getSupabaseConfig();if(!config)return null;const r=await requestDatabase('rpc/resolve_company_domain',config.anonKey,{requested_hostname:host});if(!r?.ok)return null;const resolved=await r.json();if(typeof resolved!=='string')return null;const data=await loadPublicPortal(resolved);return data?{data,home:'/'+resolved}:null}
  if(!slug)return null;const data=await loadPublicPortal(slug);return data?{data,home:'/'+slug}:null;
 }catch{return null}
}
