-- migration-role: supabase_admin
-- Independent meetings module. Provider observations are private gateway operations.
create or replace function app_private.permission_keys() returns text[] language sql immutable set search_path=pg_catalog as $$
select array['dashboards.view','jobs.view','jobs.create','jobs.edit','jobs.delete','branches.view','branches.manage','applications.view','applications.move','applications.decide','applications.notes','applications.resume','agenda.view','agenda.manage','appearance.manage','admins.view','admins.manage','admins.permissions','settings.manage','finance.view','meetings.view','meetings.manage']::text[]
$$;

create table app_private.company_meetings(
 id uuid primary key default gen_random_uuid(),company_id uuid not null references public.companies(id),
 name text not null check(length(name) between 3 and 140),description text not null default '' check(length(description)<=2000),
 room text not null unique check(room~'^jf[a-f0-9]{64}$'),created_by uuid not null references auth.users(id),
 scheduled_at timestamptz,duration_minutes integer check(duration_minutes between 5 and 480),
 access text not null check(access in ('company','approval')),
 status text not null check(status in ('scheduled','waiting','active','ended','cancelled')),
 started_at timestamptz,ended_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 version bigint not null default 1,revision bigint not null default 0,
 command text check(command in ('open','end','cancel','protect')),command_key uuid,
 provider_checked_at timestamptz,provider_error boolean not null default false,participants integer not null default 0,
 deleted_at timestamptz,request_key uuid not null,payload_hash text not null,
 unique(company_id,request_key)
);
create index company_meetings_directory on app_private.company_meetings(company_id,created_at desc) where deleted_at is null;
create table app_private.meeting_events(
 id uuid primary key default gen_random_uuid(),meeting_id uuid not null references app_private.company_meetings(id),
 company_id uuid not null references public.companies(id),kind text not null,payload jsonb not null,
 created_at timestamptz not null default now(),attempts integer not null default 0,next_attempt_at timestamptz not null default now(),
 lease_hash text,lease_until timestamptz,consumed_at timestamptz,delivered_at timestamptz,last_error boolean not null default false
);
create index meeting_events_pending on app_private.meeting_events(next_attempt_at) where delivered_at is null;
create table app_private.meeting_tickets(
 id uuid primary key default gen_random_uuid(),meeting_id uuid not null references app_private.company_meetings(id),
 revision bigint not null,person uuid references auth.users(id),native_session uuid,staff boolean not null,moderator boolean not null,
 expires_at timestamptz not null default now()+interval '120 seconds',created_at timestamptz not null default now(),
 admitted_at timestamptz,last_seen_at timestamptz
);
create index meeting_tickets_room on app_private.meeting_tickets(meeting_id,created_at);
create table app_private.meeting_worker(singleton boolean primary key default true check(singleton),token_hash text,expires_at timestamptz);
insert into app_private.meeting_worker(singleton) values(true);
alter table app_private.company_meetings owner to postgres;
alter table app_private.meeting_events owner to postgres;
alter table app_private.meeting_tickets owner to postgres;
alter table app_private.meeting_worker owner to postgres;
revoke all on app_private.company_meetings,app_private.meeting_events,app_private.meeting_tickets,app_private.meeting_worker from public,anon,authenticated,service_role,jbfd_security_gateway;
alter table app_private.company_meetings enable row level security;
alter table app_private.meeting_events enable row level security;
alter table app_private.meeting_tickets enable row level security;
alter table app_private.meeting_worker enable row level security;

create function app_private.meeting_document(m app_private.company_meetings) returns jsonb language sql stable security definer set search_path=pg_catalog as $$
select jsonb_build_object('id',m.id,'companyId',m.company_id,'name',m.name,'description',m.description,'room',m.room,
 'createdBy',coalesce((select full_name from public.company_members where company_id=m.company_id and user_id=m.created_by),'Usuário indisponível'),
 'createdAt',m.created_at,'scheduledAt',m.scheduled_at,'duration',m.duration_minutes,'access',m.access,'status',m.status,
 'startedAt',m.started_at,'endedAt',m.ended_at,'updatedAt',m.updated_at,'version',m.version,'revision',m.revision,
 'pending',m.command,'providerCheckedAt',m.provider_checked_at,'providerError',m.provider_error,'participants',m.participants)
$$;
create function app_private.meeting_event(m app_private.company_meetings,event_kind text) returns void language sql security definer set search_path=pg_catalog as $$
insert into app_private.meeting_events(meeting_id,company_id,kind,payload) values(m.id,m.company_id,event_kind,
 jsonb_build_object('contractVersion',1,'meetingId',m.id,'companyId',m.company_id,'kind',event_kind,'status',m.status,
 'revision',m.revision,'scheduledAt',m.scheduled_at,'occurredAt',clock_timestamp()))
