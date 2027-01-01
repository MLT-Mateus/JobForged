-- migration-role: supabase_admin
-- Commit the password change and revocation together, independent of a later Auth logout call.
create function app_private.revoke_password_sessions() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if old.encrypted_password is distinct from new.encrypted_password then
  insert into app_private.session_revocations(session_id,user_id)
   select id,new.id from auth.sessions where user_id=new.id on conflict do nothing;
  delete from app_private.browser_sessions where user_id=new.id;
  delete from app_private.recovery_intents where user_id=new.id;
 end if;
 return new;
end;$$;
alter function app_private.revoke_password_sessions() owner to postgres;
revoke all on function app_private.revoke_password_sessions() from public,anon,authenticated,service_role,jbfd_security_gateway;
create trigger jbfd_password_session_revocation after update of encrypted_password on auth.users
 for each row when(old.encrypted_password is distinct from new.encrypted_password)
 execute function app_private.revoke_password_sessions();
