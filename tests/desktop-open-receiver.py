"""Disposable CI default application: prove actual desktop dispatch and readable target.

This is a real registered desktop handler, not a mock of xdg-open or the portal.
Video content is decoded by ffmpeg; a GTK window opens for both files and folders.
"""
import os,sys,json,pathlib,hashlib,subprocess,urllib.parse,time
import gi
gi.require_version('Gtk','3.0')
from gi.repository import Gtk,GLib
target=sys.argv[1]
if target.startswith('file:'):target=urllib.parse.unquote(urllib.parse.urlsplit(target).path)
p=pathlib.Path(target).resolve(strict=True)
folder=p.is_dir()
result={'path':str(p),'folder':folder,'pid':os.getpid(),'receivedAt':int(time.time()*1000)}
if not folder:
 result['sha256']=hashlib.sha256(p.read_bytes()).hexdigest()
 subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(p),'-t','1','-f','null','-'],check=True,capture_output=True)
 result['decodePassed']=True
window=Gtk.Window(title='Rosavio desktop open verification')
window.add(Gtk.Label(label=('Folder: ' if folder else 'Video: ')+p.name))
window.show_all()
def record():
 result['windowRealized']=window.get_realized()
 with open(os.environ['ROSAVIO_DESKTOP_RECEIPTS'],'a') as f:f.write(json.dumps(result)+'\n')
 GLib.timeout_add(750,Gtk.main_quit)
 return False
GLib.idle_add(record)
Gtk.main()
