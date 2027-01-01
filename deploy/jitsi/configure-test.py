#!/usr/bin/env python3
"""Install the reviewed Prosody extension and private Test app settings.

Run from an immutable checkout of the approved commit on the VPS.
Never prints secrets and has no Live target. Restart the app through its normal pipeline.
"""
import argparse
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import subprocess
import time
import urllib.request

ROOT = Path('/opt/jbfd/meet-test')


def require_idle(key):
    count = subprocess.check_output(['docker', 'exec', 'supabase-db', 'psql', '-XAt', '-U', 'supabase_admin', '-d', 'postgres', '-c',
        "select count(*) from app_private.company_meetings where status in ('waiting','active') and deleted_at is null"], text=True).strip()
    if count != '0':
        raise SystemExit('End/archive Test meetings before updating native room control')
    ip = subprocess.check_output(['docker', 'inspect', '--format', '{{(index .NetworkSettings.Networks "jbfd-test-internal").IPAddress}}', 'jbfd-meet-test-prosody-1'], text=True).strip()
    data = json.dumps(dict(operation='health', timestamp=int(time.time()), nonce=secrets.token_hex(16))).encode()
    request = urllib.request.Request('http://'+ip+':5280/jbfd-control', data=data, headers={'Host': 'jbfd-meet-test-prosody', 'Content-Type': 'application/json', 'x-jbfd-signature': hmac.new(key.encode(), data, hashlib.sha256).hexdigest()})
    with urllib.request.urlopen(request, timeout=5) as response:
        if json.load(response)['activeConnections'] != 0:
            raise SystemExit('Native Test connections are still active')


def values(path):
    return dict(line.split('=', 1) for line in path.read_text().splitlines()
                if line and not line.startswith('#') and '=' in line)


def replace(path, updates):
    lines = path.read_text().splitlines()
    result = [line for line in lines if line.split('=', 1)[0] not in updates]
    result.extend(f'{k}={v}' for k, v in updates.items())
    temporary = path.with_suffix('.pending')
    temporary.write_text('\n'.join(result)+'\n')
    temporary.chmod(0o600)
    os.replace(temporary, path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--configure-app', action='store_true')
    parser.add_argument('--enable-n8n', action='store_true')
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit('Root required')
    os.umask(0o077)
    env = ROOT / '.env'
    settings = values(env)
    if settings.get('PUBLIC_URL') != 'https://meet.test.jobforged.com':
        raise SystemExit('Unexpected environment')
    source = Path(__file__).resolve().with_name('mod_jbfd_control.lua')
    destination = ROOT / 'config/prosody/prosody-plugins-custom/mod_jbfd_control.lua'
    key_file = ROOT / 'config/prosody/config/jbfd-control.key'
    changed = destination.exists() and destination.read_bytes() != source.read_bytes()
    if changed:
        require_idle(key_file.read_text().strip())
    destination.write_bytes(source.read_bytes())
    destination.chmod(0o644)
    if not key_file.exists():
        key_file.write_text(secrets.token_hex(32))
    key_file.chmod(0o644)  # Mounted under /config; the host parent remains root-only.
    key = key_file.read_text().strip()
    if len(key) != 64 or any(c not in '0123456789abcdef' for c in key):
        raise SystemExit('Invalid control secret; inspect protected configuration')
    replace(env, {
        'XMPP_MUC_MODULES': 'token_affiliation,jbfd_control',
        'XMPP_MUC_CONFIGURATION': "'default_storage=\"memory\"; storage={jbfd_rooms=\"internal\"}; http_host=\"jbfd-meet-test-prosody\"; jbfd_application_host=\"test.jobforged.com\"; jbfd_admission_url=\"http://jbfd-test-app-1:3000/api/meetings/provider/admit\";'",
        'JICOFO_ENABLE_REST': '1', 'JICOFO_ENABLE_HEALTH_CHECKS': '1',
        'COLIBRI_REST_ENABLED': '1',
    })
    subprocess.run(['docker', 'exec', 'jbfd-meet-test-prosody-1', 'luac5.4', '-p',
                    '/prosody-plugins-custom/mod_jbfd_control.lua'], check=True)
    command = ['docker', 'compose', '-p', 'jbfd-meet-test', '--env-file', str(env),
               '-f', str(ROOT/'docker-compose.yml'), '-f', str(ROOT/'test.override.yml')]
    if (ROOT/'turn.override.yml').exists():
        command += ['-f', str(ROOT/'turn.override.yml')]
    subprocess.run(command+['config', '--quiet'], check=True, cwd=ROOT)
    subprocess.run(command+['up', '-d', 'prosody', 'jicofo', 'jvb'], check=True, cwd=ROOT)
    if changed:
        # Bind-mounted Lua changes alone do not make Compose reload the module.
        subprocess.run(command+['restart', 'prosody'], check=True, cwd=ROOT)
    if args.configure_app:
        path = Path('/opt/jbfd/test/.env')
        current = values(path)
        if current.get('APP_PUBLIC_URL', '').rstrip('/') != 'https://test.jobforged.com':
            raise SystemExit('Unexpected Test app origin; no app settings changed')
        updates = {
            'JBFD_MEETINGS_ENABLED': 'true', 'JBFD_MEETINGS_URL': settings['PUBLIC_URL'],
            'JBFD_MEETINGS_CONTROL_URL': 'http://jbfd-meet-test-prosody:5280/jbfd-control',
            'JBFD_MEETINGS_JWT_SECRET': settings['JWT_APP_SECRET'],
            'JBFD_MEETINGS_CONTROL_SECRET': key,
        }
        if args.enable_n8n:
            updates['JBFD_MEETINGS_N8N_WEBHOOK'] = 'https://n8n.jobforged.com/webhook/jbfd-test-meeting-events'
        replace(path, updates)
        print('Protected Test app settings prepared. Apply only through the Test deployment pipeline.')
    print('Test room control configured. Validate health, admission, moderation and restart persistence.')


if __name__ == '__main__':
    main()
