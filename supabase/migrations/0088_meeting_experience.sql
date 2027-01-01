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

alter function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) rename to company_meetings_before_experience;
create function public.company_meetings_v1(operation text default 'list',record_id uuid default null,document jsonb default null,expected_version bigint default null,request_key uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare answer jsonb;
begin
 answer:=public.company_meetings_before_experience(operation,record_id,document,expected_version,request_key);
 if operation='list' then
  answer:=answer||jsonb_build_object('history',(select coalesce(jsonb_agg(app_private.meeting_document(x) order by x.ended_at desc nulls last,x.created_at desc),'[]') from
   (select * from app_private.company_meetings where company_id=app_private.current_company_id() and status in ('ended','cancelled') order by ended_at desc nulls last,created_at desc limit 200) x));
 end if;
 return answer;
end;$$;
alter function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) owner to postgres;
alter function app_private.meeting_document(app_private.company_meetings) owner to postgres;
alter function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) owner to postgres;
revoke all on function app_private.meeting_runtime_before_experience(text,jsonb,uuid,uuid),app_private.meeting_document_before_experience(app_private.company_meetings),public.company_meetings_before_experience(text,uuid,jsonb,bigint,uuid),app_private.meeting_runtime_v1(text,jsonb,uuid,uuid),app_private.meeting_document(app_private.company_meetings),public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) from public,anon,authenticated,service_role,jbfd_security_gateway;
grant execute on function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) to jbfd_security_gateway;
grant execute on function public.company_meetings_v1(text,uuid,jsonb,bigint,uuid) to authenticated;
