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
        mock = patch.object(u,"check_catalog")
        mock.start()
        self.addCleanup(mock.stop)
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

class Catalog(unittest.TestCase):
    def setUp(self):
        self.file = dict(status="public", hash="sha256:"+u.XPI[1], url=u.XPI[0])
        self.version = dict(version=u.VERSION, reviewed="2026-12-23", file=self.file)
        self.data = dict(guid=u.ID, status="public", current_version=self.version)

    def test_current(self):
        self.assertEqual(u.catalog_status(self.data)[0], "notice")

    def test_newer(self):
        self.version["version"]="1.100.0"
        self.assertEqual(u.catalog_status(self.data)[0], "warning")
        self.assertIn("1.100.0",u.catalog_status(self.data)[1])

    def test_invalid(self):
        for obj,key,value in [(self.data,"guid","other"),(self.file,"status","disabled"),
                              (self.version,"reviewed",None),(self.file,"hash","sha256:"+"0"*64),
                              (self.version,"version","9.0beta"),(self.version,"version","1.2.0")]:
            with patch.dict(obj,{key:value}), self.assertRaises(ValueError):
                u.catalog_status(self.data)

    def test_unavailable(self):
        with patch.object(u.urllib.request,"urlopen",side_effect=TimeoutError) as get, \
             patch.dict(u.os.environ,GITHUB_STEP_SUMMARY=""), patch("builtins.print") as log:
            u.check_catalog()
            self.assertEqual(get.call_count,2)
            self.assertIn("::warning::",log.call_args.args[0])
