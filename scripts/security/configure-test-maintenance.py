#!/usr/bin/env python3
"""Versioned, Test-only bounded orphan worker. Root SSH remains recovery path."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from environment_profiles import Environment, authorize_live

def run(args):
    return subprocess.run(args,check=True,capture_output=True,text=True).stdout.strip()

def configure_domains(release, domain_worker=Path('/opt/jbfd/bin/reconcile-test-domains.py'), units=Path('/etc/systemd/system')):
    """Pin periodic monitoring to this reviewed worker, replacing its file atomically."""
    domain_worker.parent.mkdir(mode=0o700,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=domain_worker.parent,delete=False) as stream:
        temporary=Path(stream.name)
    try:
        shutil.copyfile(release/'scripts/security/reconcile-test-domains.py',temporary)
        temporary.chmod(0o700);os.replace(temporary,domain_worker)
    finally:
        temporary.unlink(missing_ok=True)
    service=units/'jbfd-test-domains.service';timer=units/'jbfd-test-domains.timer'
    if service.exists() and 'reconcile-test-domains.py' not in service.read_text():
        raise RuntimeError('Unexpected domain service ownership')
    service.write_text('[Unit]\nDescription=JobForged Test domain monitoring and activation\nAfter=docker.service network-online.target\nWants=network-online.target\n[Service]\nType=oneshot\nUser=root\nUMask=0077\nExecStart=/usr/bin/python3 '+str(domain_worker)+' --apply\nTimeoutStartSec=300\n')
    timer.write_text('[Unit]\nDescription=JobForged Test domain monitoring\n[Timer]\nOnBootSec=60\nOnUnitInactiveSec=300\nUnit=jbfd-test-domains.service\n[Install]\nWantedBy=timers.target\n')
    run(['systemd-analyze','verify',str(service),str(timer)])
    run(['systemctl','daemon-reload']);run(['systemctl','enable','--now','jbfd-test-domains.timer'])
    run(['systemctl','start','jbfd-test-domains.service'])

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--environment',choices=['test','live'],default='test');parser.add_argument('--authorization');options=parser.parse_args()
    environment=Environment(options.environment)
    if os.geteuid()!=0:raise SystemExit('Root required')
    os.umask(0o077)
    release=Path(__file__).resolve().parents[2]
    if str(release.parent)!='/opt/jbfd/releases':raise SystemExit('Versioned release required')
    revision=run(['git','-C',str(release),'rev-parse','HEAD'])
    authorize_live(environment,revision,options.authorization)
    run(['bash',str(release/'scripts/supabase-migrate.sh'),environment.name,'--check'])
    if environment.name=='live':
        approval=json.loads(Path(options.authorization).read_text())
        record={'environment':'live','revision':revision,'scopes':['consistent-backup','bounded-orphan-maintenance'],'approval_reference':approval['approval_reference']}
        Path('/opt/jbfd/security-work/live-maintenance-approved.json').write_text(json.dumps(record))
    tools=Path('/opt/jbfd/security-work')/('live-tools' if environment.name=='live' else '')
    tools.mkdir(mode=0o700,exist_ok=True)
    target=tools/'record-offsite-copy.py'
    shutil.copyfile(release/'scripts/security/record-offsite-copy.py',target);target.chmod(0o600)
    for name in ['test-recovery-drill.py','recovery_drill.py','environment_profiles.py']:
        backup_tool=tools/name
        shutil.copyfile(release/'scripts/security'/name,backup_tool);backup_tool.chmod(0o600)
    service='''[Unit]
Description=JobForged Test verified orphan quarantine
After=docker.service
Requires=docker.service
[Service]
Type=oneshot
User=root
UMask=0077
ExecStart=/usr/bin/python3 {worker} --environment {environment} --revision {revision}
TimeoutStartSec=180
MemoryMax=192M
CPUQuota=20%
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/jbfd/security-work
PrivateTmp=true
'''.format(worker=release/'scripts/security/quarantine-test-orphans.py',environment=environment.name,revision=revision)
    service=service.replace('JobForged Test','JobForged '+environment.name)
    timer='''[Unit]
Description=JobForged Test hourly bounded orphan maintenance
[Timer]
OnCalendar=hourly
RandomizedDelaySec=300
Persistent=true
Unit=jbfd-test-orphan-maintenance.service
[Install]
WantedBy=timers.target
'''
    timer=timer.replace('JobForged Test','JobForged '+environment.name).replace('jbfd-test-', 'jbfd-'+environment.name+'-')
    service_path='/etc/systemd/system/jbfd-'+environment.name+'-orphan-maintenance.service'
    timer_path='/etc/systemd/system/jbfd-'+environment.name+'-orphan-maintenance.timer'
    Path(service_path).write_text(service)
    Path(timer_path).write_text(timer)
    run(['systemd-analyze','verify',service_path,timer_path])
    run(['systemctl','daemon-reload']);run(['systemctl','enable','--now','jbfd-'+environment.name+'-orphan-maintenance.timer'])
    if environment.name=='test':
        configure_domains(release)
    print(json.dumps({'environment':environment.name,'timer':'jbfd-'+environment.name+'-orphan-maintenance.timer','maximum_files_per_run':20,'abandoned_grace_hours':24,'quarantine_days':7,'purge_requires_recent_verified_offsite_copy':True}))

if __name__=='__main__':main()
