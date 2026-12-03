-- migration-role: supabase_admin
-- Only the security gateway can spend this recovery intent for a password write.
-- The provider still authenticates the original bearer on the actual update.
create function app_private.consume_backoffice_password_recovery(person uuid, session uuid, nonce text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
  if person is null or session is null or nonce is null or nonce !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  perform set_config('request.jwt.claim.sub',person::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'session_id',session,'role','authenticated')::text,true);
  if not public.is_platform_admin()
     or not exists(select 1 from app_private.security_settings where singleton and admin_mfa_enforced)
     or not exists(select 1 from auth.mfa_amr_claims a where a.session_id=session
                   and a.authentication_method in ('otp','recovery')
                   and greatest(a.created_at,a.updated_at)>now()-interval '15 minutes') then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(session::text,18));
  update app_private.recovery_intents r set used_at=now()
  where r.user_id=person and r.session_id=session and r.purpose='recovery' and r.used_at is null
    and r.expires_at>now() and r.nonce_hash=encode(extensions.digest(nonce,'sha256'),'hex');
  return found;
end;$$;

alter function app_private.consume_backoffice_password_recovery(uuid,uuid,text) owner to postgres;
revoke all on function app_private.consume_backoffice_password_recovery(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function app_private.consume_backoffice_password_recovery(uuid,uuid,text) to jbfd_security_gateway;
