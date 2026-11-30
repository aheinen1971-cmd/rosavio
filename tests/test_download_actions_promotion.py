import copy,importlib.util,json,pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('gate',ROOT/'scripts/require-download-actions-proof.py')
gate=importlib.util.module_from_spec(spec);spec.loader.exec_module(gate)
class GateTests(unittest.TestCase):
 def setUp(self):
  self.windows=json.loads((ROOT/'tests/evidence/download-actions-windows-20261130.json').read_text(encoding='utf8'))
  self.linux={'passed':True,'build':'20261130145709','originalPackage':True,'identity':{'buildID':'20261130145709','flatpak':''},'checks':[]}
  for label in ['direct openVideo','direct openFolder','hls openVideo','hls openFolder','native youtube-open','native youtube-folder']:
   self.linux['checks'].append({'label':label,'passed':True,'desktopReceipt':{'windowRealized':True,'receivedAt':1,'folder':'Folder' in label or 'folder' in label,'sha256':'0'*64,'decodePassed':True}})
  self.flatpak=copy.deepcopy(self.linux);self.flatpak['identity']['flatpak']='io.github.aheinen1971_cmd.Rosavio'
  self.flatpak['installation']={'passed':True,'signedRepositoryInstall':True,'originalCommitSignatureVerified':True,'installedCommit':'81344224557ea5f002fe77e2b38e3da494dcf7d5dbe3e94242c2364b759baea2'}
 def test_unverified_original_signature(self):
  self.flatpak['installation']['originalCommitSignatureVerified']=False
  with self.assertRaises(ValueError):self.check()
 def test_wrong_installed_commit(self):
  self.flatpak['installation']['installedCommit']='0'*64
  with self.assertRaises(ValueError):self.check()
 def check(self):return gate.validate(self.windows,self.linux,self.flatpak)
 def test_complete_fixture(self):self.assertTrue(self.check())
 def test_no_desktop_observation(self):
  self.windows['desktopObservation']['native']=False
  with self.assertRaises(ValueError):self.check()
 def test_wrong_candidate(self):
  self.windows['candidateRun']=46314972044
  with self.assertRaises(ValueError):self.check()
 def test_native_check_missing(self):
  self.linux['checks'].pop()
  with self.assertRaises(ValueError):self.check()
 def test_fake_flatpak(self):
  self.flatpak['identity']['flatpak']=''
  with self.assertRaises(ValueError):self.check()
 def test_no_window(self):
  self.flatpak['checks'][0]['desktopReceipt']['windowRealized']=False
  with self.assertRaises(ValueError):self.check()
 def test_opened_wrong_media(self):
  self.linux['checks'][0]['desktopReceipt']['decodePassed']=False
  with self.assertRaises(ValueError):self.check()
 def test_duplicated_check(self):
  self.linux['checks'].append(copy.deepcopy(self.linux['checks'][0]))
  with self.assertRaises(ValueError):self.check()
if __name__=='__main__':unittest.main()
