#!/usr/bin/env python3
"""One-time, owner-requested recovery of existing Test domain bindings.

Preserves ownership proofs. DNS/TLS activation remains the reconciler's job.
The audit marker prevents a later deliberate disconnect from being undone.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import time
import uuid

from environment_profiles import Environment, verified_backup

HOSTS = ('job.mantevida.com', 'job.hitori.agency')
RECOVERY = 'restore-mantevida-hitori-test-20261231'


def recent_backup():
    for receipt in sorted(Path('/opt/jbfd/backups/security').glob('test-*/offsite-receipt.json'), reverse=True):
        try:
            return verified_backup(Environment('test'), receipt.parent)
        except (OSError, ValueError, KeyError):
            continue
    raise RuntimeError('Verified recent Test backup required')


def recover(worker):
    names = ','.join("'" + host + "'" for host in HOSTS)
    completed = set(json.loads(worker.sql("""select coalesce(json_agg(distinct (details->>'hostname')),'[]')
      from public.company_audit_events where action='domain.recovered'
      and details->>'recovery'='%s' and details->>'hostname' in (%s);""" % (RECOVERY, names))))
    if all(host in completed for host in HOSTS):
        return {'environment': 'test', 'domainRecovery': RECOVERY, 'restored': []}
    rows = json.loads(worker.sql("""select coalesce(json_agg(x),'[]') from (
      select d.*,c.operational_status,p.is_public,
        exists(select 1 from app_private.company_domain_requests r
          where r.company_id=d.company_id or r.hostname=d.hostname) as has_request
      from public.company_domains d join public.companies c on c.id=d.company_id
      left join public.company_portals p on p.company_id=c.id
      where d.hostname in (%s))x;""" % names))
    selected = []
    for host in HOSTS:
        if host in completed:
            continue
        bindings = [row for row in rows if row['hostname'] == host]
        if len(bindings) != 1:
            raise RuntimeError('Existing unique domain binding required')
        row = bindings[0]
        if row['status'] != 'disabled':
            continue
        if row['operational_status'] != 'active' or row['is_public'] is not True or row['has_request']:
            raise RuntimeError('Domain recovery conflicts with current publication intent')
        if not worker.valid_proof(row):
            raise RuntimeError('Current DNS ownership and target must be verified')
        # These identities originate in the database, but validate before SQL use.
        uuid.UUID(row['company_id'])
        if type(row['version']) is not int or row['version'] < 0:
            raise RuntimeError('Invalid domain version')
        selected.append(row)
    if selected:
        recent_backup()
    restored = []
    for row in selected:
        host, company, version = row['hostname'], str(uuid.UUID(row['company_id'])), row['version']
        changed = worker.sql("""with target as (
          select d.company_id from public.company_domains d
          join public.companies c on c.id=d.company_id
          join public.company_portals p on p.company_id=c.id
          where d.company_id='%s' and d.hostname='%s' and d.version=%d
            and d.status='disabled' and c.operational_status='active' and p.is_public
            and not exists(select 1 from app_private.company_domain_requests r
              where r.company_id=d.company_id or r.hostname=d.hostname)
            and not exists(select 1 from public.company_audit_events a
              where a.company_id=d.company_id and a.action='domain.recovered'
              and a.details->>'recovery'='%s' and a.details->>'hostname'=d.hostname)
          for update of d,c
        ), changed as (
          update public.company_domains d set status='pending',version=d.version+1,
            requested_at=now(),verified_at=null,checked_at=null
          from target where d.company_id=target.company_id returning d.company_id
        ) insert into public.company_audit_events(company_id,action,target_id,details)
          select company_id,'domain.recovered',company_id,
            jsonb_build_object('hostname','%s','recovery','%s','reason','owner-requested Test recovery')
          from changed returning 1;""" % (company, host, version, RECOVERY, host, RECOVERY))
        if changed.strip() != '1':
            raise RuntimeError('Domain binding changed concurrently; recovery stopped')
        restored.append(host)
    if restored:
        # Uses the normal exact-proof checks and HTTPS readiness, without forcing active.
        worker.reconcile()
    return {'environment': 'test', 'domainRecovery': RECOVERY, 'restored': restored}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('revision')
    options = parser.parse_args()
    release = Path(__file__).resolve().parents[2]
    if not re.fullmatch('[a-f0-9]{40}', options.revision) or release != Path('/opt/jbfd/releases') / options.revision:
        raise RuntimeError('Expected immutable release required')
    if os.geteuid() != 0:
        raise RuntimeError('Root operator required')
    os.umask(0o077)
    revision = subprocess.run(['git', '-C', str(release), 'rev-parse', 'HEAD'], check=True,
                              capture_output=True, text=True, timeout=15).stdout.strip()
    image = subprocess.run(['docker', 'inspect', '--format', '{{.Config.Image}}', 'jbfd-test-app-1'],
                           check=True, capture_output=True, text=True, timeout=15).stdout.strip()
    if revision != options.revision or image != 'ghcr.io/mlt-mateus/jobforged:' + revision:
        raise RuntimeError('Approved Test revision required')
    spec = importlib.util.spec_from_file_location('test_domain_worker', Path(__file__).with_name('reconcile-test-domains.py'))
    worker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(worker)
    import fcntl
    with open('/run/lock/jbfd-test-domains.lock', 'w') as lock:
        for attempt in range(15):
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if attempt == 14:
                    raise RuntimeError('Domain reconciler busy')
                time.sleep(2)
        print(json.dumps(recover(worker)))


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, ValueError, KeyError, subprocess.SubprocessError):
        print(json.dumps({'environment': 'test', 'domainRecovery': 'blocked; ownership, version or backup precondition failed'}))
        raise SystemExit(1)
