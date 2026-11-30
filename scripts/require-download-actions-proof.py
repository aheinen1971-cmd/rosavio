"""Additional release gate for saved-file desktop actions; no simulated desktop pass."""
import json,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
def validate(windows,linux,flatpak):
 if windows.get('passed') is not True or windows.get('candidateRun')!=46422515438 or windows.get('qualifiedCommit')!='7e42a3583e627f0cc0199198370f91474973f1ae' or windows.get('buildID')!='20261130125441':
  raise ValueError('Exact Windows candidate desktop proof required')
 if windows.get('nativeProtocol',{}).get('protocolPassed') is not True or windows.get('browserDownloadAPIs',{}).get('apiChecksPassed') is not True:
  raise ValueError('Windows native and browser download paths required')
 for section in ['nativeProtocol','browserDownloadAPIs']:
  if windows[section].get('identity',{}).get('buildID')!=windows['buildID']:raise ValueError('Windows nested runtime identity mismatch')
 if windows['nativeProtocol'].get('helperSHA256')!=windows.get('helperSHA256') or len(windows.get('helperSHA256',''))!=64:raise ValueError('Original helper identity required')
 if {x.get('label') for x in windows['browserDownloadAPIs'].get('checks',[]) if x.get('apiError') is False}!={'direct openVideo','direct openFolder','hls openVideo','hls openFolder'}:raise ValueError('Windows browser action coverage incomplete')
 if any(windows.get('desktopObservation',{}).get(kind) is not True for kind in ['native','direct','hls']):
  raise ValueError('Windows actual desktop observation required')
 for name,report in [('linux',linux),('flatpak',flatpak)]:
  if report.get('passed') is not True or report.get('build')!='20261130145709' or report.get('originalPackage') is not True:
   raise ValueError('Exact retained '+name+' package required')
  if report.get('identity',{}).get('buildID')!='20261130145709':raise ValueError('Wrong runtime identity')
  if name=='flatpak' and report['identity'].get('flatpak')!='io.github.aheinen1971_cmd.Rosavio':raise ValueError('Real Flatpak runtime required')
  if name=='flatpak':
   installation=report.get('installation',{})
   if any(installation.get(k) is not True for k in ['passed','signedRepositoryInstall','originalCommitSignatureVerified']):raise ValueError('Verified signed Flatpak installation required')
   if installation.get('installedCommit')!='81344224557ea5f002fe77e2b38e3da494dcf7d5dbe3e94242c2364b759baea2':raise ValueError('Wrong original Flatpak commit')
  checks=report.get('checks',[])
  for label in ['direct openVideo','direct openFolder','hls openVideo','hls openFolder','native youtube-open','native youtube-folder']:
   matches=[c for c in checks if c.get('label')==label]
   if len(matches)!=1 or matches[0].get('passed') is not True:raise ValueError('Missing unique desktop check: '+label)
   receipt=matches[0].get('desktopReceipt',{})
   if receipt.get('windowRealized') is not True or not receipt.get('receivedAt'):raise ValueError('Real desktop window receipt required')
   if not receipt.get('folder') and (receipt.get('decodePassed') is not True or len(receipt.get('sha256',''))!=64):raise ValueError('Opened video content verification required')
 return True
if __name__=='__main__':
 base=ROOT/'tests/evidence'
 values=[json.loads((base/name).read_text(encoding='utf8')) for name in ['download-actions-windows-20261130.json','download-actions-linux-20261130.json','download-actions-flatpak-20261130.json']]
 validate(*values)
 print('Saved-file desktop dispatch verified on exact Windows/Linux/Flatpak candidates; Windows observation supplied by user')
