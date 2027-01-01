-- Isolated harness transaction. Verify authority without depending on an Auth logout response.
select pg_temp.assume_user('19000000-0000-4000-8000-000000000001');
insert into auth.sessions(id,user_id,created_at,updated_at,aal) values
 ('19000000-0000-4000-8000-000000000602','19000000-0000-4000-8000-000000000001',now(),now(),'aal1');
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('19000000-0000-4000-8000-000000000603','unrelated-lifecycle@example.invalid',now(),'{}');
insert into auth.sessions(id,user_id,created_at,updated_at,aal) values
 ('19000000-0000-4000-8000-000000000604','19000000-0000-4000-8000-000000000603',now(),now(),'aal1');
set local role jbfd_security_gateway;
do $$
declare person uuid:='19000000-0000-4000-8000-000000000001';sid uuid:=md5(person::text||'isolated-security-session')::uuid;
 a jsonb:=jsonb_build_object('id','19000000-0000-4000-8000-000000000601','cap_hash',repeat('d',64),'origin','https://portal.fixture.invalid','encrypted',repeat('ciphertext-',6));
 b jsonb:=jsonb_build_object('id','19000000-0000-4000-8000-000000000605','cap_hash',repeat('e',64),'origin','https://other.fixture.invalid','encrypted',repeat('ciphertext-',6));
 c jsonb:=jsonb_build_object('id','19000000-0000-4000-8000-000000000606','cap_hash',repeat('f',64),'origin','https://test.jobforged.com','encrypted',repeat('ciphertext-',6));outcome jsonb;
begin
 perform app_private.browser_session_v1('create',a,person,sid);
 perform app_private.browser_session_v1('create',b,person,'19000000-0000-4000-8000-000000000602');
 perform app_private.browser_session_v1('create',c,'19000000-0000-4000-8000-000000000603','19000000-0000-4000-8000-000000000604');
 if app_private.browser_session_v1('status',a)->>'active'<>'true' then raise exception 'active presence lost';end if;
 if app_private.browser_session_v1('status',a||'{"origin":"https://wrong.fixture.invalid"}') is not null then raise exception 'presence audience bypass';end if;
 outcome:=app_private.browser_session_v1('logout_all',a||jsonb_build_object('receipt_hash',repeat('1',64),'expected_user','19000000-0000-4000-8000-000000000603'));
 if outcome->>'conflict'<>'true' then raise exception 'stale account logout allowed';end if;
 perform app_private.browser_session_v1('lock',a||jsonb_build_object('version',1,'lease','19000000-0000-4000-8000-000000000607'));
 outcome:=app_private.browser_session_v1('logout_all',a||jsonb_build_object('receipt_hash',repeat('1',64),'expected_user',person));
 if outcome->>'scope'<>'account' then raise exception 'logout not committed';end if;
 if app_private.browser_session_v1('read',a) is not null or app_private.browser_session_v1('status',b) is not null then raise exception 'independent session survived';end if;
 if app_private.browser_session_v1('save',a||jsonb_build_object('version',1,'lease','19000000-0000-4000-8000-000000000607')) is not null then raise exception 'refresh resurrected logged-out group';end if;
 if app_private.gateway_session_active(person,sid,'aal2',false,'GET /auth/v1/user') or app_private.gateway_session_active(person,'19000000-0000-4000-8000-000000000602','aal1',false,'GET /auth/v1/user') then raise exception 'native identity survived logout';end if;
 if app_private.browser_session_v1('status',c) is null then raise exception 'another account was logged out';end if;
 outcome:=app_private.browser_session_v1('logout_receipt',a||jsonb_build_object('receipt_hash',repeat('1',64)));
 if outcome->>'userId'<>person::text or outcome->>'credentialHash'<>repeat('d',64) then raise exception 'logout receipt missing';end if;
 begin perform app_private.browser_session_before_lifecycle('read',c);raise exception 'old function bypass allowed';exception when insufficient_privilege then null;end;
 begin perform * from app_private.browser_logout_receipts;raise exception 'gateway read receipts directly';exception when insufficient_privilege then null;end;
end$$;
reset role;
-- Presence must not extend either native or coordinated deadlines.
do $$declare before_refresh timestamp;before_expiry timestamptz;args jsonb:='{"cap_hash":"ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff","origin":"https://test.jobforged.com"}';
begin
 select refreshed_at into before_refresh from auth.sessions where id='19000000-0000-4000-8000-000000000604';
 select expires_at into before_expiry from app_private.browser_sessions where id='19000000-0000-4000-8000-000000000606';
 perform app_private.browser_session_v1('status',args);
 if (select refreshed_at from auth.sessions where id='19000000-0000-4000-8000-000000000604') is distinct from before_refresh or (select expires_at from app_private.browser_sessions where id='19000000-0000-4000-8000-000000000606')<>before_expiry then raise exception 'presence renewed session';end if;
 update auth.sessions set not_after=now()-interval '1 second' where id='19000000-0000-4000-8000-000000000604';
 if app_private.browser_session_v1('status',args) is not null then raise exception 'not_after ignored';end if;
 update auth.sessions set not_after=null,refreshed_at=(now()-interval '25 hours') at time zone 'UTC' where id='19000000-0000-4000-8000-000000000604';
 if app_private.browser_session_v1('status',args) is not null then raise exception 'inactivity ignored';end if;
 update auth.sessions set created_at=now()-interval '31 days',refreshed_at=now() at time zone 'UTC' where id='19000000-0000-4000-8000-000000000604';
 if app_private.browser_session_v1('status',args) is not null then raise exception 'absolute lifetime ignored';end if;
end$$;
set local role anon;
do $$begin
 begin perform public.revoke_all_my_sessions(repeat('a',64),'https://test.jobforged.com',repeat('b',64));raise exception 'anonymous global logout';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
