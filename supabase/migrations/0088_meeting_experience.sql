-- migration-role: supabase_admin
-- Preserve the existing runtime and atomic command protocol. Add trusted entry
-- context and an authorized, bounded history projection, without rewriting rows.
alter function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) rename to meeting_runtime_before_experience;
create function app_private.meeting_runtime_v1(operation text,input jsonb,person uuid default null,native_sid uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare answer jsonb; m app_private.company_meetings; moderator boolean:=false;
begin
 if operation='public' then
  perform set_config('request.jwt.claims','{}',true);
  perform set_config('request.jwt.claim.sub','',true);
  if person is not null and app_private.gateway_session_active(person,native_sid,'aal1',false,'GET /auth/v1/user') then
   perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'session_id',native_sid,'aal','aal1','role','authenticated')::text,true);
   perform set_config('request.jwt.claim.sub',person::text,true);
   select * into m from app_private.company_meetings where room=input->>'room' and deleted_at is null;
   moderator:=coalesce(m.company_id=app_private.current_company_id() and app_private.company_can('meetings.view') and app_private.company_can('meetings.manage'),false);
  end if;
 end if;
 answer:=app_private.meeting_runtime_before_experience(operation,input,person,native_sid);
 if operation='public' and answer is not null then
  answer:=answer||jsonb_build_object('canModerate',moderator,'organizer',moderator and m.created_by=person);
 end if;
 return answer;
end;$$;

alter function app_private.meeting_document(app_private.company_meetings) rename to meeting_document_before_experience;
create function app_private.meeting_document(m app_private.company_meetings) returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select app_private.meeting_document_before_experience(m)||jsonb_build_object('archivedAt',m.deleted_at)
$$;


-- Keep the original function name: its atomic commands qualify their parameters
-- using that PL/pgSQL implicit label. Only the list projection changes.
create or replace function public.company_meetings_v1(operation text default 'list',record_id uuid default null,document jsonb default null,expected_version bigint default null,request_key uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare cid uuid:=app_private.current_company_id();m app_private.company_meetings;n text;d text;a text;s timestamptz;minutes integer;fingerprint text;i integer;
begin
 perform app_private.require_company_permission('meetings.view');
 if cid is null then raise exception 'denied' using errcode='42501';end if;
 if operation='list' then
  return jsonb_build_object('items',(select coalesce(jsonb_agg(app_private.meeting_document(x) order by x.created_at desc),'[]') from app_private.company_meetings x where x.company_id=cid and x.deleted_at is null),
   'history',(select coalesce(jsonb_agg(app_private.meeting_document(x) order by x.ended_at desc nulls last,x.created_at desc),'[]') from (select * from app_private.company_meetings where company_id=cid and status in ('ended','cancelled') order by ended_at desc nulls last,created_at desc limit 200) x),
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
  if found then if m.payload_hash<>fingerprint then raise exception 'idempotency conflict' using errcode='PT409';end if;return app_private.meeting_document(m);end if;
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
  if m.version is distinct from expected_version or m.command is not null then raise exception 'concurrent change' using errcode='PT409';end if;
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

alter function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) owner to postgres;
alter function app_private.meeting_document(app_private.company_meetings) owner to postgres;
alter function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) owner to postgres;
revoke all on function app_private.meeting_runtime_before_experience(text,jsonb,uuid,uuid),app_private.meeting_document_before_experience(app_private.company_meetings),app_private.meeting_runtime_v1(text,jsonb,uuid,uuid),app_private.meeting_document(app_private.company_meetings),public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) from public,anon,authenticated,service_role,jbfd_security_gateway;
grant execute on function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) to jbfd_security_gateway;
grant execute on function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) to authenticated;
