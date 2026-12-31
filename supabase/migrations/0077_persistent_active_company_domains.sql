-- migration-role: supabase_admin
-- Established domains are configuration, not twenty-minute monitoring leases.
-- Provisional/new claims still need recent verification; explicit disconnect,
-- company suspension and portal unpublication continue to deny access.
create or replace function public.resolve_company_domain(requested_hostname text)
returns text language sql stable security definer set search_path=pg_catalog as $$
 select p.slug from public.company_portals p
 join public.companies c on c.id=p.company_id
 where p.is_public and c.operational_status='active' and (
  exists(select 1 from public.company_domains d where d.company_id=p.company_id
   and d.hostname=requested_hostname and (
    d.status='active' or (d.status='verified' and d.checked_at>now()-interval '20 minutes')))
  or exists(select 1 from app_private.company_domain_requests d where d.company_id=p.company_id
   and d.hostname=requested_hostname and d.status='verified'
   and d.checked_at>now()-interval '20 minutes')) limit 1;
$$;
alter function public.resolve_company_domain(text) owner to postgres;
revoke all on function public.resolve_company_domain(text) from public,anon,authenticated,service_role;
grant execute on function public.resolve_company_domain(text) to anon,authenticated;
notify pgrst,'reload schema';
