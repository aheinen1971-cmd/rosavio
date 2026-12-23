"""Length-framed native messaging, reserved for Rosavio's built-in Video Finder."""
import json
import struct
import sys
import threading
import time
from engine import Operation
from errors import error_code, ERROR_CODES

MAX_MESSAGE = 4096
EXTENSION_ID = 'medien@rosavio.local'

def read_exact(stream, length):
    chunks = bytearray()
    while len(chunks) < length:
        part = stream.read(length-len(chunks))
        if not part:
            break
        chunks.extend(part)
    return bytes(chunks)

def read_message(stream):
    header = read_exact(stream, 4)
    if not header:
        return None
    if len(header) != 4:
        raise ValueError('Incomplete native header')
    length, = struct.unpack('<I', header)
    if length == 0 or length > MAX_MESSAGE:
        raise ValueError('Native message size rejected')
    payload = read_exact(stream, length)
    if len(payload) != length:
        raise ValueError('Incomplete native message')
    message = json.loads(payload)
    if not isinstance(message, dict):
        raise ValueError('Object required')
    return message

def choose_folder():
    """Only the native chooser can supply a destination. None means cancelled."""
    import ctypes as c
    from pathlib import Path
    if sys.platform == 'win32':
        from ctypes import wintypes as w
        class Browse(c.Structure):
            _fields_ = [('owner', w.HWND), ('root', c.c_void_p), ('display', w.LPWSTR),
                        ('title', w.LPCWSTR), ('flags', w.UINT), ('callback', c.c_void_p),
                        ('param', w.LPARAM), ('image', c.c_int)]
        ole, shell = c.windll.ole32, c.windll.shell32
        if ole.OleInitialize(None) < 0:
            raise OSError('OLE')
        try:
            display = c.create_unicode_buffer(260)
            info = Browse(None, None, c.cast(display, w.LPWSTR), 'Video Finder', 0x41)
            shell.SHBrowseForFolderW.restype = c.c_void_p
            item = shell.SHBrowseForFolderW(c.byref(info))
            if not item:
                return None
            try:
                buf = c.create_unicode_buffer(260)
                if not shell.SHGetPathFromIDListW(c.c_void_p(item), buf):
                    raise OSError('Folder')
                return Path(buf.value)
            finally:
                ole.CoTaskMemFree(c.c_void_p(item))
        finally:
            ole.OleUninitialize()
    # GTK selects the desktop portal inside Flatpak.
    import os
    gtk = c.CDLL('libgtk-3.so.0')
    if not gtk.gtk_init_check(None, None):
        raise OSError('GTK')
    gtk.gtk_file_chooser_native_new.restype = c.c_void_p
    dialog = c.c_void_p(gtk.gtk_file_chooser_native_new(b'Video Finder', None, 2, None, None))
    if not dialog:
        raise OSError('Chooser')
    try:
        if gtk.gtk_native_dialog_run(dialog) != -3:
            return None
        gtk.gtk_file_chooser_get_filename.restype = c.c_void_p
        raw = c.c_void_p(gtk.gtk_file_chooser_get_filename(dialog))
        if not raw:
            raise OSError('Folder')
        try:
            return Path(os.fsdecode(c.string_at(raw)))
        finally:
            gtk.g_free(raw)
    finally:
        gtk.gtk_native_dialog_destroy(dialog)
        gtk.g_object_unref(dialog)


