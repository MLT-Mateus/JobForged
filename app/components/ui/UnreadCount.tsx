import {knownUnread} from './notification-model';
import './communications.css';
/** Decorative count; the owning trigger announces the complete known total. */
export function UnreadCount({value,status='ready'}:{value?:number|null;status?:'ready'|'loading'|'error'}){
 const count=knownUnread(value);
 if(count===0&&status==='ready')return null;
 return <span className="jf-unread-count" data-state={status} data-digits={count!==null&&count<10?'one':'many'} aria-hidden="true">{status==='loading'&&count===null?<span className="jf-unread-count__pending"/>:status==='error'&&(count===null||count===0)?'?':count===null?'?':count>99?'99+':count}</span>;
}
