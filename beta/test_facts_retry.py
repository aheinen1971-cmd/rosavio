from unittest.mock import patch
import unittest,urllib.error,io
from control import stable_facts as f

class Retry(unittest.TestCase):
    def test_recovery(self):
        for status in (500,502,503,504):
            with patch.object(f.time,'sleep') as sleep, patch.object(f.urllib.request,'urlopen',side_effect=[urllib.error.HTTPError('url',status,'x',{},None),io.BytesIO(b'ok')]):
                self.assertEqual(f.stable_file('repo','sha','path',None),'ok')
                sleep.assert_called_once_with(3)
    def test_fallback(self):
        def api(path):
            self.assertEqual(path,'contents/path?ref=sha')
            return dict(type='file',path='path',encoding='base64',size=2,content='b2s=',sha=f.hashlib.sha1(b'blob 2\0ok').hexdigest())
        with patch.object(f.time,'sleep') as sleep, patch.object(f.urllib.request,'urlopen',side_effect=urllib.error.HTTPError('url',503,'x',{},None)) as get:
            self.assertEqual(f.stable_file('repo','sha','path',api),'ok')
            self.assertEqual(get.call_count,4)
            self.assertEqual([x.args[0] for x in sleep.call_args_list],[3,10,25])
            with self.assertRaises(ValueError):f.stable_file('repo','sha','path',lambda p:dict(api(p),sha='bad'))
    def test_stop(self):
        for status in (403,404):
            with patch.object(f.urllib.request,'urlopen',side_effect=urllib.error.HTTPError('url',status,'x',{},None)) as get:
                with self.assertRaises(urllib.error.HTTPError):f.stable_file('repo','sha','path',None)
                self.assertEqual(get.call_count,1)
if __name__=='__main__':unittest.main()
