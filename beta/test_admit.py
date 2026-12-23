import base64,io,json,unittest
from unittest.mock import patch
import admit

class TestAdmission(unittest.TestCase):
    def setUp(self):
        self.writes=[]
        self.sha="a"*40
        self.v="163.0"
    def api(self,path,data=None,method=None):
        if method=="PUT":
            if path in self.writes:raise ValueError("Already started")
            self.writes.append(path)
        elif path.startswith("git/"):return {"object":{"sha":self.sha}}
        else:return {"content":base64.b64encode(json.dumps(dict(source=self.sha,firefox=self.v)).encode())}
    def start(self,target="163.0",old="162.0.2",latest="163.0",source=None):
        with patch.object(admit,"api",self.api),patch.object(admit,"previous",return_value=dict(version=old)),patch.object(admit.urllib.request,"urlopen",return_value=io.BytesIO(json.dumps(dict(LATEST_FIREFOX_VERSION=latest)).encode())):
            admit.admit(target,source or self.sha,self.sha,"42")
    def test_replay(self):
        self.start()
        with self.assertRaises(ValueError):self.start()
        self.assertEqual(len(self.writes),1)
    def test_unknown(self):
        for args in [dict(target="163.0.1"),dict(source="b"*40),dict(latest="163.0.1"),dict(old="163.0.0"),dict(old="164.0")]:
            with self.assertRaises(ValueError):self.start(**args)
        self.assertFalse(self.writes)
