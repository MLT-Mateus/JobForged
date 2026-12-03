-- migration-role: supabase_admin
-- Native GoTrue user updates require AAL2 when a factor is enabled. This
-- gateway-only executor can recover only the password using a mailbox intent.
create role jbfd_backoffice_recovery_writer nologin noinherit bypassrls;
grant usage on schema auth,public,app_private,extensions to jbfd_backoffice_recovery_writer;
grant select(id,encrypted_password,is_sso_user,is_anonymous),
  update(encrypted_password,recovery_token,recovery_sent_at,updated_at) on auth.users to jbfd_backoffice_recovery_writer;
grant select(user_id,token_type),delete on auth.one_time_tokens to jbfd_backoffice_recovery_writer;
grant select(id,user_id),delete on auth.sessions to jbfd_backoffice_recovery_writer;
grant select(user_id),delete on auth.refresh_tokens to jbfd_backoffice_recovery_writer;
grant select(session_id,authentication_method,created_at,updated_at) on auth.mfa_amr_claims to jbfd_backoffice_recovery_writer;
grant select on app_private.security_settings,app_private.recovery_intents to jbfd_backoffice_recovery_writer;
grant update(used_at) on app_private.recovery_intents to jbfd_backoffice_recovery_writer;
grant insert(session_id,user_id) on app_private.session_revocations to jbfd_backoffice_recovery_writer;
grant select(session_id) on app_private.session_revocations to jbfd_backoffice_recovery_writer;
grant insert(actor_user_id,target_id,action,reason) on public.platform_audit_events to jbfd_backoffice_recovery_writer;
grant usage on sequence public.platform_audit_events_id_seq to jbfd_backoffice_recovery_writer;
grant execute on function public.is_platform_admin(),app_private.identity_session_valid(),extensions.digest(text,text),
  extensions.crypt(text,text),extensions.gen_salt(text,integer) to jbfd_backoffice_recovery_writer;

create function app_private.reset_backoffice_password(person uuid, session uuid, nonce text, new_password text)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare previous_hash text;
begin
  if person is null or session is null or nonce is null or nonce !~ '^[0-9a-f]{64}$'
     or new_password is null or length(new_password)<8 or octet_length(new_password)>72 then
    return 'denied';
  end if;

  perform set_config('request.jwt.claim.sub',person::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'session_id',session,'role','authenticated')::text,true);
  if not public.is_platform_admin() then return 'denied'; end if;

  -- Lock the account before checking the session so concurrent recoveries cannot reuse revoked sessions.
  select u.encrypted_password into previous_hash from auth.users u
  where u.id=person and not u.is_sso_user and not u.is_anonymous for update;
  if not found or coalesce(previous_hash,'')='' then return 'denied'; end if;

  if not app_private.identity_session_valid()
     or not exists(select 1 from app_private.security_settings where singleton and admin_mfa_enforced)
     or not exists(select 1 from auth.mfa_amr_claims a where a.session_id=session
                   and a.authentication_method in ('otp','recovery')
                   and greatest(a.created_at,a.updated_at)>now()-interval '15 minutes') then
    return 'denied';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(session::text,18));
  update app_private.recovery_intents r set used_at=now()
  where r.user_id=person and r.session_id=session and r.purpose='recovery' and r.used_at is null
    and r.expires_at>now() and r.nonce_hash=encode(extensions.digest(nonce,'sha256'),'hex');
  if not found then return 'denied'; end if;

  if extensions.crypt(new_password,previous_hash)=previous_hash then return 'same_password'; end if;

  update auth.users set encrypted_password=extensions.crypt(new_password,extensions.gen_salt('bf',10)),
    recovery_token='',recovery_sent_at=null,updated_at=now()
  where id=person;
  delete from auth.one_time_tokens where user_id=person and token_type='recovery_token';
  insert into app_private.session_revocations(session_id,user_id)
  select s.id,person from auth.sessions s where s.user_id=person on conflict(session_id) do nothing;
  delete from auth.refresh_tokens where user_id=person::text;
  delete from auth.sessions where user_id=person;
  insert into public.platform_audit_events(actor_user_id,target_id,action,reason)
  values(person,person,'platform.security.password_recovered','Redefinição por link verificado');
  return 'saved';
end;$$;

grant create on schema app_private to jbfd_backoffice_recovery_writer;
alter function app_private.reset_backoffice_password(uuid,uuid,text,text) owner to jbfd_backoffice_recovery_writer;
revoke create on schema app_private from jbfd_backoffice_recovery_writer;
revoke all on function app_private.reset_backoffice_password(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function app_private.reset_backoffice_password(uuid,uuid,text,text) to jbfd_security_gateway;
