import hashlib,json,pathlib,subprocess,sys,tempfile,unittest,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
class PromotionTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name)
  self.languages=[]
  for locale in json.loads((ROOT/'scripts/requested-languages.json').read_text())['locales']:
   messages=json.loads((ROOT/'media/_locales'/locale.replace('-','_')/'messages.json').read_text(encoding='utf8'))
   self.languages.append({'locale':locale,'workspace':{'passed':True,'locale':locale,'menuLabels':7,'pages':2},'downloadErrorActions':{'passed':True,'locale':locale,'dir':'rtl' if locale in ['ar','he'] else 'ltr','labels':[messages[k]['message'] for k in ['downloadRetry','downloadOpenPage','pauseJob','resumeJob','alreadySaved','alreadyQueued','repeatVideo']]}})
  self.write('locale-check/report.json',{'passed':True,'languages':self.languages})
  self.write('workspace-check/report.json',{'passed':True})
  self.ext={'passed':True,'media':{'builtIn':True,'active':True,'version':'2.2.0'},'nativeBridge':{'passed':True,'foreignURLRejected':True,'editableFilename':True},'nativeGuard':{'passed':True},'filenameUI':{'passed':True},'savedActions':{'passed':True,'foreignPathRejected':True},'errorUI':{'passed':True,'helper':True,'labels':['disk','write','blocked','rate','incomplete','tools','secure']},'progressUI':{'passed':True,'helper':True,'labels':['video','audio','both','waiting','retry','verify']}}
  self.write('extensions-check/report.json',self.ext)
  self.write('local-update-test.json',{'passed':True,'workspaceAfterUpdatePassed':True})
  (self.root/'signed.mar').write_bytes(b'exact signed test fixture')
  self.release={'signatureVerified':True,'appVersion':'162.0.1','buildID':'20261218213129','file':'signed.mar','hashValue':hashlib.sha512(b'exact signed test fixture').hexdigest(),'size':25}
  self.write('release.json',self.release)
  with zipfile.ZipFile(self.root/'Rosavio-Deutsch-Windows.zip','w') as z:
   for name in ['source/ffmpeg-9.1.tar.xz','source/mutagen-source.json','licenses/Python-LICENSE.txt']:z.writestr('rosavio/video-finder/'+name,'fixture')
   z.writestr('rosavio/video-finder/source/ffmpeg-configure.json',json.dumps(['--enable-demuxer=mov,matroska,mpegts']))
  digest=hashlib.sha256((self.root/'Rosavio-Deutsch-Windows.zip').read_bytes()).hexdigest()
  (self.root/'Rosavio-SHA256SUMS.txt').write_text(digest+'  Rosavio-Deutsch-Windows.zip\n')
 def tearDown(self):self.tmp.cleanup()
 def write(self,name,value):
  p=self.root/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(value))
 def check(self):return subprocess.run([sys.executable,ROOT/'scripts/verify-video-finder-candidate.py',self.root,'windows'],capture_output=True,text=True)
 def test_missing_action_proof_rejected(self):
  del self.languages[0]['downloadErrorActions'];self.write('locale-check/report.json',{'passed':True,'languages':self.languages});self.assertNotEqual(self.check().returncode,0)
 def test_wrong_action_translation_rejected(self):
  self.languages[0]['downloadErrorActions']['labels']=['wrong','wrong'];self.write('locale-check/report.json',{'passed':True,'languages':self.languages});self.assertNotEqual(self.check().returncode,0)
 def test_duplicate_language_rejected(self):
  self.languages[0]=self.languages[1];self.write('locale-check/report.json',{'passed':True,'languages':self.languages});self.assertNotEqual(self.check().returncode,0)
 def test_incomplete_queue_labels_rejected(self):
  self.languages[-1]['downloadErrorActions']['labels']=self.languages[-1]['downloadErrorActions']['labels'][:2];self.write('locale-check/report.json',{'passed':True,'languages':self.languages});self.assertNotEqual(self.check().returncode,0)
 def test_valid(self):self.assertEqual(self.check().returncode,0,self.check().stderr)
 def test_old_progress_helper_rejected(self):
  self.ext['progressUI']['helper']=False;self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_missing_progress_proof_rejected(self):
  del self.ext['progressUI'];self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_incomplete_progress_labels_rejected(self):
  self.ext['progressUI']['labels'].pop();self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_missing_error_proof_rejected(self):
  del self.ext['errorUI'];self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_old_error_helper_rejected(self):
  self.ext['errorUI']['helper']=False;self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_missing_error_label_rejected(self):
  self.ext['errorUI']['labels'].pop();self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_wrong_build_rejected(self):
  self.release['buildID']='20261125204035';self.write('release.json',self.release);self.assertNotEqual(self.check().returncode,0)
 def test_bridge_failure_rejected(self):
  self.ext['nativeBridge']['passed']=False;self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_old_helper_rejected(self):
  del self.ext['nativeBridge']['editableFilename'];self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_missing_filename_ui_rejected(self):
  del self.ext['filenameUI'];self.write('extensions-check/report.json',self.ext);self.assertNotEqual(self.check().returncode,0)
 def test_changed_mar_rejected(self):
  (self.root/'signed.mar').write_bytes(b'altered');self.assertNotEqual(self.check().returncode,0)
 def test_changed_installer_zip_rejected(self):
  with (self.root/'Rosavio-Deutsch-Windows.zip').open('ab') as f:f.write(b'altered')
  self.assertNotEqual(self.check().returncode,0)
 def test_missing_language_rejected(self):
  self.write('locale-check/report.json',{'passed':True,'languages':list(range(19))});self.assertNotEqual(self.check().returncode,0)
 def test_missing_ts_support_rejected_even_with_correct_package_hash(self):
  target=self.root/'Rosavio-Deutsch-Windows.zip'
  with zipfile.ZipFile(target) as z:entries={n:z.read(n) for n in z.namelist()}
  entries['rosavio/video-finder/source/ffmpeg-configure.json']=json.dumps(['--enable-demuxer=mov,matroska']).encode()
  with zipfile.ZipFile(target,'w') as z:
   for name,data in entries.items():z.writestr(name,data)
  digest=hashlib.sha256(target.read_bytes()).hexdigest()
  (self.root/'Rosavio-SHA256SUMS.txt').write_text(digest+'  Rosavio-Deutsch-Windows.zip\n')
  result=self.check()
  self.assertNotEqual(result.returncode,0)
  self.assertIn('MPEG-TS input support is missing',result.stderr)
class LiveProofTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name)
  (self.root/'scripts').mkdir();(self.root/'tests/evidence').mkdir(parents=True)
  (self.root/'scripts/require-video-finder-live-proof.py').write_text((ROOT/'scripts/require-video-finder-live-proof.py').read_text(encoding='utf8'),encoding='utf8')
  self.proof={'qualifiedCommit':'f6af3b2b45647e41f468d833b8291e744eeb74ab','buildID':'20261129134650','diagnosticHelperReplacement':False,
   'passed':True,'realSidebarDetection':True,'realSidebarDownload':True,'audioVideoStrictDecode':True,'cancelCleaned':True,'localizedRejection':True,
   'qualityCount':40,'downloadedBytes':1000001,'packagedFilenameLocalesPassed':True,'packagedFilenameLocales':list(range(20)),
   'filenameChecks':[{'chosen':n,'filename':n+'.mkv','passed':True} for n in ['Big Buck Bunny fixture','Rosavio Test – eigener Videotitel','Rosavio 4K – mein eigener Videotitel 🌹']],
   'decodes':[{'selector':'312+bestaudio','width':1920,'height':1080,'exitCode':0},{'selector':'315+bestaudio','width':3840,'height':2160,'exitCode':0}]}
  self.proof['helperSHA256']='fixture-only-hash'
  self.proof['rounds']=[{'passed':True,'completedAt':str(i),'diagnosticHelperReplacement':False,
   'identity':{'buildID':self.proof['buildID']},'helperSHA256':'fixture-only-hash',
   'decodes':[dict(d,bytes=1000001) for d in self.proof['decodes']],
   'filenameChecks':[dict(n) for n in self.proof['filenameChecks']],
   'checks':[{'name':'real sidebar cancellation','state':{'phase':'cancelled','busy':False}},{'name':'localized rejected URL','state':{'code':'youtubeRequestRejected'},'text':'fixture'}]} for i in range(5)]
 def tearDown(self):self.tmp.cleanup()
 def check(self):
  (self.root/'tests/evidence/video-finder-filenames-integrated-20261128.json').write_text(json.dumps(self.proof),encoding='utf8')
  return subprocess.run([sys.executable,self.root/'scripts/require-video-finder-live-proof.py'],capture_output=True,text=True)
 def test_valid_fixture(self):self.assertEqual(self.check().returncode,0,self.check().stderr)
 def test_missing_4k_decode(self):
  self.proof['decodes'].pop();self.assertNotEqual(self.check().returncode,0)
 def test_upscaled_label_is_not_4k(self):
  self.proof['decodes'][-1]['width']=1920;self.assertNotEqual(self.check().returncode,0)
 def test_failed_4k_decode(self):
  self.proof['decodes'][-1]['exitCode']=1;self.assertNotEqual(self.check().returncode,0)
 def test_missing_edited_4k_name(self):
  self.proof['filenameChecks'][-1]['filename']='videoID.mkv';self.assertNotEqual(self.check().returncode,0)
 def test_only_four_rounds_rejected(self):
  self.proof['rounds'].pop();self.assertNotEqual(self.check().returncode,0)
 def test_decode_messages_even_with_zero_exit_rejected(self):
  self.proof['rounds'][-1]['decodes'][-1]['stderr']='timestamp error';self.assertNotEqual(self.check().returncode,0)
 def test_failed_fifth_round_rejected(self):
  self.proof['rounds'][-1]['decodes'][-1]['exitCode']=1;self.assertNotEqual(self.check().returncode,0)
 def test_unclean_cancel_rejected(self):
  self.proof['rounds'][-1]['checks'][0]['state']['phase']='cleanup';self.assertNotEqual(self.check().returncode,0)
 def test_repeated_same_round_rejected(self):
  self.proof['rounds'][-1]['completedAt']='0';self.assertNotEqual(self.check().returncode,0)
 def test_replaced_helper_rejected(self):
  self.proof['diagnosticHelperReplacement']=True;self.assertNotEqual(self.check().returncode,0)

if __name__=='__main__':unittest.main()

