import datetime as dt
import io
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import build_checkpoint as c


class Snapshot(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.src=Path(tmp.name)
        self.build=(dt.datetime.now(dt.timezone.utc)-dt.timedelta(minutes=1)).strftime("%Y%m%d%H%M%S")
        env=patch.dict(os.environ, RUNNER_TEMP=tmp.name, RUNNER_OS="Linux", MOZ_BUILD_DATE=self.build,
                       GITHUB_SHA="b"*40, GITHUB_REF_NAME="main")
        env.start()
        self.addCleanup(env.stop)
        c.root().mkdir()
        (c.root()/"key").write_text("key")
        self.dist=self.src/"obj-rose/dist"
        self.args=[self.src,"162.0.2","a"*128,"rosavio"]
        self.runinfo=dict(head_repository=dict(full_name=c.REPO),head_branch="main",head_sha="b"*40,
                          path="workflow",event="push",status="completed",conclusion="failure")

    def make(self):
        app=self.args[3]
        exe=".exe" if os.environ["RUNNER_OS"]=="Windows" else ""
        for file in [f"{app}/{app}{exe}",app+"/precomplete","host/bin/mar"+exe,"bin/signmar"+exe]:
            p=self.dist/file
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_bytes(b"fixture")
            p.chmod(0o755)
        (self.dist/app/"application.ini").write_text("[App]\nVersion=162.0.2\nBuildID="+self.build+"\n")
        if exe and app=="rosavio":
            (self.dist/"browser.win64.installer.exe").write_bytes(b"installer")
        (self.dist/"private.key").write_text("omitted")

    def save(self):
        self.make()
        c.transfer("save",*self.args)
        shutil.rmtree(self.dist)
        (c.root()/"out").rename(c.root()/"ready")

    def roundtrip(self):
        self.save()
        self.assertEqual(c.transfer("restore",*self.args),self.build)
        self.assertFalse((self.dist/"private.key").exists())
        self.assertEqual((self.dist/self.args[3]/"precomplete").read_bytes(),b"fixture")
        if os.name!="nt":
            self.assertTrue(os.access(self.dist/"bin"/("signmar"+(".exe" if os.environ["RUNNER_OS"]=="Windows" else "")),os.X_OK))

    def test_linux(self):
        self.roundtrip()

    def test_linux_beta(self):
        self.args[3]="rosaviobeta"
        self.roundtrip()

    def test_windows(self):
        os.environ["RUNNER_OS"]="Windows"
        self.roundtrip()
        self.assertTrue((self.dist/"browser.win64.installer.exe").is_file())

    def test_windows_beta(self):
        os.environ["RUNNER_OS"]="Windows"
        self.args[3]="rosaviobeta"
        self.roundtrip()

    def test_second_linux(self):
        self.roundtrip()
        c.transfer("save",*self.args,"2","base")
        shutil.rmtree(self.dist)
        shutil.rmtree(c.root()/"ready")
        (c.root()/"out").rename(c.root()/"ready")
        self.assertTrue((c.root()/"ready/1.zip").exists())
        with self.assertRaises(ValueError):
            c.transfer("restore",*self.args,"2","other")
        self.assertEqual(c.transfer("restore",*self.args,"2","base"),self.build)

    def test_unknown_package(self):
        self.save()
        for idx,value in [(1,"163.0"),(2,"e"*128),(3,"rosaviobeta")]:
            args=self.args.copy()
            args[idx]=value
            with self.assertRaises(ValueError):
                c.transfer("restore",*args)
        (c.root()/"key").write_text("other")
        with self.assertRaises(ValueError):
            c.transfer("restore",*self.args)
        self.assertFalse(self.dist.exists())

    def test_absent(self):
        self.assertIsNone(c.transfer("restore",*self.args))

    def test_expired(self):
        self.build=os.environ["MOZ_BUILD_DATE"]="20200101000000"
        self.make()
        with self.assertRaises(ValueError):
            c.transfer("save",*self.args)

    def test_bad_archive(self):
        self.save()
        path=c.root()/"ready/1.zip"
        with zipfile.ZipFile(path) as z:
            data={n:z.read(n) for n in z.namelist()}
        for name in ("../escape","C:/temp/file","dir\\file","rosavio/precomplete"):
            with zipfile.ZipFile(path,"w") as z:
                meta=json.loads(data["snapshot.json"])
                meta[2][name]="wrong"
                for n,b in data.items():
                    if n not in (name,"snapshot.json"):
                        z.writestr(n,b)
                z.writestr(name,b"tamper")
                z.writestr("snapshot.json",json.dumps(meta))
            with self.assertRaises(ValueError):
                c.transfer("restore",*self.args)
            self.assertFalse(self.dist.exists())

    def test_github_digest(self):
        self.save()
        blob=self.src/"github.zip"
        with zipfile.ZipFile(blob,"w") as z:
            z.write(c.root()/"ready/1.zip","1.zip")
        for good in (False,True):
            folder=self.src/str(good)
            folder.mkdir()
            a=dict(id=1,size_in_bytes=blob.stat().st_size,digest="sha256:"+(c.digest(blob) if good else "bad"))
            with patch.object(c,"request",return_value=io.BytesIO(blob.read_bytes())):
                if good:
                    c.download(a,folder)
                    self.assertTrue((folder/"1.zip").exists())
                else:
                    with self.assertRaises(ValueError):
                        c.download(a,folder)

    def test_run(self):
        def allowed(**updates):
            return c.eligible({**self.runinfo,**updates},"main","workflow","b"*40)
        self.assertTrue(allowed())
        for field,value in [("event","pull_request"),("head_branch","other"),("head_sha","x"),("path","other"),
                            ("status","in_progress"),("conclusion","success"),("conclusion","cancelled"),
                            ("head_repository",dict(full_name="fork"))]:
            self.assertFalse(allowed(**{field:value}))

    def test_compare(self):
        for file in ["scripts/check-locales.cjs","scripts/prepare-source.py"]:
            with patch.object(c,"info",return_value=dict(status="ahead",files=[dict(status="modified",filename=file)])):
                if "check-" in file:
                    self.assertTrue(c.trusted_revision("a"*40))
                else:
                    with self.assertRaises(ValueError):
                        c.trusted_revision("a"*40)

    def test_fingerprint(self):
        key=c.fingerprint(b"blob\tapp",["stable"])
        self.assertNotEqual(key,c.fingerprint(b"blob\tapp",["beta"]))
        self.assertNotEqual(key,c.fingerprint(b"new\tapp",["stable"]))
        self.assertEqual(key,c.fingerprint(b"blob\tapp\0new\tscripts/check-locales.cjs",["stable"]))
        self.assertEqual(c.gate(b"github.event.before == '"+b"a"*40+b"'"),b"PREDECESSOR")

    def test_no_keys(self):
        self.make()
        (self.dist/"rosavio/private.pem").touch()
        with self.assertRaises(ValueError):
            c.transfer("save",*self.args)


if __name__=="__main__":
    unittest.main()
