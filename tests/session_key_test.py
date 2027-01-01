import importlib.util
import os
from pathlib import Path
import tempfile
import unittest

source=Path(__file__).resolve().parents[1]/'scripts/security/configure-test-session-key.py'
spec=importlib.util.spec_from_file_location('session_key',source)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

@unittest.skipUnless(os.name=='posix','Private file mode requires POSIX')
class SessionKeyTests(unittest.TestCase):
    def test_idempotent_and_preserves_unrelated_configuration(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'.env';path.write_text('APP_ENV=test\nOTHER=preserved\n');path.chmod(0o600)
            module.provision(path);first=path.read_bytes();module.provision(path)
            self.assertEqual(first,path.read_bytes());self.assertIn(b'OTHER=preserved',first)
            self.assertEqual(path.stat().st_mode&0o777,0o600)
            self.assertRegex(first.decode().split('AUTH_SESSION_ENCRYPTION_KEY=')[1].strip(),r'^[a-f0-9]{64}$')
    def test_rejects_invalid_duplicate_or_public_key_files(self):
        for body,mode in [('AUTH_SESSION_ENCRYPTION_KEY=invalid\n',0o600),('AUTH_SESSION_ENCRYPTION_KEY='+('a'*64)+'\nAUTH_SESSION_ENCRYPTION_KEY='+('b'*64)+'\n',0o600),('APP_ENV=test\n',0o644)]:
            with self.subTest(mode=mode),tempfile.TemporaryDirectory() as directory:
                path=Path(directory)/'.env';path.write_text(body);path.chmod(mode)
                with self.assertRaises(ValueError):module.provision(path)
                self.assertEqual(path.read_text(),body)
if __name__=='__main__':unittest.main()
