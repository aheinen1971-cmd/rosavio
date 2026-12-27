import sys,json,unittest,runpy
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
S=ROOT/'scripts'
sys.path.insert(0,str(S))
import stable_changes as sc
import edition_notes as en
web=runpy.run_path(str(S/'update-website-downloads.py'))

class StableChangesTests(unittest.TestCase):
    def test_channels_and_pages(self):
        digest,rows=sc.load()
        v='162.0.2'
        proof=dict(passed=True,changeId=digest,after=dict(version=v))
        args=[dict(published_at='2026-12-27T12:00:00Z'),dict(build='123',url='https://example.test/tag/package'),dict(newBuildID='123',newNativeRelease='tag'),'/rosavio_162.0.2-123_amd64.deb',v]
        self.assertIsNone(sc.confirmed(*args,proof,{}))
        self.assertIsNone(sc.confirmed(*args,dict(proof,changeId='old'),proof))
        self.assertIsNone(sc.confirmed(*args[:3],'/old.deb',v,proof,proof))
        edition=sc.confirmed(*args,proof,proof)
        self.assertTrue(edition)
        for page in (ROOT/'docs').glob('*.html'):
            html=page.read_text('utf8')
            lang={'index':'de','es':'es-ES','en':'en-US'}.get(page.stem,page.stem)
            news=web['localized_news'](html,edition)
            self.assertEqual(news,web['localized_news'](news,edition))
            self.assertIn(rows[lang][0][0],news)
            visible=sc.firefox_section(news,{'Windows':v,'Linux':v},S)
            self.assertEqual(visible,sc.firefox_section(visible,{'Windows':v},S))
            self.assertIn('Grammarly 8.941.0',visible)
            self.assertNotIn('Grammarly 8.941.0',sc.firefox_section(visible,{'Windows':'999.1'},S))
            self.assertEqual(visible.count('<!-- firefox-notes -->'),1)
            self.assertIn('rosavio-ublock-faq',visible)
        with patch.object(Path,'read_text',return_value=news):
            self.assertFalse(sc.packaged(S,'999.1'))
    def test_bundle(self):
        with patch.object(Path,'read_text',return_value=''):
            item=json.loads(en.bundle(en.MARKER,S/'rosavio-pages','162.0.2',stable=True))
        self.assertEqual(len(item['firefox']),20)
        self.assertEqual(len(item['headings']),20)
        self.assertEqual(item['changeId'],sc.load()[0])
