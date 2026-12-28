"""Regression tests for the pre-signing Linux Beta cache."""
import datetime as dt
import importlib.util
import json
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("checkpoint", Path(__file__).resolve().parents[1]/"scripts/build_checkpoint.py")
cp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cp)


class Snapshot(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        build = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%d%H%M%S")
        self.enterContext(patch.object(cp, "__file__", str(self.root/"scripts/build_checkpoint.py")))
        self.enterContext(patch.dict(cp.E, RUNNER_TEMP=str(self.root), RUNNER_OS="Linux", MOZ_BUILD_DATE=build))
        cp.root().mkdir()
        (cp.root()/"key").write_text("test")
        self.args = (self.root,"163.0","abcd","rosaviobeta","1","previous")
        self.dist = self.root/"obj-rose/dist"
        self.pkg = self.dist/"rosaviobeta"
        self.ca = self.root/"build"/cp.CA_PATH
        self.ca.parent.mkdir(parents=True)
        self.qualify(b"public-test-certificate")
        dst = self.pkg/cp.CA_PATH
        dst.parent.mkdir(parents=True)
        shutil.copyfile(self.ca,dst)
        (self.pkg/"application.ini").write_text("[App]\nVersion=163.0\nBuildID="+build+"\n")
        (self.dist/"bin").mkdir()
        for f in ("rosaviobeta/rosaviobeta","rosaviobeta/precomplete","bin/mar","bin/signmar"):
            (self.dist/f).write_bytes(b"fixture")
        self.zip = cp.root()/"ready/1.zip"

    def qualify(self,data):
        self.ca.write_bytes(data)
        (self.root/"build/video-finder/bundle.json").write_text(json.dumps(
            dict(schema=1,qualified=True,files={"_internal/certifi/cacert.pem":cp.digest(self.ca)})))

    def save(self):
        cp.transfer("save",*self.args)
        (cp.root()/"out").rename(self.zip.parent)
        shutil.rmtree(self.dist)

    def test_roundtrip(self):
        self.save()
        with zipfile.ZipFile(self.zip) as archive:
            self.assertFalse(any(n.endswith(".pem") for n in archive.namelist()))
        self.assertTrue(cp.transfer("restore",*self.args))
        self.assertEqual((self.pkg/cp.CA_PATH).read_bytes(),self.ca.read_bytes())

    def test_changed_bundle(self):
        self.save()
        self.qualify(b"changed")
        with self.assertRaises(ValueError):
            cp.transfer("restore",*self.args)
        self.assertFalse(self.dist.exists())

    def test_injected_pem(self):
        self.save()
        with zipfile.ZipFile(self.zip,"a") as archive:
            archive.writestr("rosaviobeta/"+cp.CA_PATH,b"unexpected")
        with self.assertRaises(ValueError):
            cp.transfer("restore",*self.args)
        self.assertFalse(self.dist.exists())

    def test_untrusted_certificate(self):
        self.ca.write_bytes(b"unexpected")
        with self.assertRaises(ValueError):
            cp.transfer("save",*self.args)

    def test_private_files(self):
        for name in ("extra.pem","secret.key","cookies.txt","data.sqlite","test.pfx"):
            path = self.pkg/name
            path.touch()
            with self.assertRaises(ValueError):
                cp.files(self.dist,"rosaviobeta","")
            path.unlink()
        self.assertIsNone(cp.external_ca("rosavio",""))
        self.assertIsNone(cp.external_ca("rosaviobeta",".exe"))

    def test_expired(self):
        old = (dt.datetime.now(dt.timezone.utc)-dt.timedelta(days=3)).strftime("%Y%m%d%H%M%S")
        with patch.dict(cp.E, MOZ_BUILD_DATE=old):
            (self.pkg/"application.ini").write_text("[App]\nVersion=163.0\nBuildID="+old+"\n")
            with self.assertRaises(ValueError):
                cp.transfer("save",*self.args)

    def test_other_baseline(self):
        self.save()
        with self.assertRaises(ValueError):
            cp.transfer("restore",*self.args[:-1],"different")
        self.assertFalse(self.dist.exists())

    def test_missing_ca_source(self):
        self.save()
        self.ca.unlink()
        with self.assertRaises(ValueError):
            cp.transfer("restore",*self.args)
        self.assertFalse(self.dist.exists())
