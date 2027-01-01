-- Isolated, rollback-only multi-tenant acceptance. No environment credentials.
insert into auth.users(id,email,email_confirmed_at) values
 ('85000000-0000-4000-8000-000000000001','meeting-owner@example.invalid',now()),
 ('85000000-0000-4000-8000-000000000002','meeting-other@example.invalid',now()),
 ('85000000-0000-4000-8000-000000000003','meeting-restricted@example.invalid',now());
insert into public.companies(id,name) values
 ('85000000-0000-4000-8000-000000000011','Meeting fixture A'),('85000000-0000-4000-8000-000000000012','Meeting fixture B');
insert into public.company_members(id,company_id,user_id,email,full_name,role,status) values
 ('85000000-0000-4000-8000-000000000021','85000000-0000-4000-8000-000000000011','85000000-0000-4000-8000-000000000001','meeting-owner@example.invalid','Owner fixture','owner','active'),
 ('85000000-0000-4000-8000-000000000022','85000000-0000-4000-8000-000000000012','85000000-0000-4000-8000-000000000002','meeting-other@example.invalid','Other fixture','owner','active'),
 ('85000000-0000-4000-8000-000000000023','85000000-0000-4000-8000-000000000011','85000000-0000-4000-8000-000000000003','meeting-restricted@example.invalid','Restricted fixture','admin','active');
insert into app_private.company_member_permissions(member_id,grants) values('85000000-0000-4000-8000-000000000023','{"meetings.view":true}');
set local role authenticated;
select pg_temp.assume_user('85000000-0000-4000-8000-000000000001');
do $$declare a jsonb;b jsonb;draft jsonb:='{"name":"Private interview","description":"Isolated fixture","duration":30,"scheduledAt":null,"access":"company"}';begin
 a:=public.company_meetings_v1('create',document=>draft,request_key=>'85000000-0000-4000-8000-000000000031');
 perform set_config('jbfd.meeting_id',a->>'id',true);perform set_config('jbfd.meeting_room',a->>'room',true);
 b:=public.company_meetings_v1('create',document=>draft,request_key=>'85000000-0000-4000-8000-000000000031');
 if a<>b or a->>'room' !~ '^jf[a-f0-9]{64}$' then raise exception 'idempotency/room contract';end if;
 begin perform public.company_meetings_v1('create',document=>draft||'{"name":"Other"}',request_key=>'85000000-0000-4000-8000-000000000031');raise exception 'idempotency mismatch accepted';exception when sqlstate 'PT409' then null;end;
 a:=public.company_meetings_v1('update',(a->>'id')::uuid,draft||jsonb_build_object('scheduledAt',now()+interval '1 day'),1);
 if a->>'room'<>current_setting('jbfd.meeting_room') or a->>'status'<>'scheduled' then raise exception 'reschedule changed room';end if;
 begin perform public.company_meetings_v1('update',(a->>'id')::uuid,draft,1);raise exception 'stale version';exception when sqlstate 'PT409' then null;end;
 begin perform public.company_meetings_v1('archive',(a->>'id')::uuid,expected_version=>2);raise exception 'unclosed archive';exception when sqlstate 'PT409' then null;end;
 begin perform app_private.meeting_runtime_v1('observe','{}');raise exception 'forged provider observation';exception when insufficient_privilege then null;end;
 begin perform * from app_private.company_meetings;raise exception 'direct private table read';exception when insufficient_privilege then null;end;
 a:=public.company_meetings_v1('start',(a->>'id')::uuid,expected_version=>2,request_key=>'85000000-0000-4000-8000-000000000032');
 if a->>'pending'<>'open' or a->>'status'<>'waiting' or a->>'revision'<>'1' then raise exception 'start falsely active';end if;
 b:=public.company_meetings_v1('start',(a->>'id')::uuid,expected_version=>2,request_key=>'85000000-0000-4000-8000-000000000032');
 if a<>b then raise exception 'repeated start not idempotent';end if;
end$$;
select pg_temp.assume_user('85000000-0000-4000-8000-000000000002');
do $$begin
 if jsonb_array_length(public.company_meetings_v1()->'items')<>0 then raise exception 'tenant list leaked';end if;
 begin perform public.company_meetings_v1('end',current_setting('jbfd.meeting_id')::uuid,expected_version=>3,request_key=>gen_random_uuid());raise exception 'cross-tenant command';exception when no_data_found then null;end;
end$$;
select pg_temp.assume_user('85000000-0000-4000-8000-000000000003');
do $$begin
 if jsonb_array_length(public.company_meetings_v1()->'items')<>1 then raise exception 'authorized read denied';end if;
 begin perform public.company_meetings_v1('end',current_setting('jbfd.meeting_id')::uuid,expected_version=>3,request_key=>gen_random_uuid());raise exception 'restricted moderator';exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role jbfd_security_gateway;
