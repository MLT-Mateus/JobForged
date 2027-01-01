import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
export const randomSecret=()=>Buffer.from(randomBytes(32)).toString('base64url');
export const secretHash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const pkceChallenge=(value:string)=>createHash('sha256').update(value).digest('base64url');
export const isSecret=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
export function sameSecret(a:string,b:string){return a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))}
export function sessionSsoEnabled(){return /^[a-f0-9]{64}$/.test(process.env.AUTH_SESSION_ENCRYPTION_KEY||'')}
function key(){if(!sessionSsoEnabled())throw new Error('Acesso unificado indisponível.');return Buffer.from(process.env.AUTH_SESSION_ENCRYPTION_KEY!,'hex')}
function aad(purpose:string){return Buffer.from('jobforged-session-v1:'+new URL(process.env.APP_PUBLIC_URL||'https://test.jobforged.com').origin+':'+purpose)}
/** Established authenticated encryption; master key stays in the server environment. */
export function sealSession(value:unknown,purpose:string){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);cipher.setAAD(aad(purpose));const encrypted=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64url')}
export function openSession<T>(value:string,purpose:string):T{if(value.length>16384)throw new Error('Sessão inválida.');const bytes=Buffer.from(value,'base64url');if(bytes.length<29)throw new Error('Sessão inválida.');const decipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(0,12));decipher.setAAD(aad(purpose));decipher.setAuthTag(bytes.subarray(12,28));return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8')) as T}
