"""Neutral loopback responses through the real downloader, no account or external video."""
import sys
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import threading
import unittest
import yt_dlp
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'native/video_finder'))
from errors import error_code

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        code=int(self.path.strip('/'));self.send_response(code);self.end_headers();self.wfile.write(b'Neutral test response')

class HttpErrors(unittest.TestCase):
    def test_real_downloader_http_errors(self):
        server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            for status,key in [(403,'downloadBlocked'),(429,'downloadRateLimited')]:
                with self.subTest(status=status),yt_dlp.YoutubeDL({'quiet':True,'no_warnings':True,'retries':0,'extractor_retries':0,'cachedir':False}) as ydl:
                    with self.assertRaises(yt_dlp.utils.DownloadError) as caught:
                        ydl.extract_info(f'http://127.0.0.1:{server.server_port}/{status}',download=False)
                    self.assertEqual(error_code(caught.exception),key)
        finally:server.shutdown();server.server_close();thread.join()

if __name__=='__main__':unittest.main(verbosity=2)
