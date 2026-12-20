import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ASSETS = Path(__file__).resolve().parents[1]/'scripts/rosavio-pages'
sys.path.insert(0, str(ASSETS.parent))
from edition_notes import bundle, MARKER


class EditionTests(unittest.TestCase):
    def test_build_uses_installed_version_and_localized_news(self):
        item = json.loads((ASSETS/'edition.json').read_bytes())
        result = json.loads(bundle(MARKER, ASSETS, item['version']))
        self.assertEqual(result['notes'], item['notes'])
        self.assertEqual(len(result['archive']), 20)
        self.assertEqual(len(result['links']), 20)
        self.assertEqual(json.loads(bundle(MARKER, ASSETS, '999.9'))['notes'], {})

    def test_invalid_build_and_incomplete_translations_fail_closed(self):
        for version in ('', '1/2', '1.0x'):
            with self.assertRaises(ValueError):
                bundle(MARKER, ASSETS, version)
        original = Path.read_bytes
        item = json.loads(original(ASSETS/'edition.json'))
        del item['notes']['he']
        with patch.object(Path, 'read_bytes', lambda p: json.dumps(item).encode() if p.name=='edition.json' else original(p)):
            with self.assertRaises(ValueError):
                bundle(MARKER, ASSETS, item['version'])
