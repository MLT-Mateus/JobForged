#!/usr/bin/env python3
"""Read-only diagnosis of the three reported Test portals. Never emits DNS proofs."""
import importlib.util
import hashlib
import json
from pathlib import Path
import subprocess

HOSTS = ('job.mantevida.com', 'job.hitori.agency', 'job.koraxhub.com')


def run(args):
    return subprocess.run(args, check=True, capture_output=True, text=True, timeout=30).stdout.strip()


def report():
    # Fixed Test identities: this script never selects Live or accepts SQL input.
    hosts_sql = ','.join("'" + host + "'" for host in HOSTS)
    statement = """select coalesce(json_agg(x),'[]') from (
      select d.hostname,d.verification_token,d.status,d.checked_at,
        c.operational_status,p.is_public,'current' as source,
        (select coalesce(json_agg(a),'[]') from (
          select action,created_at,(actor_user_id is not null) as user_action
          from public.company_audit_events where company_id=d.company_id
          and action like 'domain.%%' order by created_at desc,id desc limit 12)a) as audit
      from public.company_domains d join public.companies c on c.id=d.company_id
      left join public.company_portals p on p.company_id=c.id
      where d.hostname in (%s)
      union all
      select d.hostname,d.verification_token,d.status,d.checked_at,
        c.operational_status,p.is_public,'request' as source,
        (select coalesce(json_agg(a),'[]') from (
          select action,created_at,(actor_user_id is not null) as user_action
          from public.company_audit_events where company_id=d.company_id
          and action like 'domain.%%' order by created_at desc,id desc limit 12)a) as audit
      from app_private.company_domain_requests d join public.companies c on c.id=d.company_id
      left join public.company_portals p on p.company_id=c.id
      where d.hostname in (%s))x;""" % (hosts_sql, hosts_sql)
    rows = json.loads(subprocess.run(
        ['docker', 'exec', '-i', 'supabase-db', 'psql', '-XqAt', '-U', 'supabase_admin',
         '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], input=statement,
        check=True, capture_output=True, text=True, timeout=30).stdout)
    spec = importlib.util.spec_from_file_location('test_domain_worker', Path(__file__).with_name('reconcile-test-domains.py'))
    worker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(worker)
    try:
        labels = json.loads(run(['docker', 'inspect', '--format', '{{json .Config.Labels}}', worker.NAME]))
    except (subprocess.SubprocessError, ValueError):
        labels = {}
    if not isinstance(labels, dict):
        labels = {}
    routes = [value for key, value in labels.items() if key.endswith('.rule')]
    results = []
    for host in HOSTS:
        bindings = []
        for row in rows:
            if row['hostname'] != host:
                continue
            try:
                proof_matches = 'jobforged-verification=' + row['verification_token'] in worker.records('_jobforged.' + host, 'TXT')
                target_verified = worker.valid_proof(row)
            except (subprocess.SubprocessError, RuntimeError):
                proof_matches = target_verified = None
            bindings.append({key: row[key] for key in ('source', 'status', 'checked_at', 'operational_status', 'is_public')})
            bindings[-1].update(proofMatches=proof_matches, dnsVerified=target_verified)
            bindings[-1]['audit'] = row.get('audit', [])
        results.append({'hostname': host, 'bindings': bindings,
                        'routePresent': any('Host(`' + host + '`)' in rule for rule in routes)})
    try:
        units = run(['systemctl', 'list-unit-files', '--no-legend', '--no-pager'])
        domain_units = [line.split()[0] for line in units.splitlines()
                        if line.startswith('jbfd-') and 'domain' in line.split()[0]]
        timers = [{'unit': unit, 'state': subprocess.run(
                      ['systemctl', 'is-active', unit], capture_output=True, text=True,
                      timeout=30).stdout.strip()}
                  for unit in domain_units if unit.endswith('.timer')]
        services = [{'unit': unit, 'usesCurrentWorker': '/opt/jbfd/bin/reconcile-test-domains.py' in run(
                        ['systemctl', 'show', unit, '--property=ExecStart', '--value'])}
                    for unit in domain_units if unit.endswith('.service')]
    except subprocess.SubprocessError:
        timers = []
        services = []
    installed = Path('/opt/jbfd/bin/reconcile-test-domains.py')
    try:
        current_worker = hashlib.sha256(installed.read_bytes()).digest() == hashlib.sha256(Path(__file__).with_name('reconcile-test-domains.py').read_bytes()).digest()
    except OSError:
        current_worker = False
    return {'environment': 'test', 'domains': results, 'timers': timers,
            'services': services, 'installedWorkerMatchesRelease': current_worker}


if __name__ == '__main__':
    try:
        print(json.dumps(report()))
    except (subprocess.SubprocessError, ValueError, RuntimeError):
        # Provider and SQL errors can contain request details. Do not print them.
        print(json.dumps({'environment': 'test', 'domainDiagnostics': 'unavailable'}))
