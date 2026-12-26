from pathlib import Path
import tempfile,unittest,io,zipfile,json,hashlib
from unittest.mock import patch
import ublock as u


def archive(entries):
    b=io.BytesIO()
    with zipfile.ZipFile(b,"w") as z:
        for name,value in entries.items():
            z.writestr(name,value)
    return b.getvalue()


class UBlock(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.app=Path(tmp.name)/"rosavio"
        self.app.mkdir()
        (self.app/"application.ini").touch()

    def test_digest_mismatch(self):
        data=io.BytesIO(b"altered")
        data.url=u.XPI[0]
        with patch.object(u.urllib.request,"urlopen",return_value=data):
            with self.assertRaises(ValueError):
                u.bundle(self.app)
        self.assertFalse((self.app/"distribution").exists())

    def test_only_stable(self):
        with self.assertRaises(ValueError):
            u.bundle(self.app.parent/"rosaviobeta")

    def test_identity_and_license(self):
        for id,license in [(u.ID,"test"),("other","test"),(u.ID,"mismatch")]:
            xpi=archive({"manifest.json":json.dumps({"version":u.VERSION,
                 "browser_specific_settings":{"gecko":{"id":id}}}),
                 "META-INF/mozilla.rsa":"fixture","LICENSE.txt":"test"})
            source=archive({"uBlock-"+u.VERSION+"/LICENSE.txt":license})
            with patch.object(u,"read",side_effect=[xpi,source]):
                if id!=u.ID or license!="test":
                    with self.assertRaises(ValueError):
                        u.bundle(self.app)
                else:
                    u.bundle(self.app)
                    root=self.app/"distribution"
                    self.assertEqual((root/"extensions"/(u.ID+".xpi")).read_bytes(),xpi)
                    self.assertEqual((root/"ublock-origin/source.zip").read_bytes(),source)
                    self.assertFalse((root/"policies.json").exists())
