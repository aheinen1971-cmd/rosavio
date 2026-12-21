import json
import os
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


class DebSettings(unittest.TestCase):
    def test_require_complete_language_set(self):
        root = Path(__file__).resolve().parents[1]
        locales = json.loads((root / 'scripts/settings-copy.json').read_bytes())
        rows = [dict(preferences=dict(locale=k, passed=True), classicMenus=dict(passed=True),
                     settingsTexts=27, settingsModes=[1, 2, 3]) for k in locales]

        def simulate(args, env, check):
            self.assertTrue(check)
            self.assertIn('--workspace', args)
            self.assertNotIn('GH_TOKEN', env)
            self.assertEqual(env['ROSAVIO_UI_EXPECTED_BUILD'], '20261221155647')
            args[3].mkdir()
            (args[3] / 'report.json').write_text(json.dumps(dict(passed=True, languages=rows)))

        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, RUNNER_TEMP=folder, GH_TOKEN='dummy'):
            cwd = Path.cwd()
            try:
                module = runpy.run_path(str(root / 'scripts/publish-deb.py'))
                with patch('subprocess.run', simulate):
                    check = module['check_deb_ui']
                    check(Path('app'), '20261221155647')
                    rows.pop()
                    with self.assertRaisesRegex((RuntimeError, SystemExit, ValueError), 'Incomplete DEB locales'):
                        check(Path('app'), '20261221155647')
            finally:
                os.chdir(cwd)
