import io
import os
import runpy
import unittest
import urllib.request
from pathlib import Path
from unittest.mock import patch

module = runpy.run_path(str(Path(__file__).resolve().parents[1]/'scripts/deb-from-release.py'))
api = module['RELEASE_API'] + 'v162.0.1-rosavio-linux-x64.50511828868'
asset = 'https://github.com/aheinen1971-cmd/rosavio/releases/download/test/report.json'

class Requests(unittest.TestCase):
    def request(self, url, token='dummy', limit=2):
        response = io.BytesIO(b'{}')
        response.url = url
        with patch.dict(os.environ, {'GH_TOKEN': token}), patch.object(
                urllib.request, 'urlopen', return_value=response) as fetch:
            module['read'](url, limit)
            return fetch.call_args.args[0]

    def test_api_only(self):
        req = self.request(api)
        self.assertEqual(req.get_header('Authorization'), 'Bearer dummy')
        redirected = urllib.request.HTTPRedirectHandler().redirect_request(
            req, None, 302, 'Found', {}, asset)
        self.assertFalse(redirected.has_header('Authorization'))
        for url in (asset, api.replace('github.com/', 'github.com.example/')):
            self.assertFalse(self.request(url).has_header('Authorization'))

    def test_local_read(self):
        self.assertFalse(self.request(api, '').has_header('Authorization'))

    def test_limits(self):
        with self.assertRaises(ValueError):
            self.request(api, limit=1)
        with self.assertRaises(ValueError):
            self.request(asset.replace('https:', 'http:'))

if __name__ == '__main__':
    unittest.main()
