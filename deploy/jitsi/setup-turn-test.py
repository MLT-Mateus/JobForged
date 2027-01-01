#!/usr/bin/env python3
"""Add authenticated TURN/TLS on Test without restarting the shared proxy.

TLS terminates at the existing Traefik exact-SNI TCP router. The TURN service
has no published ports; relaying is restricted to the JVB on a dedicated link.
Run from an immutable reviewed checkout, only when Test has no active sessions.
"""
import ipaddress
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import time
import urllib.request

ROOT = Path('/opt/jbfd/meet-test')
NETWORK = 'jbfd-meet-test-turn'
SUBNET = '192.168.240.0/28'
TURN_IP, JVB_IP = '192.168.240.2', '192.168.240.3'
HOST = 'turn.test.jobforged.com'
IMAGE = 'coturn/coturn:4.19.2-r0-alpine@sha256:974824bdefa8759b7aa4508daf5066fdd9f5411e925055b6132fb2904aecca01'


def replace_env(path, updates):
    lines = path.read_text().splitlines()
    lines = [line for line in lines if line.split('=', 1)[0] not in updates]
    temporary = path.with_suffix('.pending')
    temporary.write_text('\n'.join(lines+[f'{key}={value}' for key, value in updates.items()])+'\n')
    temporary.chmod(0o600)
    os.replace(temporary, path)


def compose_text():
    # No catch-all SNI, host-mode networking, Docker socket or public relay ports.
    return f'''services:
  jvb:
    networks:
      meet.jitsi: {{}}
      turnrelay: {{ipv4_address: {JVB_IP}}}
  turn:
    image: {IMAGE}
    restart: unless-stopped
    read_only: true
    user: "65534:65534"
    cap_drop: [ALL]
    cap_add: [NET_BIND_SERVICE]
    security_opt: [no-new-privileges:true]
    mem_limit: 128m
    cpus: 0.25
    pids_limit: 64
    tmpfs: ['/tmp:size=8m,mode=1777', '/var/lib/coturn:size=8m,mode=1777']
    volumes: ['./turn/turnserver.conf:/etc/coturn/turnserver.conf:ro']
    command: ['-c', '/etc/coturn/turnserver.conf']
    networks:
      turnrelay: {{ipv4_address: {TURN_IP}}}
      ingress: {{}}
    labels:
      traefik.enable: "true"
      traefik.docker.network: jobforged_jobforged_network
      traefik.tcp.routers.jbfd-turn-test.rule: HostSNI(`{HOST}`)
      traefik.tcp.routers.jbfd-turn-test.entrypoints: websecure
      traefik.tcp.routers.jbfd-turn-test.tls: "true"
      traefik.tcp.routers.jbfd-turn-test.tls.certresolver: letsencrypt
      traefik.tcp.routers.jbfd-turn-test.service: jbfd-turn-test
      traefik.tcp.routers.jbfd-turn-test.middlewares: jbfd-turn-test-limit
      traefik.tcp.middlewares.jbfd-turn-test-limit.inflightconn.amount: "64"
      traefik.tcp.services.jbfd-turn-test.loadbalancer.server.port: "3478"
    logging:
      driver: json-file
      options: {{max-size: 5m, max-file: '3'}}
networks:
  turnrelay:
    name: {NETWORK}
    ipam:
      config: [{{subnet: {SUBNET}}}]
'''


def turn_config(secret):
    assert len(secret) == 64 and all(c in '0123456789abcdef' for c in secret)
    return f'''realm={HOST}
server-name={HOST}
listening-port=3478
listening-ip=0.0.0.0
relay-ip={TURN_IP}
min-port=49160
max-port=49231
fingerprint
use-auth-secret
static-auth-secret={secret}
no-cli
no-tls
no-dtls
no-udp
no-tcp-relay
no-multicast-peers
denied-peer-ip=0.0.0.0-255.255.255.255
denied-peer-ip=::-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff
allowed-peer-ip={JVB_IP}
total-quota=32
max-bps=1000000
bps-capacity=6000000
max-allocate-lifetime=600
relay-threads=1
no-rfc5780
no-software-attribute
log-file=stdout
simple-log
pidfile=/tmp/turnserver.pid
'''


