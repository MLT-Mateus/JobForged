#!/usr/bin/env python3
"""Bounded, read-only metrics; safety stop can close only an explicit QA cohort.

Run on the existing VPS. Never stops a container or changes Live. A safety stop
persists denial in Prosody for the synthetic rooms, then exits. The caller must
finish/archive those meetings using the application. Metrics contain no secrets.
"""
import argparse
import hashlib
import hmac
import json
from pathlib import Path
import re
import secrets
import subprocess
import time
import urllib.request


def docker_ip(name, network):
    return subprocess.check_output(['docker', 'inspect', '--format',
        '{{(index .NetworkSettings.Networks "'+network+'").IPAddress}}', name], text=True).strip()


def get_json(url, timeout=3):
    with urllib.request.urlopen(url, timeout=timeout) as response:
        return json.load(response)


def cpu_ticks():
    ticks = list(map(int, Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
    return sum(ticks), ticks[3]+ticks[4]


def close_qa(run):
    # The run is a validated hex identifier and the tenant names must match in full.
    query = """select coalesce(json_agg(json_build_object('room',m.room,'revision',m.revision)),'[]')
     from app_private.company_meetings m join public.companies c on c.id=m.company_id
     where c.name in ('QA Jitsi %s · A','QA Jitsi %s · B')
     and m.deleted_at is null and m.status in ('waiting','active') and m.revision>0""" % (run, run)
    rows = json.loads(subprocess.check_output(['docker', 'exec', 'supabase-db', 'psql', '-XAt', '-U', 'supabase_admin', '-d', 'postgres', '-c', query], text=True))
    assert len(rows) <= 4
    key = Path('/opt/jbfd/meet-test/config/prosody/config/jbfd-control.key').read_text().strip()
    address = 'http://'+docker_ip('jbfd-meet-test-prosody-1', 'jbfd-test-internal')+':5280/jbfd-control'
    closed = 0
    for room in rows:
        assert re.fullmatch('jf[a-f0-9]{64}', room['room'])
        data = json.dumps(dict(operation='end', room=room['room'], revision=room['revision'], timestamp=int(time.time()), nonce=secrets.token_hex(16))).encode()
        request = urllib.request.Request(address, data=data, headers={'Host': 'jbfd-meet-test-prosody', 'Content-Type': 'application/json', 'x-jbfd-signature': hmac.new(key.encode(), data, hashlib.sha256).hexdigest()})
        with urllib.request.urlopen(request, timeout=5) as response:
            closed += int(json.load(response).get('closed') is True)
    return closed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--run', required=True)
    parser.add_argument('--seconds', type=int, default=3600)
    args = parser.parse_args()
    assert re.fullmatch('[a-f0-9]{10}', args.run)
    assert 30 <= args.seconds <= 5400
    baseline = get_json('https://jobforged.com/api/health')
    assert baseline['environment'] == 'live' and baseline['status'] == 'ok'
    jvb = 'http://'+docker_ip('jbfd-meet-test-jvb-1', 'jbfd-meet-test_meet.jitsi')+':8080/colibri/stats'
    before = cpu_ticks()
    deadline, violations = time.monotonic()+args.seconds, 0
    while time.monotonic() < deadline:
        time.sleep(5)
        now = cpu_ticks()
        cpu = 100*(1-(now[1]-before[1])/max(1, now[0]-before[0]))
        before = now
        memory = dict((line.split(':')[0], int(line.split()[1])) for line in Path('/proc/meminfo').read_text().splitlines())
        sample = {'at': int(time.time()), 'cpuPercent': round(cpu, 2), 'availableMB': memory['MemAvailable']//1024}
        healthy = True
        for env, host in [('test', 'test.jobforged.com'), ('live', 'jobforged.com')]:
            start = time.monotonic()
            try:
                health = get_json('https://'+host+'/api/health')
                good = health['status'] == 'ok' and health['environment'] == env
                if env == 'live':
                    good = good and health['commit'] == baseline['commit']
                sample[env] = {'ok': good, 'ms': round(1000*(time.monotonic()-start))}
                healthy = healthy and good
            except Exception:
                sample[env] = {'ok': False}
                healthy = False
        try:
            bridge = get_json(jvb)
            keys = ['conferences', 'participants', 'stress_level', 'bit_rate_download', 'bit_rate_upload', 'rtt_aggregate', 'loss_rate_download', 'loss_rate_upload', 'num_eps_no_msg_transport_after_delay', 'total_ice_failed', 'total_ice_succeeded', 'threads']
            sample['jvb'] = {key: bridge[key] for key in keys if key in bridge}
        except Exception:
            sample['jvbMetricsAvailable'] = False
        unsafe = cpu > 90 or sample['availableMB'] < 900 or not healthy
        violations = violations+1 if unsafe else 0
        print(json.dumps(sample), flush=True)
        if violations >= 3:
            print(json.dumps({'safetyStop': True, 'closedQARooms': close_qa(args.run)}), flush=True)
            return
    print(json.dumps({'boundedMonitorComplete': True}), flush=True)


if __name__ == '__main__':
    main()