$$;

create function public.company_meetings_v1(operation text default 'list',record_id uuid default null,document jsonb default null,expected_version bigint default null,request_key uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare cid uuid:=app_private.current_company_id();m app_private.company_meetings;n text;d text;a text;s timestamptz;minutes integer;fingerprint text;i integer;
begin
 perform app_private.require_company_permission('meetings.view');
 if cid is null then raise exception 'denied' using errcode='42501';end if;
 if operation='list' then
  return jsonb_build_object('items',(select coalesce(jsonb_agg(app_private.meeting_document(x) order by x.created_at desc),'[]') from app_private.company_meetings x where x.company_id=cid and x.deleted_at is null),
   'integration',(select jsonb_build_object('pending',count(*) filter(where e.delivered_at is null),'failed',count(*) filter(where e.delivered_at is null and e.last_error)) from app_private.meeting_events e where e.company_id=cid));
 end if;
 perform app_private.require_company_permission('meetings.manage');
 if operation in ('create','update') then
  if jsonb_typeof(document) is distinct from 'object' or octet_length(document::text)>12000
   or exists(select 1 from jsonb_object_keys(document) k where k not in ('name','description','scheduledAt','duration','access')) then raise exception 'invalid fields' using errcode='22023';end if;
  n:=btrim(document->>'name');d:=coalesce(document->>'description','');a:=document->>'access';
  if n is null or length(n) not between 3 and 140 or length(d)>2000 or a is null or a not in ('company','approval')
   or jsonb_typeof(document->'name') is distinct from 'string' or (document?'description' and jsonb_typeof(document->'description')<>'string')
   then raise exception 'invalid fields' using errcode='22023';end if;
  begin
   s:=nullif(document->>'scheduledAt','')::timestamptz;
   minutes:=nullif(document->>'duration','')::integer;
  exception when others then raise exception 'invalid schedule' using errcode='22023';end;
  if minutes is not null and minutes not between 5 and 480 or s is not null and (s<now()-interval '2 minutes' or s>now()+interval '1 year') then raise exception 'invalid schedule' using errcode='22023';end if;
 end if;
 if operation='create' then
  if request_key is null then raise exception 'idempotency required' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||request_key::text,85));
  fingerprint:=encode(extensions.digest(document::text,'sha256'),'hex');
  select * into m from app_private.company_meetings x where x.company_id=cid and x.request_key=company_meetings_v1.request_key;
  if found then if m.payload_hash<>fingerprint then raise exception 'idempotency conflict' using errcode='40001';end if;return app_private.meeting_document(m);end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text,85));
  if (select count(*) from app_private.company_meetings where company_id=cid and deleted_at is null)>=500 then raise exception 'meeting quota' using errcode='54000';end if;
  for i in 1..4 loop
   begin
    insert into app_private.company_meetings(company_id,name,description,room,created_by,scheduled_at,duration_minutes,access,status,request_key,payload_hash)
    values(cid,n,d,'jf'||encode(extensions.gen_random_bytes(32),'hex'),auth.uid(),s,minutes,a,case when s is null then 'waiting' else 'scheduled' end,request_key,fingerprint) returning * into m;
    exit;
   exception when unique_violation then if i=4 then raise;end if;end;
  end loop;
  perform app_private.meeting_event(m,case when s is null then 'created' else 'scheduled' end);
 else
  select * into m from app_private.company_meetings where id=record_id and company_id=cid and deleted_at is null for update;
  if not found then raise exception 'not found' using errcode='P0002';end if;
  if request_key is not null and m.command_key=request_key and operation in ('start','end','cancel','protect') then return app_private.meeting_document(m);end if;
  if m.version is distinct from expected_version or m.command is not null then raise exception 'concurrent change' using errcode='40001';end if;
  if operation='update' then
   if m.revision>0 or m.status in ('ended','cancelled') then raise exception 'edit unavailable' using errcode='PT409';end if;
   update app_private.company_meetings set name=n,description=d,scheduled_at=s,duration_minutes=minutes,access=a,status=case when s is null then 'waiting' else 'scheduled' end,version=version+1,updated_at=now() where id=m.id returning * into m;
  elsif operation='archive' then
   if m.status not in ('ended','cancelled') then raise exception 'close before archive' using errcode='PT409';end if;
   update app_private.company_meetings set deleted_at=now(),version=version+1,updated_at=now() where id=m.id returning * into m;
  elsif operation in ('start','end','cancel','protect') then
   if request_key is null or m.status in ('ended','cancelled') then raise exception 'operation unavailable' using errcode='PT409';end if;
   if operation='start' and m.revision>0 then return app_private.meeting_document(m);end if;
   if operation='start' then
    perform pg_advisory_xact_lock(85,1);
    if (select count(*) from app_private.company_meetings where revision>0 and status not in ('ended','cancelled') and deleted_at is null)>=2 then raise exception 'capacity reached' using errcode='54000';end if;
   end if;
   if operation='protect' and (m.revision=0 or document->>'access' is distinct from 'approval') then raise exception 'invalid protection' using errcode='22023';end if;
   if operation='cancel' and m.revision=0 then
    update app_private.company_meetings set status='cancelled',ended_at=now(),version=version+1,updated_at=now(),command_key=company_meetings_v1.request_key where id=m.id returning * into m;
   else
    if operation='end' and m.revision=0 then raise exception 'meeting not opened' using errcode='PT409';end if;
    update app_private.company_meetings set command=case when operation='start' then 'open' else operation end,command_key=company_meetings_v1.request_key,
     revision=revision+case when operation='protect' then 0 else 1 end,version=version+1,updated_at=now(),provider_error=false,
     status=case when operation='start' then 'waiting' else status end,
     access=case when operation='protect' then 'approval' else access end where id=m.id returning * into m;
   end if;
  else raise exception 'invalid operation' using errcode='22023';end if;
  perform app_private.meeting_event(m,operation);
 end if;
 return app_private.meeting_document(m);
