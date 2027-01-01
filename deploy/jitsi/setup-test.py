#!/usr/bin/env python3
"""Provision only the isolated Jitsi Test stack. Secrets never leave the VPS.

Run as root after auditing host ports/resources and creating the Test DNS record.
Does not modify the application, databases, shared proxy or Live.
"""
import hashlib
import os
from pathlib import Path
import secrets
import subprocess
import urllib.request

VERSION = 'stable-11653'
UPSTREAM_SHA256 = '382fa36982fafd42e754bbeb63b5c30aa13a94e402fee07061f9c4e91644c6b0'
ROOT = Path('/opt/jbfd/meet-test')
HOST = 'meet.test.jobforged.com'

OVERRIDE = '''services:
  web:
    ports: !reset []
    mem_limit: 160m
    cpus: 0.25
    networks:
      meet.jitsi: {}
      ingress: {}
    labels:
      traefik.enable: "true"
      traefik.docker.network: jobforged_jobforged_network
      traefik.http.routers.jbfd-meet-test.rule: Host(`meet.test.jobforged.com`)
      traefik.http.routers.jbfd-meet-test.entrypoints: websecure
      traefik.http.routers.jbfd-meet-test.tls: "true"
      traefik.http.routers.jbfd-meet-test.tls.certresolver: letsencrypt
      traefik.http.routers.jbfd-meet-test.service: jbfd-meet-test
      traefik.http.services.jbfd-meet-test.loadbalancer.server.port: "8000"
      traefik.http.routers.jbfd-meet-test-http.rule: Host(`meet.test.jobforged.com`)
      traefik.http.routers.jbfd-meet-test-http.entrypoints: web
      traefik.http.routers.jbfd-meet-test-http.middlewares: jbfd-meet-test-https
      traefik.http.middlewares.jbfd-meet-test-https.redirectscheme.scheme: https
      traefik.http.middlewares.jbfd-meet-test-https.redirectscheme.permanent: "true"
    logging: &logs
      driver: json-file
      options: {max-size: 5m, max-file: '3'}
  prosody:
    mem_limit: 192m
    cpus: 0.3
    networks:
      meet.jitsi: {aliases: [xmpp.meet.jitsi]}
      application: {aliases: [jbfd-meet-test-prosody]}
    logging: *logs
  jicofo:
    ports: !reset []
    mem_limit: 384m
    cpus: 0.35
    logging: *logs
  jvb:
    ports: !override ['10000:10000/udp']
    mem_limit: 768m
    cpus: 0.8
    logging: *logs
networks:
  ingress:
    external: true
    name: jobforged_jobforged_network
  application:
    external: true
    name: jbfd-test-internal
'''


def main():
    if os.geteuid() != 0:
        raise SystemExit('Root required')
    os.umask(0o077)
    # Do not silently take over a stack managed elsewhere.
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    compose = ROOT / 'docker-compose.yml'
    data = urllib.request.urlopen(
        f'https://raw.githubusercontent.com/jitsi/docker-jitsi-meet/{VERSION}/docker-compose.yml',
        timeout=30).read()
    if hashlib.sha256(data).hexdigest() != UPSTREAM_SHA256:
        raise SystemExit('Upstream checksum mismatch; no deployment')
    if compose.exists() and compose.read_bytes() != data:
        raise SystemExit('Unexpected existing Compose; inspect before replacing')
    compose.write_bytes(data)
    (ROOT / 'test.override.yml').write_text(OVERRIDE)
    config = ROOT / 'config'
    for folder in ['web', 'web/custom-ca', 'prosody/config', 'prosody/custom-ca',
                   'prosody/prosody-plugins-custom', 'jicofo/custom-ca', 'jvb/custom-ca',
                   'storage/prosody', 'storage/web', 'storage/transcripts',
                   'tmp/web-load-test']:
        path = config / folder
        path.mkdir(parents=True, exist_ok=True)
        path.chmod(0o755)
        if folder.startswith(('storage/', 'tmp/')):
            os.chown(path, 1000, 1000)
    env = ROOT / '.env'
    if not env.exists():
        settings = dict(
            CONFIG=str(config), JITSI_IMAGE_VERSION=VERSION,
            HTTP_PORT='127.0.0.1:8800', HTTPS_PORT='127.0.0.1:8843',
            PUBLIC_URL=f'https://{HOST}', TZ='America/Sao_Paulo',
            ENABLE_AUTH='1', AUTH_TYPE='jwt', ENABLE_GUESTS='0', JWT_ALLOW_EMPTY='0',
            JWT_APP_ID='jbfd-test', JWT_APP_SECRET=secrets.token_hex(48),
            JWT_ACCEPTED_ISSUERS='jbfd-test', JWT_ACCEPTED_AUDIENCES='jitsi',
            JWT_ENABLE_DOMAIN_VERIFICATION='1',
            XMPP_DOMAIN=HOST, XMPP_AUTH_DOMAIN=f'auth.{HOST}',
            XMPP_MUC_DOMAIN=f'muc.{HOST}', XMPP_INTERNAL_MUC_DOMAIN=f'internal-muc.{HOST}',
            XMPP_MUC_MODULES='token_affiliation', ENABLE_AUTO_OWNER='0',
            ENABLE_AUTO_LOGIN='0', JICOFO_ENABLE_AUTH='0',
            JICOFO_AUTH_PASSWORD=secrets.token_hex(32), JVB_AUTH_PASSWORD=secrets.token_hex(32),
            JICOFO_MAX_MEMORY='192m', VIDEOBRIDGE_MAX_MEMORY='384m',
            JICOFO_ENABLE_REST='1', JICOFO_ENABLE_HEALTH_CHECKS='1', COLIBRI_REST_ENABLED='1',
            MAX_PARTICIPANTS='12', MAX_BRIDGE_PARTICIPANTS='12',
            JVB_ADVERTISE_IPS='187.77.229.27', JVB_PORT='10000', JVB_DISABLE_STUN='1',
            ENABLE_P2P='0', ENABLE_LOBBY='1', ENABLE_END_CONFERENCE='1',
            ENABLE_BREAKOUT_ROOMS='0', ENABLE_RECORDING='0', ENABLE_TRANSCRIPTIONS='0',
            ENABLE_LIVESTREAMING='0', ENABLE_WELCOME_PAGE='0', ENABLE_CLOSE_PAGE='0',
            ENABLE_LETSENCRYPT='0', DISABLE_HTTPS='1', ENABLE_HTTP_REDIRECT='0',
            NGINX_WORKER_PROCESSES='1', DEFAULT_LANGUAGE='pt-BR',
            LOG_LEVEL='warn', RESTART_POLICY='unless-stopped',
        )
        env.write_text(''.join(f'{k}={v}\n' for k, v in settings.items()))
        env.chmod(0o600)
    command = ['docker', 'compose', '-p', 'jbfd-meet-test', '--env-file', str(env),
               '-f', str(compose), '-f', str(ROOT / 'test.override.yml')]
    if (ROOT/'turn.override.yml').exists():
        command += ['-f', str(ROOT/'turn.override.yml')]
    subprocess.run(command + ['config', '--quiet'], check=True, cwd=ROOT)
    subprocess.run(command + ['pull'], check=True, cwd=ROOT)
    subprocess.run(command + ['up', '-d'], check=True, cwd=ROOT)
    print('Jitsi Test provisioned; inspect runtime and validate real media before enabling the module.')


if __name__ == '__main__':
    main()
