/** Presentation context only; the server proves every portal and return origin again. */
export function brandedRecoveryPath(path:string,brand:{slug?:string;home:string}|null){
 const params=new URLSearchParams();if(brand?.slug)params.set('empresa',brand.slug);
 try{if(brand)params.set('origem',new URL(brand.home).origin)}catch{/* A relative home keeps the current origin. */}
 return path+(params.size?'?'+params.toString():'');
}
