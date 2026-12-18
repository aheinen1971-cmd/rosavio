"""A failed media transfer must never produce a successful completion."""
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'native/video_finder'))
# Tests exercise the worker contract without downloading dependencies or media.
with patch.dict(sys.modules, {'yt_dlp': types.SimpleNamespace(YoutubeDL=None)}):
    spec = importlib.util.spec_from_file_location('tested_worker', Path(sys.path[0]) / 'worker.py')
    worker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(worker)


class WorkerTests(unittest.TestCase):
    def setUp(self):
        self.media_patch = patch.object(worker, "validate_media")
        self.media_mock = self.media_patch.start()
        self.addCleanup(self.media_patch.stop)

    def test_interrupted_stream_released_before_fallback_cleanup(self):
        import weakref
        calls, streams, events = [], [], []
        owner = self
        class Downloader:
            def __init__(self, opts): self.opts = opts
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def download(self, urls):
                calls.append(self.opts['format'])
                output = Path(self.opts['outtmpl']).parent / 'fixture.mkv'
                if len(calls) == 1:
                    stream = output.open('wb')
                    streams.append(weakref.ref(stream))
                    stream.write(b'incomplete')
                    self.stream = stream
                    self.cycle = self
                    raise RuntimeError('28745 bytes read. Giving up after 3 retries')
                owner.assertTrue(streams[0]() is None or streams[0]().closed)
                output.write_bytes(b'complete')
                return 0
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(Path, 'is_file', return_value=True), \
             patch.object(worker.yt_dlp, 'YoutubeDL', Downloader), \
             patch.object(worker, 'equivalent_selectors', return_value=['299+bestaudio']), \
             patch.object(worker, 'emit', side_effect=lambda kind, **data: events.append(kind)):
            worker.download_complete(dict(folder=directory, selector='312+bestaudio', url='neutral'), {})
            self.assertEqual(calls, ['312+bestaudio', '299+bestaudio'])
            self.assertEqual((Path(directory) / 'fixture.mkv').read_bytes(), b'complete')
            self.assertEqual(events.count('complete'), 1)
            self.assertEqual(len(list(Path(directory).iterdir())), 1)

    def test_reuse_fresh_formats_only_once_and_refresh_fallback(self):
        events=[]
        info=dict(formats=[{'format_id':'299'}],url='default',requested_formats=['stale'])
        class Downloader:
            def __init__(self,opts): self.opts=opts
            def __enter__(self): return self
            def __exit__(self,*args): return False
            def process_ie_result(self, fresh, download):
                events.append((self.opts['format'],download,sorted(fresh)))
                fresh['formats'][0]['format_id']='changed'
                raise RuntimeError('Incomplete read')
            def download(self,urls):
                events.append((self.opts['format'],urls))
                Path(self.opts['outtmpl']).parent.joinpath('fixture.mkv').write_bytes(b'ok')
                return 0
        with tempfile.TemporaryDirectory() as directory, \
             patch.object(Path,'is_file',return_value=True), \
             patch.object(worker.yt_dlp,'YoutubeDL',Downloader), \
             patch.object(worker,'equivalent_selectors',return_value=['303+bestaudio']), \
             patch.object(worker,'emit'):
            worker.download_complete(dict(folder=directory,selector='299+bestaudio',url='neutral'),info)
        self.assertEqual(events,[('299+bestaudio',True,['formats']),('303+bestaudio',['neutral'])])
        self.assertEqual(info['formats'][0]['format_id'],'299')

    def test_bounded_retries_restart_and_require_every_fragment(self):
        with patch.object(Path, 'is_file', return_value=True):
            options = worker.options('unused')
        self.assertEqual(options['retries'], 3)
        self.assertEqual(options['fragment_retries'], 3)
        self.assertEqual(options['concurrent_fragment_downloads'], 3)
        self.assertFalse(options['continuedl'])
        self.assertFalse(options['skip_unavailable_fragments'])

    def run_download(self, result=0, logged_error=False, exception=False):
        events = []
        class Downloader:
            def __init__(self, options): self.options = options
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def extract_info(self, *args, **kwargs): return {'title': 'Neutral fixture'}
            def download(self, urls):
                if logged_error: self.options['logger'].error('Incomplete fragment')
                if exception: raise OSError('Connection interrupted')
                Path(self.options['outtmpl']).parent.joinpath('fixture.mkv').write_bytes(b'fixture')
                return result
        with tempfile.TemporaryDirectory() as directory:
            request = Path(directory) / 'request.json'
            request.write_text(json.dumps({'mode': 'download', 'folder': directory,
                'url': 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'selector': '312+bestaudio'}))
            with patch.object(sys, 'argv', ['worker', str(request)]), \
                 patch.object(Path, 'is_file', return_value=True), \
                 patch.object(worker.yt_dlp, 'YoutubeDL', Downloader), \
                 patch.object(worker, 'choices', return_value=[{'selector': '312+bestaudio'}]), \
                 patch.object(worker, 'emit', side_effect=lambda kind, **data: events.append(kind)):
                if result or logged_error or exception:
                    with self.assertRaises((RuntimeError, OSError)): worker.main()
                    self.assertNotIn('complete', events)
                else:
                    worker.main()
                    self.assertEqual(events, ['processing', 'complete'])

    def test_nonzero_result_is_failure(self): self.run_download(result=1)
    def test_logged_error_with_zero_exit_is_failure(self): self.run_download(logged_error=True)
    def test_interrupted_transfer_is_failure(self): self.run_download(exception=True)
    def test_complete_transfer_succeeds(self): self.run_download()

    def test_corrupt_output_cannot_complete(self):
        self.media_mock.side_effect = RuntimeError('Incomplete media: damaged packets')
        with self.assertRaises(RuntimeError): self.run_download()

    def test_equivalent_format_never_downgrades_or_changes_fps_or_hdr(self):
        base = dict(width=1920,height=1080,fps=60,dynamic_range='SDR',vcodec='avc1.64002a',acodec='none',protocol='m3u8_native')
        formats = [dict(base,format_id='312'),dict(base,format_id='299',protocol='https'),
                   dict(base,format_id='low',height=720),dict(base,format_id='slow',fps=30),
                   dict(base,format_id='hdr',dynamic_range='HDR'),dict(base,format_id='drm',has_drm=True),
                   dict(format_id='audio',vcodec='none',acodec='aac')]
        self.assertEqual(worker.equivalent_selectors({'formats':formats},'312+bestaudio'),['299+bestaudio'])
        self.assertEqual(worker.equivalent_selectors({'formats':[]},'312+bestaudio'),[])

    def test_fallback_clean_output_and_bounded_failure(self):
        for errors in [('Incomplete read',None),('Incomplete read','Incomplete read'),('Sign in required',None)]:
            calls=[];events=[]
            class Downloader:
                def __init__(self,opts): self.opts=opts
                def __enter__(self): return self
                def __exit__(self,*args): return False
                def download(self,urls):
                    folder=Path(self.opts['outtmpl']).parent
                    self_test.assertEqual(list(folder.iterdir()),[])
                    failure=errors[len(calls)];calls.append(self.opts['format'])
                    (folder/'fixture.mkv').write_bytes(b'bad' if failure else b'complete')
                    if failure: raise RuntimeError(failure)
                    return 0
            self_test=self
            with tempfile.TemporaryDirectory() as directory, \
                 patch.object(Path,'is_file',return_value=True), \
                 patch.object(worker.yt_dlp,'YoutubeDL',Downloader), \
                 patch.object(worker,'equivalent_selectors',return_value=['299+bestaudio']), \
                 patch.object(worker,'emit',side_effect=lambda kind,**data:events.append(kind)):
                req=dict(folder=directory,selector='312+bestaudio',url='https://www.youtube.com/watch?v=aqz-KE-bpKQ')
                if errors==('Incomplete read',None):
                    worker.download_complete(req,{})
                    self.assertEqual((Path(directory)/'fixture.mkv').read_bytes(),b'complete')
                    self.assertEqual(events.count('complete'),1)
                else:
                    with self.assertRaises(RuntimeError):worker.download_complete(req,{})
                    self.assertNotIn('complete',events)
                    self.assertEqual(list(Path(directory).iterdir()),[])
                self.assertEqual(len(calls),1 if errors[0]=='Sign in required' else 2)

