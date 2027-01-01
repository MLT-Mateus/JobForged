"""Security contracts for the generated TURN topology, without environment secrets."""
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('turn_setup', ROOT/'deploy/jitsi/setup-turn-test.py')
turn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(turn)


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
