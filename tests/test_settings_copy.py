import runpy
import unittest
from pathlib import Path

settings = runpy.run_path(str(Path(__file__).resolve().parents[1]/'scripts/settings_copy.py'))


class SettingsTextTests(unittest.TestCase):
    def test_languages(self):
        rows = settings['COPY']
        self.assertEqual(len(rows), 20)
        for row in rows.values():
            self.assertEqual(set(row), set(rows['de']))
            self.assertTrue(all(v.strip() for v in row.values()))
            self.assertEqual(row['language'].count('%'), 1)
            for key, word in [('sync','Mozilla'),('relay','Firefox Relay'),
                              ('newsletter','Firefox'),('devices','Rosavio'),('devices','Firefox')]:
                self.assertIn(word, row[key])

    def test_attribute_boundary(self):
        sample = 'msg =\n    .label = old\n    .accesskey = o\nnext = kept\n'
        result = settings['rewrite'](sample,'msg',label='new')
        self.assertEqual(result, sample.replace('old','new'))
        with self.assertRaises(ValueError):
            settings['rewrite'](sample,'msg',description='missing')
        with self.assertRaises(ValueError):
            settings['rewrite'](sample+sample,'msg',label='new')

    def test_scoped_icons(self):
        old = 'chrome://browser/skin/sidebar/firefox.svg'
        other = 'chrome://browser/content/logos/firefox-enterprise.svg'
        self.assertEqual(settings['icons'](old+' '+other),settings['ROSE']+' '+other)

    def test_mobile_links(self):
        for lang in settings['COPY']:
            for name,key in [('fxaPairDevice.ftl','fxa-qrcode-pair-step1'),
                             ('protections.ftl','mobile-app-links'),
                             ('aboutdebugging.ftl','about-debugging-setup-usb-step-enable-debug-firefox2')]:
                text = key+' = { -brand-product-name } <a data-l10n-name="link">Android</a>\nother = Rosavio'
                result = settings['localize'](name, text, lang)
                self.assertEqual(result, text.replace('{ -brand-product-name }','Firefox'))
                self.assertEqual(result, settings['localize'](name,result,lang))