do $$declare a jsonb;t jsonb;payload jsonb;begin
 payload:=jsonb_build_object('room',current_setting('jbfd.meeting_room'),'revision',1,'known',true,'closed',false,'protected',false,'participants',0);
 a:=app_private.meeting_runtime_v1('observe',payload);
 if a->>'pending' is not null or a->>'status'<>'waiting' then raise exception 'provider acknowledgement';end if;
 -- Do not inherit a previous pooled caller's claims. Valid native identity is
 -- sufficient to recognize the organizer before anyone else joins.
 perform set_config('request.jwt.claims','{}',true);perform set_config('request.jwt.claim.sub','',true);
 t:=app_private.meeting_runtime_v1('public',jsonb_build_object('room',a->>'room'),'85000000-0000-4000-8000-000000000001',md5('85000000-0000-4000-8000-000000000001isolated-security-session')::uuid);
 if t->>'ready'<>'true' or t->>'canModerate'<>'true' or t->>'organizer'<>'true' then raise exception 'organizer page is trapped before native admission';end if;
 t:=app_private.meeting_runtime_v1('public',jsonb_build_object('room',a->>'room'),'85000000-0000-4000-8000-000000000002',md5('85000000-0000-4000-8000-000000000002isolated-security-session')::uuid);
 if t->>'ready'='true' or t->>'canModerate'='true' or t->>'organizer'='true' then raise exception 'foreign owner claimed meeting';end if;
 begin perform app_private.meeting_runtime_v1('ticket',jsonb_build_object('room',a->>'room','name','Guest'));raise exception 'private guest';exception when insufficient_privilege then null;end;
 t:=app_private.meeting_runtime_v1('ticket',jsonb_build_object('room',a->>'room','name','Ignored name'),'85000000-0000-4000-8000-000000000001',md5('85000000-0000-4000-8000-000000000001isolated-security-session')::uuid);
 if t->>'moderator'<>'true' or t->>'name'<>'Owner fixture' then raise exception 'moderator claim';end if;
 perform set_config('jbfd.meeting_ticket',t->>'ticketId',true);
 if not (app_private.meeting_runtime_v1('admit',jsonb_build_object('ticketId',t->>'ticketId','room',a->>'room','phase','join')))::boolean then raise exception 'authorized admission denied';end if;
 if (app_private.meeting_runtime_v1('admit',jsonb_build_object('ticketId',t->>'ticketId','room','jf'||repeat('b',64),'phase','join')))::boolean then raise exception 'wrong-room admission';end if;
 a:=app_private.meeting_runtime_v1('observe',payload||jsonb_build_object('participants',2,'startedAt',extract(epoch from now())::bigint));
 if a->>'status'<>'active' then raise exception 'active state unobserved';end if;
 -- An empty room remains resumable; a local hangup is not global end.
 a:=app_private.meeting_runtime_v1('observe',payload);
 if a->>'status'<>'waiting' or a->>'endedAt' is not null then raise exception 'local exit ended room';end if;
end$$;
reset role;
set local role authenticated;
select pg_temp.assume_user('85000000-0000-4000-8000-000000000001');
do $$declare a jsonb;begin
 a:=public.company_meetings_v1()->'items'->0;
 a:=public.company_meetings_v1('protect',(a->>'id')::uuid,'{"access":"approval"}',(a->>'version')::bigint,gen_random_uuid());
 if a->>'revision'<>'1' then raise exception 'protection invalidated active tickets';end if;
end$$;
reset role;
set local role jbfd_security_gateway;
do $$declare a jsonb;t jsonb;begin
 a:=app_private.meeting_runtime_v1('observe',jsonb_build_object('room',current_setting('jbfd.meeting_room'),'revision',1,'known',true,'closed',false,'protected',false,'participants',1));
 if a is not null then raise exception 'stale unprotected observation acknowledged protection';end if;
 a:=app_private.meeting_runtime_v1('observe',jsonb_build_object('room',current_setting('jbfd.meeting_room'),'revision',1,'known',true,'closed',false,'protected',true,'participants',0));
 if app_private.meeting_runtime_v1('ticket',jsonb_build_object('room',a->>'room','name','Early guest')) is not null then raise exception 'guest entered before organizer';end if;
 if app_private.meeting_runtime_v1('public',jsonb_build_object('room',a->>'room'))->>'ready'='true' then raise exception 'guest page ready without organizer';end if;
 a:=app_private.meeting_runtime_v1('observe',jsonb_build_object('room',current_setting('jbfd.meeting_room'),'revision',1,'known',true,'closed',false,'protected',true,'participants',1));
 t:=app_private.meeting_runtime_v1('ticket',jsonb_build_object('room',a->>'room','name','Guest fixture'));
 if t->>'moderator'<>'false' then raise exception 'guest moderator escalation';end if;
 if (app_private.meeting_runtime_v1('admit',jsonb_build_object('ticketId',t->>'ticketId','room',a->>'room','phase','join','protected',false)))::boolean then raise exception 'unprotected guest admitted';end if;
 if not (app_private.meeting_runtime_v1('admit',jsonb_build_object('ticketId',t->>'ticketId','room',a->>'room','phase','join','protected',true)))::boolean then raise exception 'invited guest denied';end if;
