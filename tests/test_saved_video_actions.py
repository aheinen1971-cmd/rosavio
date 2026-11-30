import sys,unittest,tempfile,subprocess,io,json,struct
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'native/video_finder'))
import engine
import host
class SavedActions(unittest.TestCase):
 def test_protocol_rejects_arbitrary_paths(self):
  messages=[{'action':'openVideo','path':'arbitrary.exe'},{'action':'openFolder','url':'file:///private'},{'action':'openVideo'},{'action':'openFolder'}]
  data=b''
  for message in messages:
   b=json.dumps(message).encode();data+=struct.pack('<I',len(b))+b
  op=engine.Operation();out=io.BytesIO()
  with patch.object(op,'open_saved') as opened:
   host.serve(io.BytesIO(data),out,op)
   self.assertEqual([x.kwargs for x in opened.call_args_list],[{'folder':False},{'folder':True}])
  out.seek(0);replies=[]
  while (value:=host.read_message(out)) is not None:replies.append(value)
  self.assertEqual([x['ok'] for x in replies if x['type']=='openResult'],[False,False,True,True])
 def test_no_completed_file_rejected(self):
  with self.assertRaises(ValueError):engine.Operation().open_saved()
 def test_only_exact_completed_file_and_parent(self):
  with tempfile.TemporaryDirectory() as tmp:
   p=Path(tmp)/'Film 🌹 & Name.mkv';p.write_bytes(b'neutral');s=p.stat()
   op=engine.Operation(tmp);op.saved_file=(p,(s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns))
   with patch.object(engine.sys,'platform','win32'),patch.object(engine.os,'startfile',create=True) as start:
    op.open_saved();start.assert_called_with(str(p));op.open_saved(True);start.assert_called_with(str(p.parent))
   with patch.object(engine.sys,'platform','linux'),patch.object(engine.subprocess,'run') as run:
    op.open_saved();self.assertEqual(run.call_args.args[0],['xdg-open',str(p)])
    op.open_saved(True);self.assertEqual(run.call_args.args[0],['xdg-open',str(p.parent)])
    run.side_effect=subprocess.TimeoutExpired('xdg-open',10)
    with self.assertRaises(subprocess.TimeoutExpired):op.open_saved()
   op.busy=True
   with self.assertRaises(ValueError):op.open_saved()
   op.busy=False;p.write_bytes(b'changed contents')
   with self.assertRaises(ValueError):op.open_saved()
   p.unlink()
   with self.assertRaises(OSError):op.open_saved()
if __name__=='__main__':unittest.main()
