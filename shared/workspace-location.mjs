/** Fixed internal panel aliases, independent of rendering and company host routing. */
export const workspaceDestinations=Object.freeze(['home','dashboards','vagas','agenda','candidaturas','administradores','financeiro','configuracoes','minha-conta','personalizacao']);
export function canonicalWorkspaceUrl(input){
 const url=new URL(input);
 if(!workspaceDestinations.some(name=>url.pathname==='/'+name))return null;
 url.pathname='/app'+url.pathname;
 return url;
}
