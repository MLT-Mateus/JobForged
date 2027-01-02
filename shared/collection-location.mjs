/** Accept only the intended local collection, never arbitrary redirect destinations. */
export function collectionReturn(value,base){
 if(!value)return base;
 try{const url=new URL(value,'https://jobforged.invalid');return url.origin==='https://jobforged.invalid'&&url.pathname===base?url.pathname+url.search:base}catch{return base}
}
export function collectionPage(value){const number=Number(value);return Number.isSafeInteger(number)&&number>=1&&number<=10000?number:1}
export function recruitmentReturn(value){
 const fallback='/app/candidaturas';if(!value)return fallback;
 try{const url=new URL(value,'https://jobforged.invalid');return url.origin==='https://jobforged.invalid'&&(url.pathname===fallback||/^\/app\/vagas\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(url.pathname))?url.pathname+url.search:fallback}catch{return fallback}
}
