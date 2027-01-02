-- migration-role: supabase_admin
-- Public address is presentation, never a conference namespace or privilege.
create function app_private.meeting_company_hostname(cid uuid) returns text
language sql stable security definer set search_path=pg_catalog as $$
 select d.hostname from public.company_domains d join public.company_portals p on p.company_id=d.company_id
 join public.companies c on c.id=d.company_id
 where d.company_id=cid and d.status='active' and p.is_public and c.operational_status='active'
 and public.resolve_company_domain(d.hostname)=p.slug limit 1
$$;
alter function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) rename to meeting_runtime_before_domains;
create function app_private.meeting_runtime_v1(operation text,input jsonb,person uuid default null,native_sid uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare answer jsonb;
begin
 answer:=app_private.meeting_runtime_before_domains(operation,input,person,native_sid);
 if operation='public' and answer is not null then
  answer:=answer||jsonb_build_object('hostname',app_private.meeting_company_hostname((answer->>'companyId')::uuid));
 end if;
 return answer;
end;$$;
alter function app_private.meeting_document(app_private.company_meetings) rename to meeting_document_before_domains;
create function app_private.meeting_document(m app_private.company_meetings) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select app_private.meeting_document_before_domains(m)||jsonb_build_object('hostname',app_private.meeting_company_hostname(m.company_id),
 'slug',(select slug from public.company_portals where company_id=m.company_id and is_public))
$$;
alter function app_private.meeting_company_hostname(uuid) owner to postgres;
alter function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) owner to postgres;
alter function app_private.meeting_document(app_private.company_meetings) owner to postgres;
revoke all on function app_private.meeting_company_hostname(uuid),app_private.meeting_runtime_before_domains(text,jsonb,uuid,uuid),app_private.meeting_runtime_v1(text,jsonb,uuid,uuid),app_private.meeting_document_before_domains(app_private.company_meetings),app_private.meeting_document(app_private.company_meetings) from public,anon,authenticated,service_role,jbfd_security_gateway;
grant execute on function app_private.meeting_runtime_v1(text,jsonb,uuid,uuid) to jbfd_security_gateway;
