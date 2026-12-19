"""Fail closed when promoting the exact retained Video Finder qualification."""
import os,hashlib,json,pathlib,sys,zipfile
root=pathlib.Path(sys.argv[1]);platform=sys.argv[2]
def read(name):return json.loads((root/name).read_text(encoding='utf-8-sig'))
def require(value,label):
 if value is not True:raise SystemExit('Missing candidate proof: '+label)
for name in ['locale-check/report.json','workspace-check/report.json','extensions-check/report.json']:
 d=read(name);require(d.get('passed'),name)
 if name.startswith('locale'):
  expected_languages=json.loads((pathlib.Path(__file__).parent/'requested-languages.json').read_text())['locales']
  if sorted(x.get('locale','') for x in d.get('languages',[]) if isinstance(x,dict))!=sorted(expected_languages):raise SystemExit('Twenty distinct native languages required')
  for language in d['languages']:
   locale=language['locale'];proof=language.get('downloadErrorActions',{})
   workspace=language.get('workspace',{})
   require(workspace.get('passed') and workspace.get('locale')==locale and workspace.get('menuLabels')==7 and workspace.get('pages')==2,'workspace '+locale)
   require(proof.get('passed'),'download error actions '+locale)
   messages=json.loads((pathlib.Path(__file__).parent.parent/'media/_locales'/locale.replace('-','_')/'messages.json').read_text(encoding='utf8'))
   if proof.get('locale')!=locale or proof.get('dir')!=('rtl' if locale in ['ar','he'] else 'ltr') or proof.get('labels')!=[messages[k]['message'] for k in ['downloadRetry','downloadOpenPage','pauseJob','resumeJob','alreadySaved','alreadyQueued','repeatVideo']]:raise SystemExit('Wrong action language proof: '+locale)
 if name.startswith('extensions'):
  require(d['media']['builtIn'],'built-in media');require(d['media']['active'],'active media')
  if d['media']['version']!='2.2.0':raise SystemExit('Wrong media version')
  for section in ['nativeBridge','nativeGuard']:require(d[section]['passed'],section)
  require(d['nativeBridge']['foreignURLRejected'],'foreign URL rejection')
  require(d['nativeBridge'].get('editableFilename'),'editable filename helper')
  require(d.get('filenameUI',{}).get('passed'),'editable filename UI')
  require(d.get('savedActions',{}).get('passed'),'saved video actions')
  require(d.get('savedActions',{}).get('foreignPathRejected'),'foreign path rejected')
  require(d.get('progressUI',{}).get('passed'),'detailed progress UI')
  require(d.get('progressUI',{}).get('helper'),'detailed progress helper')
  if len(d['progressUI'].get('labels',[]))!=6 or any(not isinstance(x,str) or not x.strip() for x in d['progressUI']['labels']):raise SystemExit('Six progress labels required')
  require(d.get('errorUI',{}).get('passed'),'detailed error UI')
  require(d.get('errorUI',{}).get('helper'),'detailed error helper')
  if len(d['errorUI'].get('labels',[]))!=7 or any(not isinstance(x,str) or not x.strip() for x in d['errorUI']['labels']):raise SystemExit('Seven error labels required')
release=root if platform=='windows' else root/'release'
r=json.loads((release/'release.json').read_text(encoding='utf-8-sig'))
local=json.loads((release/'local-update-test.json').read_text(encoding='utf-8-sig'))
for key in ['passed','workspaceAfterUpdatePassed']:require(local.get(key),key)
require(r.get('signatureVerified'),'MAR signature')
if platform!='windows':require(r.get('tamperNegativeTestPassed'),'tamper rejection')
expected='20261219021546' if platform=='windows' else '20261219034818'
if os.getenv('GITHUB_ACTIONS')=='true' and os.getenv('ROSAVIO_PROMOTION')=='1':
 expected=os.environ[platform.upper()+'_BUILD']
 version=os.environ['APP_VERSION']
else:
 version='162.0.1'
if r['appVersion']!=version or r['buildID']!=expected:raise SystemExit('Wrong qualified build')
if pathlib.Path(r['file']).name!=r['file']:raise SystemExit('Unsafe MAR filename')
mar=release/r['file']
with mar.open('rb') as f:digest=hashlib.file_digest(f,'sha512').hexdigest()
if digest!=r['hashValue'] or mar.stat().st_size!=r['size']:raise SystemExit('MAR digest mismatch')
if platform=='windows':
 for line in (release/'Rosavio-SHA256SUMS.txt').read_text(encoding='utf-8-sig').splitlines():
  expected,name=line.split(None,1);name=name.strip()
  if pathlib.Path(name).name!=name:raise SystemExit('Unsafe checksum filename')
  with (release/name).open('rb') as f:actual=hashlib.file_digest(f,'sha256').hexdigest()
  if actual!=expected.lower():raise SystemExit('Package checksum mismatch: '+name)
 with zipfile.ZipFile(release/'Rosavio-Deutsch-Windows.zip') as z:
  names=z.namelist()
  for suffix in ['/video-finder/source/ffmpeg-9.1.tar.xz','/video-finder/source/mutagen-source.json','/video-finder/licenses/Python-LICENSE.txt']:
   if not any(n.endswith(suffix) for n in names):raise SystemExit('Missing redistributed sources/license: '+suffix)
  configs=[n for n in names if n.endswith('/video-finder/source/ffmpeg-configure.json')]
  if len(configs)!=1:raise SystemExit('Missing exact FFmpeg build configuration')
  flags=json.loads(z.read(configs[0]))
else:
 package=release/'local-update/rosavio/video-finder'
 for name in ['source/ffmpeg-9.1.tar.xz','source/mutagen-source.json','licenses/Python-LICENSE.txt']:
  if not (package/name).is_file():raise SystemExit('Missing redistributed sources/license: '+name)
 flags=json.loads((package/'source/ffmpeg-configure.json').read_text())
if not any('mpegts' in flag.removeprefix('--enable-demuxer=').split(',') for flag in flags if flag.startswith('--enable-demuxer=')):
 raise SystemExit('1080p MPEG-TS input support is missing')
print('Exact Video Finder package, native bridge, twenty languages and signed update verified:',platform,expected)