def serve(input_stream, output_stream, operation=None):
    operation = operation or Operation()
    lock = threading.Lock()
    active = threading.Event()
    active.set()
    def send(message):
        data = json.dumps(message, ensure_ascii=True).encode('utf-8')
        if len(data) > 512000:
            raise ValueError('Native reply too large')
        with lock:
            output_stream.write(struct.pack('<I', len(data)) + data)
            output_stream.flush()

    def pump():
        last_progress = 0
        last_progress_key = None
        while active.is_set() or operation.busy or not operation.events.empty():
            try:
                event = operation.events.get(timeout=.1)
            except __import__('queue').Empty:
                continue
            kind = event.get('type')
            if kind == 'log':
                continue
            if kind == 'error':
                code = event.get('code')
                event = {'type': 'error', 'code': code if isinstance(code, str) and code in ERROR_CODES else error_code(event.get('message', ''))}
            if kind == 'info':
                event = {'type':'info', 'title':str(event.get('title', ''))[:500], 'choices':[
                    {'selector': x['selector'], 'height': x['height'], 'merged': '+bestaudio' in x['selector'],
                     'estimatedBytes': x.get('estimatedBytes', 0)}
                    for x in event['choices'][:100]]}
            if kind == 'progress':
                now = time.monotonic()
                key = (event.get('phase'), event.get('track'))
                if now-last_progress < .2 and key == last_progress_key and event.get('phase') != 'finished':
                    continue
                last_progress = now
                last_progress_key = key
            else:
                last_progress_key = None
            try:
                send(event)
            except (BrokenPipeError, OSError):
                operation.cancel()
                return
    thread = threading.Thread(target=pump, daemon=True)
    thread.start()
    try:
        send({'type':'ready', 'version':1, 'editableFilename':True, 'savedActions':True, 'detailedProgress':True, 'detailedErrors':True})
        while active.is_set():
            message = read_message(input_stream)
            if message is None:
                break
            action = message.get('action')
            if action == 'chooseFolder':
                try:
                    if set(message) != {'action'} or operation.busy:
                        raise ValueError('Invalid request')
                    target = choose_folder()
                    if target is not None:
                        if not target.is_absolute() or not target.is_dir():
                            raise ValueError('Invalid folder')
                        operation.output = target
                    send({'type': 'folder', 'path': str(operation.output)})
                except (OSError, ValueError, AttributeError, RuntimeError):
                    send({'type': 'folder', 'error': True})
                continue
            if action in ('openVideo', 'openFolder'):
                try:
                    if set(message) != {'action'}:
                        raise ValueError('Unexpected fields')
                    operation.open_saved(folder=action == 'openFolder')
                except Exception:
                    send({'type':'openResult','ok':False})
                else:
                    send({'type':'openResult','ok':True})
                continue
            sort_invalid = 'sortMode' in message and (
                action != 'download' or 'filenameTitle' not in message or message['sortMode'] not in ('site', 'date'))
            if (action not in ('inspect', 'download', 'cancel') or sort_invalid or
                    set(message)-{'action','url','selector','filenameTitle','sortMode'}):
                send({'type':'error','code':'youtubeRequestRejected'})
                continue
            try:
                if action == 'cancel':
                    operation.cancel()
                else:
                    if 'filenameTitle' in message:
                        if action != 'download' or not isinstance(message['filenameTitle'], str):
                            raise ValueError('Invalid filename title')
                        args = (action, message.get('url',''), message.get('selector'), message['filenameTitle'])
                        if 'sortMode' in message:
                            args += (message['sortMode'],)
                        operation.start(*args)
                    else:
                        operation.start(action, message.get('url',''), message.get('selector'))
            except (ValueError, OSError, TypeError, AttributeError):
                send({'type':'error','code':'youtubeRequestRejected'})
                if not operation.busy:
                    send({'type':'idle'})
    finally:
        active.clear()
        operation.cancel()
        thread.join(timeout=15)

def main():
    if len(sys.argv) == 3 and sys.argv[1] == '--worker':
        from worker import main as worker_main, emit
        sys.argv = [sys.argv[0], sys.argv[2]]
        try:
            worker_main()
        except Exception as exc:
            emit('error', code=error_code(exc))
            raise SystemExit(1)
        return
    if not sys.argv or sys.argv[-1] != EXTENSION_ID:
        raise SystemExit('Only the built-in Video Finder may connect')
    if sys.platform == 'win32':
        import msvcrt, os
        msvcrt.setmode(sys.stdin.fileno(), os.O_BINARY)
        msvcrt.setmode(sys.stdout.fileno(), os.O_BINARY)
    serve(sys.stdin.buffer, sys.stdout.buffer)

if __name__ == '__main__':
    main()
