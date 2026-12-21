import json
import os
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ui = runpy.run_path(str(Path(__file__).resolve().parents[1]/'scripts/linux_ui_copy.py'))['ui_binary']
NEW = '20261221131344'
OLD = '20261221014418'


class LinuxProbe(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.app = self.root/'package'
        self.app.mkdir()
        self.exe = self.app/'rosavio'
        self.exe.write_bytes(b'candidate')
        self.version(self.app, NEW)
        env = patch.dict(os.environ, MOZ_BUILD_DATE=NEW)
        env.start()
        self.addCleanup(env.stop)
        os.environ.pop('ROSAVIO_UI_EXPECTED_BUILD', None)

    def version(self, folder, version):
        (folder/'application.ini').write_text('[App]\nBuildID='+version+'\n')

    def test_isolated(self):
        policy = self.app/'distribution/policies.json'
        policy.parent.mkdir()
        policy.write_text('{"policies":{"Keep":true}}')
        with ui(self.exe, 'linux-x64', self.root) as test:
            self.assertNotEqual(test, self.exe)
            self.assertEqual(os.environ['ROSAVIO_UI_EXPECTED_BUILD'],NEW)
            self.assertEqual(json.loads((test.parent/'distribution/policies.json').read_text())['policies'],dict(Keep=True, DisableAppUpdate=True))
            test.write_bytes(b'changed')
        self.assertNotIn('ROSAVIO_UI_EXPECTED_BUILD',os.environ)
        self.assertFalse(test.exists())
        self.assertEqual(self.exe.read_bytes(),b'candidate')
        self.assertEqual(policy.read_text(),'{"policies":{"Keep":true}}')

    def test_wrong_input(self):
        self.version(self.app,OLD)
        with self.assertRaises(ValueError), ui(self.exe,'linux-x64',self.root):
            self.fail('accepted previous public build')

    def test_change_during_test(self):
        with self.assertRaises(ValueError), ui(self.exe,'linux-x64',self.root) as test:
            self.version(test.parent,OLD)
        self.assertFalse((self.app/'distribution').exists())

    def test_failure_cleanup(self):
        os.environ['ROSAVIO_UI_EXPECTED_BUILD']='previous'
        with self.assertRaises(RuntimeError), ui(self.exe,'linux-x64',self.root) as test:
            raise RuntimeError('test failed')
        self.assertFalse(test.exists())
        self.assertEqual(os.environ['ROSAVIO_UI_EXPECTED_BUILD'],'previous')

    def test_malformed_policy(self):
        (self.app/'distribution').mkdir()
        (self.app/'distribution/policies.json').write_text('invalid')
        with self.assertRaises(ValueError), ui(self.exe,'linux-x64',self.root):
            self.fail('malformed policy accepted')
