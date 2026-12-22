import json
import runpy
import unittest
from pathlib import Path

scripts = Path(__file__).resolve().parents[1] / 'scripts'
card = runpy.run_path(str(scripts / 'rosavio_mobile_card.py'))


class ExplanationTests(unittest.TestCase):
    def test_mobile_description(self):
        languages = json.loads((scripts / 'rosavio-pages/edition.json').read_bytes())['notes']
        self.assertEqual(set(languages), set(card['WHY_FIREFOX']))
        source = ('more-from-moz-firefox-mobile =\n'
                  '    .label = { -brand-product-name } Mobile\n'
                  '    .description = Original\nnext = Other\n')
        for language, note in card['WHY_FIREFOX'].items():
            with self.subTest(language=language):
                result = card['mobile_label'](source, language)
                self.assertIn('.description = ' + note + ' Original\nnext = Other', result)
                self.assertEqual(result.count(note), 1)
                self.assertEqual(result, card['mobile_label'](result, language))
                for name in ('Firefox', 'Rosavio', 'Mozilla'):
                    self.assertIn(name, note)
