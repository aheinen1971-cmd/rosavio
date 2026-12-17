"""Run as host of a disposable chroot with tester, proc, dev, Xvfb and dbus."""
import json, os, socket, subprocess, sys, time
from pathlib import Path

root = Path(sys.argv[1]).resolve()
phase = sys.argv[2]
port = int(sys.argv[3])
build = sys.argv[4]
langs = 'de en-US fr es-ES nl it pt-PT pl cs da sv-SE nb-NO fi tr uk el ja ko ar he'.split()
assert (root/'DEB-QA-ONLY').is_file() and root != Path('/')
assert phase in ('install', 'upgrade', 'fresh')
home = root/'home/tester'
uid = home.stat().st_uid
assert uid != 0
for lang in langs:
    profile = home/('fresh-'+lang if phase == 'fresh' else lang)
    marker = profile/'qa-marker'
    if phase == 'upgrade':
        assert marker.read_text() == lang and (profile/'prefs.js').is_file()
        (profile/'user.js').write_text(f'user_pref("marionette.port",{port});\n')
    else:
        profile.mkdir()
        marker.write_text(lang)
        (profile/'user.js').write_text(f'user_pref("marionette.port",{port});\n'
             f'user_pref("intl.locale.requested","{lang}");\n'
             'user_pref("browser.shell.checkDefaultBrowser",false);\n'
             'user_pref("browser.startup.homepage","about:blank");\n')
        for p in (profile,marker,profile/'user.js'):
            os.chown(p,uid,home.stat().st_gid)
    cmd = ['chroot','--userspec=tester:tester',str(root),'/usr/bin/env','-i',
           'PATH=/usr/bin:/bin','HOME=/home/tester','USER=tester','LANG=C.UTF-8',
           'MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1','xvfb-run','-a','dbus-run-session','--',
           '/usr/bin/rosavio','-profile','/home/tester/'+profile.name,'-no-remote','--marionette',
           '--remote-allow-system-access','about:blank']
    with (profile/(phase+'.log')).open('wb') as log:
        proc = subprocess.Popen(cmd,stdout=log,stderr=log,start_new_session=True)
        try:
            for i in range(250):
                if proc.poll() is not None:
                    raise RuntimeError(f'{lang}: browser exited {proc.returncode}')
                if (profile/'MarionetteActivePort').exists() or i>10:
                    try:
                        sock = socket.create_connection(('127.0.0.1',port),1)
                        break
                    except OSError:
                        pass
                time.sleep(.1)
            else:
                raise TimeoutError(lang)
            sock.settimeout(35)
            with sock, sock.makefile('rb') as f:
                def recv():
                    size = b''
                    while True:
                        c = f.read(1)
                        if c == b':':
                            return json.loads(f.read(int(size)))
                        if not c.isdigit() or len(size)>9:
                            raise ValueError('Bad packet')
                        size += c
                def call(i, name, args):
                    data = json.dumps([0,i,name,args]).encode()
                    sock.sendall(str(len(data)).encode()+b':'+data)
                    msg = recv()
                    assert msg[:3] == [1,i,None],msg
                    return msg[3]
                assert recv()['applicationType']=='gecko'
                call(1,'WebDriver:NewSession',{'capabilities':{'alwaysMatch':{'acceptInsecureCerts':False}}})
                call(2,'Marionette:SetContext',{'value':'chrome'})
                result = call(3,'WebDriver:ExecuteAsyncScript',{'args':[], 'script':"""
const done=arguments[arguments.length-1];
document.l10n.ready.then(()=>done([Services.appinfo.name,Services.appinfo.appBuildID,
Services.locale.appLocaleAsBCP47,Services.locale.availableLocales,
document.getElementById('aboutName').getAttribute('label'),
Services.policies.isAllowed('appUpdate'),Services.dirsvc.get('ProfD',Ci.nsIFile).path]));
"""})['value']
                assert result[:3]==['Rosavio',build,lang] and set(langs)<=set(result[3]),result
                assert 'Rosavio' in result[4] and (lang=='en-US' or result[4]!='About Rosavio'),result
                assert result[5:]==[False,'/home/tester/'+profile.name],result
                call(4,'Marionette:Quit',{'flags':['eForceQuit']})
            assert proc.wait(timeout=20)==0
            print(phase,lang,result[4],build,flush=True)
        finally:
            if proc.poll() is None:
                os.killpg(proc.pid,15)
                proc.wait(timeout=10)
