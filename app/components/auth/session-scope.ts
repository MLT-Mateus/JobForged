type IdentityScope={id:string;company?:{id:string}|null;role?:string;platformAdmin?:boolean};
/** A new authorization context must discard mounted tenant data and drafts. */
export function sessionScopeChanged(previous:IdentityScope|null,next:IdentityScope){
 return !!previous&&(previous.id!==next.id||(previous.company?.id||'')!==(next.company?.id||'')||previous.role!==next.role||!!previous.platformAdmin!==!!next.platformAdmin);
}
