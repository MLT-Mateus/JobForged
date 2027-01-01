#!/usr/bin/env python3
"""Rotate only the four synthetic accounts belonging to an explicit Test QA run.

New passwords are encrypted for the operator's ephemeral public key. Existing
sessions are revoked by the established password-change trigger. No real account
or provider credential is exported. This does not change public signup rules.
"""
import argparse
import base64
import json
from pathlib import Path
import re
import secrets
import subprocess
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument('--run', required=True)
args = parser.parse_args()
assert re.fullmatch('[a-f0-9]{10}', args.run)
with urllib.request.urlopen('https://test.jobforged.com/api/health', timeout=10) as response:
    assert json.load(response)['environment'] == 'test'
query = f"""select coalesce(json_agg(json_build_object('id',u.id,'email',u.email,'companyId',m.company_id)),'[]')
 from auth.users u left join public.company_members m on m.user_id=u.id
 where u.raw_user_meta_data->>'qa_run'='{args.run}'
 and u.email ~ '^jbfd-jitsi-qa-(owner|other|restricted|candidate)-{args.run}@example[.]invalid$'"""
accounts = json.loads(subprocess.check_output(['docker','exec','supabase-db','psql','-XAt','-U','supabase_admin','-d','postgres','-c',query],text=True))
assert len(accounts) == 4
assert {a['email'].split('-')[3] for a in accounts} == {'owner','other','restricted','candidate'}
env = dict(line.split('=',1) for line in Path('/opt/jbfd/supabase/.env').read_text().splitlines() if '=' in line and not line.startswith('#'))
key = env['SERVICE_ROLE_KEY'].strip('"\'')
for account in accounts:
    password = 'Jbfd9!'+secrets.token_urlsafe(24)
    request = urllib.request.Request('http://127.0.0.1:8210/auth/v1/admin/users/'+account['id'],method='PUT',
        data=json.dumps({'password':password}).encode(),headers={'Content-Type':'application/json','apikey':key,'Authorization':'Bearer '+key})
    with urllib.request.urlopen(request, timeout=10) as response:
        assert json.load(response)['id'] == account['id']
    encrypted = subprocess.run(['openssl','pkeyutl','-encrypt','-pubin','-inkey','/root/jbfd-meeting-qa-public.pem',
        '-pkeyopt','rsa_padding_mode:oaep','-pkeyopt','rsa_oaep_md:sha256'],input=password.encode(),capture_output=True,check=True).stdout
    account.update(kind=account['email'].split('-')[3],encryptedPassword=base64.b64encode(encrypted).decode())
    password = None
print(json.dumps({'run':args.run,'environment':'test','accounts':accounts}))
