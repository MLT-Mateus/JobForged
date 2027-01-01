#!/usr/bin/env python3
"""Create two private QA tenants and four ordinary accounts in Test only.

No email is sent. Passwords are generated in memory and encrypted with the
operator's ephemeral RSA-OAEP public key before output. No private key is needed
on the VPS; no environment credential, plaintext password or real customer is output.
The fixtures remain private and clearly named; archive their meetings after testing.
"""
import base64
import json
from pathlib import Path
import secrets
import subprocess
import urllib.error
import urllib.request
import uuid


def main():
    provider = Path('/opt/jbfd/supabase/.env')
    public_key = Path('/root/jbfd-meeting-qa-public.pem')
    assert public_key.is_file(), 'Ephemeral QA public key required'
    env = dict(line.split('=', 1) for line in provider.read_text().splitlines()
               if line and not line.startswith('#') and '=' in line)
    key = env.get('SERVICE_ROLE_KEY', '').strip('"\'')
    assert key, 'Test provider key unavailable'
    result = subprocess.run(['docker', 'exec', 'supabase-db', 'psql', '-XAt', '-U', 'supabase_admin', '-d', 'postgres', '-c',
        "select to_regprocedure('app_private.meeting_runtime_v1(text,jsonb,uuid,uuid)') is not null"], capture_output=True, text=True, check=True)
    assert result.stdout.strip() == 't', 'Test meetings migration must be deployed first'
    with urllib.request.urlopen('https://test.jobforged.com/api/health', timeout=10) as response:
        health = json.load(response)
    assert health['environment'] == 'test' and health['status'] == 'ok'
    run = secrets.token_hex(5)
    companies = [str(uuid.uuid4()), str(uuid.uuid4())]
    accounts = []
    for kind in ['owner', 'other', 'restricted', 'candidate']:
        email = f'jbfd-jitsi-qa-{kind}-{run}@example.invalid'
        password = 'Jbfd9!'+secrets.token_urlsafe(24)
        request = urllib.request.Request('http://127.0.0.1:8210/auth/v1/admin/users',
            data=json.dumps({'email':email,'password':password,'email_confirm':True,
                'user_metadata':{'qa_run':run}}).encode(),
            headers={'Content-Type':'application/json','apikey':key,'Authorization':'Bearer '+key})
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                user = json.load(response)
        except urllib.error.HTTPError as error:
            raise SystemExit(f'Test fixture Auth creation failed with HTTP {error.code}; no provider details exported') from None
        encrypted = subprocess.run(['openssl','pkeyutl','-encrypt','-pubin','-inkey',str(public_key),
            '-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256'],input=password.encode(),capture_output=True,check=True).stdout
        accounts.append({'kind':kind,'id':user['id'],'email':email,'encryptedPassword':base64.b64encode(encrypted).decode(),
            'companyId':None if kind == 'candidate' else companies[1] if kind == 'other' else companies[0]})
        password = None
    # Only generated UUIDs/emails and fixed fixture labels enter the SQL transaction.
    sql = 'begin;\n'
    for i, company in enumerate(companies):
        sql += f"insert into public.companies(id,name) values ('{company}','QA Jitsi {run} · {'A' if i == 0 else 'B'}');\n"
        sql += f"update public.company_portals set is_public=false where company_id='{company}';\n"
    for account in accounts:
        if account['kind'] == 'candidate':
            # Explicit private fixture, not a public signup or real legal consent.
            sql += f"insert into public.candidate_accounts(user_id,full_name,origin_company_id,terms_revision,accepted_at) values ('{account['id']}','QA Jitsi candidate','{companies[0]}','isolated-qa-not-legal-consent',now());\n"
            sql += f"update auth.users set raw_user_meta_data=raw_user_meta_data||'{{\"account_type\":\"candidate\"}}'::jsonb where id='{account['id']}';\n"
            continue
        member = str(uuid.uuid4())
        role = 'admin' if account['kind'] == 'restricted' else 'owner'
        sql += f"insert into public.company_members(id,company_id,user_id,email,full_name,role,status) values ('{member}','{account['companyId']}','{account['id']}','{account['email']}','QA Jitsi {account['kind']}','{role}','active');\n"
        if role == 'admin':
            sql += f"insert into app_private.company_member_permissions(member_id,grants) values ('{member}','{{\"meetings.view\":true}}');\n"
    sql += 'commit;'
    completed = subprocess.run(['docker','exec','-i','supabase-db','psql','-Xq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=sql,text=True,capture_output=True)
    if completed.returncode:
        raise SystemExit('Test fixture membership transaction failed; inspect protected VPS diagnostics')
    print(json.dumps({'run':run,'environment':'test','privateCompanies':companies,'accounts':accounts},ensure_ascii=True))


if __name__ == '__main__':
    main()
