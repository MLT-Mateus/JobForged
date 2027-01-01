-- Synthetic rollback-only transaction: password and revocations must commit together.
update auth.users set encrypted_password='synthetic-old-hash' where id='19000000-0000-4000-8000-000000000001';
select pg_temp.assume_user('19000000-0000-4000-8000-000000000001');
insert into auth.sessions(id,user_id,created_at,updated_at,aal) values('19000000-0000-4000-8000-000000000802','19000000-0000-4000-8000-000000000001',now(),now(),'aal1');
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('19000000-0000-4000-8000-000000000803','other-password@example.invalid',now(),'{}');
insert into auth.sessions(id,user_id,created_at,updated_at,aal) values('19000000-0000-4000-8000-000000000804','19000000-0000-4000-8000-000000000803',now(),now(),'aal1');
select app_private.browser_session_v1('create',jsonb_build_object('id','19000000-0000-4000-8000-000000000801','cap_hash',repeat('a',64),'origin','https://portal.fixture.invalid','encrypted',repeat('ciphertext-',6)),
 '19000000-0000-4000-8000-000000000001',md5('19000000-0000-4000-8000-000000000001'||'isolated-security-session')::uuid);
insert into app_private.browser_session_origins values(repeat('b',64),'19000000-0000-4000-8000-000000000801','https://test.jobforged.com');
insert into app_private.browser_session_handoffs values(repeat('c',64),'19000000-0000-4000-8000-000000000801','https://portal.fixture.invalid','https://test.jobforged.com',repeat('v',43),repeat('d',64),now()+interval '1 minute');
insert into app_private.recovery_intents values(repeat('e',64),'19000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000802','recovery',now()+interval '15 minutes',null);
update auth.users set encrypted_password=encrypted_password where id='19000000-0000-4000-8000-000000000001';
do $$begin if not app_private.identity_session_valid() then raise exception 'unchanged hash revoked sessions';end if;end$$;
savepoint password_change;
update auth.users set encrypted_password='synthetic-new-hash' where id='19000000-0000-4000-8000-000000000001';
do $$begin
 if app_private.identity_session_valid() then raise exception 'current session survived';end if;
 if not exists(select 1 from app_private.session_revocations where session_id='19000000-0000-4000-8000-000000000802') then raise exception 'independent session survived';end if;
 if exists(select 1 from app_private.browser_sessions where user_id='19000000-0000-4000-8000-000000000001') or exists(select 1 from app_private.browser_session_origins where session_id='19000000-0000-4000-8000-000000000801') or exists(select 1 from app_private.browser_session_handoffs where session_id='19000000-0000-4000-8000-000000000801') then raise exception 'browser capabilities survived';end if;
 if exists(select 1 from app_private.recovery_intents where user_id='19000000-0000-4000-8000-000000000001') then raise exception 'recovery intents survived';end if;
 if not app_private.gateway_session_active('19000000-0000-4000-8000-000000000803','19000000-0000-4000-8000-000000000804','aal1',false,'GET /auth/v1/user') then raise exception 'another identity was revoked';end if;
end$$;
rollback to password_change;
do $$begin
 if not app_private.identity_session_valid() or (select encrypted_password from auth.users where id='19000000-0000-4000-8000-000000000001')<>'synthetic-old-hash' then raise exception 'password rollback was not atomic';end if;
 if (select count(*) from app_private.browser_session_origins where session_id='19000000-0000-4000-8000-000000000801')<>2 then raise exception 'rollback lost origins';end if;
end$$;
set local role authenticated;
do $$begin begin perform app_private.revoke_password_sessions();raise exception 'direct trigger invocation';exception when insufficient_privilege then null;end;end$$;
reset role;
rollback;
