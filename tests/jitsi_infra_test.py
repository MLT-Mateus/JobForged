"""Security contracts for the generated TURN topology, without environment secrets."""
import importlib.util
import json
import os
import stat
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch, MagicMock

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('turn_setup', ROOT/'deploy/jitsi/setup-turn-test.py')
turn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(turn)
control_spec = importlib.util.spec_from_file_location('control_setup', ROOT/'deploy/jitsi/configure-test.py')
control_setup = importlib.util.module_from_spec(control_spec)
control_spec.loader.exec_module(control_setup)
brand_spec = importlib.util.spec_from_file_location('brand_setup', ROOT/'deploy/jitsi/branding-test.py')
brand_setup = importlib.util.module_from_spec(brand_spec)
brand_spec.loader.exec_module(brand_setup)


class BrandingTransactionTests(unittest.TestCase):
    def test_failed_public_verification_restores_old_hooks_and_removes_new_files(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            old, new, hook = base/'old', base/'new', base/'hook.js'
            old.write_bytes(b'previous logo')
            hook.write_text('previous hook')
            with patch.object(brand_setup.subprocess, 'run') as run, patch.object(brand_setup, 'verify_branding', side_effect=SystemExit('synthetic verification failure')):
                with self.assertRaises(SystemExit):
                    brand_setup.apply_managed(['docker','compose'], [(old,b'new logo'),(new,b'new file')], [(hook,'new hook')])
                self.assertEqual(run.call_count,3)
                self.assertEqual(run.call_args_list[0].args[0],['docker','compose','config','--quiet'])
            self.assertEqual(old.read_bytes(),b'previous logo')
            self.assertEqual(hook.read_text(),'previous hook')
            self.assertFalse(new.exists())

    def test_failed_compose_preflight_never_changes_files(self):
        with tempfile.TemporaryDirectory() as folder:
            old = Path(folder)/'old'
            old.write_bytes(b'preserved')
            with patch.object(brand_setup.subprocess, 'run', side_effect=subprocess.CalledProcessError(1,['synthetic'])):
                with self.assertRaises(subprocess.CalledProcessError):
                    brand_setup.apply_managed(['docker','compose'],[(old,b'wrong')],[])
            self.assertEqual(old.read_bytes(),b'preserved')


class ControlUpdateTests(unittest.TestCase):
    def test_branding_hook_survives_restrictive_installer_umask(self):
        with tempfile.TemporaryDirectory() as folder:
            destination = Path(folder)/'nginx'/'custom-meet.conf'
            previous = os.umask(0o077)
            try:
                brand_setup.write_managed(destination, 'public configuration')
            finally:
                os.umask(previous)
            self.assertEqual(destination.read_text(), 'public configuration')
            if os.name != 'nt':
                self.assertEqual(stat.S_IMODE(destination.parent.stat().st_mode), 0o755)
                self.assertEqual(stat.S_IMODE(destination.stat().st_mode), 0o644)

    def test_official_branding_is_persistent_and_disables_only_native_knocking_sound(self):
        policy = json.loads((ROOT/'deploy/jitsi/branding-policy.json').read_text())
        config, interface, nginx = brand_setup.generated(policy)
        self.assertEqual(policy['config']['disabledSounds'], ['KNOCKING_PARTICIPANT_SOUND'])
        self.assertFalse(policy['config']['prejoinConfig']['enabled'])
        self.assertEqual(policy['interface']['APP_NAME'], 'JobForged')
        self.assertTrue(policy['interface']['SHOW_JITSI_WATERMARK'])  # Required by upstream to render the dynamic organizer logo.
        self.assertIn('brandingDataUrl', config)
        self.assertIn('delete config.dynamicBrandingUrl', config)
        self.assertIn('Object.assign(interfaceConfig,', interface)
        self.assertIn('location = /title.html', nginx)
        self.assertIn('/run/web/config/jbfd-assets/', nginx)
        self.assertNotIn('sub_filter', nginx)
        self.assertNotIn('proxy_pass', nginx)

    def test_native_reload_requires_both_empty_app_and_empty_provider(self):
        with patch.object(control_setup.subprocess, 'check_output', return_value='1\n'), patch.object(control_setup.urllib.request, 'urlopen') as request:
            with self.assertRaises(SystemExit):
                control_setup.require_idle('a'*64)
            request.assert_not_called()
        for active in [1, 0]:
            response = MagicMock()
            response.__enter__.return_value.read.return_value = json.dumps({'activeConnections': active}).encode()
            with patch.object(control_setup.subprocess, 'check_output', side_effect=['0\n', '192.0.2.1\n']), patch.object(control_setup.urllib.request, 'urlopen', return_value=response):
                if active:
                    with self.assertRaises(SystemExit):
                        control_setup.require_idle('a'*64)
                else:
                    control_setup.require_idle('a'*64)


class TurnTests(unittest.TestCase):
    def test_relay_is_authenticated_and_restricted_to_one_test_bridge(self):
        config = turn.turn_config('a'*64)
        lines = config.splitlines()
        self.assertIn('use-auth-secret', lines)
        self.assertNotIn('no-auth', lines)
        self.assertNotIn('allow-loopback-peers', lines)
        self.assertIn('no-cli', lines)
        self.assertIn('no-tcp-relay', lines)
        self.assertIn('no-udp', lines)
        self.assertIn('denied-peer-ip=0.0.0.0-255.255.255.255', lines)
        self.assertEqual([line for line in lines if line.startswith('allowed-peer-ip=')], ['allowed-peer-ip='+turn.JVB_IP])
        self.assertIn('total-quota=32', lines)
        self.assertIn('max-bps=1000000', lines)
        for secret in ['', 'a'*63, 'g'*64, 'a'*64+'\nno-auth']:
            with self.assertRaises(AssertionError):
                turn.turn_config(secret)

    def test_actual_compose_merge_keeps_exact_test_sni_and_no_public_relay_ports(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            base, overlay = root/'base.yml', root/'turn.yml'
            base.write_text('services:\n  jvb:\n    image: fixture.invalid/bridge:fixed\n    networks: {meet.jitsi: {}}\nnetworks:\n  meet.jitsi: {}\n  ingress:\n    external: true\n    name: jobforged_jobforged_network\n')
            overlay.write_text(turn.compose_text())
            merged = json.loads(subprocess.check_output(['docker', 'compose', '-p', 'jbfd-test-turn-fixture', '-f', str(base), '-f', str(overlay), 'config', '--format', 'json'], text=True))
            relay = merged['services']['turn']
            self.assertFalse(relay.get('ports'))
            self.assertNotEqual(relay.get('network_mode'), 'host')
            self.assertTrue(relay['read_only'])
            self.assertEqual(relay['user'], '65534:65534')
            self.assertEqual(relay['cap_drop'], ['ALL'])
            self.assertEqual(relay['cap_add'], ['NET_BIND_SERVICE'])
            self.assertIn('no-new-privileges:true', relay['security_opt'])
            self.assertRegex(relay['image'], r'^coturn/coturn:[^@]+@sha256:[a-f0-9]{64}$')
            labels = relay['labels']
            self.assertEqual(labels['traefik.tcp.routers.jbfd-turn-test.rule'], 'HostSNI(`turn.test.jobforged.com`)')
            self.assertEqual(labels['traefik.tcp.routers.jbfd-turn-test.tls'], 'true')
            self.assertEqual(labels['traefik.tcp.routers.jbfd-turn-test.tls.certresolver'], 'letsencrypt')
            self.assertNotIn('static-auth-secret', overlay.read_text())
            self.assertEqual(merged['services']['jvb']['networks']['turnrelay']['ipv4_address'], turn.JVB_IP)


if __name__ == '__main__':
    unittest.main()

