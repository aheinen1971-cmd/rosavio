import errno
import io
import json
from pathlib import Path
import queue
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'native/video_finder'))
import engine
import host
from errors import error_code

class ErrorTests(unittest.TestCase):
    def test_os_errors_win32_and_posix(self):
        for value,key in [(OSError(errno.ENOSPC,'fixture'),'downloadDiskFull'),
                          (OSError(errno.EACCES,'fixture'),'downloadSaveDenied'),
                          (OSError(errno.EROFS,'fixture'),'downloadSaveDenied'),
                          ('[WinError 112] Disk full','downloadDiskFull'),
                          ('[WinError 32] File in use','downloadSaveDenied')]:
            with self.subTest(value=value):self.assertEqual(error_code(value),key)

    def test_remote_failures_and_priority(self):
        cases=[('Sign in to confirm you’re not a bot','youtubeLogin'),
               ('HTTP Error 403: Forbidden','downloadBlocked'),
               ('HTTP Error 429: Too Many Requests','downloadRateLimited'),
               ('HTTP Error 403: Sign in to confirm your age','youtubeLogin'),
               ('Requested format is not available','youtubeQualityChanged'),
               ('Video unavailable','youtubeUnavailable'),
               ('Connection timed out','youtubeNetwork'),
               ('Connection failed: CERTIFICATE_VERIFY_FAILED','downloadSecure'),
               ('Incomplete media: image or audio missing','downloadIncomplete'),
               ('100 bytes read, but 200 more expected','downloadIncomplete'),
               ('Bundled video tools are missing','downloadToolsMissing'),
               ('Unknown failure','youtubeFailed'),
               ('Failure https://example.org/private/bot?sign-in=true','youtubeFailed'),
               ('robotic video title unavailable for diagnostic','youtubeFailed')]
        for value,key in cases:
            with self.subTest(value=value):self.assertEqual(error_code(value),key)

    def test_native_framing_whitelists_and_removes_diagnostics(self):
        class Fake:
            busy=False
            def __init__(self):self.events=queue.Queue()
            def cancel(self):return False
        o=Fake()
        for event in [{'type':'error','message':'HTTP Error 403 https://private.example/token'},
                      {'type':'error','code':'downloadDiskFull','message':'C:/private/path'},
                      {'type':'error','code':['untrusted'],'message':'unknown'},
                      {'type':'log','message':'secret diagnostic'}]:o.events.put(event)
        out=io.BytesIO();host.serve(io.BytesIO(),out,o);out.seek(0)
        received=[]
        while (item:=host.read_message(out)) is not None:received.append(item)
        self.assertTrue(next(x for x in received if x['type']=='ready')['detailedErrors'])
        self.assertEqual([x for x in received if x['type']!='ready'],
                         [{'type':'error','code':c} for c in ['downloadBlocked','downloadDiskFull','youtubeFailed']])
        self.assertIsNone(host.read_message(out));self.assertNotIn(b'private',out.getvalue())

    def test_staging_disk_full_never_reports_saved(self):
        with tempfile.TemporaryDirectory() as folder:
            o=engine.Operation(folder);o.busy=True
            with patch.object(engine.tempfile,'mkdtemp',side_effect=OSError(errno.ENOSPC,'fixture')):
                o._run('download','https://youtu.be/aqz-KE-bpKQ','18')
            events=[]
            while not o.events.empty():events.append(o.events.get())
            self.assertIn({'type':'error','code':'downloadDiskFull'},events)
            self.assertFalse(any(x['type']=='saved' for x in events));self.assertFalse(o.busy)

if __name__=='__main__':unittest.main(verbosity=2)
