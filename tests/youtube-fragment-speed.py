"""Local concurrency test: pass helper directory and folder with neutral 4x1s HLS fixtures."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess, sys, tempfile, threading, time
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'native/video_finder'))
import worker

worker.BIN_ROOT=Path(sys.argv[1])
fixtures=Path(sys.argv[2])
lock=threading.Lock()
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        global active,peak
        if self.path not in allowed:
            self.send_error(404)
            return
        data=allowed[self.path]
        if self.path.endswith(('.m4s','.mp4')):
            with lock:
                active+=1
                peak=max(active,peak)
            time.sleep(.15 if self.path.endswith('0.m4s') else .09)
            with lock:
                active-=1
        self.send_response(200)
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
thread=threading.Thread(target=server.serve_forever,daemon=True)
thread.start()
original=worker.options
try:
    for h in ('1080','2160'):
        allowed={'/'+p.name:p.read_bytes() for p in fixtures.glob(h+'*') if p.suffix in ('.m3u8','.mp4','.m4s')}
        url=f'http://127.0.0.1:{server.server_port}/{h}a.m3u8'
        info=dict(id='neutral',title='Test',extractor='generic',webpage_url=url,
            formats=[dict(format_id='test',url=url,protocol='m3u8_native',vcodec='h264',
                acodec='aac',ext='mp4',height=int(h),width=int(h)*16//9)])
        expected=None
        for i in range(6):
            active=peak=0
            events=[]
            worker.emit=lambda kind,**data: events.append(kind)
            worker.options=original if i else lambda path: dict(original(path),concurrent_fragment_downloads=1)
            with tempfile.TemporaryDirectory() as tmp:
                start=time.monotonic()
                worker.download_complete(dict(url=url,selector='test',folder=tmp),info)
                elapsed=time.monotonic()-start
                assert events.count('complete')==1
                assert peak== (3 if i else 1),peak
                file,=Path(tmp).iterdir()
                # Decode every frame and audio sample. Compare to sequential output.
                digest=subprocess.run(['wsl.exe','-e','ffmpeg','-v','error','-xerror','-i','pipe:0',
                    '-map','0:v:0','-map','0:a:0','-f','streamhash','-hash','sha256','-'],
                    input=file.read_bytes(),stdout=subprocess.PIPE,timeout=45,check=True).stdout
                assert len(digest.splitlines())==2
                if not i: expected=digest
                assert digest==expected
                print(h,i,peak,round(elapsed,3),flush=True)
        # A missing middle fragment must never leave a successful partial clip.
        del allowed['/'+h+'a2.m4s']
        events.clear()
        with tempfile.TemporaryDirectory() as tmp:
            try:
                worker.download_complete(dict(url=url,selector='test',folder=tmp),info)
            except RuntimeError as exc:
                assert worker.error_code(exc)=='downloadIncomplete',str(exc)
            else:
                raise AssertionError('Accepted incomplete stream')
            assert 'complete' not in events and not list(Path(tmp).iterdir())
            print(h,'missing fragment rejected',flush=True)
finally:
    server.shutdown()
    server.server_close()
    thread.join()
