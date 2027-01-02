import {request as httpsRequest} from 'node:https';
import {validCompanyHostname} from './company-domain.ts';
import {COMPANY_DOMAIN_IPV4} from './company-domain-diagnostics.ts';
/** Probe only a previously authorized hostname, pinned to the existing domain ingress. */
const probes=new Map<string,{until:number;result:Promise<boolean>}>();
export function meetingHostReady(hostname:string,slug:string,transport=httpsRequest):Promise<boolean>{
 if(!validCompanyHostname(hostname)||!/^[a-z0-9-]{1,80}$/.test(slug))return Promise.resolve(false);
 const key=hostname+'/'+slug,cached=probes.get(key);if(cached&&cached.until>Date.now())return cached.result;
 if(probes.size>200)probes.clear();
 const result=new Promise<boolean>(resolve=>{
  let size=0,body='';const finish=(ready:boolean)=>{clearTimeout(deadline);resolve(ready)};
  const req=transport({hostname:COMPANY_DOMAIN_IPV4,servername:hostname,port:443,path:'/api/meetings/domain-ready',method:'GET',headers:{Host:hostname},timeout:2500,rejectUnauthorized:true},response=>{
   if(response.statusCode!==200){response.resume();finish(false);return}
   response.on('data',part=>{size+=part.length;if(size>1024){req.destroy();finish(false)}else body+=part.toString()});
   response.on('aborted',()=>finish(false));response.on('end',()=>{try{const data=JSON.parse(body);finish(data.protocol===1&&data.slug===slug)}catch{finish(false)}});response.on('error',()=>finish(false));
  });const deadline=setTimeout(()=>{req.destroy();finish(false)},2500);req.on('timeout',()=>{req.destroy();finish(false)});req.on('error',()=>finish(false));req.end();
 });probes.set(key,{until:Date.now()+30000,result});return result;
}
