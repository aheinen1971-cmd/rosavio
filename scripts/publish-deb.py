"""Package the verified Linux feed once. No checkout of release code, no browser build."""
import gzip, hashlib, json, os, re, runpy, shutil, subprocess as sp, sys, tempfile, time
import urllib.request as http
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
repo='aheinen1971-cmd/rosavio'
tag='rosavio-deb-apt'
base=f'https://github.com/{repo}/releases/download/'
url=base+tag+'/'
work=Path(os.environ['RUNNER_TEMP'])/'rosavio-deb'
work.mkdir(exist_ok=True)
os.chdir(work)
def call(*args,**kw):
    return sp.check_output(args,**kw).decode().strip()
def api(path):
    return json.loads(call('gh','api','repos/'+repo+'/'+path))
def sha(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def feed():
    with http.urlopen(base+'rosavio-linux-x64-latest/rosavio-linux-x64-update.xml',timeout=50) as r:
        update=ET.fromstring(r.read(65536)).find('update')
    build=update.attrib['buildID']
    prefix=base+'v'+update.attrib['appVersion']+'-rosavio-linux-x64.'
    link=update.find('patch').attrib['URL']
    if not link.startswith(prefix) or not link.endswith('/rosavio-linux-x64-'+build+'.complete.mar'):
        raise ValueError('Unrecognized Linux channel')
    return link[len(base):].split('/')[0],build
def check(ok,message):
    if not ok: raise RuntimeError(message)
class InvalidSignature(RuntimeError):
    pass

def signed_payload(path):
    with tempfile.TemporaryDirectory() as home:
        result=sp.run(['gpgv','--homedir',home,'--status-fd','2','--output','-',
                       '--keyring',str(work/'public.gpg'),str(path)],capture_output=True)
    codes=re.findall(rb'^\[GNUPG:\] ([A-Z_]+)',result.stderr,re.M)
    if result.returncode or codes.count(b'VALIDSIG')!=1:
        reason=' '.join(code.decode() for code in codes) or 'no status'
        raise InvalidSignature(f'APT verification failed ({result.returncode}): {reason}')
    return result.stdout

def verify(folder):
    data=signed_payload(folder/'InRelease').decode()
    index=folder/'Packages.gz'
    check(re.search(r'^ '+sha(index)+r'\s+'+str(index.stat().st_size)+r' Packages\.gz$',data,re.M),'Wrong index digest')
    info=gzip.decompress(index.read_bytes()).decode()
    def field(name):
        item,=re.findall('^'+name+r': (.+)$',info,re.M)
        return item
    name=field('Filename').removeprefix('./')
    check(re.fullmatch(r'rosavio_\d+(?:\.\d+)+-\d{14}_amd64\.deb',name)
          and name=='rosavio_'+field('Version')+'_amd64.deb' and field('Package')=='rosavio','Unexpected package')
    return name,field('SHA256')
def decide():
    linux,build=feed()
    check(re.fullmatch(r'v\d+(?:\.\d+)+-rosavio-linux-x64\.\d+',linux) and re.fullmatch(r'\d{14}',build),'Invalid feed')
    version=linux.split('-')[0][1:]+'-'+build
    name='rosavio_'+version+'_amd64.deb'
    sp.run(['gpg','--batch','--dearmor','--output','public.gpg',ROOT/'certificates/rosavio-flatpak.asc'],check=True)
    ref=api('releases/latest')['tag_name']
    check(ref!=tag,'APT must not replace the default release')
    p=sp.run(['gh','api',f'repos/{repo}/releases/tags/{tag}'],capture_output=True)
    if p.returncode:
        check(b'404' in p.stderr,'Cannot inspect APT publication')
        assets={}
    else:
        release=json.loads(p.stdout)
        check(not release['draft'] and not release['prerelease'],'Invalid APT channel')
        assets={a['name']:a for a in release['assets']}
    if 'InRelease' in assets:
        previous=Path('previous')
        previous.mkdir()
        for file in ('InRelease','Packages.gz'):
            with http.urlopen(url+file,timeout=60) as r:(previous/file).write_bytes(r.read(2000000))
        prior,digest=verify(previous)
        check(assets[prior]['digest']=='sha256:'+digest,'Published package does not match signed index')
        if prior==name:
            print('Already signed and published:',name)
            return
        check(sp.run(['dpkg','--compare-versions',prior.removeprefix('rosavio_').removesuffix('_amd64.deb'),'lt',version]).returncode==0,'Refusing downgrade')
    source=runpy.run_path(str(ROOT/'scripts/deb-from-release.py'))['source']
    digest,v,b=source(linux)
    check(v+'-'+b==version,'Linux report differs from update channel')
    Path('plan.json').write_text(json.dumps(dict(linux=linux,build=b,version=v,name=name,digest=digest)))
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:print('publish=true',file=f)
def check_deb_ui(app, build):
    env={k:os.environ[k] for k in ('PATH','LANG','LC_ALL','TZ') if k in os.environ}
    with tempfile.TemporaryDirectory() as home:
        env['HOME']=home
        env['ROSAVIO_UI_EXPECTED_BUILD']=str(build)
        out=Path(home)/'locales'
        sp.run(['node',ROOT/'scripts/check-locales.cjs',app/'rosavio',out,
                '--rosavio-pages','--workspace'],env=env,check=True)
        report=json.loads((out/'report.json').read_text())
        rows=report['languages']
        expected=set(json.loads((ROOT/'scripts/settings-copy.json').read_text()))
        check(report['passed'] and len(rows)==len(expected)==20 and
              {r['preferences']['locale'] for r in rows}==expected,'Incomplete DEB locales')
        for r in rows:
            check(r['preferences']['passed'] and r['classicMenus']['passed'] and
                  r['settingsTexts']>0 and len(r['settingsModes'])==3,'Incomplete DEB settings')
        print('DEB settings, menus and display modes passed:',sorted(expected))

def prepare(plan):
    directory=Path('repo')
    directory.mkdir()
    name=plan['name']
    pkg=directory/name
    # Reuse an immutable payload after an interrupted metadata publication.
    if sp.run(['gh','release','view',tag,'--repo',repo],stdout=sp.DEVNULL,stderr=sp.DEVNULL).returncode==0:
        items={a['name']:a for a in api('releases/tags/'+tag)['assets']}
        if name in items:
            check(items[name]['uploader']['login']=='github-actions[bot]' and items[name]['state']=='uploaded','Unknown payload owner')
            sp.run(['gh','release','download',tag,'--repo',repo,'-p',name,'-D',directory],check=True)
            check('sha256:'+sha(pkg)==items[name]['digest'],'Immutable asset mismatch')
    if not pkg.exists():
        archive=Path('linux.tar.xz')
        sp.run(['curl','-fsSL','--retry','2','--proto','=https','-o',archive,
                base+plan['linux']+'/Rosavio-Linux-x64.tar.xz'],check=True)
        package=runpy.run_path(str(ROOT/'scripts/package-deb.py'))['package']
        check(package(archive,plan['digest'],plan['version'],plan['build'],directory)==pkg,'Wrong output')
    sp.run(['dpkg-deb','-R',pkg,'inspect'],check=True)
    root=Path('inspect')
    check(sorted(p.name for p in (root/'DEBIAN').iterdir())==['control'],'Unexpected maintainer scripts')
    check((root/'usr/share/keyrings/rosavio-archive-keyring.gpg').read_bytes()==Path('public.gpg').read_bytes(),'Key mismatch')
    source=root/'etc/apt/sources.list.d/rosavio.sources'
    check(os.readlink(source)=='/usr/share/rosavio/rosavio.sources' and
          url in (root/'usr/share/rosavio/rosavio.sources').read_text(),'Source missing')
    sp.run(['desktop-file-validate',root/'usr/share/applications/rosavio-deb.desktop'],check=True)
    for tool in ('rosavio','gfxtest','video-finder/ffmpeg','video-finder/ffprobe','video-finder/node','video-finder/video-finder-host'):
        check(os.access(root/'usr/lib/rosavio'/tool,os.X_OK),'Missing executable '+tool)
    sp.run(['apt-get','-s','--no-install-recommends','install',pkg.resolve()],check=True)
    check_deb_ui(root/'usr/lib/rosavio',plan['build'])
    with (directory/'Packages').open('wb') as f:
        sp.run(['apt-ftparchive','packages','.'],cwd=directory,stdout=f,check=True)
    (directory/'Packages.gz').write_bytes(gzip.compress((directory/'Packages').read_bytes(),mtime=0))
    with Path('Release').open('wb') as f:
        sp.run(['apt-ftparchive','-o','APT::FTPArchive::Release::Origin=Rosavio',
                '-o','APT::FTPArchive::Release::Label=Rosavio','-o','APT::FTPArchive::Release::Architectures=amd64',
                'release','.'],cwd=directory,stdout=f,check=True)
def sign():
    key=os.environ.pop('SIGN_KEY')
    password=os.environ.pop('SIGN_PASSWORD')
    fp=json.loads((ROOT/'flatpak-signing.json').read_text())['fingerprint']
    with tempfile.TemporaryDirectory() as home:
        def gpg(*args,data):
            result=sp.run(['gpg','--homedir',home,'--batch',*args],input=data,stdout=sp.DEVNULL,stderr=sp.DEVNULL)
            check(result.returncode==0,'Signing failed')
        try:
            gpg('--import',data=key.encode())
            candidate=Path('repo/InRelease.pending')
            release=Path('Release').read_bytes()
            for attempt in range(3):
                gpg('--pinentry-mode','loopback','--passphrase-fd','0','--local-user',fp,
                    '--digest-algo','SHA512','--output',str(candidate),'--clearsign','Release',data=(password+'\n').encode())
                try:
                    check(signed_payload(candidate)==release,'Signed APT content changed')
                except InvalidSignature as error:
                    candidate.unlink()
                    if attempt==2 or 'BADSIG' not in str(error):
                        raise
                    print(f'{error}. Creating a fresh signature.',flush=True)
                    time.sleep(2)
                    continue
                candidate.replace('repo/InRelease')
                break
        finally:
            sp.run(['gpgconf','--homedir',home,'--kill','gpg-agent'],check=True)
    verify(Path('repo'))
def publish(plan):
    directory=Path('repo')
    name,digest=verify(directory)
    check(name==plan['name'] and digest==sha(directory/name),'Package digest mismatch')
    check(feed()==(plan['linux'],plan['build']),'Linux changed during packaging')
    def gh(*args):return call('gh','release',*args,'--repo',repo)
    if not Path('previous').exists() and sp.run(['gh','release','view',tag,'--repo',repo],capture_output=True).returncode:
        gh('create',tag,'--target',os.environ['GITHUB_SHA'],'--latest=false','--title','Rosavio · DEB / APT (amd64)',
           '--notes','Signed APT repository for Ubuntu, Debian and Linux Mint. Install the current DEB from https://aheinen1971-cmd.github.io/rosavio/ .')
    assets={a['name']:a for a in api('releases/tags/'+tag)['assets']}
    if name not in assets:gh('upload',tag,directory/name)
    def confirm(files):
        for delay in (0,5,10,20,30):
            time.sleep(delay)
            current={a['name']:a for a in api('releases/tags/'+tag)['assets']}
            if all(current.get(p.name,{}).get('digest')=='sha256:'+sha(p) for p in files):return
        raise RuntimeError('Publication digest mismatch')
    confirm([directory/name])
    # APT checks InRelease before accepting the compressed Packages file.
    try:
        for file in ('Packages.gz','InRelease'):
            gh('upload',tag,directory/file,'--clobber')
        confirm([directory/'Packages.gz',directory/'InRelease'])
    except Exception:
        if Path('previous').exists():
            for file in ('Packages.gz','InRelease'):gh('upload',tag,Path('previous')/file,'--clobber')
        raise
    check(api('releases/latest')['tag_name']!=tag,'Unexpected default release')
    print('Published signed APT repository:',name,digest)

if __name__=='__main__':
    mode=sys.argv[1]
    if mode=='decide':decide()
    elif mode=='sign':sign()
    elif mode=='prepare':prepare(json.loads(Path('plan.json').read_text()))
    elif mode=='publish':publish(json.loads(Path('plan.json').read_text()))
    else:raise ValueError(mode)
