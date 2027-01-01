-- migration-role: supabase_admin
-- Logout is authoritative for this identity in this environment, not dependent on an IdP response.
create table app_private.browser_logout_receipts (
 receipt_hash text primary key check(receipt_hash~'^[a-f0-9]{64}$'),user_id uuid not null references auth.users(id) on delete cascade,
 origin text not null,credential_hash text not null,completed_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '24 hours'
);
create index browser_logout_receipts_expiry on app_private.browser_logout_receipts(expires_at);
create index browser_sessions_user on app_private.browser_sessions(user_id);
alter table app_private.browser_logout_receipts owner to postgres;
alter table app_private.browser_logout_receipts enable row level security;
revoke all on app_private.browser_logout_receipts from public,anon,authenticated,service_role,jbfd_security_gateway;

create function app_private.finish_account_logout(person uuid,receipt text,requested_origin text,credential text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if person is null or receipt is null or credential is null or requested_origin is null or receipt!~'^[a-f0-9]{64}$' or credential!~'^[a-f0-9]{64}$' or requested_origin!~'^https?://[a-z0-9.:-]+$' then raise exception 'invalid logout request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(person::text,83));
 if exists(select 1 from app_private.browser_logout_receipts r where r.receipt_hash=receipt and (r.user_id<>person or r.origin<>requested_origin)) then raise exception 'logout request conflict' using errcode='42501';end if;
 insert into app_private.session_revocations(session_id,user_id) select id,person from auth.sessions where user_id=person on conflict do nothing;
 delete from app_private.recovery_intents where user_id=person;
 delete from app_private.browser_sessions where user_id=person;
 delete from app_private.browser_logout_receipts where expires_at<=now();
 insert into app_private.browser_logout_receipts(receipt_hash,user_id,origin,credential_hash) values(receipt,person,requested_origin,credential) on conflict do nothing;
 return jsonb_build_object('revoked',true,'scope','account');
end;$$;
alter function app_private.finish_account_logout(uuid,text,text,text) owner to postgres;
revoke all on function app_private.finish_account_logout(uuid,text,text,text) from public,anon,authenticated,service_role,jbfd_security_gateway;

create function public.revoke_all_my_sessions(receipt_hash text,source_origin text,credential_hash text,expected_user uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not app_private.identity_session_valid() then raise exception 'session required' using errcode='42501';end if;
 if expected_user is not null and expected_user<>auth.uid() then raise exception 'account changed' using errcode='PT409';end if;
 return app_private.finish_account_logout(auth.uid(),receipt_hash,source_origin,credential_hash);
end;$$;
alter function public.revoke_all_my_sessions(text,text,text,uuid) owner to postgres;
revoke all on function public.revoke_all_my_sessions(text,text,text,uuid) from public,anon,service_role;
grant execute on function public.revoke_all_my_sessions(text,text,text,uuid) to authenticated;

alter function app_private.browser_session_v1(text,jsonb,uuid,uuid) rename to browser_session_before_lifecycle;
revoke all on function app_private.browser_session_before_lifecycle(text,jsonb,uuid,uuid) from public,anon,authenticated,service_role,jbfd_security_gateway;
create function app_private.browser_session_v1(operation text,payload jsonb,person uuid default null,native_sid uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare current_session app_private.browser_sessions%rowtype;receipt app_private.browser_logout_receipts%rowtype;deadline timestamptz;
begin
 if operation not in ('status','logout_all','logout_receipt') then return app_private.browser_session_before_lifecycle(operation,payload,person,native_sid);end if;
 if payload is null or payload->>'origin' is null or length(payload::text)>2048 or payload->>'origin'!~'^https?://[a-z0-9.:-]+$' then raise exception 'invalid lifecycle request' using errcode='22023';end if;
 if operation='logout_receipt' then
  select * into receipt from app_private.browser_logout_receipts r where r.receipt_hash=payload->>'receipt_hash' and r.origin=payload->>'origin' and r.expires_at>now();
  if not found then return null;end if;
  return jsonb_build_object('revoked',true,'scope','account','userId',receipt.user_id,'credentialHash',receipt.credential_hash);
 end if;
 select s.* into current_session from app_private.browser_sessions s join app_private.browser_session_origins c on c.session_id=s.id
  where c.secret_hash=payload->>'cap_hash' and c.origin=payload->>'origin' and s.expires_at>now();
 if not found then return null;end if;
 if not app_private.gateway_session_active(current_session.user_id,current_session.native_session_id,'aal1',false,'GET /auth/v1/user') then return null;end if;
 if operation='logout_all' then
  if nullif(payload->>'expected_user','') is not null and (payload->>'expected_user')::uuid<>current_session.user_id then return jsonb_build_object('conflict',true);end if;
  return app_private.finish_account_logout(current_session.user_id,payload->>'receipt_hash',payload->>'origin',payload->>'cap_hash');
 end if;
 select least(current_session.expires_at,s.created_at+interval '30 days',coalesce(s.refreshed_at at time zone 'UTC',s.created_at)+interval '24 hours',coalesce(s.not_after,'infinity'::timestamptz)) into deadline
  from auth.sessions s where s.id=current_session.native_session_id;
 return jsonb_build_object('active',true,'expiresAt',deadline);
end;$$;
alter function app_private.browser_session_v1(text,jsonb,uuid,uuid) owner to postgres;
revoke all on function app_private.browser_session_v1(text,jsonb,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function app_private.browser_session_v1(text,jsonb,uuid,uuid) to jbfd_security_gateway;
