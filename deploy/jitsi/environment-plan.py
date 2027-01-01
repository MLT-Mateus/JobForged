#!/usr/bin/env python3
"""Read-only promotion plan. This command cannot provision or modify Live."""
import argparse
import json

parser = argparse.ArgumentParser()
parser.add_argument('environment', choices=['test', 'live'])
environment = parser.parse_args().environment
print(json.dumps({
    'environment': environment,
    'project': 'jbfd-meet-'+environment,
    'publicURL': 'https://meet.'+('test.' if environment == 'test' else '')+'jobforged.com',
    'root': '/opt/jbfd/meet-'+environment,
    'udpPort': 10000 if environment == 'test' else 20000,
    'applicationNetwork': 'jbfd-'+environment+'-internal',
    'controlAlias': 'jbfd-meet-'+environment+'-prosody',
    'issuer': 'jbfd-'+environment,
    'officialJitsiVersion': 'stable-11653',
    'secrets': 'Generate independent server-only JWT/control/service secrets; never copy Test secrets',
    'application': 'Promote the exact healthy Test app/gateway SHA and images after approved migrations and backup',
    'n8nWebhookPath': 'jbfd-'+environment+'-meeting-events',
    'requires': ['resource/port audit', 'separate volumes and credentials', 'TLS and media validation'] +
        (['explicit user approval', 'protected jbfd-live approval', 'verified Live backup', 'approved DNS provisioning'] if environment == 'live' else []),
    'mutationsPerformed': False,
}, ensure_ascii=False, indent=2))
