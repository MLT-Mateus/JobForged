#!/usr/bin/env python3
"""Idempotent Test-only server key provisioning; never prints or replaces a key."""
import os
from pathlib import Path
import re
import secrets
import tempfile

def provision(path):
    path=Path(path)
    if path.is_symlink() or not path.is_file() or path.stat().st_mode&0o777!=0o600:
        raise ValueError('Private Test environment file required')
    lines=path.read_text().splitlines()
    if [line for line in lines if line.startswith('APP_ENV=')]!=['APP_ENV=test']:
        raise ValueError('Explicit Test environment required')
    values=[line.split('=',1)[1] for line in lines if line.startswith('AUTH_SESSION_ENCRYPTION_KEY=')]
    if len(values)>1 or values and not re.fullmatch('[a-f0-9]{64}',values[0]):
        raise ValueError('Invalid session key configuration; preserving the existing file')
    if values:return
    descriptor,temporary=tempfile.mkstemp(prefix='.session-key-',dir=path.parent)
    try:
        with os.fdopen(descriptor,'w') as output:
            output.write('\n'.join(lines)+'\nAUTH_SESSION_ENCRYPTION_KEY='+secrets.token_hex(32)+'\n')
            output.flush();os.fsync(output.fileno())
        os.chmod(temporary,0o600);os.replace(temporary,path)
    finally:
        if os.path.exists(temporary):os.unlink(temporary)

if __name__=='__main__':
    provision('/opt/jbfd/test/.env')
    print('Test session encryption configuration ready')
