"""Require the completed real integrated Windows UI check before publication."""
import json,pathlib
p=json.loads((pathlib.Path(__file__).resolve().parents[1]/'tests/evidence/video-finder-filenames-integrated-20261128.json').read_text(encoding='utf8'))
if p.get('qualifiedCommit')!='f6af3b2b45647e41f468d833b8291e744eeb74ab' or p.get('buildID')!='20261129134650':raise SystemExit('Wrong live proof identity')
if p.get('diagnosticHelperReplacement') is not False:raise SystemExit('Original qualified helper required; diagnostic helper swaps cannot be published')
for key in ['passed','realSidebarDetection','realSidebarDownload','audioVideoStrictDecode','cancelCleaned','localizedRejection']:
 if p.get(key) is not True:raise SystemExit('Integrated proof missing: '+key)
if p.get('qualityCount',0)<2 or p.get('downloadedBytes',0)<1000000:raise SystemExit('Real media proof missing')
names=p.get('filenameChecks',[])
if len(names)!=3 or any(n.get('passed') is not True for n in names):raise SystemExit('Original, edited Full HD and edited 4K filename proofs required')
if not any(n.get('chosen')=='Rosavio Test – eigener Videotitel' and n.get('filename','').startswith(n['chosen']) for n in names):raise SystemExit('Edited output name missing')
if not any(n.get('chosen','').startswith('Big Buck Bunny') and n.get('filename','').startswith('Big Buck Bunny') for n in names):raise SystemExit('Detected title output missing')
if p.get('packagedFilenameLocalesPassed') is not True or len(p.get('packagedFilenameLocales',[]))!=20:raise SystemExit('Twenty packaged filename UIs required')
if not any(d.get('selector')=='312+bestaudio' and d.get('width')==1920 and d.get('height')==1080 and d.get('exitCode')==0 and not d.get('stderr','').strip() for d in p.get('decodes',[])):raise SystemExit('Actual 1080p image and audio decode required')


if not any(n.get('chosen')=='Rosavio 4K – mein eigener Videotitel 🌹' and n.get('filename','').startswith(n['chosen']) for n in names):raise SystemExit('Edited 4K output name missing')
if not any(d.get('selector')=='315+bestaudio' and d.get('width')==3840 and d.get('height')==2160 and d.get('exitCode')==0 and not d.get('stderr','').strip() for d in p.get('decodes',[])):raise SystemExit('Actual 4K image and audio decode required')
rounds=p.get('rounds',[])
if len(rounds)!=5:raise SystemExit('Five complete original-package rounds required')
if len({r.get('completedAt') for r in rounds})!=5:raise SystemExit('Five distinct round reports required')
for r in rounds:
 if r.get('passed') is not True or r.get('diagnosticHelperReplacement') is not False:raise SystemExit('Failed or modified-package round')
 if r.get('identity',{}).get('buildID')!=p['buildID'] or r.get('helperSHA256')!=p.get('helperSHA256'):raise SystemExit('Round package identity mismatch')
 for selector,width,height in [('312+bestaudio',1920,1080),('315+bestaudio',3840,2160)]:
  if not any(d.get('selector')==selector and d.get('width')==width and d.get('height')==height and d.get('exitCode')==0 and not d.get('stderr','').strip() and d.get('bytes',0)>1000000 for d in r.get('decodes',[])):raise SystemExit('Round has no complete decoded video/audio')
 for title in ['Rosavio Test – eigener Videotitel','Rosavio 4K – mein eigener Videotitel 🌹']:
  if not any(n.get('passed') is True and n.get('chosen')==title and n.get('filename','').startswith(title) for n in r.get('filenameChecks',[])):raise SystemExit('Round edited filename missing')
 checks=r.get('checks',[])
 if not any(c.get('name')=='real sidebar cancellation' and c.get('state',{}).get('phase')=='cancelled' and c.get('state',{}).get('busy') is False for c in checks):raise SystemExit('Round clean cancellation missing')
 if not any(c.get('name')=='localized rejected URL' and c.get('state',{}).get('code')=='youtubeRequestRejected' and c.get('text') for c in checks):raise SystemExit('Round localized rejection missing')
print('Five original-package 1080p/4K rounds with edited names, clean cancellation and decoded audio/video passed')

