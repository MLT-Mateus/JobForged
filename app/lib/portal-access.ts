export type PortalAccess={companyLoginUrl:string;workspace?:{label:string;href:string}};
/** Routes come from the deployment origin, never the custom Host or a return URL. */
export function portalAccess(origin:string,session?:{role:string;company?:unknown}|null):PortalAccess{
 const base=new URL(origin).origin;
 const workspace=session?.role==='platform_admin'?{label:'BackOffice',href:base+'/backoffice'}:session&&session.role!=='candidate'&&session.company?{label:'Painel da empresa',href:base+'/app/home'}:undefined;
 return {companyLoginUrl:base+'/login?next=%2Fapp%2Fhome',...(workspace?{workspace}:{})};
}
