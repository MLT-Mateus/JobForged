#!/usr/bin/env python3
"""Persistent official branding hooks; Test web only, no bundle/translation patches."""
import json
import os
import re
from pathlib import Path
import runpy
import subprocess

ROOT = Path('/opt/jbfd/meet-test')
MARKER = '// JobForged managed meeting experience\n'


def generated(policy):
    config = MARKER+'Object.assign(config,'+json.dumps(policy['config'])+');\n'
    config += "config.dynamicBrandingUrl='/jbfd-branding.json';\n"
    interface = MARKER+'Object.assign(interfaceConfig,'+json.dumps(policy['interface'])+');\n'
    nginx = '# JobForged managed meeting experience\n'
    for url, name in [('/jbfd-branding.json', 'branding.json'), ('/images/jbfd-symbol.svg', 'logo.svg'), ('/images/favicon.ico', 'favicon.ico'), ('/images/favicon.svg', 'logo.svg'), ('/images/apple-touch-icon.png', 'touch.png'), ('/title.html', 'title.html')]:
        nginx += 'location = '+url+' { alias /run/web/config/jbfd-assets/'+name+'; add_header Cache-Control "no-cache"; }\n'
    return config, interface, nginx


def native_theme(css):
    # Read approved tokens from the shared Design System instead of copying
    # brand colors into another palette maintained independently.
    def token(name):
        value = re.search(r'--jf-ui-'+name+r':\s*(#[a-fA-F0-9]{6})\s*;', css)
        assert value, 'Missing shared design token'
        return value.group(1)
    return {'palette': {'action01': token('brand-strong'), 'action01Hover': token('brand'), 'danger01': token('danger')}}


def main():
    assert os.geteuid() == 0, 'Root required'
    os.umask(0o077)
    source = Path(__file__).resolve().parents[2]
    control = runpy.run_path(str(Path(__file__).with_name('configure-test.py')))
    settings = control['values'](ROOT/'.env')
    assert settings.get('PUBLIC_URL') == 'https://meet.test.jobforged.com', 'Test only'
    control['require_idle']((ROOT/'config/prosody/config/jbfd-control.key').read_text().strip())
    policy = json.loads(Path(__file__).with_name('branding-policy.json').read_text())
    config, interface, nginx = generated(policy)
    web = ROOT/'config/web'
    changes = [(web/'custom-config.js', config), (web/'custom-interface_config.js', interface), (web/'nginx/custom-meet.conf', nginx)]
    # Do not discard a previous operator customization.
    for path, content in changes:
        if path.exists() and path.read_text().strip() and not path.read_text().startswith(MARKER if path.suffix == '.js' else '# JobForged managed meeting experience\n'):
            raise SystemExit('Existing unmanaged web customization; reconcile before installation')
    logo = (source/'public/brand/jobforged-symbol.svg').read_bytes()
    favicon = (source/'public/favicon.ico').read_bytes()
    touch = (source/'public/favicon-96x96.png').read_bytes()
    title = '<title>JobForged | Videochamada</title><meta property="og:title" content="JobForged"/><meta property="og:description" content="Videochamadas JobForged"/><meta name="description" content="Videochamadas JobForged"/><meta itemprop="name" content="JobForged"/><link rel="icon" href="images/jbfd-symbol.svg"/>'
    assets = web/'jbfd-assets'
    assets.mkdir(exist_ok=True, mode=0o755)
    assets.chmod(0o755)
    branding = {'logoImageUrl':'https://meet.test.jobforged.com/images/jbfd-symbol.svg', 'logoClickUrl':'https://test.jobforged.com', 'inviteDomain':'test.jobforged.com', 'customTheme': native_theme((source/'app/components/ui/ui.css').read_text())}
    for path, data in [(assets/'branding.json', json.dumps(branding).encode()), (assets/'logo.svg', logo), (assets/'favicon.ico', favicon), (assets/'touch.png', touch), (assets/'title.html', title.encode())]:
        path.write_bytes(data)
        path.chmod(0o644)
    for path, content in changes:
        path.parent.mkdir(exist_ok=True, mode=0o755)
        path.write_text(content)
        path.chmod(0o644)
    command = ['docker','compose','-p','jbfd-meet-test','--env-file',str(ROOT/'.env'),'-f',str(ROOT/'docker-compose.yml'),'-f',str(ROOT/'test.override.yml')]
    if (ROOT/'turn.override.yml').exists():
        command += ['-f',str(ROOT/'turn.override.yml')]
    subprocess.run(command+['config','--quiet'],check=True,cwd=ROOT)
    subprocess.run(command+['up','-d','--no-deps','--force-recreate','web'],check=True,cwd=ROOT)
    print('Official persistent branding installed on Test web only; validate UI, lobby and assets.')


if __name__ == '__main__':
    main()
