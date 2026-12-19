"""Opt-in neutral YouTube check. No profile, no cookies, no retained media."""
import sys, time, tempfile, subprocess, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'native/video_finder'))
import worker
worker.BIN_ROOT=Path(sys.argv[1])
url='https://www.youtube.com/watch?v=aqz-KE-bpKQ'
for quality in sys.argv[2:]:
    with tempfile.TemporaryDirectory() as tmp:
        start=time.monotonic()
        seen=set()
        def capture(kind,**e):
            if kind=='log': return
            tag=(kind,e.get('track'),e.get('stage'))
            if tag not in seen:
                print(quality,round(time.monotonic()-start,2),tag,flush=True)
            seen.add(tag)
            for key in ('speed','eta'):
                if e.get(key): seen.add(key)
        worker.emit=capture
        try:
            with worker.yt_dlp.YoutubeDL(worker.options(tmp)) as y:
                info=y.extract_info(url,download=False)
            selector=next(f['format_id']+'+bestaudio' for f in info['formats']
                if f.get('height')==int(quality) and f.get('protocol')=='https' and f.get('acodec')=='none' and not f.get('has_drm'))
            print('selected',selector,flush=True)
            worker.download_complete(dict(url=url,folder=tmp,selector=selector),info)
            file,=Path(tmp).iterdir()
            meta=json.loads(subprocess.check_output([str(worker.BIN_ROOT/'ffprobe.exe'),'-v','error','-show_entries','stream=codec_type,width,height:format=duration','-of','json',str(file)]))
            assert any(s.get('height')==int(quality) for s in meta['streams'])
            assert any(s.get('codec_type')=='audio' for s in meta['streams'])
            assert abs(float(meta['format']['duration'])-info['duration'])<3
            print('PASS',quality,meta,'speed' in seen,'eta' in seen,flush=True)
        except Exception as exc:
            print('FAIL',quality,type(exc).__name__,worker.error_code(exc),flush=True)
            sys.exit(1)
