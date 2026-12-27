import sys,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import eight27 as gate
class Fake:
 def __init__(self):
  self.refs={}
  self.calls=[]
  self.running=True
  for (os,branch,base,sha),n in gate.pairs:
   self.refs[branch]=base
   self.refs["prepared/eight27-"+os]=sha
 def api(self,path,method="GET",data=None,missing=False):
  if path=="actions/runs/52032091194":
   return dict(head_sha="cc5a53ca3e7db817cd6120b8be665f7120a8a107",head_branch="feature/menu-null27",status="in_progress" if self.running else "completed")
  if method=="GET":
   key=path.removeprefix("git/ref/heads/")
   return {"object":{"sha":self.refs[key]}} if key in self.refs else None
  if method=="PATCH":
   assert not data["force"]
   self.refs[path.removeprefix("git/refs/heads/")]=data["sha"]
  elif path=="git/refs":
   key=data["ref"].removeprefix("refs/heads/")
   assert key not in self.refs
   self.refs[key]=data["sha"]
  else:self.calls.append(data)
 def pages(self,path,key=None):
  if path=="releases" or "head_sha=" in path:return []
  item,n=gate.pairs[int("linux" in path)]
  return [dict(id=n,head_sha=item[2],status="completed",conclusion="success",run_attempt=1)]
class Test(unittest.TestCase):
 def test_once(self):
  c=Fake()
  self.assertFalse(gate.check(c))
  c.running=False
  with patch.object(gate,"stable",return_value="162.0.2"),patch.object(gate,"verify",return_value="waiting") as verify:
   self.assertFalse(gate.check(c))
   verify.return_value="ready"
   self.assertTrue(gate.check(c))
   self.assertFalse(c.calls)
   for item,n in gate.pairs:
    self.assertEqual(gate.transfer(c,gate.stable,item,n,True),"dispatched")
    self.assertEqual(gate.transfer(c,gate.stable,item,n,True),"reserved")
   self.assertEqual([x["inputs"]["source"] for x in c.calls],[i[3] for i,n in gate.pairs])

