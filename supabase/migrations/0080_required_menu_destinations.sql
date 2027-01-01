-- migration-role: supabase_admin
-- Add validation without rewriting tenant documents, URLs or history.
alter function app_private.validate_branding(uuid,jsonb) rename to validate_branding_before_menu_destinations;
revoke all on function app_private.validate_branding_before_menu_destinations(uuid,jsonb) from public,anon,authenticated,service_role;
create function app_private.validate_branding(cid uuid,c jsonb) returns void
language plpgsql stable security definer set search_path=pg_catalog as $$
declare item jsonb;destination text;
begin
 perform app_private.validate_branding_before_menu_destinations(cid,c);
 for item in select value from jsonb_array_elements(
   coalesce(c#>'{portal,navigation}','[]'::jsonb)||coalesce(c#>'{portal,footer,links}','[]'::jsonb)) loop
  destination:=item->>'href';
  if destination is null or length(destination) not between 1 and 2048
   or destination<>btrim(destination) or destination~'[[:space:][:cntrl:]]' then
   raise exception 'menu destination required' using errcode='22023';
  end if;
  if left(destination,1)='#' then
   if destination not in('#vagas','#cultura','#contato')
    or (destination='#cultura' and coalesce(c#>>'{portal,presentation,showCulture}','true')='false')
    or (destination='#contato' and coalesce(c#>>'{structure,showFooter}','true')='false') then
    raise exception 'menu section unavailable' using errcode='22023';
   end if;
  elsif destination~* '^/.*(\.\.?/|/(app|backoffice|design-system)(/|[?#]|$))'
   or destination~* '^/(app|backoffice|design-system)(/|[?#]|$)'
   or destination~* '^https://(www\.)?(test\.)?jobforged\.com(:[0-9]+)?/.*(app|backoffice|design-system)(/|[?#]|$)' then
   raise exception 'menu destination is not public' using errcode='22023';
  end if;
 end loop;
end;$$;
alter function app_private.validate_branding(uuid,jsonb) owner to postgres;
revoke all on function app_private.validate_branding(uuid,jsonb) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
