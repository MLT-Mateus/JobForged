import {headers} from 'next/headers';
import {recoveryContext} from './recovery-context';
/** Presentation only. A supplied company never grants account access. */
export async function candidateAuthBrand(slug?:string,returnOrigin?:string){
 try{const h=await headers(),host=h.get('x-forwarded-host')||h.get('host')||new URL(process.env.APP_PUBLIC_URL||'https://test.jobforged.com').host;
  return await recoveryContext((h.get('x-forwarded-proto')||'https')+'://'+host,slug,returnOrigin);
 }catch{return null}
}
