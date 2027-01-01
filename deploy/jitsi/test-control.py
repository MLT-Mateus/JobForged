#!/usr/bin/env python3
"""Real Test-only control acceptance. Never exports credentials or participant data."""
import argparse
import hashlib
import hmac
import json
from pathlib import Path
import secrets
import subprocess
import time
import urllib.error
import urllib.request

ROOT = Path('/opt/jbfd/meet-test')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--restart', action='store_true')
    args = parser.parse_args()
    settings = dict(line.split('=', 1) for line in (ROOT/'.env').read_text().splitlines() if '=' in line)
    assert settings['PUBLIC_URL'] == 'https://meet.test.jobforged.com'
    key = (ROOT/'config/prosody/config/jbfd-control.key').read_text().strip()

    def address():
        ip = subprocess.check_output(['docker', 'inspect', '--format',
            '{{(index .NetworkSettings.Networks "jbfd-test-internal").IPAddress}}',
            'jbfd-meet-test-prosody-1'], text=True).strip()
        return 'http://'+ip+':5280/jbfd-control'

    def send(data, invalid=False, body=None):
        content = body or json.dumps(dict(timestamp=int(time.time()), nonce=secrets.token_hex(16), **data)).encode()
        signature = '0'*64 if invalid else hmac.new(key.encode(), content, hashlib.sha256).hexdigest()
        request = urllib.request.Request(address(), data=content, headers={
            'Host':'jbfd-meet-test-prosody', 'Content-Type':'application/json', 'x-jbfd-signature':signature})
        try:
            with urllib.request.urlopen(request, timeout=6) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as error:
            return error.code, None

    assert send({'operation':'health'}, invalid=True)[0] == 403
    body = json.dumps(dict(operation='health', timestamp=int(time.time()), nonce=secrets.token_hex(16))).encode()
    assert send({}, body=body)[0] == 200
    assert send({}, body=body)[0] == 409
    old = json.dumps(dict(operation='health', timestamp=int(time.time())-90, nonce=secrets.token_hex(16))).encode()
    assert send({}, body=old)[0] == 400
    room = 'jf'+secrets.token_hex(32)
    opened = dict(operation='open', room=room, revision=1, companyId='85000000-0000-4000-8000-000000000011', protected=True)
    status, result = send(opened)
    assert status == 200 and result['known'] and not result['closed'] and result['participants'] == 0
    assert send(dict(opened, protected=False))[1]['protected'], 'Late open disabled approval'
    assert send(dict(operation='end', room=room, revision=2))[1]['closed']
    assert send(opened)[0] == 409
    assert send(dict(opened, revision=2))[0] == 409
    print(json.dumps(dict(hmac=True, replayDenied=True, staleDenied=True, scopedControl=True, oldOpenDenied=True, protectionMonotonic=True)))
    if args.restart:
        _, health = send({'operation':'health'})
        if health.get('activeConnections') != 0:
            raise SystemExit('Active/unknown calls: Test Prosody restart intentionally refused')
        subprocess.run(['docker', 'restart', 'jbfd-meet-test-prosody-1'], check=True, stdout=subprocess.DEVNULL)
        for _ in range(30):
            try:
                status, result = send(dict(operation='status', room=room))
                if status == 200:
                    break
            except (OSError, ValueError):
                pass
            time.sleep(1)
        assert result['known'] and result['closed'] and result['revision'] == 2
        assert send(opened)[0] == 409
        print(json.dumps(dict(testProsodyRestart=True, durableClosedState=True, oldOpenDeniedAfterRestart=True)))
    with urllib.request.urlopen('https://meet.test.jobforged.com/external_api.js', timeout=10) as response:
        assert response.status == 200
    print(json.dumps(dict(trustedTLS=True, externalAPI=True)))


if __name__ == '__main__':
    main()