end$$;
reset role;
set local role authenticated;
select pg_temp.assume_user('85000000-0000-4000-8000-000000000001');
do $$declare a jsonb;begin
 a:=public.company_meetings_v1()->'items'->0;
 a:=public.company_meetings_v1('end',(a->>'id')::uuid,expected_version=>(a->>'version')::bigint,request_key=>gen_random_uuid());
 if a->>'status'='ended' or a->>'pending'<>'end' then raise exception 'unconfirmed global end';end if;
end$$;
reset role;
set local role jbfd_security_gateway;
do $$declare a jsonb;e jsonb;c jsonb;begin
 a:=app_private.meeting_runtime_v1('observe',jsonb_build_object('room',current_setting('jbfd.meeting_room'),'revision',1,'known',true,'closed',true,'participants',0));
 if a is not null then raise exception 'stale provider command acknowledged';end if;
 if (app_private.meeting_runtime_v1('admit',jsonb_build_object('ticketId',current_setting('jbfd.meeting_ticket'),'room',current_setting('jbfd.meeting_room'),'phase','heartbeat')))::boolean then raise exception 'revoked room admission';end if;
 a:=app_private.meeting_runtime_v1('observe',jsonb_build_object('room',current_setting('jbfd.meeting_room'),'revision',2,'known',true,'closed',true,'participants',0,'endedAt',extract(epoch from now())::bigint));
 if a->>'status'<>'ended' or a->>'endedAt' is null then raise exception 'confirmed end absent';end if;
 e:=app_private.meeting_runtime_v1('events_lease',jsonb_build_object('hash',repeat('a',64)));
 c:=app_private.meeting_runtime_v1('event_consume',jsonb_build_object('hash',repeat('a',64)));
 if c->>'eventId' is distinct from e->>'id' or c?'name' or c?'email' then raise exception 'event contract/PII';end if;
 if app_private.meeting_runtime_v1('event_consume',jsonb_build_object('hash',repeat('a',64))) is not null then raise exception 'webhook replay';end if;
 perform app_private.meeting_runtime_v1('event_finish',jsonb_build_object('id',e->>'id','hash',repeat('a',64),'ok',false));
end$$;
reset role;
set local role authenticated;
select pg_temp.assume_user('85000000-0000-4000-8000-000000000001');
do $$declare a jsonb;begin
 a:=public.company_meetings_v1()->'items'->0;
 perform public.company_meetings_v1('archive',(a->>'id')::uuid,expected_version=>(a->>'version')::bigint);
 if jsonb_array_length(public.company_meetings_v1()->'items')<>0 then raise exception 'archive unavailable';end if;
 a:=public.company_meetings_v1()->'history'->0;
 if a->>'id'<>current_setting('jbfd.meeting_id') or a->>'archivedAt' is null then raise exception 'archived history lost';end if;
 a:=public.company_meetings_v1('create',document=>' {"name":"Private interview","description":"Same title new session","duration":30,"scheduledAt":null,"access":"company"}',request_key=>gen_random_uuid());
 if a->>'room'=current_setting('jbfd.meeting_room') then raise exception 'new session reused historical room';end if;
end$$;
reset role;
do $$begin
 if not exists(select 1 from app_private.meeting_events where last_error and attempts=1 and delivered_at is null and next_attempt_at>now()) then raise exception 'retry queue lost';end if;
 begin insert into app_private.company_meetings select gen_random_uuid(),company_id,name,description,room,created_by,scheduled_at,duration_minutes,access,status,started_at,ended_at,created_at,updated_at,version,revision,command,command_key,provider_checked_at,provider_error,participants,deleted_at,gen_random_uuid(),payload_hash from app_private.company_meetings limit 1;raise exception 'room collision accepted';exception when unique_violation then null;end;
end$$;
rollback;
