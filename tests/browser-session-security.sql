-- Harness-only transaction, no environment data.
select pg_temp.assume_user('19000000-0000-4000-8000-000000000001');
set local role jbfd_security_gateway;
do $$
declare person uuid:='19000000-0000-4000-8000-000000000001';sid uuid:=md5(person::text||'isolated-security-session')::uuid;
 a jsonb:=jsonb_build_object('id','19000000-0000-4000-8000-000000000501','cap_hash',repeat('a',64),'origin','https://portal.fixture.invalid','encrypted',repeat('ciphertext-only-',5));
 b jsonb;lease uuid:='19000000-0000-4000-8000-000000000502';verifier text:=repeat('v',43);challenge text;
begin
 b:=app_private.browser_session_v1('create',a,person,sid);if b->>'userId'<>person::text then raise exception 'identity lost';end if;
 if app_private.browser_session_v1('read',a||'{"origin":"https://other.fixture.invalid"}') is not null then raise exception 'origin binding bypass';end if;
 a:=a||jsonb_build_object('version',1,'lease',lease);
 if app_private.browser_session_v1('lock',a)<>'true' then raise exception 'refresh lease denied';end if;
 if app_private.browser_session_v1('lock',a||jsonb_build_object('lease',gen_random_uuid()))<>'false' then raise exception 'concurrent refresh accepted';end if;
 if app_private.browser_session_v1('save',a||jsonb_build_object('lease',gen_random_uuid()))<>'false' then raise exception 'lease owner bypass';end if;
 if app_private.browser_session_v1('save',a)<>'true' then raise exception 'refresh commit denied';end if;
 b:=app_private.browser_session_v1('read',a);if (b->>'version')::int<>2 then raise exception 'refresh version not advanced';end if;
 challenge:='7w_YNF9DSfIdPf_pRjSq646_kPr-2-o9NAl16JGghdM';
 a:=a||jsonb_build_object('code_hash',repeat('c',64),'challenge',challenge,'target','https://test.jobforged.com','target_hash',repeat('b',64));
 begin perform app_private.browser_session_v1('issue',a);raise exception 'unverified issuer accepted';exception when insufficient_privilege then null;end;
 if app_private.browser_session_v1('issue',a,person,sid)<>'true' then raise exception 'handoff not created';end if;
 b:=jsonb_build_object('origin','https://test.jobforged.com','source','https://portal.fixture.invalid','cap_hash',repeat('b',64),'code_hash',repeat('c',64),'verifier','wrong');
 if app_private.browser_session_v1('consume',b) is not null then raise exception 'PKCE bypass';end if;
 if app_private.browser_session_v1('consume',b||jsonb_build_object('verifier',verifier,'origin','https://other.fixture.invalid')) is not null then raise exception 'audience bypass';end if;
 b:=b||jsonb_build_object('verifier',verifier);
 if app_private.browser_session_v1('consume',b) is null then raise exception 'handoff not consumed';end if;
 if app_private.browser_session_v1('consume',b) is not null then raise exception 'handoff replay accepted';end if;
 if app_private.browser_session_v1('read',b) is null then raise exception 'destination session missing';end if;
 if app_private.gateway_session_active(person,sid,'aal1',true,'PUT /auth/v1/user') then raise exception 'handoff bypassed administrative MFA';end if;
 if not app_private.gateway_session_active(person,sid,'aal2',true,'PUT /auth/v1/user') then raise exception 'verified MFA was not preserved';end if;
 if app_private.browser_session_v1('revoke',a)<>'true' or app_private.browser_session_v1('read',b) is not null then raise exception 'cross-origin revocation failed';end if;
 begin perform * from app_private.browser_sessions;raise exception 'gateway read credentials directly';exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role anon;
do $$begin
 begin perform app_private.browser_session_v1('read','{"origin":"https://test.jobforged.com"}');raise exception 'anonymous internal access';exception when insufficient_privilege then null;end;
 begin perform * from app_private.browser_sessions;raise exception 'anonymous session read';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
