-- migration-role: supabase_admin
-- Public presentation context comes from the consumed signup intent, never client metadata.
create or replace function app_private.prepare_candidate_signup() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare i app_private.candidate_signup_intents;receipt text;nonce text:=new.raw_user_meta_data->>'candidate_signup_nonce';
begin
 if nonce is null or nonce!~'^[0-9a-f]{64}$' then raise exception 'candidate intent required' using errcode='42501';end if;
 receipt:=encode(extensions.digest(nonce,'sha256'),'hex');
 select * into i from app_private.candidate_signup_intents where nonce_hash=receipt for update;
 if not found or i.used_at is not null or i.expires_at<=now() or i.email is distinct from lower(new.email)
 or not exists(select 1 from public.companies where id=i.company_id and operational_status='active') then raise exception 'candidate intent unavailable' using errcode='42501';end if;
 new.raw_user_meta_data:=jsonb_build_object('account_type','candidate','candidate_signup_receipt',receipt,'candidate_portal_slug',(select slug from public.company_portals where company_id=i.company_id and is_public));
 return new;
end;$$;
alter function app_private.prepare_candidate_signup() owner to postgres;
revoke all on function app_private.prepare_candidate_signup() from public,anon,authenticated,service_role;
update auth.users u set raw_user_meta_data=coalesce(u.raw_user_meta_data,'{}'::jsonb)||jsonb_build_object('candidate_portal_slug',p.slug) from public.candidate_accounts a join public.company_portals p on p.company_id=a.origin_company_id where u.id=a.user_id and p.is_public and u.raw_user_meta_data->>'account_type'='candidate';
