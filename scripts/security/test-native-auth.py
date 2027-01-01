#!/usr/bin/env python3
"""Real GoTrue/PostgREST acceptance against an explicitly isolated restore.

No public ports, production credentials, email delivery or Live resources.
Fixture credentials, JWTs, recovery links and TOTP seeds never leave memory.
"""
import argparse
import base64
import hashlib
import hmac
import ipaddress
import json
import os
from pathlib import Path
import secrets
import struct
import subprocess
import time
import urllib.error
import urllib.request
import urllib.parse
import uuid
import zlib
import tempfile
import traceback
import sys

def run(args, **kw):
    return subprocess.run(args, check=True, capture_output=True, text=True, **kw).stdout.strip()

def inspect(name):
    return json.loads(run(['docker','inspect',name]))[0]

def jwt(secret,role,claims=None):
    enc=lambda value:base64.urlsafe_b64encode(json.dumps(value,separators=(',',':')).encode()).decode().rstrip('=')
    message=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'role':role,'iss':'supabase','iat':int(time.time()),'exp':int(time.time())+3600,**(claims or {})})
    return message+'.'+base64.urlsafe_b64encode(hmac.new(secret.encode(),message.encode(),hashlib.sha256).digest()).decode().rstrip('=')

def totp_code(value):
    seed=base64.b32decode(value+'='*((8-len(value)%8)%8))
    digest=hmac.new(seed,struct.pack('>Q',int(time.time())//30),hashlib.sha1).digest();offset=digest[-1]&15
    return str((struct.unpack('>I',digest[offset:offset+4])[0]&0x7fffffff)%1000000).zfill(6)

LAST_HTTP_OPERATION=None

def main():
    parser=argparse.ArgumentParser();parser.add_argument('restore',nargs='?');parser.add_argument('--ci',action='store_true');args=parser.parse_args()
    ci_images={}
    policy=json.loads((Path(__file__).resolve().parents[2]/'shared/password-policy.json').read_text())
    characters=':'.join(policy[group].replace(':','\\:') for group in ('lower','upper','digits','symbols'))
    if args.ci:
        from native_ci_database import create_database
        args.restore,ci_images=create_database(Path(__file__).resolve().parents[2])
    if not args.restore:raise SystemExit('Disposable restore or --ci required')
    if not args.restore.startswith('jbfd-security-restore-') or inspect(args.restore)['Config']['Labels'].get('jbfd.security.disposable')!='true':
        raise SystemExit('Disposable restore required')
    if inspect(args.restore)['HostConfig']['PortBindings']:
        raise SystemExit('Restore must have no published ports')
    os.umask(0o077)
    stamp=str(int(time.time()));network='jbfd-security-http-'+stamp
    auth_name=network+'-auth';rest_name=network+'-rest';storage_name=network+'-storage';containers=[];env_files=[]
    work=Path(tempfile.mkdtemp(prefix='jbfd-native-http-')) if args.ci else Path('/opt/jbfd/security-work')
    socket='/var/run/postgresql' if args.ci else '/tmp'
    def sql(statement):
        return run(['docker','exec','-i',args.restore,'psql','-h',socket,'-XqAt','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1'],input=statement)
    def request(base,path,body=None,token=None,method=None,request_headers=None):
        global LAST_HTTP_OPERATION
        LAST_HTTP_OPERATION=urllib.parse.urlsplit(path).path
        headers={'Content-Type':'application/json'}
        headers.update(request_headers or {})
        if token:headers['Authorization']='Bearer '+token
        req=urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,headers=headers,method=method)
        try:
            with urllib.request.urlopen(req,timeout=10) as response:
                data=response.read();return response.status,json.loads(data) if data else None
        except TimeoutError:
            diagnostic=sql("select coalesce(jsonb_agg(jsonb_build_object('state',state,'wait_type',wait_event_type,'wait',wait_event)),'[]'::jsonb) from pg_stat_activity where datname='postgres' and pid<>pg_backend_pid() and state='active';")
            print(json.dumps({'isolated_active_waits':json.loads(diagnostic)}))
            raise
        except urllib.error.HTTPError as error:
            try:data=json.loads(error.read())
            except ValueError:data=None
            return error.code,data
    def start(name,source,env,options=None,command=None,image=None):
        file=work/(name+'.env');file.write_text('\n'.join(k+'='+v for k,v in env.items())+'\n');env_files.append(file)
        image=image or ci_images.get(source) or inspect(source)['Image']
        run(['docker','run','-d','--name',name,'--label','jbfd.security.disposable=true','--network',network,'--memory','256m','--cpus','0.5','--env-file',str(file),*(options or []),image,*(command or [])]);containers.append(name)
        address=inspect(name)['NetworkSettings']['Networks'][network]['IPAddress']
        return address
    def binary_request(base,path,data,token,mime='image/png'):
        req=urllib.request.Request(base+path,data=data,headers={'Content-Type':mime,'Authorization':'Bearer '+token},method='POST' if data is not None else 'GET')
        try:
            with urllib.request.urlopen(req,timeout=15) as response:return response.status,response.read()
        except urllib.error.HTTPError as error:return error.code,None
        except urllib.error.URLError:return 0,None
    try:
        run(['docker','network','create','--internal',network])
        subnet=json.loads(run(['docker','network','inspect',network]))[0]['IPAM']['Config'][0]['Subnet']
        ipaddress.ip_network(subnet)
        if 'none' in inspect(args.restore)['NetworkSettings']['Networks']:
            run(['docker','network','disconnect','none',args.restore])
        run(['docker','network','connect','--alias','security-db',network,args.restore])
        if not args.ci:run(['docker','exec','-u','postgres',args.restore,'bash','-c',"printf '\nhost all all "+subnet+" scram-sha-256\\n' >> /tmp/jbfd-restore/pg_hba.conf"])
        auth_password=secrets.token_hex(24);rest_password=secrets.token_hex(24);signing=secrets.token_hex(32)
        sql("alter role supabase_auth_admin password '"+auth_password+"';alter role authenticator password '"+rest_password+"';alter system set listen_addresses='*';")
        run(['docker','restart',args.restore])
        for _ in range(60):
            try:sql('select 1;');break
            except subprocess.CalledProcessError:time.sleep(1)
        else:raise AssertionError('Isolated database restart failed')
        auth_ip=start(auth_name,'supabase-auth',{
            'GOTRUE_API_HOST':'0.0.0.0','GOTRUE_API_PORT':'9999','API_EXTERNAL_URL':'http://example.invalid',
            'GOTRUE_SITE_URL':'http://example.invalid','GOTRUE_DB_DRIVER':'postgres',
            'GOTRUE_DB_DATABASE_URL':'postgres://supabase_auth_admin:'+auth_password+'@security-db:5432/postgres',
            'GOTRUE_JWT_SECRET':signing,'GOTRUE_JWT_EXP':'900','GOTRUE_JWT_AUD':'authenticated',
            'GOTRUE_JWT_DEFAULT_GROUP_NAME':'authenticated','GOTRUE_JWT_ADMIN_ROLES':'service_role',
            'GOTRUE_EXTERNAL_EMAIL_ENABLED':'true','GOTRUE_MAILER_AUTOCONFIRM':'true',
            'GOTRUE_SMTP_HOST':'example.invalid','GOTRUE_SMTP_PORT':'25','GOTRUE_SMTP_ADMIN_EMAIL':'no-reply@example.invalid',
            'GOTRUE_PASSWORD_MIN_LENGTH':'8','GOTRUE_PASSWORD_REQUIRED_CHARACTERS':characters,
            'GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED':'true','GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL':'10',
            'GOTRUE_SESSIONS_TIMEBOX':'720h','GOTRUE_SESSIONS_INACTIVITY_TIMEOUT':'24h',
            'GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_REAUTHENTICATION':'true',
            'GOTRUE_MFA_TOTP_ENROLL_ENABLED':'true','GOTRUE_MFA_TOTP_VERIFY_ENABLED':'true'})
        rest_ip=start(rest_name,'supabase-rest',{'PGRST_DB_URI':'postgres://authenticator:'+rest_password+'@security-db:5432/postgres',
            'PGRST_DB_SCHEMAS':'public','PGRST_DB_ANON_ROLE':'anon','PGRST_JWT_SECRET':signing,'PGRST_SERVER_PORT':'3000'})
        auth='http://'+auth_ip+':9999';rest='http://'+rest_ip+':3000'
        for _ in range(60):
            if inspect(auth_name)['State']['Status']=='exited':
                logs=subprocess.run(['docker','logs',auth_name],capture_output=True,text=True)
                diagnostic=work/(auth_name+'.diagnostic');diagnostic.write_text(logs.stdout+logs.stderr)
                raise AssertionError('Isolated Auth configuration failed; private diagnostic '+str(diagnostic))
            try:
                if request(auth,'/health')[0]==200:break
            except OSError:pass
            time.sleep(1)
        else:raise AssertionError('Isolated Auth readiness failed')
        for _ in range(30):
            try:
                if request(rest,'/rpc/registration_requirements',{},jwt(signing,'anon'))[0]==200:break
            except OSError:pass
            time.sleep(1)
        else:
            logs=subprocess.run(['docker','logs',rest_name],capture_output=True,text=True)
            diagnostic=work/(rest_name+'.diagnostic');diagnostic.write_text(logs.stdout+logs.stderr)
            raise AssertionError('Isolated REST readiness failed; private diagnostic '+str(diagnostic))
        admin=jwt(signing,'service_role');password='Fixture9!'+secrets.token_hex(12)
        def create(email,company=None):
            data={'email':email,'password':password,'email_confirm':True}
            if company:
                status,requirements=request(rest,'/rpc/registration_requirements',{},jwt(signing,'anon'));assert status==200,'Registration requirements HTTP '+str(status)+' code '+str(requirements.get('code') if isinstance(requirements,dict) else None)
                status,nonce=request(rest,'/rpc/create_company_signup_intent',{'email':email,'company_name':company,'responsible_name':'Security fixture','cnpj':'11222333000181','phone':'11999999999','accepted_terms':True,'terms_revision':requirements['termsRevision']},jwt(signing,'anon'))
                assert status==200,'Native signup intent creation failed'
                data['user_metadata']={'account_type':'company_admin','company_signup_nonce':nonce,'company_name':'Untrusted override','role':'platform_admin','plan_id':'paid'}
            status,user=request(auth,'/admin/users',data,admin)
            if status not in (200,201):raise AssertionError('Native fixture creation failed')
            return user['id']
        suffix=stamp+'@example.invalid';email='security-a-'+suffix;other='security-b-'+suffix
        # Test policy: public signup returns a real session without SMTP. The
        # provider network is internal and the SMTP hostname cannot deliver mail.
        signup_email='signup-'+suffix
        status,requirements=request(rest,'/rpc/registration_requirements',{},jwt(signing,'anon'));assert status==200
        status,nonce=request(rest,'/rpc/create_company_signup_intent',{'email':signup_email,'company_name':'Immediate signup fixture','responsible_name':'Signup fixture','cnpj':'11222333000181','phone':'11999999999','accepted_terms':True,'terms_revision':requirements['termsRevision']},jwt(signing,'anon'));assert status==200
        signup_body={'email':signup_email,'password':password,'data':{'account_type':'company_admin','company_signup_nonce':nonce}}
        status,immediate=request(auth,'/signup',signup_body)
        assert status==200 and immediate.get('access_token') and immediate.get('refresh_token'),'Public signup did not authenticate immediately'
        assert immediate['user']['email_confirmed_at'],'Test auto-confirm state missing'
        assert request(rest,'/rpc/session_context_v1',{},immediate['access_token'])[1]['company_id'],'Signup session cannot open company context'
        assert request(auth,'/signup',signup_body)[0] in (400,422),'Duplicate signup unexpectedly succeeded'
        assert request(auth,'/token?grant_type=password',{'email':signup_email,'password':password})[0]==200,'Subsequent login failed'
        assert request(auth,'/token?grant_type=password',{'email':signup_email,'password':'Incorrect9!'})[0] in (400,422),'Incorrect password accepted'
        first=create(email,'Native fixture A');second=create(other,'Native fixture B')
        # Direct login email change: no SMTP call, same account/password,
        # immediate member projection, and all old sessions revoked.
        old_address='email-before-'+suffix;new_address='email-after-'+suffix
        changed_user=create(old_address,'Email change fixture')
        status,change_session=request(auth,'/token?grant_type=password',{'email':old_address,'password':password})
        assert status==200
        change_token=change_session['access_token']
        change_body={'new_email':new_address,'current_password':password}
        assert request(rest,'/rpc/change_my_login_email',change_body,jwt(signing,'anon'))[0] in (401,403),'Anonymous email change allowed'
        rejected_status,rejected=request(rest,'/rpc/change_my_login_email',{**change_body,'current_password':'Wrong9!'},change_token)
        denial=rejected.get('message','') if isinstance(rejected,dict) and rejected.get('code')=='42501' else ''
        assert rejected_status==401,'Incorrect-password response HTTP '+str(rejected_status)+' code '+str(rejected.get('code') if isinstance(rejected,dict) else None)+' denial '+denial
        assert request(rest,'/rpc/change_my_login_email',{**change_body,'new_email':other},change_token)[0]==409,'Duplicate login email allowed'
        assert request(rest,'/rpc/change_my_login_email',{**change_body,'new_email':'invalid'},change_token)[0]==400,'Invalid email allowed'
        assert sql("select email from auth.users where id='"+changed_user+"';")==old_address,'Rejected email change mutated identity'
        status,changed=request(rest,'/rpc/change_my_login_email',change_body,change_token)
        denial=changed.get('message','') if isinstance(changed,dict) and changed.get('code')=='42501' else ''
        assert status==200 and changed.get('email')==new_address,'Direct email change HTTP '+str(status)+' code '+str(changed.get('code') if isinstance(changed,dict) else None)+' denial '+denial
        assert request(auth,'/token?grant_type=password',{'email':old_address,'password':password})[0] in (400,422),'Old email still authorizes login'
        status,new_session=request(auth,'/token?grant_type=password',{'email':new_address,'password':password})
        assert status==200 and new_session['user']['id']==changed_user,'New email did not retain login and account'
        assert request(rest,'/rpc/session_context_v1',{},change_token)[1] is None,'Old session retained company access'
        assert request(auth,'/token?grant_type=refresh_token',{'refresh_token':change_session['refresh_token']})[0] in (400,401),'Old session can refresh'
        assert sql("select email from public.company_members where user_id='"+changed_user+"';")==new_address,'Member email was not synchronized'
        assert sql("select email from auth.identities where user_id='"+changed_user+"' and provider='email';")==new_address,'Provider identity email was not synchronized'
        status,session=request(auth,'/token?grant_type=password',{'email':email,'password':password})
        assert status==200,'Native password sign-in failed'
        token=session['access_token'];status,context=request(rest,'/rpc/session_context_v1',{},token)
        assert status==200 and context['company_id'],'Signed JWT session contract failed'
        assert context['companies']['name']=='Native fixture A' and context['role']=='owner','Metadata overrode validated signup intent'
        assert request(rest,'/rpc/is_platform_admin',{},token)==(200,False),'Signup metadata granted platform role'
        assert sql("select raw_user_meta_data ? 'company_signup_nonce' from auth.users where id='"+first+"';")=='f','Raw signup capability persisted'
        assert request(rest,'/company_members?select=*',token=token)[0] in (401,403),'Direct roster SELECT exposed'
        assert request(rest,'/rpc/write_company_branding',{'operation':'save','expected_version':0,'configuration':{}},token)[0]==409,'Old draft editor unexpectedly published'
        # Actual PostgREST must return business conflicts, never retry SQLSTATE 40001.
        meeting_key=str(uuid.uuid4())
        meeting_draft={'name':'Native meeting fixture','description':'Isolated acceptance','scheduledAt':None,'duration':30,'access':'company'}
        meeting_create={'operation':'create','request_key':meeting_key,'document':meeting_draft}
        status,meeting=request(rest,'/rpc/company_meetings_v1',meeting_create,token)
        assert status==200 and meeting['revision']==0,'Meeting creation via real REST failed'
        assert request(rest,'/rpc/company_meetings_v1',meeting_create,token)[1]['id']==meeting['id'],'Meeting creation replay duplicated the record'
        started=time.monotonic()
        assert request(rest,'/rpc/company_meetings_v1',{**meeting_create,'document':{**meeting_draft,'name':'Conflicting content'}},token)[0]==409,'Meeting idempotency conflict was not returned'
        assert request(rest,'/rpc/company_meetings_v1',{'operation':'update','record_id':meeting['id'],'document':meeting_draft,'expected_version':0},token)[0]==409,'Meeting version conflict was not returned'
        assert time.monotonic()-started<5,'Meeting conflicts retried or stalled in real PostgREST'
        # Real Auth + PostgREST candidate identities. No SMTP or real recipients.
        anonymous=jwt(signing,'anon')
        status,address=request(rest,'/rpc/read_company_portal',{},token)
        assert status==200
        status,requirements=request(rest,'/rpc/registration_requirements',{},anonymous);assert status==200
        candidate_email='candidate-'+suffix
        status,candidate_nonce=request(rest,'/rpc/create_candidate_signup_intent',{'email':candidate_email,'full_name':'Candidate fixture','requested_slug':address['slug'],'terms_revision':requirements['termsRevision'],'accepted_terms':True},anonymous)
        assert status==200,'Candidate intent creation failed'
        assert request(auth,'/admin/users',{'email':'missing-intent-'+suffix,'password':password,'email_confirm':True,'user_metadata':{'account_type':'candidate'}},admin)[0] not in (200,201),'Candidate bypassed intent'
        status,candidate_user=request(auth,'/admin/users',{'email':candidate_email,'password':password,'email_confirm':True,'user_metadata':{'account_type':'candidate','candidate_signup_nonce':candidate_nonce,'role':'platform_admin','company_id':context['company_id']}},admin)
        assert status in (200,201),'Native candidate creation failed'
        candidate_id=candidate_user['id']
        assert sql("select count(*) from public.company_members where user_id='"+candidate_id+"';")=='0','Candidate became company member'
        assert sql("select raw_user_meta_data ? 'candidate_signup_nonce' or raw_user_meta_data ? 'role' from auth.users where id='"+candidate_id+"';")=='f','Candidate retained injected metadata'
        assert request(auth,'/admin/users',{'email':candidate_email,'password':password,'email_confirm':True,'user_metadata':{'account_type':'candidate','candidate_signup_nonce':candidate_nonce}},admin)[0] not in (200,201),'Candidate intent replayed'
        status,candidate_session=request(auth,'/token?grant_type=password',{'email':candidate_email,'password':password});assert status==200
        candidate_token=candidate_session['access_token']
        status,candidate_profile=request(rest,'/rpc/candidate_context',{},candidate_token)
        assert status==200 and candidate_profile['fullName']=='Candidate fixture','Candidate profile missing'
        assert request(rest,'/rpc/read_company_branding',{},candidate_token)[0] in (401,403),'Candidate read company branding'
        assert request(rest,'/rpc/platform_read',{'section':'overview'},candidate_token)[0] in (401,403),'Candidate read backoffice'
        assert request(rest,'/candidate_accounts?select=*',token=candidate_token)[0] in (401,403),'Candidate table SELECT bypass'
        assert request(rest,'/rpc/candidate_account',{'operation':'profile','expected_version':0,'full_name':'Updated Candidate'},candidate_token)[0]==200,'Candidate profile update failed'
        assert request(rest,'/rpc/candidate_account',{'operation':'profile','expected_version':0,'full_name':'Stale update'},candidate_token)[0]==409,'Candidate concurrent update overwritten'
        assert request(rest,'/rpc/candidate_account',{},token)[0]==403,'Company acquired candidate identity'
        # One own alert and one different recipient, in the isolated database only.
        campaign=sql("insert into public.platform_communications(title,message,audience,channel,state,created_by,dispatched_at) values('Fixture','Private candidate message','candidates','inapp','dispatched','"+first+"',now()) returning id;").splitlines()[0]
        sql("insert into public.platform_communication_deliveries(communication_id,user_id,email_state) values('"+campaign+"','"+candidate_id+"','none'),('"+campaign+"','"+first+"','none');")
        status,inbox=request(rest,'/rpc/candidate_account',{},candidate_token)
        assert status==200 and len(inbox['items'])==1 and inbox['unread']==1,'Candidate alert isolation/count failed'
        assert request(rest,'/rpc/candidate_account',{'page_number':2},candidate_token)[1]['unread']==1,'Unread count depends on current page'
        delivery=inbox['items'][0]['id']
        assert request(rest,'/rpc/candidate_account',{'operation':'read-alert','delivery_id':delivery},candidate_token)[1]['items'][0]['read_at'],'Candidate read marker failed'
        assert request(rest,'/rpc/candidate_account',{},candidate_token)[1]['unread']==0,'Read marker did not update unread count'
        foreign=sql("select id from public.platform_communication_deliveries where communication_id='"+campaign+"' and user_id='"+first+"';")
        request(rest,'/rpc/candidate_account',{'operation':'read-alert','delivery_id':foreign},candidate_token)
        assert sql("select read_at is null from public.platform_communication_deliveries where id='"+foreign+"';")=='t','Candidate changed another user alert'
        sql("update public.candidate_accounts set status='inactive' where user_id='"+candidate_id+"';")
        assert request(rest,'/rpc/candidate_context',{},candidate_token)==(200,None),'Inactive candidate retained identity'
        assert request(rest,'/rpc/candidate_account',{},candidate_token)[0]==403,'Inactive candidate retained account'
        sql("update public.candidate_accounts set status='active' where user_id='"+candidate_id+"';")
        assert request(auth,'/logout?scope=global',{},candidate_token)[0] in (200,204),'Candidate logout failed'
        assert request(rest,'/rpc/candidate_context',{},candidate_token)[0]==403,'Revoked candidate JWT accepted'
        # Candidate parity: isolated provider proves immediate login change, not merely UI copy.
        status,candidate_session=request(auth,'/token?grant_type=password',{'email':candidate_email,'password':password});assert status==200
        before_candidate_email=candidate_email;candidate_email='candidate-updated-'+suffix
        candidate_token=candidate_session['access_token']
        assert request(rest,'/rpc/change_my_login_email',{'new_email':candidate_email,'current_password':'Wrong9!'},candidate_token)[0]==401,'Candidate wrong password accepted'
        assert request(rest,'/rpc/change_my_login_email',{'new_email':candidate_email,'current_password':password},candidate_token)[0]==200,'Candidate email not changed'
        assert request(auth,'/token?grant_type=password',{'email':before_candidate_email,'password':password})[0] in (400,422),'Old candidate email accepted'
        status,candidate_session=request(auth,'/token?grant_type=password',{'email':candidate_email,'password':password});assert status==200 and candidate_session['user']['id']==candidate_id
        assert request(rest,'/rpc/my_notifications_v2',{},candidate_session['access_token'])[1]['hasNext'] is False,'Candidate inbox has phantom continuation'
        assert request(auth,'/signup',{'email':'weak-'+suffix,'password':'abc'})[0] in (400,422),'Weak password not rejected by Auth'
        for index,symbol in enumerate(policy['symbols']):
            assert request(auth,'/admin/users',{'email':'symbol-'+str(index)+'-'+suffix,'password':'Abcdef9'+symbol,'email_confirm':True},admin)[0] in (200,201),'Approved password symbol rejected by Auth'
        status,link=request(auth,'/admin/generate_link',{'type':'recovery','email':email},admin)
        assert status==200,'Recovery link generation failed'
        status,recovery=request(auth,'/verify',{'type':'recovery','token_hash':link['hashed_token']})
        assert status==200,'Recovery verification failed'
        assert request(auth,'/verify',{'type':'recovery','token_hash':link['hashed_token']})[0] in (400,403),'Recovery link reused'
        recovery_token=recovery['access_token']
        status,nonce=request(rest,'/rpc/begin_password_recovery',{'purpose':'recovery'},recovery_token)
        assert status==200 and isinstance(nonce,str),'Recovery AMR not accepted'
        assert request(rest,'/rpc/consume_password_recovery',{'nonce':nonce},token)==(200,False),'Recovery accepted a different session'
        assert request(rest,'/rpc/consume_password_recovery',{'nonce':nonce},recovery_token)==(200,True),'Recovery capability failed'
        assert request(rest,'/rpc/consume_password_recovery',{'nonce':nonce},recovery_token)==(200,False),'Recovery capability reused'
        assert request(rest,'/rpc/revoke_current_session',{},token)[0] in (200,204),'Revocation failed'
        assert request(rest,'/rpc/session_context_v1',{},token)==(200,None),'Old signed JWT survived revocation'
        # Auth may still refresh a JWT when its logout call failed; the durable
        # application revocation must continue denying the same session ID.
        status,refreshed=request(auth,'/token?grant_type=refresh_token',{'refresh_token':session['refresh_token']})
        if status==200:
            assert request(rest,'/rpc/session_context_v1',{},refreshed['access_token'])==(200,None),'Refresh bypassed durable revocation'
        platform_email='security-platform-'+suffix;platform=create(platform_email)
        sql("insert into public.platform_admins(user_id,email,role) values('"+platform+"','"+platform_email+"','platform_admin');")
        status,platform_session=request(auth,'/token?grant_type=password',{'email':platform_email,'password':password})
        assert status==200,'Native platform sign-in failed'
        platform_token=platform_session['access_token']
        sql('update app_private.security_settings set admin_mfa_enforced=true where singleton;')
        assert request(rest,'/rpc/platform_read',{'section':'overview'},platform_token)[0]==403,'Native AAL1 bypassed MFA'
        status,factor=request(auth,'/factors',{'factor_type':'totp','issuer':'JobForged Test','friendly_name':'Isolated fixture'},platform_token)
        assert status==200,'Native TOTP enrollment failed'
        enrollment=urllib.parse.urlparse(factor['totp']['uri']);parameters=urllib.parse.parse_qs(enrollment.query)
        assert enrollment.scheme=='otpauth' and enrollment.netloc=='totp','Authenticator URI is not TOTP'
        assert parameters.get('issuer')==['JobForged Test'],'Authenticator issuer differs from the UI'
        assert parameters.get('secret')==[factor['totp']['secret']],'Manual key differs from the provisioning URI'
        assert parameters.get('algorithm',['SHA1'])==['SHA1'] and parameters.get('digits',['6'])==['6'] and parameters.get('period',['30'])==['30'],'Google Authenticator TOTP parameters differ'
        assert factor['totp']['qr_code'],'Enrollment QR is missing'
        status,challenge=request(auth,'/factors/'+factor['id']+'/challenge',{},platform_token)
        assert status==200,'Native TOTP challenge failed'
        code=totp_code(parameters['secret'][0])
        status,verified=request(auth,'/factors/'+factor['id']+'/verify',{'challenge_id':challenge['id'],'code':code},platform_token)
        assert status==200,'Native TOTP verification failed'
        assert request(rest,'/rpc/platform_read',{'section':'overview'},verified['access_token'])[0]==200,'Native fresh MFA denied'
        sql("update auth.mfa_amr_claims set created_at=now()-interval '1 hour',updated_at=now()-interval '1 hour' where session_id in(select id from auth.sessions where user_id='"+platform+"') and authentication_method='totp';")
        assert request(rest,'/rpc/platform_read',{'section':'overview'},verified['access_token'])[0]==403,'Native old MFA accepted'
        status,password_only=request(auth,'/token?grant_type=password',{'email':platform_email,'password':password});assert status==200
        assert request(auth,'/factors',{'factor_type':'totp','friendly_name':'Password only attempt'},password_only['access_token'])[0] in (401,403),'Password-only session enrolled an additional MFA factor'
        # Break-glass recovery uses the native admin endpoint, keeping application
        # MFA enforcement enabled and preserving the user's administrative role.
        assert request(auth,'/admin/users/'+platform+'/factors/'+factor['id'],token=admin,method='DELETE')[0] in (200,204),'Native administrative factor recovery failed'
        assert request(rest,'/rpc/platform_read',{'section':'overview'},verified['access_token'])[0]==403,'Removed factor retained business access'
        status,recovery_admin=request(auth,'/token?grant_type=password',{'email':platform_email,'password':password});assert status==200
        assert request(rest,'/rpc/platform_read',{'section':'overview'},recovery_admin['access_token'])[0]==403,'Factor recovery disabled MFA enforcement'
        status,new_factor=request(auth,'/factors',{'factor_type':'totp','friendly_name':'Recovered fixture'},recovery_admin['access_token']);assert status==200,'Recovered administrator cannot enroll'
        status,new_challenge=request(auth,'/factors/'+new_factor['id']+'/challenge',{},recovery_admin['access_token']);assert status==200
        status,recovered=request(auth,'/factors/'+new_factor['id']+'/verify',{'challenge_id':new_challenge['id'],'code':totp_code(new_factor['totp']['secret'])},recovery_admin['access_token']);assert status==200
        assert request(rest,'/rpc/platform_read',{'section':'overview'},recovered['access_token'])[0]==200,'Recovered administrator denied after new factor'
        sql('update app_private.security_settings set admin_mfa_enforced=false where singleton;')
        storage_password=secrets.token_hex(24)
        sql("alter role supabase_storage_admin password '"+storage_password+"';")
        storage_ip=start(storage_name,'supabase-storage',{
            'ANON_KEY':jwt(signing,'anon'),'SERVICE_KEY':admin,'AUTH_JWT_SECRET':signing,
            'DATABASE_URL':'postgres://supabase_storage_admin:'+storage_password+'@security-db:5432/postgres',
            'POSTGREST_URL':'http://'+rest_name+':3000','FILE_SIZE_LIMIT':'5242880','STORAGE_BACKEND':'file',
            'FILE_STORAGE_BACKEND_PATH':'/var/lib/storage','TENANT_ID':'stub','REGION':'stub','GLOBAL_S3_BUCKET':'stub',
            'ENABLE_IMAGE_TRANSFORMATION':'false','REQUEST_ALLOW_X_FORWARDED_PATH':'true',
            'S3_PROTOCOL_ACCESS_KEY_ID':'isolated-test','S3_PROTOCOL_ACCESS_KEY_SECRET':secrets.token_hex(24)})
        storage='http://'+storage_ip+':5000'
        for _ in range(60):
            if inspect(storage_name)['State']['Status']=='exited':raise AssertionError('Isolated Storage configuration failed')
            try:
                if request(storage,'/status')[0]==200:break
            except OSError:pass
            time.sleep(1)
        else:raise AssertionError('Isolated Storage readiness failed')
        status,new_session=request(auth,'/token?grant_type=password',{'email':email,'password':password});assert status==200
        own_token=new_session['access_token'];status,own_context=request(rest,'/rpc/session_context_v1',{},own_token);assert status==200
        status,other_session=request(auth,'/token?grant_type=password',{'email':other,'password':password});assert status==200
        asset=str(uuid.uuid4());path='/object/company-branding/'+own_context['company_id']+'/'+asset+'.png'
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':asset},own_token)[0]==200,'Native upload reservation failed'
        abandoned=str(uuid.uuid4())
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':abandoned},own_token)[0]==200
        assert request(rest,'/rpc/release_company_image',{'asset_id':abandoned},other_session['access_token'])[0] in (200,204)
        # A foreign company cannot release the owner's reservation.
        assert sql("select (expires_at>now())::text from app_private.company_upload_reservations where asset_id='"+abandoned+"';").strip()=='true'
        assert request(rest,'/rpc/release_company_image',{'asset_id':abandoned},own_token)[0] in (200,204)
        assert sql("select (expires_at<=now())::text from app_private.company_upload_reservations where asset_id='"+abandoned+"';").strip()=='true'
        assert sql("select count(*) from app_private.company_upload_reservations where asset_id='"+abandoned+"';").strip()=='1','Release deleted the rate-limit receipt'
        def chunk(kind,data):return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
        png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',1,1,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b'\0\0\x80\x80\xff'))+chunk(b'IEND',b'')
        assert binary_request(storage,path,png,own_token)[0]==200,'Native reserved upload failed'
        assert binary_request(storage,path,None,own_token)==(200,png),'Native own asset read failed'
        assert binary_request(storage,path,None,other_session['access_token'])[0] in (400,403,404),'Native cross-tenant asset exposed'
        unreserved='/object/company-branding/'+own_context['company_id']+'/'+str(uuid.uuid4())+'.png'
        assert binary_request(storage,unreserved,png,own_token)[0] in (400,403),'Native unreserved upload accepted'
        assert request(rest,'/rpc/register_company_brand_asset',{'asset_id':asset,'file_name':'fixture.png','file_size':len(png),'file_sha256':hashlib.sha256(png).hexdigest()},own_token)[0]==200,'Native asset registration failed'
        # Real Auth + Storage + RPC resume lifecycle. Only synthetic candidates in this engine.
        status,resume_session=request(auth,'/token?grant_type=password',{'email':candidate_email,'password':password});assert status==200
        resume_token=resume_session['access_token'];resume_id=str(uuid.uuid4());resume_path='/object/candidate-resumes/'+candidate_id+'/'+resume_id+'.pdf'
        pdf=b'%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n'
        assert request(rest,'/rpc/candidate_resume',{'operation':'reserve','asset_id':resume_id},resume_token)[0]==200,'Candidate resume reservation failed'
        assert binary_request(storage,resume_path,pdf,resume_token,'application/pdf')[0]==200,'Candidate private PDF upload failed'
        assert request(rest,'/rpc/candidate_resume',{'operation':'commit','asset_id':resume_id,'file_name':'fixture.pdf','file_size':len(pdf),'file_sha256':hashlib.sha256(pdf).hexdigest(),'expected_version':1},resume_token)[0]==200,'Candidate resume commit failed'
        assert binary_request(storage,resume_path,None,resume_token)==(200,pdf),'Candidate resume download failed'
        assert binary_request(storage,resume_path,None,own_token)[0] in (400,403,404),'Employer read candidate PDF'
        assert binary_request(storage,resume_path,None,jwt(signing,'anon'))[0] in (400,403,404),'Anonymous candidate PDF disclosure'
        assert request(rest,'/rpc/candidate_resume',{'operation':'commit','asset_id':resume_id,'file_name':'fixture.pdf','file_size':len(pdf),'file_sha256':hashlib.sha256(pdf).hexdigest(),'expected_version':1},resume_token)[0]==409,'Resume concurrent version bypass'
        # Only this disposable provider fixture opts in to anonymous published-image reads.
        anonymous=jwt(signing,'anon')
        assert binary_request(storage,path,None,anonymous)[0] in (400,403,404),'Draft image exposed anonymously'
        portal_fixture={'assets':{'logoMain':{'id':asset,'url':'/api/company/branding/assets/'+asset}},'banners':[],'portal':{'headline':'Native published fixture'},'backgrounds':{},'theme':{},'palette':{},'typography':{},'structure':{},'displayName':'Native fixture','shortName':'Native','slogan':''}
        fixture_json=json.dumps(portal_fixture).replace("'","''")
        sql("insert into public.company_branding(company_id,published) values('"+own_context['company_id']+"','"+fixture_json+"'::jsonb) on conflict(company_id) do update set published=excluded.published;")
        sql("update public.company_portals set is_public=true where company_id='"+own_context['company_id']+"';")
        assert binary_request(storage,path,None,anonymous)==(200,png),'Native public projection image read failed'
        sql("update public.company_portals set is_public=false where company_id='"+own_context['company_id']+"';")
        assert binary_request(storage,path,None,anonymous)[0] in (400,403,404),'Native unpublication did not revoke image access'
        html_asset=str(uuid.uuid4());html_path='/object/company-branding/'+own_context['company_id']+'/'+html_asset+'.png'
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':html_asset},own_token)[0]==200
        assert binary_request(storage,html_path,b'<html>invalid</html>',own_token,'text/html')[0] in (400,403,415),'Native executable type accepted'
        large_asset=str(uuid.uuid4());large_path='/object/company-branding/'+own_context['company_id']+'/'+large_asset+'.png'
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':large_asset},own_token)[0]==200
        assert binary_request(storage,large_path,png+b'\0'*5242880,own_token)[0] in (0,400,413),'Native file size limit bypassed'
        assert request(storage,'/status')[0]==200,'Storage unavailable after large request'
        assert sql("select count(*) from storage.objects where bucket_id='company-branding' and name='"+own_context['company_id']+'/'+large_asset+".png';")=='0','Oversized object persisted'
        status,other_context=request(rest,'/rpc/session_context_v1',{},other_session['access_token']);assert status==200
        orphan=str(uuid.uuid4());orphan_name=other_context['company_id']+'/'+orphan+'.png';job=str(uuid.uuid4());copy=job+'/image.png'
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':orphan},other_session['access_token'])[0]==200
        assert binary_request(storage,'/object/company-branding/'+orphan_name,png,other_session['access_token'])[0]==200
        sql("update storage.objects set created_at=now()-interval '2 days' where bucket_id='company-branding' and name='"+orphan_name+"';update app_private.company_upload_reservations set expires_at=now()-interval '1 day' where asset_id='"+orphan+"';")
        assert sql("select app_private.orphan_eligible('"+orphan_name+"');")=='t','Abandoned upload not eligible'
        sql("update storage.objects set created_at=now()-interval '2 days' where bucket_id='company-branding' and name='"+own_context['company_id']+'/'+asset+".png';")
        assert sql("select app_private.orphan_eligible('"+own_context['company_id']+'/'+asset+".png');")=='f','Registered asset eligible for collection'
        sql("insert into app_private.orphan_quarantine(id,company_id,object_name) values('"+job+"','"+other_context['company_id']+"','"+orphan_name+"');")
        maintenance=jwt(signing,'authenticated',{'sub':'00000000-0000-4000-8000-000000000084','aud':'authenticated','maintenance':'orphan-cleanup','job':job,'exp':int(time.time())+120})
        assert request(rest,'/rpc/session_context_v1',{},maintenance)==(200,None),'Maintenance capability gained business identity'
        assert binary_request(storage,'/object/company-branding/'+orphan_name,None,maintenance)==(200,png)
        assert binary_request(storage,path,None,maintenance)[0] in (400,403,404),'Maintenance read registered asset'
        assert binary_request(storage,'/object/security-quarantine/'+copy,png,maintenance)[0]==200,'Private quarantine insert failed'
        assert binary_request(storage,'/object/security-quarantine/'+copy,None,maintenance)==(200,png),'Quarantine readback failed'
        assert binary_request(storage,'/object/security-quarantine/'+copy,None,other_session['access_token'])[0] in (400,403,404),'Ordinary user read quarantine'
        request(storage,'/object/company-branding',{'prefixes':[orphan_name]},maintenance,method='DELETE')
        assert sql("select exists(select 1 from storage.objects where bucket_id='company-branding' and name='"+orphan_name+"');")=='t','Unverified source deleted'
        sql("update app_private.orphan_quarantine set verified_at=now(),sha256='"+hashlib.sha256(png).hexdigest()+"',bytes="+str(len(png))+" where id='"+job+"';")
        assert request(storage,'/object/company-branding',{'prefixes':[orphan_name]},maintenance,method='DELETE')[0]==200,'Verified source delete failed'
        assert sql("select exists(select 1 from storage.objects where bucket_id='company-branding' and name='"+orphan_name+"');")=='f','Verified source retained'
        sql("update app_private.orphan_quarantine set source_removed_at=now() where id='"+job+"';")
        request(storage,'/object/security-quarantine',{'prefixes':[copy]},maintenance,method='DELETE')
        assert binary_request(storage,'/object/security-quarantine/'+copy,None,maintenance)==(200,png),'Quarantine purged before retention and offsite approval'
        sql("update app_private.orphan_quarantine set verified_at=now()-interval '8 days' where id='"+job+"';")
        request(storage,'/object/security-quarantine',{'prefixes':[copy]},maintenance,method='DELETE')
        assert binary_request(storage,'/object/security-quarantine/'+copy,None,maintenance)==(200,png),'Quarantine purged without offsite approval'
        sql("update app_private.orphan_quarantine set purge_approved_at=now() where id='"+job+"';")
        assert request(storage,'/object/security-quarantine',{'prefixes':[copy]},maintenance,method='DELETE')[0]==200
        assert binary_request(storage,'/object/security-quarantine/'+copy,None,maintenance)[0] in (400,403,404),'Approved quarantine purge failed'
        worker_asset=str(uuid.uuid4());worker_name=other_context['company_id']+'/'+worker_asset+'.png'
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':worker_asset},other_session['access_token'])[0]==200
        assert binary_request(storage,'/object/company-branding/'+worker_name,png,other_session['access_token'])[0]==200
        sql("update storage.objects set created_at=now()-interval '2 days' where bucket_id='company-branding' and name='"+worker_name+"';update app_private.company_upload_reservations set expires_at=now()-interval '1 day' where asset_id='"+worker_asset+"';")
        result=json.loads(run([sys.executable,str(Path(__file__).with_name('quarantine-test-orphans.py')),'--isolated-database',args.restore,'--isolated-storage',storage_name]))
        assert result['quarantined']==1 and result['purged_after_offsite_receipt']==0,'Real orphan worker failed or purged without receipt'
        for number in range(10):
            assert request(rest,'/rpc/create_company_invitation',{'target_company_id':other_context['company_id'],'invite_email':'budget-'+str(number)+'-'+suffix,'invite_role':'admin'},other_session['access_token'])[0]==200,'Invitation budget rejected valid fixture'
        assert request(rest,'/rpc/create_company_invitation',{'target_company_id':other_context['company_id'],'invite_email':'budget-over-'+suffix,'invite_role':'admin'},other_session['access_token'])[0]==429,'Direct invitation RPC bypassed company budget'
        second_owner_email='security-second-owner-'+suffix;second_owner=create(second_owner_email)
        sql("insert into public.company_members(company_id,user_id,email,full_name,role,status) values('"+own_context['company_id']+"','"+second_owner+"','"+second_owner_email+"','Isolated second owner','owner','active');")
        sql("update public.company_members set status='inactive' where user_id='"+first+"';")
        assert request(rest,'/rpc/session_context_v1',{},own_token)==(200,None),'Inactive membership accepted'
        assert binary_request(storage,path,None,own_token)[0] in (400,403,404),'Inactive membership read Storage'
        sql("update public.company_members set status='active' where user_id='"+first+"';update public.companies set operational_status='suspended' where id='"+own_context['company_id']+"';")
        assert request(rest,'/rpc/company_read_v1',{},own_token)[0]==403,'Suspended company accepted'
        sql("update public.companies set operational_status='active' where id='"+own_context['company_id']+"';")
        assert request(auth,'/logout?scope=global',{},own_token)[0] in (200,204),'Native logout failed'
        assert request(rest,'/rpc/session_context_v1',{},own_token)==(200,None),'Native logout retained business access'
        routes=[];clusters=[]
        for prefix,name,port in [('/auth/v1/',auth_name,9999),('/rest/v1/',rest_name,3000),('/storage/v1/',storage_name,5000)]:
            routes.append({'match':{'prefix':prefix},'route':{'cluster':name,'prefix_rewrite':'/','timeout':'30s'}})
            clusters.append({'name':name,'connect_timeout':'2s','type':'STRICT_DNS','load_assignment':{'cluster_name':name,'endpoints':[{'lb_endpoints':[{'endpoint':{'address':{'socket_address':{'address':name,'port_value':port}}}}]}]}})
        envoy_config={'static_resources':{'listeners':[{'name':'api','address':{'socket_address':{'address':'0.0.0.0','port_value':8000}},'filter_chains':[{'filters':[{'name':'envoy.filters.network.http_connection_manager','typed_config':{'@type':'type.googleapis.com/envoy.extensions.filters.network.http_connection_manager.v3.HttpConnectionManager','stat_prefix':'isolated','route_config':{'name':'api','virtual_hosts':[{'name':'api','domains':['*'],'routes':routes}]},'http_filters':[{'name':'envoy.filters.http.router','typed_config':{'@type':'type.googleapis.com/envoy.extensions.filters.http.router.v3.Router'}}]}}]}]}],'clusters':clusters}}
        config_file=work/(network+'-envoy.json');config_file.write_text(json.dumps(envoy_config));config_file.chmod(0o644);env_files.append(config_file)
        start(network+'-envoy','supabase-envoy',{},options=['--network-alias','supabase-envoy','-v',str(config_file)+':/etc/envoy/envoy.yaml:ro'],command=['-c','/etc/envoy/envoy.yaml'])
        gateway_password=secrets.token_hex(24);sql("alter role jbfd_security_gateway password '"+gateway_password+"';")
        stub_code="""import http from 'node:http';import * as zlib from 'node:zlib';http.createServer(async(req,res)=>{
          if(req.url==='/api/echo'){
            const text=JSON.stringify({host:req.headers.host,forwardedHost:req.headers['x-forwarded-host'],protocol:req.headers['x-forwarded-proto'],encoding:req.headers['accept-encoding']});
            res.setHeader('Content-Type','application/json');
            if(req.headers['accept-encoding']?.includes('zstd')){res.setHeader('Content-Encoding','zstd');res.end(zlib.zstdCompressSync(text));}
            else res.end(text);return;
          }
          const chunks=[];for await(const c of req)chunks.push(c);
          const coordinating=req.url==='/api/session-coordination-fixture';
          const recovering=req.url==='/api/recovery-boundary-fixture';
          const path=coordinating?'/internal/browser-session':recovering?'/auth/v1/jbfd-password-recovery':'/auth/v1/token?grant_type=password';
          const headers={'Content-Type':'application/json'};
          if(recovering||coordinating) headers.Authorization=req.headers.authorization||'';
          const upstream=await fetch('http://security-gateway:8080'+path,{method:recovering?'PUT':'POST',headers,body:Buffer.concat(chunks)});
          res.writeHead(upstream.status,{'Content-Type':'application/json'});res.end(await upstream.text());
        }).listen(3000,'0.0.0.0');"""
        start(network+'-bff',None,{},options=['--network-alias','jbfd-test-app-1','--entrypoint','node'],command=['--input-type=module','-e',stub_code],image='jbfd-security-gateway:isolated-acceptance')
        gateway_env={'APP_ENV':'test','DATABASE_URL':'postgres://jbfd_security_gateway:'+gateway_password+'@security-db:5432/postgres','RATE_SCOPE_SECRET':secrets.token_hex(32),'UPSTREAM_URL':'http://supabase-envoy:8000','TRUSTED_PROXY_HOST':'supabase-envoy','TRUSTED_BFF_HOST':'jbfd-test-app-1'}
        gateways=[]
        for number in (1,2):
            name=network+'-gateway-'+str(number)
            address=start(name,None,gateway_env,options=['--network-alias','security-gateway'] if number==1 else [],image='jbfd-security-gateway:isolated-acceptance');base='http://'+address+':8080'
            for _ in range(30):
                try:
                    if request(base,'/healthz')[0]==200:break
                except OSError:pass
                time.sleep(1)
            else:raise AssertionError('Isolated security gateway readiness failed')
            gateways.append((name,base))
        assert request(gateways[0][1],'/auth/v1/health')[0]==200,'Gateway Auth forwarding failed'
        # Real native identity + two gateway replicas: the coordination port is BFF-only.
        assert request(gateways[0][1],'/internal/browser-session',{'operation':'read','payload':{}})[0]==403,'Public caller reached private sessions'
        assert request(gateways[0][1],'/internal/browser-session',{'operation':'read','payload':{}},request_headers={'X-Forwarded-For':'127.0.0.1'})[0]==403,'Forwarded peer spoof accepted'
        fresh=request(auth,'/token?grant_type=password',{'email':other,'password':password})[1]
        shared_payload={'id':str(uuid.uuid4()),'cap_hash':secrets.token_hex(32),'origin':'https://portal.fixture.invalid','encrypted':'isolated-encrypted-fixture-not-provider-credentials'*2}
        endpoint='/api/session-coordination-fixture'
        assert request(gateways[0][1],endpoint,{'operation':'create','payload':shared_payload})[0]==401,'Unverified session creation accepted'
        created=request(gateways[0][1],endpoint,{'operation':'create','payload':shared_payload},fresh['access_token'])
        assert created[0]==200 and created[1]['userId']==second,'BFF native identity binding failed'
        shared_payload['version']=created[1]['version']
        from concurrent.futures import ThreadPoolExecutor
        leases=[{**shared_payload,'lease':str(uuid.uuid4())} for _ in range(2)]
        with ThreadPoolExecutor(max_workers=2) as executor:
            locks=list(executor.map(lambda pair:request(gateways[pair[0]][1],endpoint,{'operation':'lock','payload':pair[1]}),enumerate(leases)))
        assert sorted(result[1] for result in locks)==[False,True],'Two replicas acquired the same refresh lease'
        winner=next(leases[i] for i,result in enumerate(locks) if result[1])
        assert request(gateways[0][1],endpoint,{'operation':'save','payload':winner})==(200,True),'Leased update failed'
        current=request(gateways[1][1],endpoint,{'operation':'read','payload':shared_payload})
        assert current[0]==200 and current[1]['version']==shared_payload['version']+1,'Session rotation state was process-local'
        assert request(gateways[1][1],endpoint,{'operation':'read','payload':{**shared_payload,'origin':'https://other.fixture.invalid'}})==(200,None),'Cookie audience was ignored'
        assert request(gateways[0][1],endpoint,{'operation':'revoke','payload':shared_payload})==(200,True),'Shared revocation failed'
        assert request(gateways[1][1],endpoint,{'operation':'read','payload':shared_payload})==(200,None),'Revocation did not reach the other replica'

        # Exercise the actual public ingress, not only the native Storage provider.
        public_path='/storage/v1'+path
        assert binary_request(gateways[0][1],public_path,None,anonymous)[0] in (400,403,404),'Gateway exposed unpublished image'
        sql("update public.company_portals set is_public=true where company_id='"+own_context['company_id']+"';")
        assert binary_request(gateways[0][1],public_path,None,anonymous)==(200,png),'Gateway blocked published image'
        forged=anonymous.split('.');forged[2]=('A' if forged[2][0]!='A' else 'B')+forged[2][1:]
        assert binary_request(gateways[0][1],public_path,None,'.'.join(forged))[0] in (400,401,403),'Unsigned anonymous hint authorized access'
        assert binary_request(gateways[0][1],'/storage/v1/object/company-branding/'+worker_name,None,anonymous)[0] in (400,403,404),'Gateway exposed another tenant draft'
        assert binary_request(gateways[0][1],public_path,png,anonymous)[0]==401,'Anonymous image upload accepted'
        assert binary_request(gateways[0][1],'/storage/v1/object/company-branding/platform/'+asset+'.png',None,anonymous)[0]==401,'Private platform image accepted anonymously'
        sql("update public.companies set operational_status='suspended' where id='"+own_context['company_id']+"';")
        assert binary_request(gateways[0][1],public_path,None,anonymous)[0] in (400,403,404),'Suspended company image exposed'
        sql("update public.companies set operational_status='active' where id='"+own_context['company_id']+"';update public.company_portals set is_public=false where company_id='"+own_context['company_id']+"';")
        assert binary_request(gateways[0][1],public_path,None,anonymous)[0] in (400,403,404),'Gateway retained unpublished image'

        assert binary_request(gateways[0][1],'/storage/v1/object/company-branding/'+orphan_name,None,maintenance)[0]==401,'Private maintenance capability accepted publicly'
        assert request(gateways[0][1],'/auth/v1/signup',{'email':'unicode-'+suffix,'password':'Ab1!ééé'})[0]==422,'Gateway accepted fewer than eight Unicode characters'
        assert request(gateways[0][1],'/auth/v1/signup',{'email':'long-'+suffix,'password':'Ab1!'+'é'*35})[0]==422,'Gateway accepted more than 72 UTF-8 bytes'
        before=int(sql("select coalesce(sum(hits),0) from app_private.request_limits where scope like 'login-account:%';"))
        assert request(gateways[0][1],'/api/auth/sign-in',{'email':other,'password':password})[0]==200,'BFF parent-to-native forwarding failed'
        after=int(sql("select coalesce(sum(hits),0) from app_private.request_limits where scope like 'login-account:%';"))
        assert after==before+1,'BFF child counted the same action twice'
        assert request(gateways[0][1],'/api/echo')[1]['protocol']=='https','BFF proxy lost HTTPS origin'
        status,origin_echo=request(gateways[0][1],'/api/echo',request_headers={'Host':'careers.fixture.invalid','X-Forwarded-Host':'spoof.fixture.invalid'})
        assert status==200 and origin_echo['forwardedHost']=='careers.fixture.invalid','Verified custom origin lost or spoofed across gateway'
        assert binary_request(gateways[0][1],'/storage/v1'+resume_path,None,resume_token)==(200,pdf),'Gateway blocked own private resume'
        assert binary_request(gateways[0][1],'/storage/v1'+resume_path,None,anonymous)[0]==401,'Gateway allowed anonymous resume'
        assert binary_request(gateways[0][1],'/storage/v1'+resume_path,b'<html>fake PDF</html>',resume_token,'application/pdf')[0]==415,'Gateway accepted spoofed PDF'

        status,browser_response=request(gateways[0][1],'/api/echo',request_headers={'Accept-Encoding':'zstd, br, gzip, deflate'})
        assert status==200 and browser_response['encoding']=='identity','Browser compression corrupted JSON through gateway'
        sql('update app_private.security_settings set admin_mfa_enforced=true where singleton;')
        assert request(auth,'/admin/users/'+platform+'/factors/'+new_factor['id'],token=admin,method='DELETE')[0] in (200,204)
        status,admin_reentry=request(auth,'/token?grant_type=password',{'email':platform_email,'password':password});assert status==200
        assert request(gateways[0][1],'/auth/v1/factors',{'factor_type':'totp','friendly_name':'Denied without root approval'},admin_reentry['access_token'])[0]==401,'Unapproved factor recovery accepted'
        reentry_claims=json.loads(base64.urlsafe_b64decode(admin_reentry['access_token'].split('.')[1]+'=='))
        sql("insert into app_private.administrative_factor_recovery(user_id,session_id,expires_at,reason) values('"+platform+"','"+reentry_claims['session_id']+"',now()+interval '10 minutes','Isolated acceptance recovery approval');")
        status,public_factor=request(gateways[0][1],'/auth/v1/factors',{'factor_type':'totp','friendly_name':'Root approved recovery'},admin_reentry['access_token']);assert status==200,'Root-approved session cannot enroll through gateway'
        assert request(gateways[0][1],'/auth/v1/factors',{'factor_type':'totp','friendly_name':'Reused approval'},admin_reentry['access_token'])[0]==401,'Recovery approval reused'
        status,public_challenge=request(gateways[0][1],'/auth/v1/factors/'+public_factor['id']+'/challenge',{},admin_reentry['access_token']);assert status==200
        enrolled_code=totp_code(public_factor['totp']['secret'])
        status,public_verified=request(gateways[0][1],'/auth/v1/factors/'+public_factor['id']+'/verify',{'challenge_id':public_challenge['id'],'code':enrolled_code},admin_reentry['access_token']);assert status==200
        assert request(gateways[0][1],'/rest/v1/rpc/platform_read',{'section':'overview'},public_verified['access_token'])[0]==200,'Re-enrolled administrator denied'
        assert int(sql("select count(*) from app_private.administrative_recovery_audit where user_id='"+platform+"';"))==2,'Factor recovery approval/consumption not audited'
        assert request(auth,'/logout?scope=global',{},public_verified['access_token'])[0] in (200,204),'Recovery grant prevented session cleanup'
        sql('update app_private.security_settings set admin_mfa_enforced=false where singleton;')
        assert request(gateways[0][1],'/rest/v1/rpc/company_read_v1',{},other_session['access_token'])[0]==200,'Gateway RPC forwarding failed'
        assert request(gateways[0][1],'/auth/v1/user',token=own_token)[0]==401,'Gateway accepted logged-out Auth session'
        assert request(gateways[0][1],'/auth/v1/%75ser',token=own_token)[0]==400,'Encoded path bypassed session gate'
        assert request(gateways[0][1],'/auth/v1/admin/users',token=admin)[0]==403,'Privileged Auth exposed publicly'
        assert request(gateways[0][1],'/rest/v1/companies',token=admin)[0]==403,'Service credential accepted at public API'
        assert request(gateways[0][1],'/storage/v1/object/sign/company-branding/test',{},other_session['access_token'])[0]==403,'Unbound signed URL capability exposed'
        hints=json.loads(base64.urlsafe_b64decode(other_session['access_token'].split('.')[1]+'=='))
        fake=jwt(signing,'authenticated').split('.');fake[1]=base64.urlsafe_b64encode(json.dumps(hints).encode()).decode().rstrip('=')
        assert request(gateways[0][1],'/auth/v1/user',token='.'.join(fake))[0] in (401,403),'Unverified session hints authorized forged JWT'
        limited_email='gateway-rate-'+suffix
        for index in range(5):
            request(gateways[index%2][1],'/auth/v1/recover',{'email':limited_email})
        status,limited=request(gateways[1][1],'/auth/v1/recover',{'email':limited_email})
        assert status==429 and limited.get('message')=='Too many requests. Try again later.','Gateway instances did not share rate state'
        run(['docker','restart',gateways[0][0]])
        for _ in range(30):
            try:
                if request(gateways[0][1],'/healthz')[0]==200:break
            except OSError:pass
            time.sleep(1)
        status,limited=request(gateways[0][1],'/auth/v1/recover',{'email':limited_email})
        assert status==429 and limited.get('message')=='Too many requests. Try again later.','Gateway restart lost rate state'
        expiry_email='expiry-'+suffix;expiry_person=create(expiry_email,'Expiry fixture')
        status,expiry=request(auth,'/token?grant_type=password',{'email':expiry_email,'password':password});assert status==200
        claims=json.loads(base64.urlsafe_b64decode(expiry['access_token'].split('.')[1]+'=='));sid=claims['session_id']
        assert claims['exp']-claims['iat']==900,'Native JWT lifetime differs from 15 minutes'
        sql("update auth.sessions set created_at=now()-interval '31 days' where id='"+sid+"';")
        assert request(rest,'/rpc/company_read_v1',{},expiry['access_token'])[0]==403,'Expired session retained data access'
        assert request(auth,'/token?grant_type=refresh_token',{'refresh_token':expiry['refresh_token']})[0] in (400,401),'Expired session refreshed'
        status,idle=request(auth,'/token?grant_type=password',{'email':expiry_email,'password':password});assert status==200
        claims=json.loads(base64.urlsafe_b64decode(idle['access_token'].split('.')[1]+'=='));sid=claims['session_id']
        sql("update auth.sessions set created_at=now()-interval '2 days',refreshed_at=(now()-interval '25 hours') at time zone 'UTC' where id='"+sid+"';")
        assert request(rest,'/rpc/company_read_v1',{},idle['access_token'])[0]==403,'Inactive session retained data access'
        assert request(auth,'/token?grant_type=refresh_token',{'refresh_token':idle['refresh_token']})[0] in (400,401),'Inactive session refreshed'
        status,concurrent_a=request(auth,'/token?grant_type=password',{'email':expiry_email,'password':password});assert status==200
        status,concurrent_b=request(auth,'/token?grant_type=password',{'email':expiry_email,'password':password});assert status==200
        branded_return='http://example.invalid/redefinir-senha?empresa=fixture-company&origem=https%3A%2F%2Fportal.fixture.invalid'
        status,link=request(auth,'/admin/generate_link?redirect_to='+urllib.parse.quote(branded_return,safe=''),{'type':'recovery','email':expiry_email,'redirect_to':branded_return},admin);assert status==200
        assert urllib.parse.parse_qs(urllib.parse.urlparse(link['action_link']).query).get('redirect_to')==[branded_return],'Native Auth discarded company context'
        status,password_session=request(auth,'/verify',{'type':'recovery','token_hash':link['hashed_token']});assert status==200
        status,nonce=request(rest,'/rpc/begin_password_recovery',{'purpose':'recovery'},password_session['access_token']);assert status==200
        assert request(rest,'/rpc/consume_password_recovery',{'nonce':nonce},password_session['access_token'])==(200,True)
        changed='Changed9!'+secrets.token_hex(12)
        password_caps=[]
        for number,prior in enumerate((concurrent_a,concurrent_b)):
            cap={'id':str(uuid.uuid4()),'cap_hash':secrets.token_hex(32),'origin':['https://portal.fixture.invalid','https://test.jobforged.com'][number],'encrypted':'isolated-password-ciphertext'*3}
            assert request(gateways[number][1],endpoint,{'operation':'create','payload':cap},prior['access_token'])[0]==200
            password_caps.append(cap)
        assert request(auth,'/user',{'password':changed},password_session['access_token'],method='PUT')[0]==200,'Verified password recovery update failed'
        for cap in password_caps:
            assert request(gateways[1][1],endpoint,{'operation':'status','payload':cap})==(200,None),'Password recovery retained a browser capability'
        for prior in (concurrent_a,concurrent_b,password_session):
            assert request(gateways[0][1],'/auth/v1/user',token=prior['access_token'])[0]==401,'Password recovery retained an old native session'
            renewed=request(auth,'/token?grant_type=refresh_token',{'refresh_token':prior['refresh_token']})
            if renewed[0]==200:assert request(gateways[1][1],'/auth/v1/user',token=renewed[1]['access_token'])[0]==401,'Refresh bypassed password revocation'
        assert request(gateways[0][1],'/auth/v1/user',token=fresh['access_token'])[0]==200,'Password recovery revoked another identity'
        ordinary_email='ordinary-password-'+suffix;create(ordinary_email)
        ordinary=request(auth,'/token?grant_type=password',{'email':ordinary_email,'password':password})[1]
        ordinary_peer=request(auth,'/token?grant_type=password',{'email':ordinary_email,'password':password})[1]
        ordinary_new='Ordinary9!'+secrets.token_hex(12)
        assert request(gateways[0][1],'/auth/v1/user',{'password':ordinary_new},ordinary['access_token'],method='PUT')[0]==200,'Ordinary password change failed'
        for prior in (ordinary,ordinary_peer):assert request(gateways[1][1],'/auth/v1/user',token=prior['access_token'])[0]==401,'Ordinary password change retained a session'
        assert request(auth,'/token?grant_type=password',{'email':ordinary_email,'password':ordinary_new})[0]==200,'New ordinary password failed'

        assert request(auth,'/token?grant_type=password',{'email':expiry_email,'password':password})[0]==400,'Old password remained valid'
        assert request(auth,'/token?grant_type=password',{'email':expiry_email,'password':changed})[0]==200,'New password failed'
        for concurrent in [concurrent_a,concurrent_b]:
            assert request(rest,'/rpc/company_read_v1',{},concurrent['access_token'])[0]==403,'Password change retained another session'
        rotation_email='rotation-'+suffix;create(rotation_email)
        status,rotation=request(auth,'/token?grant_type=password',{'email':rotation_email,'password':password});assert status==200
        status,rotated=request(auth,'/token?grant_type=refresh_token',{'refresh_token':rotation['refresh_token']});assert status==200
        status,rotated_again=request(auth,'/token?grant_type=refresh_token',{'refresh_token':rotated['refresh_token']});assert status==200
        assert rotation['refresh_token']!=rotated['refresh_token']!=rotated_again['refresh_token'],'Refresh tokens did not rotate'
        time.sleep(11)
        assert request(auth,'/token?grant_type=refresh_token',{'refresh_token':rotation['refresh_token']})[0]==400,'Replayed refresh ancestor remained valid beyond grace'
        # This provider rejects the stale ancestor but retains the current
        # refresh token. Do not report family-wide revocation that did not occur.
        assert request(auth,'/token?grant_type=refresh_token',{'refresh_token':rotated_again['refresh_token']})[0]==200,'Current refresh token unexpectedly rejected'
        # The exact bootstrap statement used by the approved Live helper runs
        # only on a synthetic identity in this disposable provider network.
        import importlib.util
        bootstrap_spec=importlib.util.spec_from_file_location('bootstrap_fixture',Path(__file__).with_name('bootstrap-live-admin.py'))
        bootstrap=importlib.util.module_from_spec(bootstrap_spec);bootstrap_spec.loader.exec_module(bootstrap)
        bootstrap_email='bootstrap-'+suffix;bootstrap_id=create(bootstrap_email)
        status,bootstrap_session=request(auth,'/token?grant_type=password',{'email':bootstrap_email,'password':password});assert status==200
        sql(bootstrap.bootstrap_sql(bootstrap_email,'isolated-human-approval-fixture'))
        assert request(gateways[0][1],'/rest/v1/rpc/platform_read',{'section':'overview'},bootstrap_session['access_token'])[0] in (401,403),'Bootstrap granted business access before MFA'
        status,bootstrap_factor=request(gateways[0][1],'/auth/v1/factors',{'factor_type':'totp','friendly_name':'Bootstrap isolated fixture'},bootstrap_session['access_token']);assert status==200,'Bootstrap enrollment capability failed'
        assert request(gateways[0][1],'/auth/v1/factors',{'factor_type':'totp','friendly_name':'Bootstrap capability replay'},bootstrap_session['access_token'])[0]==401,'Bootstrap capability replayed'
        status,bootstrap_challenge=request(gateways[0][1],'/auth/v1/factors/'+bootstrap_factor['id']+'/challenge',{},bootstrap_session['access_token']);assert status==200
        status,bootstrap_verified=request(gateways[0][1],'/auth/v1/factors/'+bootstrap_factor['id']+'/verify',{'challenge_id':bootstrap_challenge['id'],'code':totp_code(bootstrap_factor['totp']['secret'])},bootstrap_session['access_token']);assert status==200,'Bootstrap MFA verification failed'
        assert request(gateways[0][1],'/rest/v1/rpc/platform_read',{'section':'overview'},bootstrap_verified['access_token'])[0]==200,'Bootstrap administrator denied after fresh MFA'
        assert sql("select count(*) from public.platform_audit_events where actor_user_id='"+bootstrap_id+"' and action='platform.security.bootstrap';")=='1','Bootstrap ownership grant was not audited'
        # Explicit deletion lifecycle uses actual private Storage files and native
        # Auth identities. No production names, backups, ports or recipients.
        delete_email='delete-'+suffix;delete_user=create(delete_email,'Deletion fixture')
        status,delete_session=request(auth,'/token?grant_type=password',{'email':delete_email,'password':password});assert status==200
        delete_token=delete_session['access_token'];delete_context=request(rest,'/rpc/session_context_v1',{},delete_token)[1];delete_cid=delete_context['company_id']
        delete_asset=str(uuid.uuid4());delete_path='/object/company-branding/'+delete_cid+'/'+delete_asset+'.png'
        assert request(rest,'/rpc/reserve_company_image',{'asset_id':delete_asset},delete_token)[0]==200
        assert binary_request(storage,delete_path,png,delete_token)[0]==200
        assert request(rest,'/rpc/company_deletion',{'operation':'preview','target_company':delete_cid},delete_token)[0]==403,'Company owner accessed destructive admin RPC'
        status,low_admin=request(auth,'/token?grant_type=password',{'email':bootstrap_email,'password':password});assert status==200
        assert request(rest,'/rpc/company_deletion',{'operation':'preview','target_company':delete_cid},low_admin['access_token'])[0]==403,'Password-only admin accessed deletion'
        assert request(rest,'/rpc/revoke_current_session',{},low_admin['access_token'])[0] in (200,204),'Logout incorrectly required MFA'
        assert request(rest,'/rpc/session_context_v1',{},low_admin['access_token'])[0] in (401,403) or request(rest,'/rpc/session_context_v1',{},low_admin['access_token'])[1] is None,'Pre-MFA logout did not revoke session'
        elevated=bootstrap_verified['access_token']
        assert request(rest,'/rpc/company_deletion',{'operation':'request','target_company':delete_cid,'confirmation':'wrong','change_reason':'Isolated acceptance','remove_accounts':True},elevated)[0]==400,'Wrong company confirmation accepted'
        assert request(rest,'/rpc/company_deletion',{'operation':'preview','target_company':delete_cid},anonymous)[0] in (401,403),'Anonymous accessed deletion'
        # A genuine shared member must survive deletion of this one company.
        try:
            sql("insert into public.company_members(company_id,user_id,email,full_name,role,status) values('"+delete_cid+"','"+first+"','"+email+"','Shared fixture','member','inactive');")
        except subprocess.CalledProcessError as error:raise AssertionError("Shared fixture setup: "+(error.stderr or "").splitlines()[0]) from None
        status,job=request(rest,'/rpc/company_deletion',{'operation':'request','target_company':delete_cid,'confirmation':'Deletion fixture','change_reason':'Isolated acceptance','remove_accounts':True},elevated);assert status==200,'Deletion request failed'
        assert request(rest,'/rpc/company_deletion',{'operation':'request','target_company':delete_cid,'confirmation':'Deletion fixture','change_reason':'Idempotent retry','remove_accounts':True},elevated)[1]['id']==job['id'],'Deletion retry created another job'
        assert request(rest,'/rpc/platform_manage',{'operation':'company.status','target_company':delete_cid,'target_record':None,'values_json':{'status':'active'},'change_reason':'Attempted reactivation'},elevated)[0]==403,'Queued deletion could be reactivated'
        assert request(rest,'/rpc/session_context_v1',{},delete_token)[1] is None,'Queued company retained access'
        assert sql("select count(*) from storage.objects where bucket_id='company-branding' and name like '"+delete_cid+"/%';")=='1','Request deleted files before verified backup'
        # Scoped worker capability cannot be forged by ordinary signed sessions.
        assert request(storage,'/object/company-branding',{'prefixes':[delete_path.removeprefix('/object/company-branding/')]},delete_token,method='DELETE')[0] in (200,400,403)
        assert sql("select count(*) from storage.objects where bucket_id='company-branding' and name like '"+delete_cid+"/%';")=='1','Tenant bypassed deletion worker policy'
        command=[sys.executable,str(Path(__file__).with_name('process-test-company-deletions.py')),'--isolated-database',args.restore,'--isolated-storage',storage_name,'--isolated-auth',auth_name]
        deleted=json.loads(run(command));assert deleted['processed']==1,'Deletion worker did not finish'
        assert json.loads(run(command))['processed']==0,'Deletion worker repeated completed work'
        assert sql("select exists(select 1 from public.companies where id='"+delete_cid+"');")=='f','Company row survived deletion'
        assert sql("select count(*) from storage.objects where bucket_id='company-branding' and name like '"+delete_cid+"/%';")=='0','Company files survived deletion'
        assert sql("select exists(select 1 from auth.users where id='"+delete_user+"');")=='f','Exclusive account survived requested deletion'
        assert sql("select exists(select 1 from auth.users where id='"+first+"');")=='t','Shared identity was deleted'
        assert sql("select exists(select 1 from public.companies where id='"+own_context['company_id']+"');")=='t','Another company was deleted'
        assert sql("select state from app_private.company_deletion_jobs where id='"+job['id']+"';")=='completed'
        assert sql("select count(*) from public.platform_audit_events where action='platform.company.deletion.completed' and target_id='"+delete_cid+"';")=='1','Minimal deletion audit missing'

        # Verify mailbox recovery and MFA-protected login as separate stages.
        gateway=gateways[0][1]
        status,link=request(auth,'/admin/generate_link',{'type':'recovery','email':platform_email},admin)
        assert status==200,'Administrator recovery link was not issued'
        status,mailbox_session=request(gateway,'/auth/v1/verify',{'type':'recovery','token_hash':link['hashed_token']})
        assert status==200,'Gateway rejected the new administrator recovery link'
        mailbox_token=mailbox_session['access_token']
        status,nonce=request(gateway,'/rest/v1/rpc/begin_password_recovery',{'purpose':'recovery'},mailbox_token)
        assert status==200,'Recovery session was not bound to an intent'
        status,account=request(gateway,'/auth/v1/user',token=mailbox_token)
        assert status==200 and any(f['id']==public_factor['id'] and f['status']=='verified' for f in account.get('factors',[])),'Recovery could not read the enrolled authenticator'
        new_password='Recovery9!'+secrets.token_hex(12)
        assert request(gateway,'/auth/v1/user',{'password':new_password},mailbox_token,method='PUT')[0]==401,'Administrative password changed without MFA'
        recovery_body={'password':new_password,'nonce':nonce}
        assert request(gateway,'/auth/v1/jbfd-password-recovery',recovery_body,mailbox_token,method='PUT')[0]==403,'Private password recovery accepted public ingress'
        assert request(gateway,'/api/recovery-boundary-fixture',{**recovery_body,'email':'different@example.invalid'},mailbox_token)[0]==403,'Recovery accepted fields beyond the password'
        status,password_login=request(auth,'/token?grant_type=password',{'email':platform_email,'password':password})
        assert status==200,'Administrative login fixture failed'
        assert request(gateway,'/api/recovery-boundary-fixture',recovery_body,password_login['access_token'])[0]==403,'Recovery intent accepted an unrelated session'
        status,saved=request(gateway,'/api/recovery-boundary-fixture',recovery_body,mailbox_token)
        known_messages={'Private recovery required':'private_ingress','Recovery unavailable':'intent','Security gateway unavailable':'gateway'}
        category=known_messages.get(saved.get('message'),'provider') if isinstance(saved,dict) else 'no_payload'
        assert status==200,'Verified mailbox recovery could not save the password: HTTP '+str(status)+' '+category
        assert request(gateway,'/api/recovery-boundary-fixture',recovery_body,mailbox_token)[0]==403,'Recovery intent was reusable'
        assert request(gateway,'/auth/v1/user',token=mailbox_token)[0]==401,'Mailbox session survived the password update'
        assert request(gateway,'/auth/v1/user',token=password_login['access_token'])[0]==401,'Previous administrator session survived the password update'
        assert sql("select count(*) from public.platform_audit_events where action='platform.security.password_recovered' and actor_user_id='"+platform+"';")=='1','Password recovery was not audited'
        factor_path='/auth/v1/factors/'+public_factor['id']
        assert request(auth,'/token?grant_type=password',{'email':platform_email,'password':password})[0]==400,'Former administrative password remained valid'
        status,login=request(auth,'/token?grant_type=password',{'email':platform_email,'password':new_password})
        assert status==200,'Administrator could not sign in with the new password'
        login_token=login['access_token']
        assert request(gateway,'/rest/v1/rpc/platform_read',{'section':'overview'},login_token)[0]==403,'Recovery weakened the BackOffice MFA requirement'
        assert request(gateway,'/auth/v1/factors',{'factor_type':'totp','friendly_name':'Unapproved replacement'},login_token)[0]==401,'Mailbox recovery authorized an unapproved factor replacement'
        while totp_code(public_factor['totp']['secret'])==enrolled_code:
            time.sleep(1)
        status,challenge=request(gateway,factor_path+'/challenge',{},login_token)
        assert status==200,'BackOffice login could not issue an authenticator challenge'
        status,login_mfa=request(gateway,factor_path+'/verify',{'challenge_id':challenge['id'],'code':totp_code(public_factor['totp']['secret'])},login_token)
        assert status==200,'BackOffice login did not accept the existing authenticator'
        assert request(gateway,'/rest/v1/rpc/platform_read',{'section':'overview'},login_mfa['access_token'])[0]==200,'Recovered administrator could not access BackOffice'
        # Account-wide revocation crosses independent native logins and gateway replicas.
        logout_a=request(auth,'/token?grant_type=password',{'email':other,'password':password})[1]
        logout_b=request(auth,'/token?grant_type=password',{'email':other,'password':password})[1]
        lifecycle={'id':str(uuid.uuid4()),'cap_hash':secrets.token_hex(32),'origin':'https://portal.fixture.invalid','encrypted':'isolated-lifecycle-ciphertext'*3}
        assert request(gateways[0][1],endpoint,{'operation':'create','payload':lifecycle},logout_a['access_token'])[0]==200
        native_logout_sid=json.loads(base64.urlsafe_b64decode(logout_a['access_token'].split('.')[1]+'==='))['session_id']
        old_refresh=sql("select refreshed_at from auth.sessions where id='"+native_logout_sid+"';")
        status,presence=request(gateways[1][1],endpoint,{'operation':'status','payload':lifecycle})
        assert status==200 and presence['active'],'Presence rejected an active native session'
        assert sql("select refreshed_at from auth.sessions where id='"+native_logout_sid+"';")==old_refresh,'Presence extended inactivity'
        receipt=secrets.token_hex(32)
        status,outcome=request(gateways[0][1],endpoint,{'operation':'logout_all','payload':{**lifecycle,'receipt_hash':receipt,'expected_user':second}})
        assert status==200 and outcome['revoked'],'Account logout was not committed'
        for prior in (logout_a,logout_b):
            assert request(gateways[1][1],'/auth/v1/user',token=prior['access_token'])[0]==401,'Independent login survived global logout'
            refreshed=request(auth,'/token?grant_type=refresh_token',{'refresh_token':prior['refresh_token']})
            if refreshed[0]==200:assert request(gateways[1][1],'/auth/v1/user',token=refreshed[1]['access_token'])[0]==401,'Native refresh bypassed global revocation'
        assert request(gateways[1][1],endpoint,{'operation':'status','payload':lifecycle})==(200,None),'Presence retained a revoked identity'
        receipt_reply=request(gateways[1][1],endpoint,{'operation':'logout_receipt','payload':{'origin':lifecycle['origin'],'receipt_hash':receipt}})
        assert receipt_reply[0]==200 and receipt_reply[1]['userId']==second,'Committed logout could not be retried'
        assert request(gateways[0][1],'/auth/v1/user',token=login_mfa['access_token'])[0]==200,'Global logout affected another user'
        print(json.dumps({'native_candidate_identity_and_isolation':True,'native_candidate_profile_and_alerts':True,'native_candidate_revocation':True,'native_password_login':True,'signed_jwt_rpc':True,'direct_select_denied':True,
            'native_password_policy':True,'recovery_link_single_use':True,'recovery_session_binding':True,'recovery_nonce_single_use':True,'revoked_jwt_denied':True,
            'refresh_cannot_bypass_revocation':True,'native_mfa_enrollment':True,'native_mfa_freshness':True,
            'password_only_mfa_replacement_denied':True,'native_admin_factor_recovery':True,
            'native_public_image_projection':True,'native_unpublication_revokes_image':True,'native_storage_upload':True,'native_storage_tenant_isolation':True,'native_storage_requires_reservation':True,'native_asset_registration':True,'native_storage_type_restriction':True,'native_storage_size_limit':True,
            'inactive_member_denied':True,'suspended_company_denied':True,'native_logout_denied_old_jwt':True,
            'gateway_native_forwarding':True,'gateway_shared_rate_state':True,'gateway_rate_state_survives_restart':True,
            'validated_signup_intent':True,'metadata_cannot_grant_platform_role':True,'raw_signup_capability_not_persisted':True,
            'gateway_denies_revoked_auth_session':True,'gateway_rejects_path_alias_bypass':True,'public_privileged_credentials_denied':True,'unsigned_session_hints_do_not_authorize':True,
            'bff_transport_and_single_budget':True,'all_password_symbols':True,'jwt_15_minutes':True,'session_30_days':True,'session_inactivity_24_hours':True,'native_password_change':True,
            'orphan_verified_quarantine':True,'registered_assets_never_collected':True,'quarantine_retention_gate':True,'maintenance_no_business_or_public_access':True,
            'root_approved_session_bound_factor_recovery':True,'admin_password_recovery_and_mfa_login':True,
            'real_orphan_worker':True,
            'browser_zstd_negotiation_safe':True,'legacy_baseline_backup_restore_upgrade':True,'bootstrap_mfa_session_bound_single_use':True,
            'direct_invitation_budget':True,'password_change_revokes_other_sessions':True,'refresh_rotation_old_token_rejected':True,'native_replay_revokes_current_family':False,
            'network_internal':True,'published_ports':[],'outbound_email':False}))
    finally:
        for name in reversed(containers):
            subprocess.run(['docker','rm','-f',name],capture_output=True)
        for file in env_files:file.unlink(missing_ok=True)
        subprocess.run(['docker','network','disconnect',network,args.restore],capture_output=True)
        if args.ci:subprocess.run(['docker','rm','-fv',args.restore],capture_output=True)
        else:subprocess.run(['docker','network','connect','none',args.restore],capture_output=True)
        subprocess.run(['docker','network','rm',network],capture_output=True)
        if args.ci and not any(work.iterdir()):work.rmdir()

if __name__=='__main__':
    try:main()
    except Exception as error:
        # No provider payloads, generated credentials or request contents.
        print(json.dumps({'passed':False,'error_type':type(error).__name__,'line':[f.lineno for f in traceback.extract_tb(error.__traceback__) if f.filename.endswith('test-native-auth.py')],'operation':error.cmd[:4] if isinstance(error,subprocess.CalledProcessError) else LAST_HTTP_OPERATION,'detail':str(error) if isinstance(error,AssertionError) else 'Inspect private isolated service diagnostics'}))
        raise SystemExit(1)
