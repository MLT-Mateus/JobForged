-- migration-role: supabase_admin
-- Protection is acknowledged only when provider and database agree. Guests wait for an organizer.
create or replace function app_private.meeting_runtime_v1(operation text,input jsonb,person uuid default null,native_sid uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare m app_private.company_meetings;t app_private.meeting_tickets;e app_private.meeting_events;w app_private.meeting_worker;
 room_name text:=input->>'room';observed text;staff boolean:=false;moderator boolean:=false;allowed boolean;display_name text;changed boolean;
begin
 if operation='worker_issue' then
  if input->>'hash' !~ '^[a-f0-9]{64}$' then raise exception 'invalid capability' using errcode='22023';end if;
  if not exists(select 1 from app_private.company_meetings where revision>0 and status not in ('ended','cancelled') and deleted_at is null)
   and not exists(select 1 from app_private.meeting_events where delivered_at is null and next_attempt_at<=now()) then return 'false';end if;
  update app_private.meeting_worker set token_hash=input->>'hash',expires_at=now()+interval '25 seconds' where singleton and (expires_at is null or expires_at<now());
  return to_jsonb(found);
 elsif operation='worker_verify' then
  update app_private.meeting_worker set token_hash=null,expires_at=now()+interval '25 seconds' where singleton and token_hash=input->>'hash' and expires_at>now();return to_jsonb(found);
 elsif operation='due' then
  return coalesce((select jsonb_agg(app_private.meeting_document(x)) from (select * from app_private.company_meetings where revision>0 and status not in ('ended','cancelled') and deleted_at is null order by updated_at limit 12) x),'[]');
 elsif operation='events_lease' then
  if input->>'hash' !~ '^[a-f0-9]{64}$' then raise exception 'invalid capability' using errcode='22023';end if;
  select * into e from app_private.meeting_events where delivered_at is null and next_attempt_at<=now() and (lease_until is null or lease_until<now()) order by created_at for update skip locked limit 1;
  if not found then return null;end if;
  update app_private.meeting_events set attempts=attempts+1,lease_hash=input->>'hash',lease_until=now()+interval '60 seconds',consumed_at=null where id=e.id returning * into e;
  return jsonb_build_object('id',e.id,'attempt',e.attempts);
 elsif operation='event_consume' then
  update app_private.meeting_events set consumed_at=now() where lease_hash=input->>'hash' and lease_until>now() and consumed_at is null and delivered_at is null returning * into e;
  if not found then return null;end if;
  return e.payload||jsonb_build_object('eventId',e.id,'attempt',e.attempts);
 elsif operation='event_finish' then
  update app_private.meeting_events set delivered_at=case when input->>'ok'='true' and consumed_at is not null then now() else null end,
   last_error=not(input->>'ok'='true' and consumed_at is not null),lease_until=null,lease_hash=null,
   next_attempt_at=now()+make_interval(secs=>least(3600,15*power(2,least(attempts,8))::integer))
   where id=(input->>'id')::uuid and lease_hash=input->>'hash';return to_jsonb(found);
 end if;

 if operation='admit' then
  select * into t from app_private.meeting_tickets where id=(input->>'ticketId')::uuid for update;
  if not found then return 'false';end if;
  select * into m from app_private.company_meetings where id=t.meeting_id;
  allowed:=m.deleted_at is null and exists(select 1 from public.companies where id=m.company_id and operational_status='active') and m.status in ('waiting','active') and (m.command is null or m.command='protect' and input->>'phase'='heartbeat') and m.revision=t.revision and m.room=room_name;
  if input->>'phase'='join' then allowed:=allowed and (t.expires_at>now() or input->>'continuation'='true' and t.admitted_at is not null and t.last_seen_at>now()-interval '60 seconds');
  elsif input->>'phase'='heartbeat' then allowed:=allowed and t.admitted_at is not null and t.last_seen_at>now()-interval '60 seconds';
  else allowed:=false;end if;
  if t.person is not null then allowed:=allowed and app_private.gateway_session_active(t.person,t.native_session,'aal1',false,'GET /auth/v1/user');end if;
  if t.staff then
   perform set_config('request.jwt.claims',jsonb_build_object('sub',t.person,'session_id',t.native_session,'aal','aal1','role','authenticated')::text,true);
   perform set_config('request.jwt.claim.sub',t.person::text,true);
   allowed:=allowed and app_private.current_company_id()=m.company_id and app_private.company_can('meetings.view') and (not t.moderator or app_private.company_can('meetings.manage'));
  else allowed:=allowed and m.access='approval' and input->>'protected'='true';end if;
  if allowed then update app_private.meeting_tickets set admitted_at=coalesce(admitted_at,now()),last_seen_at=now() where id=t.id;end if;
  return to_jsonb(coalesce(allowed,false));
 end if;

 select * into m from app_private.company_meetings where room=room_name and deleted_at is null for update;
 if not found then return null;end if;
 if operation='observe' then
  if (input->>'revision')::bigint<>m.revision then return null;end if;
  if input->>'error'='true' then
   update app_private.company_meetings set provider_error=true where id=m.id;return null;
  end if;
  if input->>'closed' is distinct from 'true' and (input->>'protected') is distinct from (m.access='approval')::text then
   update app_private.company_meetings set provider_error=true where id=m.id;return null;
  end if;
  observed:=case when input->>'closed'='true' then case when m.command='cancel' then 'cancelled' else 'ended' end
   when coalesce((input->>'participants')::integer,0)>0 then 'active' else 'waiting' end;
  if m.command in ('end','cancel') and input->>'closed' is distinct from 'true' then return null;end if;
  -- A response to an old open request cannot acknowledge a newer end command.
  if input->>'known' is distinct from 'true' then return null;end if;
  changed:=m.status<>observed or m.command is not null;
  update app_private.company_meetings set status=observed,command=null,provider_error=false,provider_checked_at=now(),
   participants=case when observed in ('ended','cancelled') then 0 else greatest(0,least(12,coalesce((input->>'participants')::integer,0))) end,
   started_at=coalesce(started_at,case when input->>'startedAt' is not null then to_timestamp((input->>'startedAt')::double precision) end),
   ended_at=case when observed in ('ended','cancelled') then coalesce(ended_at,to_timestamp((input->>'endedAt')::double precision),now()) else ended_at end,
   version=version+case when status<>observed or command is not null then 1 else 0 end,updated_at=case when status<>observed or command is not null then now() else updated_at end
   where id=m.id returning * into m;
  if changed then perform app_private.meeting_event(m,'state_changed');end if;
  return app_private.meeting_document(m);
 elsif operation='public' then
  if not exists(select 1 from public.companies where id=m.company_id and operational_status='active') then return null;end if;
  if person is not null and app_private.gateway_session_active(person,native_sid,'aal1',false,'GET /auth/v1/user') then
   staff:=coalesce(app_private.current_company_id()=m.company_id and app_private.company_can('meetings.view'),false);
   moderator:=staff and app_private.company_can('meetings.manage');
  end if;
  return jsonb_build_object('name',case when staff or m.access='approval' then m.name else 'Videochamada da equipe' end,'companyName',(select name from public.companies where id=m.company_id),'companyId',m.company_id,
   'room',m.room,'status',m.status,'access',m.access,'ready',m.revision>0 and m.command is null and m.status in ('waiting','active') and (staff or m.access='approval') and (moderator or m.participants>0),
   'scheduledAt',case when staff or m.access='approval' then m.scheduled_at end,'duration',case when staff or m.access='approval' then m.duration_minutes end,
   'slug',(select slug from public.company_portals where company_id=m.company_id and is_public));
 elsif operation='ticket' then
  if not exists(select 1 from public.companies where id=m.company_id and operational_status='active') then return null;end if;
  if m.command is not null or m.status not in ('waiting','active') or m.revision=0 then return null;end if;
  if person is not null then
   if not app_private.gateway_session_active(person,native_sid,'aal1',false,'GET /auth/v1/user') then raise exception 'session inactive' using errcode='42501';end if;
   perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'session_id',native_sid,'aal','aal1','role','authenticated')::text,true);
   perform set_config('request.jwt.claim.sub',person::text,true);
   staff:=coalesce(app_private.current_company_id()=m.company_id and app_private.company_can('meetings.view'),false);
   moderator:=staff and app_private.company_can('meetings.manage');
  end if;
  if not staff and m.access<>'approval' then raise exception 'invitation denied' using errcode='42501';end if;
  if not moderator and m.participants=0 then return null;end if;
  display_name:=btrim(input->>'name');
  if staff then select full_name into display_name from public.company_members where user_id=person and company_id=m.company_id;end if;
  if display_name is null or length(display_name) not between 2 and 80 then raise exception 'invalid name' using errcode='22023';end if;
  if (select count(*) from app_private.meeting_tickets where meeting_id=m.id and created_at>now()-interval '1 minute')>=40 then raise exception 'too many attempts' using errcode='54000';end if;
  delete from app_private.meeting_tickets where expires_at<now()-interval '1 day' and (last_seen_at is null or last_seen_at<now()-interval '1 hour');
  insert into app_private.meeting_tickets(meeting_id,revision,person,native_session,staff,moderator) values(m.id,m.revision,person,native_sid,staff,moderator) returning * into t;
  return jsonb_build_object('room',m.room,'companyId',m.company_id,'revision',m.revision,'ticketId',t.id,'name',display_name,'moderator',moderator,'expiresAt',extract(epoch from t.expires_at)::bigint);
 end if;
 raise exception 'invalid runtime operation' using errcode='22023';
end;
$$;
