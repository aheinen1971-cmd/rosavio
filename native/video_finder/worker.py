import json
import math
import shutil
import sys
import tempfile
import subprocess
import gc
import re
from pathlib import Path
from engine import ROOT, BIN_ROOT, choices, check_capacity
import yt_dlp
from errors import error_code

sys.stdout.reconfigure(encoding='utf-8')

def emit(kind, **data):
    print(json.dumps({'type': kind, **data}, ensure_ascii=True), flush=True)

class Logger:
    def __init__(self):
        self.failed = False
        self.errors = []
    def debug(self, message):
        self.retry_status(message)
    def retry_status(self, message):
        # Parse only the downloader's bounded retry notice, never expose its URL/error text.
        if re.search(r'\. Retrying(?: fragments?(?: \d+)?)? \(\d+/\d+\)\.\.\.$', str(message)):
            emit('retry')
    def warning(self, message):
        self.retry_status(message)
        emit('log', message=message)
    def error(self, message):
        self.failed = True
        self.errors.append(str(message))
        # A recoverable attempt is not yet the final result of the operation.
        emit('log', message=message)


def equivalent_selectors(info, selected):
    formats = info.get('formats') or []
    original = next((f for f in formats if str(f.get('format_id')) == selected.split('+')[0]), None)
    if not original or any(not original.get(k) for k in ('width', 'height', 'fps')):
        return []
    allowed = {c['selector'] for c in choices(info)}
    candidates = []
    for f in formats:
        selector = str(f.get('format_id')) + ('+bestaudio' if f.get('acodec') in (None, 'none') else '')
        if selector == selected or selector not in allowed or f.get('has_drm'):
            continue
        if any(f.get(k) != original.get(k) for k in ('width', 'height', 'fps', 'dynamic_range')):
            continue
        candidates.append((f.get('protocol') == original.get('protocol'),
                           f.get('vcodec', '').split('.')[0] != original.get('vcodec', '').split('.')[0], selector))
    return [item[2] for item in sorted(candidates)[:2]]


def incomplete_transfer(message):
    text = str(message).lower()
    return ('bytes read' in text or 'incomplete read' in text or 'connection reset' in text
            or 'timed out' in text)


def validate_media(file, info, selector):
    probe = BIN_ROOT / ('ffprobe.exe' if sys.platform == 'win32' else 'ffprobe')
    result = subprocess.run([str(probe), '-v', 'error', '-count_packets',
        '-show_entries', 'stream=codec_type,width,height,nb_read_packets',
        '-of', 'json', str(file)], capture_output=True, text=True, encoding='utf-8',
        errors='replace', timeout=600,
        creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == 'win32' else 0)
    if result.returncode or result.stderr.strip():
        raise RuntimeError('Incomplete media: damaged video or audio packets')
    streams = json.loads(result.stdout).get('streams', [])
    video = next((s for s in streams if s.get('codec_type') == 'video'), None)
    audio = next((s for s in streams if s.get('codec_type') == 'audio'), None)
    expected = next((f for f in info.get('formats', []) if str(f.get('format_id')) == selector.split('+')[0]), {})
    if not video or not audio or any(int(s.get('nb_read_packets', 0)) <= 0 for s in (video, audio)):
        raise RuntimeError('Incomplete media: image or audio missing')
    if any(expected.get(k) and video.get(k) != expected[k] for k in ('width', 'height')):
        raise RuntimeError('Incomplete media: unexpected resolution')


