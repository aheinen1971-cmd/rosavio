"""Local neutral media test: real yt-dlp HTTP retries, separate tracks and FFmpeg.
No YouTube request, user profile or installed browser changes.
"""
import importlib.util
import json
from pathlib import Path
import subprocess
import shutil
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import yt_dlp

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'native/video_finder'))
import worker
worker.BIN_ROOT=Path(sys.argv[1]).resolve()
events=[]
worker.emit=lambda kind,**data:events.append(dict(type=kind,**data))
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    ffmpeg=worker.BIN_ROOT/'ffmpeg.exe'
    def run(args):
        subprocess.run(args,check=True,capture_output=True,timeout=60)
    for name in ('video.mp4','audio.m4a'):
        shutil.copyfile(root/'tests/fixtures/video-finder'/name,folder/name)
    requests=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def do_GET(self):
            requests.append(self.path)
            if self.path=='/video.mp4' and requests.count(self.path)==1:
                self.send_response(503);self.end_headers();return
            data=(folder/self.path.lstrip('/')).read_bytes()
            self.send_response(200);self.send_header('Content-Length',str(len(data)));self.end_headers()
            self.wfile.write(data)
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
        base=f'http://127.0.0.1:{server.server_port}'
        probe=subprocess.run([str(worker.BIN_ROOT/'ffprobe.exe'),'-v','error','-show_entries','stream=width,height','-of','json',str(folder/'video.mp4')],capture_output=True,text=True,check=True)
        dimensions=json.loads(probe.stdout)['streams'][0]
        formats=[dict(format_id='video',url=base+'/video.mp4',ext='mp4',vcodec='h264',acodec='none',**dimensions),
                 dict(format_id='audio',url=base+'/audio.m4a',ext='m4a',vcodec='none',acodec='aac')]
        info=dict(id='neutral',title='Neutral progress fixture',formats=formats,extractor='generic',webpage_url=base)
        dest=folder/'output';dest.mkdir()
        opts=worker.options(dest);opts['format']='video+audio'
        with yt_dlp.YoutubeDL(opts) as ydl: ydl.process_ie_result(info,download=True)
        assert not opts['logger'].failed
        result=dest/'neutral.mkv'
        worker.validate_media(result,info,'video+audio')
        decoder=Path(sys.argv[2]).resolve()
        decoded=subprocess.run([str(decoder),'-v','error','-xerror','-i',str(result),
            '-map','0:v:0','-map','0:a:0','-f','null','-'],capture_output=True,text=True,check=True)
        assert not decoded.stderr.strip(),decoded.stderr
        assert any(e['type']=='retry' for e in events),events
        for track in ('video','audio'):
            assert any(e['type']=='progress' and e['track']==track and e['phase']=='downloading' for e in events),events
        assert any(e['type']=='processing' for e in events),events
        assert all(e.get('percent') is None for e in events if e.get('phase')=='finished')
        report=dict(passed=True,source='local neutral HTTP fixture; real yt-dlp and FFmpeg; not packaged browser/YouTube',
                    requests=requests,events=events,decoded=True)
        target=root/'tests/evidence/progress-media-20261201.json'
        target.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print(json.dumps(dict(passed=True,videoRequests=requests.count('/video.mp4'),events=len(events),decoded=True)))
    finally: server.shutdown();server.server_close();thread.join()
