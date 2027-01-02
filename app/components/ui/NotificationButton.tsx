import {Bell} from 'lucide-react';
import {ActionButton} from './AdminPrimitives';
import {UnreadCount} from './UnreadCount';
import {knownUnread,unreadDescription} from './notification-model';
export function NotificationButton({unread,status='ready',open=false,onClick}:{unread?:number|null;status?:'ready'|'loading'|'error';open?:boolean;onClick:()=>void}){
 const count=knownUnread(unread),description=count===null&&status==='loading'?'Carregando contagem':unreadDescription(count);
 const label=`Notificações · ${description}${status==='error'&&count!==null?' · Última contagem confirmada; falha ao atualizar':''}`;
 return <ActionButton type="button" className="jf-notification-bell" variant="quiet" aria-label={label} aria-haspopup="dialog" aria-expanded={open} data-open={open||undefined} title="Notificações" onClick={onClick}><Bell aria-hidden="true"/><UnreadCount value={count} status={status}/></ActionButton>;
}
