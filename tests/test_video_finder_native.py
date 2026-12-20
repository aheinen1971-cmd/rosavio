"""Native bridge checks, isolated from browser profiles and user downloads."""
import io
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'native/video_finder'))
import engine
import host

class NativeTests(unittest.TestCase):
    def test_capacity_and_metadata(self):
        from types import SimpleNamespace
        video=dict(format_id='401',vcodec='av1',acodec='none',filesize=1000,height=2160)
        audio=dict(format_id='140',vcodec='none',acodec='aac',filesize_approx=90)
        self.assertEqual(engine.choices(dict(formats=[video,audio]))[0]['estimatedBytes'],1090)
        self.assertEqual(engine.track_size({'tbr':8},2),2000)
        self.assertEqual(engine.track_size({},None),0)
        with tempfile.TemporaryDirectory() as td:
            with patch.object(engine.shutil,'disk_usage',return_value=SimpleNamespace(free=20*1024**2)):
                engine.check_capacity(td,td,1024)
                with self.assertRaises(OSError) as exc:
                    engine.check_capacity(td,td,2*1024**2)
                self.assertEqual(exc.exception.errno,engine.errno.ENOSPC)
            with patch.object(engine.shutil,'disk_usage',side_effect=[SimpleNamespace(free=10**10),SimpleNamespace(free=0)]):
                with self.assertRaises(OSError):
                    engine.check_capacity(td,td,0)

    def test_native_framing_keeps_track_changes_and_retry_resume(self):
        class Fake:
            busy=False
            def __init__(self): self.events=__import__('queue').Queue()
            def cancel(self): return False
        o=Fake()
        events=[{'type':'progress','phase':'downloading','track':'video','percent':1},
                {'type':'progress','phase':'downloading','track':'video','percent':2},
                {'type':'progress','phase':'downloading','track':'audio','percent':1},
                {'type':'retry'},
                {'type':'progress','phase':'downloading','track':'audio','percent':2},
                {'type':'processing','stage':'verifying'},
                {'type':'log','message':'private diagnostic URL'}]
        for event in events: o.events.put(event)
        out=io.BytesIO()
        with patch.object(host.time,'monotonic',return_value=100):
            host.serve(io.BytesIO(),out,o)
        out.seek(0); received=[]
        while (message:=host.read_message(out)) is not None:
            if message['type']!='ready': received.append(message)
        self.assertEqual(received,[events[0],*events[2:6]])

    def test_worker_cannot_read_browser_input(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            (root/'worker.py').write_text("import sys,json\nassert sys.stdin.read(1)=='', 'Worker inherited browser input'\nprint(json.dumps({'type':'info','title':'isolated','choices':[{'selector':'18','height':360}]}),flush=True)\n")
            code=(f"import sys,json,pathlib;sys.path.insert(0,{str(Path(engine.__file__).parent)!r});import engine;"
                  f"engine.ROOT=pathlib.Path({folder!r});o=engine.Operation({folder!r});o.busy=True;"
                  "o._run('inspect','https://youtu.be/aqz-KE-bpKQ',None);events=[];"
                  "\nwhile not o.events.empty():events.append(o.events.get())\nprint(json.dumps(events),flush=True)")
            p=subprocess.Popen([sys.executable,'-c',code],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
            try:
                # Keep a live native-message stream, with unrelated bytes pending.
                p.stdin.write(b'private-browser-message');p.stdin.flush()
                p.wait(timeout=10)
                events=json.loads(p.stdout.read())
                self.assertTrue(any(e['type']=='done' for e in events),events)
                self.assertFalse(any(e['type']=='failed' for e in events),events)
            finally:
                if p.poll() is None:p.kill();p.wait()
                p.stdin.close();p.stdout.close();p.stderr.close()

    def test_output_failure_leaves_no_partial_or_success(self):
        def partial_write(src, dst):
            dst.write(b'partial')
            raise OSError('Disk full fixture')
        with tempfile.TemporaryDirectory() as folder:
            output=Path(folder)/'downloads'
            with patch.object(engine.shutil,'copyfileobj',partial_write):
                events=self.run_fixture(output,'download')
            self.assertFalse(any(e['type']=='saved' for e in events))
            self.assertTrue(any(e['type']=='failed' for e in events))
            self.assertEqual(list(output.iterdir()),[])

    def test_worker_error_with_complete_and_zero_exit_cannot_publish(self):
        with tempfile.TemporaryDirectory() as folder:
            output=Path(folder)/'downloads'
            events=self.run_fixture(output, 'download', worker_error=True)
            self.assertTrue(any(e['type']=='failed' for e in events),events)
            self.assertFalse(any(e['type']=='saved' for e in events),events)
            self.assertFalse(output.exists())

    def run_fixture(self, output, mode='inspect', worker_error=False):
        with tempfile.TemporaryDirectory() as folder:
            script=Path(folder)/'worker.py'
            script.write_text("import sys,json,pathlib\nr=json.loads(pathlib.Path(sys.argv[1]).read_text())\nif r['mode']=='inspect':\n print(json.dumps({'type':'info','title':'fixture','choices':[{'selector':'18','height':360}]}),flush=True)\nelse:\n (pathlib.Path(r['folder'])/'fixture.mp4').write_bytes(b'fixture video')\n print(json.dumps({'type':'complete'}),flush=True)\n",encoding='utf-8')
            if worker_error:
                script.write_text(script.read_text(encoding='utf-8').replace(" print(json.dumps({'type':'complete'})", " print(json.dumps({'type':'error','message':'Incomplete fragment'}),flush=True)\n print(json.dumps({'type':'complete'})"),encoding='utf-8')
            o=engine.Operation(output)
            with patch.object(engine,'ROOT',Path(folder)):
                o.start(mode,'https://youtu.be/aqz-KE-bpKQ','18' if mode=='download' else None)
                deadline=time.monotonic()+10
                while o.busy and time.monotonic()<deadline: time.sleep(.03)
            self.assertFalse(o.busy)
            events=[]
            while not o.events.empty(): events.append(o.events.get())
            return events

    def test_real_subprocess_inspection(self):
        with tempfile.TemporaryDirectory() as folder:
            events=self.run_fixture(folder)
            self.assertTrue(any(e['type']=='done' for e in events),events)

    def test_repeat_download_never_overwrites(self):
        with tempfile.TemporaryDirectory() as folder:
            first=self.run_fixture(folder,'download')
            second=self.run_fixture(folder,'download')
            saved=[e['path'] for e in first+second if e['type']=='saved']
            self.assertEqual(len(saved),2,(first,second))
            self.assertNotEqual(saved[0],saved[1])
            self.assertEqual(len(list(Path(folder).iterdir())),2)

    def test_fragmented_native_input(self):
        data=json.dumps({'action':'cancel'}).encode()
        class Fragments(io.BytesIO):
            def read(self,n=-1): return super().read(min(n,2))
        self.assertEqual(host.read_message(Fragments(struct.pack('<I',len(data))+data)),{'action':'cancel'})

    def test_native_limits(self):
        for data in [b'\1', struct.pack('<I',0),struct.pack('<I',4097),struct.pack('<I',5)+b'{}',struct.pack('<I',2)+b'[]']:
            with self.assertRaises(ValueError): host.read_message(io.BytesIO(data))

    def test_temporary_folder_failure_releases_operation(self):
        with tempfile.TemporaryDirectory() as folder:
            o=engine.Operation(folder)
            o.busy=True
            with patch.object(engine.tempfile,'mkdtemp',side_effect=PermissionError('fixture denied')):
                o._run('inspect','https://youtu.be/aqz-KE-bpKQ',None)
            self.assertFalse(o.busy)
            events=[]
            while not o.events.empty(): events.append(o.events.get())
            self.assertTrue(any(e['type']=='failed' for e in events))

    def test_reject_foreign_extension(self):
        with patch.object(sys,'argv',['host.exe','manifest.json','other@example.org']):
            with self.assertRaises(SystemExit): host.main()

    def test_reject_extra_native_fields(self):
        class Fake:
            busy=False
            events=__import__('queue').Queue()
            def start(self,*args): raise AssertionError('must not start')
            def cancel(self): return False
        data=json.dumps({'action':'inspect','url':'https://youtu.be/aqz-KE-bpKQ','output':'C:/arbitrary'}).encode()
        out=io.BytesIO()
        host.serve(io.BytesIO(struct.pack('<I',len(data))+data),out,Fake())
        out.seek(0)
        self.assertEqual(host.read_message(out)['type'],'ready')
        self.assertEqual(host.read_message(out)['code'],'youtubeRequestRejected')

if __name__=='__main__': unittest.main(verbosity=2)
