-- migration-role: supabase_admin
-- Additive action destinations. Existing documents and history are not rewritten.
create function app_private.valid_portal_destination(destination text,c jsonb,optional boolean default false,sections boolean default true)
returns boolean language plpgsql immutable set search_path=pg_catalog as $$
begin
 if destination is null then return false;end if;
 if destination='' then return optional;end if;
 if length(destination)>2048 or destination<>btrim(destination) or destination~'[[:space:][:cntrl:]]' then return false;end if;
 if left(destination,1)='#' then
  if not sections then return false;end if;
  return case destination
   when '#inicio' then true when '#vagas' then true
   when '#cultura' then coalesce(c#>>'{portal,presentation,showCulture}','true')<>'false'
   when '#contato' then coalesce(c#>>'{structure,showFooter}','true')<>'false'
   when '#destaques' then coalesce(c#>>'{portal,presentation,showHighlights}','true')<>'false'
   when '#convite' then coalesce(c#>>'{portal,presentation,showInvitation}','true')<>'false'
   when '#banners' then coalesce(c#>>'{structure,showBanners}','true')<>'false' and exists(
    select 1 from jsonb_array_elements(c->'banners') b where b->>'status'='Ativo' and b->>'placement'<>'Home' and (b->>'image'<>'' or b->>'id'='default-culture'))
   else false end;
 end if;
 if destination !~ '^(/[a-zA-Z0-9/_#?=.-]*|https://[a-zA-Z0-9][a-zA-Z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]<>"\\]*)?)$'
  or left(destination,2)='//' then return false;end if;
 if destination~* '^/(app|backoffice|design-system)(/|[?#]|$)' or destination~* '^/.*\.\.?/'
  or destination~* '^https://(www\.)?(test\.)?jobforged\.com(:[0-9]+)?/+(app|backoffice|design-system)(/|[?#]|$)' then return false;end if;
 return true;
end;$$;
alter function app_private.valid_portal_destination(text,jsonb,boolean,boolean) owner to postgres;
revoke all on function app_private.valid_portal_destination(text,jsonb,boolean,boolean) from public,anon,authenticated,service_role;

alter function app_private.validate_branding(uuid,jsonb) rename to validate_branding_before_portal_actions;
revoke all on function app_private.validate_branding_before_portal_actions(uuid,jsonb) from public,anon,authenticated,service_role;
create function app_private.validate_branding(cid uuid,c jsonb) returns void language plpgsql stable security definer set search_path=pg_catalog as $$
declare legacy jsonb:=c#-'{portal,actions}';item jsonb;destination text;idx integer;path text[];key text;
begin
 if c is null or octet_length(c::text)>131072 then raise exception 'branding too large' using errcode='22023';end if;
 if (c->'portal')?'actions' then
  if not app_private.branding_shape(c#>'{portal,actions}','{"primary":"","culture":"","invitation":""}'::jsonb) then raise exception 'invalid actions' using errcode='22023';end if;
  for destination in select value from jsonb_each_text(c#>'{portal,actions}') loop
   if not app_private.valid_portal_destination(destination,c,true,true) then raise exception 'invalid action destination' using errcode='22023';end if;
  end loop;
 end if;
 -- Only the reviewed new destination syntax is normalized for legacy validators.
 -- The original document remains the value saved and projected to public pages.
 foreach key in array array['navigation','footer'] loop
  path:=case when key='navigation' then array['portal','navigation'] else array['portal','footer','links'] end;
  for item,idx in select value,(ordinality-1)::integer from jsonb_array_elements(coalesce(c#>path,'[]'::jsonb)) with ordinality loop
   destination:=item->>'href';
   if not app_private.valid_portal_destination(destination,c,false,true) then raise exception 'invalid menu destination' using errcode='22023';end if;
   if left(destination,1)='#' then legacy:=jsonb_set(legacy,path||array[idx::text,'href'],'"#vagas"');end if;
  end loop;
 end loop;
 for item,idx in select value,(ordinality-1)::integer from jsonb_array_elements(c->'banners') with ordinality loop
  destination:=item->>'link';
  if not app_private.valid_portal_destination(destination,c,true,item->>'placement'='Portal') or length(item->>'buttonText')>80 then raise exception 'invalid banner action' using errcode='22023';end if;
  legacy:=jsonb_set(legacy,array['banners',idx::text,'link'],'""');
 end loop;
 for destination in select c#>>'{portal,footer,phoneUrl}' union all select c#>>'{portal,socialLinkedin}' union all select c#>>'{portal,socialInstagram}' loop
  if destination is not null and not app_private.valid_portal_destination(destination,c,true,false) then raise exception 'invalid public contact' using errcode='22023';end if;
 end loop;
 perform app_private.validate_branding_before_portal_actions(cid,legacy);
end;$$;
alter function app_private.validate_branding(uuid,jsonb) owner to postgres;
revoke all on function app_private.validate_branding(uuid,jsonb) from public,anon,authenticated,service_role;

alter function app_private.public_portal_document(uuid,text) rename to public_portal_document_before_actions;
revoke all on function app_private.public_portal_document_before_actions(uuid,text) from public,anon,authenticated,service_role;
create function app_private.public_portal_document(cid uuid,address text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare answer jsonb;config jsonb;actions jsonb;
begin
 answer:=app_private.public_portal_document_before_actions(cid,address);if answer is null then return null;end if;
 select published into config from public.company_branding where company_id=cid;
 if (config->'portal')?'actions' then
  actions:=config#>'{portal,actions}';
  if config#>>'{portal,presentation,showInvitation}'='false' then actions:=jsonb_set(actions,'{invitation}','""');end if;
  answer:=jsonb_set(answer,'{portal,actions}',actions);
 end if;
 return answer;
end;$$;
alter function app_private.public_portal_document(uuid,text) owner to postgres;
revoke all on function app_private.public_portal_document(uuid,text) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
