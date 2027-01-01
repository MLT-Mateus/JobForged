export type PortalAccess={companyLoginUrl:string;portalLoginUrl?:string;centralAccountUrl?:string;workspace?:{label:string;href:string}};
/** Routes come from the deployment origin, never the custom Host or a return URL. */
export function portalAccess(origin:string,session?:{role:string;company?:unknown}|null,sourceOrigin?:string,sso=false):PortalAccess{
 const base=new URL(origin).origin;
 const cross=sso&&sourceOrigin&&sourceOrigin!==base;
 const handoff=base+'/api/auth/sso/start?intent=workspace&source='+encodeURIComponent(sourceOrigin||base);
 const workspace=session?.role==='platform_admin'?{label:'BackOffice',href:cross?handoff:base+'/backoffice'}:session&&session.role!=='candidate'&&session.company?{label:'Painel da empresa',href:cross?handoff:base+'/app/home'}:undefined;
 return {companyLoginUrl:cross?handoff:base+'/login?next=%2Fapp%2Fhome',...(workspace?{workspace}:{}),...(sso?{portalLoginUrl:'/api/auth/sso/start?intent=portal&source='+encodeURIComponent(base),centralAccountUrl:cross?handoff:base+'/candidato'}:{})};
}