class MediaValidationTests(unittest.TestCase):
    def test_complete_packets_and_resolution_required(self):
        good = [dict(codec_type='video', width=1920, height=1080, nb_read_packets='100'),
                dict(codec_type='audio', nb_read_packets='200')]
        info = {'formats': [dict(format_id='312', width=1920, height=1080)]}
        cases = [(0, '', good, True), (0, 'Invalid NAL unit size', good, False),
                 (1, '', good, False), (0, '', good[:1], False),
                 (0, '', [dict(good[0], width=1280), good[1]], False),
                 (0, '', [good[0], dict(good[1], nb_read_packets='0')], False)]
        for code, error, streams, passed in cases:
            with self.subTest(code=code, error=error, streams=streams), patch.object(worker.subprocess, 'run',
                    return_value=types.SimpleNamespace(returncode=code, stderr=error, stdout=json.dumps({'streams': streams}))) as run:
                if passed: worker.validate_media(Path('test.mkv'), info, '312+bestaudio')
                else:
                    with self.assertRaises(RuntimeError): worker.validate_media(Path('test.mkv'), info, '312+bestaudio')
                self.assertIn('-count_packets', run.call_args.args[0])

class ProgressTests(unittest.TestCase):
    def test_rate_and_eta_never_leak_to_next_track(self):
        with patch.object(worker,'emit') as emit:
            data=dict(status='downloading',speed=1500000,eta=42,total_bytes=100,downloaded_bytes=25)
            worker.progress(data)
            self.assertEqual(emit.call_args.kwargs['speed'],1500000)
            self.assertEqual(emit.call_args.kwargs['eta'],42)
            for value in (None,0,-1,float('inf'),float('nan'),True,'12'):
                worker.progress(dict(data, speed=value, eta=value))
                self.assertIsNone(emit.call_args.kwargs['speed'])
                self.assertIsNone(emit.call_args.kwargs['eta'])
            worker.progress(dict(data,total_bytes=None))
            self.assertIsNone(emit.call_args.kwargs['eta'])
            worker.progress(dict(data,status='finished'))
            self.assertIsNone(emit.call_args.kwargs['speed'])
            self.assertIsNone(emit.call_args.kwargs['eta'])

    def test_tracks_and_unknown_size_are_honest(self):
        cases = [('avc1','none','video'),('none','aac','audio'),('avc1','aac','combined'),(None,None,'unknown')]
        for video, audio, track in cases:
            with self.subTest(track=track), patch.object(worker,'emit') as emit:
                data = dict(status='downloading',downloaded_bytes=25,total_bytes=100,
                            info_dict=dict(vcodec=video,acodec=audio))
                worker.progress(data)
                self.assertEqual(emit.call_args.kwargs['track'],track)
                self.assertEqual(emit.call_args.kwargs['percent'],25)
                data['status']='finished';worker.progress(data)
                self.assertIsNone(emit.call_args.kwargs['percent'])
                data['status']='downloading';data.pop('total_bytes');worker.progress(data)
                self.assertIsNone(emit.call_args.kwargs['percent'])

    def test_real_downloader_retry_notices_without_exposing_error_or_url(self):
        # Exercise the installed downloader's real notice producer, not copied messages.
        from yt_dlp.utils import RetryManager
        logger = worker.Logger()
        with patch.object(worker,'emit') as emit:
            for suffix in (None,'fragment 3','fragments'):
                RetryManager.report_retry('private URL',1,3,sleep_func=None,info=logger.debug,
                    warn=logger.debug,error=logger.error,suffix=suffix)
            retries = [c for c in emit.call_args_list if c.args == ('retry',)]
            self.assertEqual(len(retries),3)
            self.assertTrue(all(not c.kwargs for c in retries))
            emit.reset_mock()
            logger.debug('regular download message');self.assertFalse(emit.called)
            RetryManager.report_retry('exhausted',4,3,sleep_func=None,info=logger.debug,
                warn=logger.debug,error=logger.error)
            self.assertFalse(any(c.args == ('retry',) for c in emit.call_args_list))

    def test_processing_reports_no_percentage_or_success(self):
        with patch.object(worker,'emit') as emit:
            worker.postprocess({'status':'started'})
            self.assertEqual(emit.call_args.args,('processing',))
            self.assertNotIn('percent',emit.call_args.kwargs)
            emit.reset_mock();worker.postprocess({'status':'finished'});self.assertFalse(emit.called)

if __name__ == '__main__': unittest.main()
