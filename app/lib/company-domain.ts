export type DomainChange={action:'set';version:number;requestVersion:number}|{action:'disconnect';version:number};
export type PreparedDomain={hostname:string;kind:'root'|'subdomain';zone:string;version:number;status:'draft'|'pending'|'verified';proof:string;checkedAt?:string};
export type DomainReplacement={hostname:string;kind:'root'|'subdomain';zone:string;version:number};
export type CompanyDomain={hostname?:string;kind?:'root'|'subdomain';zone?:string;targetHost?:string;version:number;status:'none'|'pending'|'verified'|'active'|'disabled';record?:string;proof?:string;checkedAt?:string|null};
/** Keep the final dot while editing: it may be the separator before the next label. */
export function editCompanyHostname(value:string){return value.trim().toLowerCase()}
/** Canonical DNS names are used only for validation, comparison and requests. */
export function normalizeCompanyHostname(value:string){return editCompanyHostname(value).replace(/\.$/,'')}
export function companyPageHref(slug:string,domain:CompanyDomain|null,now=Date.now()){
 const checked=domain?.checkedAt?Date.parse(domain.checkedAt):NaN;
 return domain?.status==='active'&&validCompanyHostname(domain.hostname)&&checked<=now&&now-checked<20*60*1000
  ?`https://${domain.hostname}`:`/${encodeURIComponent(slug)}`;
}
export function validCompanyHostname(input:unknown):input is string{return typeof input==='string'&&input.length>=4&&input.length<=253&&/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(input)&&input!=='jobforged.com'&&!input.endsWith('.jobforged.com')&&!/\.(localhost|local)$/.test(input)}