def download_complete(req, info):
    selectors = [req['selector']] + equivalent_selectors(info, req['selector'])
    for index, selector in enumerate(selectors):
        if req.get('target'):
            size = next((x['estimatedBytes'] for x in choices(info) if x['selector'] == selector), 0)
            check_capacity(req['folder'], req['target'], size)
        # Never merge files or partial fragments from different attempts.
        with tempfile.TemporaryDirectory(prefix='attempt-', dir=req['folder']) as folder:
            opts = options(folder)
            opts['format'] = selector
            failure = None
            try:
                with yt_dlp.YoutubeDL(opts) as download:
                    # The save request just refreshed these URLs. Re-select the
                    # requested tracks, never the default tracks from inspection.
                    # Alternative attempts still fetch fresh URLs.
                    if index == 0 and info.get('formats') and info.get('_type', 'video') == 'video':
                        fresh = dict(info, formats=[dict(f) for f in info['formats']])
                        for key in ('requested_formats', 'requested_downloads', 'url', 'filepath', '_filename'):
                            fresh.pop(key, None)
                        result = not download.process_ie_result(fresh, download=True)
                    else:
                        result = download.download([req['url']])
                if result or opts['logger'].failed:
                    raise RuntimeError('; '.join(opts['logger'].errors) or 'Video download did not finish completely')
            except Exception as exc:
                # Keeping the exception also keeps its traceback frames and any
                # open fragment streams alive. On Windows that locks the attempt
                # directory and prevents cleanup before the equivalent retry.
                # Retain the diagnostic message, not downloader-owned resources.
                failure = str(exc)
                # A failed parallel fragment can close the shared destination
                # before an earlier fragment is appended. Keep the primary cause.
                if 'write to closed file' in failure.lower():
                    failure = 'Incomplete fragment: ' + '; '.join(opts['logger'].errors)
            if failure is not None:
                # Downloader callbacks can form cycles holding fragment streams.
                # Release the downloader and collect these cycles before Windows
                # attempts to remove this failed attempt's directory.
                download = None
                gc.collect()
                if index + 1 < len(selectors) and incomplete_transfer(failure):
                    emit('retry')
                    emit('log', message='Interrupted transfer; retrying an equivalent resolution and frame rate')
                    continue
                raise RuntimeError(failure)
            files = [p for p in Path(folder).iterdir() if p.suffix.lower() in ('.mp4', '.mkv', '.webm')]
            if len(files) != 1 or not files[0].stat().st_size:
                raise RuntimeError('No complete media output')
            try:
                emit('processing', stage='verifying')
                validate_media(files[0], info, selector)
            except (RuntimeError, ValueError, subprocess.TimeoutExpired) as exc:
                message = str(exc)
                if index + 1 < len(selectors):
                    emit('retry')
                    emit('log', message='Media verification failed; trying an equivalent resolution and frame rate')
                    continue
                raise RuntimeError(message) from None
            shutil.move(str(files[0]), str(Path(req['folder']) / files[0].name))
            emit('complete')
            return

def options(folder):
    suffix = '.exe' if sys.platform == 'win32' else ''
    node = BIN_ROOT / ('node' + suffix)
    ffmpeg = BIN_ROOT / ('ffmpeg' + suffix)
    if not node.is_file() or not ffmpeg.is_file():
        raise FileNotFoundError('Bundled video tools are missing')
    return {'logger': Logger(), 'noplaylist': True, 'cachedir': False,
            'socket_timeout': 20, 'retries': 3, 'fragment_retries': 3,
            'concurrent_fragment_downloads': 3,
            # Restart interrupted fragments rather than reusing partial bytes.
            # A missing fragment must never become a successful, damaged video.
            'continuedl': False, 'skip_unavailable_fragments': False,
            'js_runtimes': {'node': {'path': str(node)}},
            'remote_components': set(), 'ffmpeg_location': str(ffmpeg),
            'outtmpl': str(Path(folder) / '%(id)s.%(ext)s'),
            'overwrites': False, 'windowsfilenames': True, 'merge_output_format': 'mkv',
            'progress_hooks': [progress], 'postprocessor_hooks': [postprocess]}

def postprocess(data):
    if data.get('status') in ('started', 'processing'):
        emit('processing', stage='processing')

def metric(value):
    return value if type(value) in (float, int) and math.isfinite(value) and value > 0 else None

def progress(data):
    total = data.get('total_bytes') or data.get('total_bytes_estimate')
    percent = min(100, data.get('downloaded_bytes', 0) / total * 100) if total else None
    info = data.get('info_dict') or {}
    video = info.get('vcodec') not in (None, 'none')
    audio = info.get('acodec') not in (None, 'none')
    track = 'combined' if video and audio else 'video' if video else 'audio' if audio else 'unknown'
    emit('progress', percent=percent if data.get('status') == 'downloading' else None,
         speed=metric(data.get('speed')) if data.get('status') == 'downloading' else None,
         eta=metric(data.get('eta')) if data.get('status') == 'downloading' and total else None,
         track=track, phase=data.get('status'), bytes=data.get('downloaded_bytes', 0))

def main():
    req = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    opts = options(req['folder'])
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(req['url'], download=False)
        available = choices(info)
        if not available:
            raise ValueError('Keine herunterladbare Qualität mit Bild und Ton erkannt.')
        if req['mode'] == 'inspect':
            emit('info', title=info.get('title'), choices=available)
        else:
            if req['selector'] not in [x['selector'] for x in available]:
                raise ValueError('Requested format is no longer available')
            download_complete(req, info)

if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        emit('error', code=error_code(exc))
        sys.exit(1)
