import {loadPublicPortal} from '@/app/lib/public-portal';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){
 const headers={'Cache-Control':'no-store'};
 try{
  const {slug}=await params,configuration=await loadPublicPortal(slug);
  if(!configuration)return Response.json({message:'Página indisponível.'},{status:404,headers});
  if(new URL(request.url).searchParams.get('revision')===String(configuration.revision))return Response.json({unchanged:true},{headers});
  return Response.json({configuration},{headers});
 }catch{return Response.json({message:'Não foi possível atualizar a página.'},{status:503,headers})}
}
