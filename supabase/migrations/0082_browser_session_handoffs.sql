-- migration-role: supabase_admin
-- Private BFF session coordination. No provider credentials or handoff codes in plaintext.
create table app_private.browser_sessions (
 id uuid primary key,user_id uuid not null references auth.users(id) on delete cascade,
 native_session_id uuid not null unique,encrypted_session text not null check(length(encrypted_session) between 40 and 16384),
 version bigint not null default 1,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '30 days',
 refresh_owner uuid,refresh_until timestamptz
);
create table app_private.browser_session_origins (
 secret_hash text primary key check(secret_hash~'^[a-f0-9]{64}$'),
 session_id uuid not null references app_private.browser_sessions(id) on delete cascade,origin text not null
);
create index browser_session_origins_session on app_private.browser_session_origins(session_id);
create table app_private.browser_session_handoffs (
 code_hash text primary key check(code_hash~'^[a-f0-9]{64}$'),session_id uuid not null references app_private.browser_sessions(id) on delete cascade,
 source_origin text not null,target_origin text not null,challenge text not null check(challenge~'^[A-Za-z0-9_-]{43}$'),
 target_hash text not null check(target_hash~'^[a-f0-9]{64}$'),expires_at timestamptz not null default now()+interval '60 seconds'
);
alter table app_private.browser_sessions owner to postgres;
alter table app_private.browser_session_origins owner to postgres;
alter table app_private.browser_session_handoffs owner to postgres;
alter table app_private.browser_sessions enable row level security;
alter table app_private.browser_session_origins enable row level security;
alter table app_private.browser_session_handoffs enable row level security;
revoke all on app_private.browser_sessions,app_private.browser_session_origins,app_private.browser_session_handoffs from public,anon,authenticated,service_role,jbfd_security_gateway;

create function app_private.browser_session_v1(operation text,payload jsonb,person uuid default null,native_sid uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare s app_private.browser_sessions%rowtype;h app_private.browser_session_handoffs%rowtype;cap text:=payload->>'cap_hash';requested_origin text:=payload->>'origin';
begin
 if operation not in ('create','read','lock','save','release','revoke','issue','consume') or length(payload::text)>24576 then raise exception 'invalid session operation' using errcode='22023';end if;
 if requested_origin is null or requested_origin!~'^https?://[a-z0-9.:-]+$' or length(requested_origin)>300 then raise exception 'invalid origin' using errcode='22023';end if;
 if operation='create' then
  if person is null or native_sid is null or not app_private.gateway_session_active(person,native_sid,'aal1',false,'GET /auth/v1/user') then raise exception 'session required' using errcode='42501';end if;
  delete from app_private.browser_sessions where expires_at<=now();
  insert into app_private.browser_sessions(id,user_id,native_session_id,encrypted_session)
   values((payload->>'id')::uuid,person,native_sid,payload->>'encrypted') on conflict(native_session_id) do nothing;
  select * into s from app_private.browser_sessions where native_session_id=native_sid and user_id=person;
  if not found then return null;end if;
  insert into app_private.browser_session_origins values(cap,s.id,requested_origin);
 elsif operation='consume' then
  -- DELETE with all bindings is atomic: a wrong verifier/audience never burns a valid code.
  delete from app_private.browser_session_handoffs
   where code_hash=payload->>'code_hash' and source_origin=payload->>'source' and target_origin=requested_origin and target_hash=cap
   and challenge=translate(rtrim(encode(extensions.digest(payload->>'verifier','sha256'),'base64'),'='),'+/','-_') and expires_at>now()
   returning * into h;
  if not found then return null;end if;
  select * into s from app_private.browser_sessions where id=h.session_id and expires_at>now();
  if not found or not app_private.gateway_session_active(s.user_id,s.native_session_id,'aal1',false,'GET /auth/v1/user') then return null;end if;
  insert into app_private.browser_session_origins values(cap,s.id,requested_origin);
 else
  select b.* into s from app_private.browser_session_origins c join app_private.browser_sessions b on b.id=c.session_id
   where c.secret_hash=cap and c.origin=requested_origin and b.expires_at>now();
  if not found then return null;end if;
  if operation='revoke' then delete from app_private.browser_sessions where id=s.id;return 'true'::jsonb;end if;
  if not app_private.gateway_session_active(s.user_id,s.native_session_id,'aal1',false,'GET /auth/v1/user') then return null;end if;
  if operation='lock' then
   update app_private.browser_sessions set refresh_owner=(payload->>'lease')::uuid,refresh_until=clock_timestamp()+interval '20 seconds'
   where id=s.id and version=(payload->>'version')::bigint and (refresh_until is null or refresh_until<clock_timestamp());
   return to_jsonb(found);
  elsif operation='save' then
   update app_private.browser_sessions set encrypted_session=payload->>'encrypted',version=version+1,refresh_owner=null,refresh_until=null
   where id=s.id and version=(payload->>'version')::bigint and refresh_owner=(payload->>'lease')::uuid and refresh_until>clock_timestamp();
   return to_jsonb(found);
  elsif operation='release' then
   update app_private.browser_sessions set refresh_owner=null,refresh_until=null where id=s.id and refresh_owner=(payload->>'lease')::uuid;
   return to_jsonb(found);
  elsif operation='issue' then
   if person is distinct from s.user_id or native_sid is distinct from s.native_session_id then raise exception 'session required' using errcode='42501';end if;
   delete from app_private.browser_session_handoffs where expires_at<=now();
   if (select count(*) from app_private.browser_session_handoffs where session_id=s.id)>=16 then raise exception 'too many pending handoffs' using errcode='54000';end if;
   insert into app_private.browser_session_handoffs(code_hash,session_id,source_origin,target_origin,challenge,target_hash)
   values(payload->>'code_hash',s.id,requested_origin,payload->>'target',payload->>'challenge',payload->>'target_hash');
   return 'true'::jsonb;
  end if;
 end if;
 return jsonb_build_object('id',s.id,'userId',s.user_id,'nativeSessionId',s.native_session_id,'encrypted',s.encrypted_session,'version',s.version,'expiresAt',s.expires_at);
end;$$;
alter function app_private.browser_session_v1(text,jsonb,uuid,uuid) owner to postgres;
revoke all on function app_private.browser_session_v1(text,jsonb,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function app_private.browser_session_v1(text,jsonb,uuid,uuid) to jbfd_security_gateway;
