from pathlib import Path
import runpy, tempfile, unittest

fix = runpy.run_path(str(Path(__file__).resolve().parents[1]/'scripts/stable_panel.py'))

class PanelTest(unittest.TestCase):
    def setUp(self):
        self.ftl = ''.join(f'cfr-protections-panel-{k} = Text {{ -brand-short-name }}\n' for k in fix['KEYS'])

    def test_namespace(self):
        updated = fix['panel'](self.ftl)
        self.assertEqual(updated.replace('rosavio-', 'cfr-'), self.ftl)
        self.assertNotIn('cfr-', updated)

    def test_missing_or_duplicate(self):
        for text in ('', self.ftl * 2, self.ftl + fix['panel'](self.ftl)):
            with self.assertRaises(ValueError):
                fix['panel'](text)

    def test_windows_only_in_isolated_headless(self):
        for name, (marker, result) in fix['GUARDS'].items():
            text = marker + '\n  original();\n}'
            updated = fix['guard'](text, name)
            self.assertIn(fix['HEADLESS'], updated)
            self.assertIn(' && ', fix['HEADLESS'])
            self.assertTrue(updated.endswith('original();\n}'))
            with self.assertRaises(ValueError):
                fix['guard'](updated, name)

    def test_no_partial_edits(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            p = root/'de/browser/browser/protectionsPanel.ftl'
            p.parent.mkdir(parents=True)
            p.write_text(self.ftl)
            with self.assertRaises(ValueError):
                fix['install'](root, root)
            self.assertEqual(p.read_text(), self.ftl)

if __name__ == '__main__':
    unittest.main()