def main():
    assert os.geteuid() == 0, 'Root required'
    os.umask(0o077)
    env = ROOT/'.env'
    settings = dict(line.split('=', 1) for line in env.read_text().splitlines() if '=' in line and not line.startswith('#'))
    assert settings.get('PUBLIC_URL') == 'https://meet.test.jobforged.com'
    assert socket.gethostbyname(HOST) == '187.77.229.27', 'Test-only DNS must be ready'
    with urllib.request.urlopen('https://test.jobforged.com/api/health', timeout=10) as response:
        assert json.load(response)['environment'] == 'test'
    # Check both open app records and the native occupants before any recreation.
    count = subprocess.check_output(['docker', 'exec', 'supabase-db', 'psql', '-XAt', '-U', 'supabase_admin', '-d', 'postgres', '-c',
        "select count(*) from app_private.company_meetings where status in ('waiting','active') and deleted_at is null"], text=True).strip()
    assert count == '0', 'End/archive Test meetings before changing media topology'
    key = (ROOT/'config/prosody/config/jbfd-control.key').read_text().strip()
    ip = subprocess.check_output(['docker', 'inspect', '--format', '{{(index .NetworkSettings.Networks "jbfd-test-internal").IPAddress}}', 'jbfd-meet-test-prosody-1'], text=True).strip()
    data = json.dumps(dict(operation='health', timestamp=int(time.time()), nonce=secrets.token_hex(16))).encode()
    request = urllib.request.Request('http://'+ip+':5280/jbfd-control', data=data, headers={'Host': 'jbfd-meet-test-prosody', 'Content-Type': 'application/json', 'x-jbfd-signature': hmac.new(key.encode(), data, hashlib.sha256).hexdigest()})
    with urllib.request.urlopen(request, timeout=5) as response:
        assert json.load(response)['activeConnections'] == 0, 'Native Test connections are still active'
    networks = json.loads(subprocess.check_output(['docker', 'network', 'inspect', *subprocess.check_output(['docker', 'network', 'ls', '-q'], text=True).split()], text=True))
    for network in networks:
        if network['Name'] == NETWORK:
            assert network['IPAM']['Config'][0]['Subnet'] == SUBNET
        else:
            for item in network.get('IPAM', {}).get('Config') or []:
                if item.get('Subnet'):
                    other = ipaddress.ip_network(item['Subnet'])
                    assert other.version != 4 or not ipaddress.ip_network(SUBNET).overlaps(other), 'TURN subnet conflicts with another stack'
    secret_file = ROOT/'turn-secret'
    if not secret_file.exists():
        secret_file.write_text(secrets.token_hex(32))
    secret_file.chmod(0o600)
    secret = secret_file.read_text().strip()
    (ROOT/'turn').mkdir(mode=0o700, exist_ok=True)
    config = ROOT/'turn/turnserver.conf'
    config.write_text(turn_config(secret))
    config.chmod(0o644)  # Root-only host parent; non-root container reads its bind mount.
    override = ROOT/'turn.override.yml'
    override.write_text(compose_text())
    custom = ROOT/'config/jvb/custom-jvb.conf'
    policy = '# Managed JobForged Test media budget\nvideobridge.cc.jvb-last-n = 4\n'
    assert not custom.exists() or not custom.read_text().strip() or custom.read_text() == policy, 'Review existing JVB custom configuration first'
    custom.write_text(policy)
    custom.chmod(0o644)
    custom.parent.chmod(0o755)  # Bind-mount root is traversable by the official UID 1000.
    replace_env(env, {'TURNS_HOST': HOST, 'TURNS_PORT': '443', 'TURN_TTL': '86400', 'TURN_CREDENTIALS': secret,
        'MAX_PARTICIPANTS': '6', 'MAX_BRIDGE_PARTICIPANTS': '6',
        'JVB_ADVERTISE_IPS': '187.77.229.27,'+JVB_IP})
    command = ['docker', 'compose', '-p', 'jbfd-meet-test', '--env-file', str(env), '-f', str(ROOT/'docker-compose.yml'), '-f', str(ROOT/'test.override.yml'), '-f', str(override)]
    subprocess.run(command+['config', '--quiet'], check=True, cwd=ROOT)
    subprocess.run(command+['pull', 'turn'], check=True, cwd=ROOT)
    subprocess.run(command+['up', '-d', '--no-deps', '--force-recreate', 'jvb', 'turn', 'prosody', 'jicofo'], check=True, cwd=ROOT)
    print(json.dumps({'environment': 'test', 'turnTLS': HOST+':443', 'relayPeer': 'Test JVB only', 'noPublishedTURNPorts': True, 'image': IMAGE}))


if __name__ == '__main__':
    main()