end;
$$;

-- Only trusted BFF traffic can reach this function via the security gateway.
-- It is intentionally not a public PostgREST RPC and has no service_role grant.
create function app_private.meeting_runtime_v1(operation text,payload jsonb,person uuid default null,native_sid uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare m app_private.company_meetings;t app_private.meeting_tickets;e app_private.meeting_events;w app_private.meeting_worker;
 room_name text:=payload->>'room';observed text;staff boolean:=false;moderator boolean:=false;allowed boolean;display_name text;changed boolean;
begin
 if operation='worker_issue' then
  if payload->>'hash' !~ '^[a-f0-9]{64}$' then raise exception 'invalid capability' using errcode='22023';end if;
  if not exists(select 1 from app_private.company_meetings where revision>0 and status not in ('ended','cancelled') and deleted_at is null)
   and not exists(select 1 from app_private.meeting_events where delivered_at is null and next_attempt_at<=now()) then return 'false';end if;
  update app_private.meeting_worker set token_hash=payload->>'hash',expires_at=now()+interval '25 seconds' where singleton and (expires_at is null or expires_at<now());
  return to_jsonb(found);
 elsif operation='worker_verify' then
  update app_private.meeting_worker set token_hash=null,expires_at=null where singleton and token_hash=payload->>'hash' and expires_at>now();return to_jsonb(found);
 elsif operation='due' then
  return coalesce((select jsonb_agg(app_private.meeting_document(x)) from (select * from app_private.company_meetings where revision>0 and status not in ('ended','cancelled') and deleted_at is null order by updated_at limit 12) x),'[]');
 elsif operation='events_lease' then
  if payload->>'hash' !~ '^[a-f0-9]{64}$' then raise exception 'invalid capability' using errcode='22023';end if;
  select * into e from app_private.meeting_events where delivered_at is null and next_attempt_at<=now() and (lease_until is null or lease_until<now()) order by created_at for update skip locked limit 1;
  if not found then return null;end if;
  update app_private.meeting_events set attempts=attempts+1,lease_hash=payload->>'hash',lease_until=now()+interval '60 seconds',consumed_at=null where id=e.id returning * into e;
  return jsonb_build_object('id',e.id,'attempt',e.attempts);
 elsif operation='event_consume' then
  update app_private.meeting_events set consumed_at=now() where lease_hash=payload->>'hash' and lease_until>now() and consumed_at is null and delivered_at is null returning * into e;
  if not found then return null;end if;
  return e.payload||jsonb_build_object('eventId',e.id,'attempt',e.attempts);
 elsif operation='event_finish' then
  update app_private.meeting_events set delivered_at=case when payload->>'ok'='true' and consumed_at is not null then now() else null end,
   last_error=not(payload->>'ok'='true' and consumed_at is not null),lease_until=null,lease_hash=null,
   next_attempt_at=now()+make_interval(secs=>least(3600,15*power(2,least(attempts,8))::integer))
   where id=(payload->>'id')::uuid and lease_hash=payload->>'hash';return to_jsonb(found);
 end if;

 if operation='admit' then
  select * into t from app_private.meeting_tickets where id=(payload->>'ticketId')::uuid for update;
  if not found then return 'false';end if;
  select * into m from app_private.company_meetings where id=t.meeting_id;
  allowed:=m.deleted_at is null and exists(select 1 from public.companies where id=m.company_id and operational_status='active') and m.status in ('waiting','active') and (m.command is null or m.command='protect' and payload->>'phase'='heartbeat') and m.revision=t.revision and m.room=room_name;
  if payload->>'phase'='join' then allowed:=allowed and (t.expires_at>now() or payload->>'continuation'='true' and t.admitted_at is not null and t.last_seen_at>now()-interval '60 seconds');
  elsif payload->>'phase'='heartbeat' then allowed:=allowed and t.admitted_at is not null and t.last_seen_at>now()-interval '60 seconds';
  else allowed:=false;end if;
  if t.person is not null then allowed:=allowed and app_private.gateway_session_active(t.person,t.native_session,'aal1',false,'GET /auth/v1/user');end if;
  if t.staff then
   perform set_config('request.jwt.claims',jsonb_build_object('sub',t.person,'session_id',t.native_session,'aal','aal1','role','authenticated')::text,true);
   perform set_config('request.jwt.claim.sub',t.person::text,true);
   allowed:=allowed and app_private.current_company_id()=m.company_id and app_private.company_can('meetings.view') and (not t.moderator or app_private.company_can('meetings.manage'));
  else allowed:=allowed and m.access='approval';end if;
  if allowed then update app_private.meeting_tickets set admitted_at=coalesce(admitted_at,now()),last_seen_at=now() where id=t.id;end if;
  return to_jsonb(coalesce(allowed,false));
 end if;

 select * into m from app_private.company_meetings where room=room_name and deleted_at is null for update;
 if not found then return null;end if;
 if operation='observe' then
  if (payload->>'revision')::bigint<>m.revision then return null;end if;
  if payload->>'error'='true' then
   update app_private.company_meetings set provider_error=true where id=m.id;return null;
  end if;
  observed:=case when payload->>'closed'='true' then case when m.command='cancel' then 'cancelled' else 'ended' end
   when coalesce((payload->>'participants')::integer,0)>0 then 'active' else 'waiting' end;
  if m.command in ('end','cancel') and payload->>'closed' is distinct from 'true' then return null;end if;
  -- A response to an old open request cannot acknowledge a newer end command.
  if payload->>'known' is distinct from 'true' then return null;end if;
  changed:=m.status<>observed or m.command is not null;
  update app_private.company_meetings set status=observed,command=null,provider_error=false,provider_checked_at=now(),
   participants=case when observed in ('ended','cancelled') then 0 else greatest(0,least(12,coalesce((payload->>'participants')::integer,0))) end,
   started_at=coalesce(started_at,case when payload->>'startedAt' is not null then to_timestamp((payload->>'startedAt')::double precision) end),
   ended_at=case when observed in ('ended','cancelled') then coalesce(ended_at,to_timestamp((payload->>'endedAt')::double precision),now()) else ended_at end,
   version=version+case when status<>observed or command is not null then 1 else 0 end,updated_at=case when status<>observed or command is not null then now() else updated_at end
   where id=m.id returning * into m;
  if changed then perform app_private.meeting_event(m,'state_changed');end if;
  return app_private.meeting_document(m);
 elsif operation='public' then
  if not exists(select 1 from public.companies where id=m.company_id and operational_status='active') then return null;end if;
  if person is not null and app_private.gateway_session_active(person,native_sid,'aal1',false,'GET /auth/v1/user') then
   staff:=coalesce(app_private.current_company_id()=m.company_id and app_private.company_can('meetings.view'),false);
  end if;
  return jsonb_build_object('name',case when staff or m.access='approval' then m.name else 'Videochamada da equipe' end,'companyName',(select name from public.companies where id=m.company_id),'companyId',m.company_id,
   'room',m.room,'status',m.status,'access',m.access,'ready',m.revision>0 and m.command is null and m.status in ('waiting','active') and (staff or m.access='approval'),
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
  display_name:=btrim(payload->>'name');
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

alter function app_private.meeting_document(app_private.company_meetings) owner to postgres;
alter function app_private.meeting_event(app_private.company_meetings,text) owner to postgres;
alter function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) owner to postgres;
alter function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) owner to postgres;
revoke all on function app_private.meeting_document(app_private.company_meetings),app_private.meeting_event(app_private.company_meetings,text),public.company_meetings_v1(text,uuid,jsonb,bigint,uuid),app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) from public,anon,authenticated,service_role,jbfd_security_gateway;
grant execute on function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) to authenticated;
grant execute on function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) to jbfd_security_gateway;
