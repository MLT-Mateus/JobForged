import {approvedOrigin,centralOrigin} from '@/app/api/auth/session-origin';
import {loadPublicPortal} from './public-portal';
import {validPortalSlug} from './company-portal';

export async function recoveryContext(origin:string,requestedSlug?:unknown,returnOrigin?:unknown){
 const central=centralOrigin();let slug=validPortalSlug(requestedSlug)?requestedSlug:null,source=central;
 if(origin!==central&&!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)){
  const verified=await approvedOrigin(origin);if(!verified?.slug)throw new Error('Domínio de recuperação indisponível.');slug=verified.slug;source=origin;
 }
 if(!slug)return null;
 const data=await loadPublicPortal(slug);if(!data)throw new Error('Página da empresa indisponível.');
 if(source===central&&typeof returnOrigin==='string'){
  const verified=await approvedOrigin(returnOrigin);if(verified?.slug===slug)source=verified.origin;
 }
 return {data,slug,home:source===central?'/'+slug:source+'/',sourceOrigin:source};
}

/** Email links always land on this environment's central reset page. */
export function recoveryEmailContext(value:unknown){
 if(typeof value!=='string'||value.length>1600)return null;
 try{const url=new URL(value);if(url.origin!==centralOrigin()||url.pathname!=='/redefinir-senha'||url.username||url.password)return null;
  return {slug:url.searchParams.get('empresa'),origin:url.searchParams.get('origem')};
 }catch{return null}
}
