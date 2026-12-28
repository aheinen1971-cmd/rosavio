"""Short-lived, pre-signing build snapshots. Never reuse any test result."""
import base64
import configparser
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

E = os.environ
REPO = "aheinen1971-cmd/rosavio"
API = "https://api.github.com/repos/" + REPO + "/"
LIMIT = 2 * 1024**3
PROBES = {b"scripts/check-locales.cjs", b"scripts/select-test-content.cjs",
          b"scripts/open-beta-package-page.cjs", b"beta/control/package-locales.cjs"}


def require(value):
    if not value:
        raise ValueError("Invalid snapshot")


def root():
    return Path(E["RUNNER_TEMP"]) / "rv-checkpoints"


LINUX_GATE = ".github/workflows/rosavio-linux-beta.yml"


def gate(data):
    # A Linux Beta retry advances just the one-use push predecessor.
    return re.sub(rb"github\.event\.before == '[0-9a-f]{40}'", b"PREDECESSOR",data)


def fingerprint(tree, scope):
    h = hashlib.sha256(json.dumps(scope, sort_keys=True).encode())
    for item in tree.split(b"\0"):
        if item and item.split(b"\t", 1)[1] not in PROBES:
            if item.endswith(b"\t"+LINUX_GATE.encode()) and scope[0]=="beta/linux-x64":
                item = gate(subprocess.check_output(["git","show","HEAD:"+LINUX_GATE]))
            h.update(item + b"\0")
    return "rv-package-" + h.hexdigest()


def request(path):
    req = urllib.request.Request(API + path)
    req.add_unredirected_header("Authorization", "Bearer " + E["GH_TOKEN"])
    return urllib.request.urlopen(req, timeout=60)


def info(path):
    with request(path) as r:
        return json.load(r)


def eligible(run, branch, workflow, sha):
    return (run["head_repository"]["full_name"] == REPO and run["head_branch"] == branch
            and run["path"] == workflow and run["head_sha"] == sha
            and run["event"] in ("push", "workflow_dispatch", "schedule")
            and run["status"] == "completed" and run["conclusion"] == "failure")


def trusted_revision(sha):
    current = E["GITHUB_SHA"]
    if current == sha:
        return True
    require(re.fullmatch("[0-9a-f]{40}", sha))
    diff = info("compare/" + sha + "..." + current)
    require(diff["status"] == "ahead" and len(diff["files"]) < 300)
    for f in diff["files"]:
        require(f["status"] == "modified")
        if f["filename"].encode() in PROBES:
            continue
        require(f["filename"] == LINUX_GATE and E["GITHUB_REF_NAME"] == "beta/linux-x64")
        old = info("contents/"+LINUX_GATE+"?ref="+sha)
        require(gate(base64.b64decode(old["content"])) ==
                gate(subprocess.check_output(["git","show","HEAD:"+LINUX_GATE])))
    return True


def download(a, folder):
    archive = folder / "github.zip"
    require(0 < a["size_in_bytes"] <= 2 * LIMIT)
    with request(f"actions/artifacts/{int(a['id'])}/zip") as r, archive.open("xb") as f:
        shutil.copyfileobj(r, f, 1024**2)
    require("sha256:" + digest(archive) == a["digest"])
    with zipfile.ZipFile(archive) as z:
        names = z.namelist()
        require(sorted(names) in (["1.zip"], ["1.zip", "2.zip"]))
        for entry in z.infolist():
            require(entry.file_size <= LIMIT)
            with z.open(entry) as src, (folder / entry.filename).open("xb") as out:
                shutil.copyfileobj(src, out, 1024**2)
    archive.unlink()


def fetch(channel):
    require(E["GITHUB_REPOSITORY"] == REPO and E["GITHUB_REF"].startswith("refs/heads/"))
    branch = E["GITHUB_REF_NAME"]
    workflow = E["GITHUB_WORKFLOW_REF"].split("@")[0][len(REPO)+1:]
    require(subprocess.check_output(["git","rev-parse","HEAD"]).decode().strip() == E["GITHUB_SHA"])
    tree = subprocess.check_output(["git","ls-tree","-rz","HEAD"])
    key = fingerprint(tree, [branch, workflow, channel, E["RUNNER_OS"], E["RUNNER_ARCH"]])
    folder = root()
    folder.mkdir()
    (folder/"key").write_text(key)
    with open(E["GITHUB_OUTPUT"], "a") as out:
        print("name=" + key, file=out)
    artifacts = info("actions/artifacts?name=" + key + "&per_page=10")["artifacts"]
    for a in artifacts:
        run = a.get("workflow_run")
        if not run or a["expired"] or a["name"] != key or run["head_branch"] != branch:
            continue
        path = "actions/runs/" + str(int(run["id"]))
        if str(run["id"]) == E["GITHUB_RUN_ID"]:
            attempt = int(E["GITHUB_RUN_ATTEMPT"]) - 1
            if attempt < 1:
                continue
            path += "/attempts/" + str(attempt)
        prior = info(path)
        if not eligible(prior, branch, workflow, run["head_sha"]):
            return
        require(trusted_revision(run["head_sha"]))
        incoming = folder/"incoming"
        incoming.mkdir()
        download(a, incoming)
        incoming.rename(folder/"ready")
        print("Verified GitHub snapshot from run", run["id"])
        return


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024**2), b""):
            h.update(chunk)
    return h.hexdigest()


CA_PATH = "video-finder/_internal/certifi/cacert.pem"


def external_ca(app, exe):
    if app == "rosaviobeta" and not exe and E.get("RUNNER_OS") == "Linux":
        return app + "/" + CA_PATH
    return None


def qualified_ca():
    # Built and inventoried before restore. Never archive PEM bytes.
    root = Path(__file__).resolve().parents[1] / "build"
    ca = root / CA_PATH
    require(ca.is_file() and not ca.is_symlink() and ca.resolve() == ca)
    inventory = json.loads((root/"video-finder/bundle.json").read_bytes())
    require(inventory["qualified"] is True and inventory["schema"] == 1)
    require(inventory["files"][CA_PATH.split("/", 1)[1]] == digest(ca))
    return ca


def files(dist, app, exe):
    package = dist/app
    require((package/(app+exe)).is_file() and (package/"precomplete").is_file())
    paths = [p for p in package.rglob("*") if p.is_file()]
    for tool in ("mar", "signmar"):
        found = [dist/d/(tool+exe) for d in ("bin","host/bin") if (dist/d/(tool+exe)).is_file()]
        require(found)
        paths.extend(found)
    if exe and app == "rosavio":
        setup, = dist.glob("*.win64.installer.exe")
        paths.append(setup)
    for p in paths:
        require(dist.parent.parent.resolve() in p.resolve().parents)
        require(not p.is_symlink() or package not in p.parents)
        require(not any(part.lower() in ("profiles",".ssh",".git")
                        for part in p.relative_to(dist).parts))
        if p.relative_to(dist).as_posix() == external_ca(app, exe):
            require(digest(p) == digest(qualified_ca()))
            continue
        require(p.suffix.lower() not in {".pem",".key",".pfx",".p12",".kdbx",".sqlite"})
        require(p.name.lower() not in ("logins.json","key4.db","cookies.txt"))
    return {p.relative_to(dist).as_posix():p for p in paths}


def validate(dist, app, exe, version, build):
    ini = configparser.ConfigParser(interpolation=None, strict=False)
    ini.read(dist/app/"application.ini", encoding="utf8")
    require(ini["App"]["Version"] == version and ini["App"]["BuildID"] == build)
    stamp = dt.datetime.strptime(build, "%Y%m%d%H%M%S").replace(tzinfo=dt.timezone.utc)
    require(0 <= (dt.datetime.now(dt.timezone.utc)-stamp).total_seconds() < 172800)


def transfer(mode, src, version, sha, app, stage="1", previous="-"):
    if not E.get("RUNNER_TEMP") or not (root()/"key").is_file():
        return
    folder = root()
    exe = ".exe" if E["RUNNER_OS"] == "Windows" else ""
    identity = [(folder/"key").read_text(), version, sha.lower(), app, stage, previous]
    dist = Path(src)/"obj-rose/dist"
    name = stage+".zip"
    if mode == "save":
        build = E["MOZ_BUILD_DATE"]
        validate(dist, app, exe, version, build)
        out = folder/"out"
        out.mkdir(exist_ok=True)
        if stage == "2" and not (out/"1.zip").exists():
            shutil.copyfile(folder/"ready/1.zip",out/"1.zip")
        tmp = folder/(name+".tmp")
        with zipfile.ZipFile(tmp,"w",zipfile.ZIP_DEFLATED,compresslevel=1) as z:
            hashes = {}
            for rel,p in files(dist,app,exe).items():
                hashes[rel] = digest(p)
                if rel != external_ca(app, exe):
                    z.write(p,rel)
            z.writestr("snapshot.json",json.dumps([identity, build, hashes]))
        require(tmp.stat().st_size <= LIMIT)
        tmp.rename(out/name)
        print("Saved unsigned checkpoint", stage, build)
        return
    archive = folder/"ready"/name
    if not archive.exists():
        return
    dist.parent.mkdir(exist_ok=True)
    require(not dist.exists())
    with tempfile.TemporaryDirectory(dir=dist.parent) as tmp, zipfile.ZipFile(archive) as z:
        base = Path(tmp)/"dist"
        require(sum(i.file_size for i in z.infolist()) <= LIMIT)
        saved, build, hashes = json.loads(z.read("snapshot.json"))
        require(re.fullmatch(r"[0-9]{14}",build))
        expected = set(hashes) - {external_ca(app, exe)}
        require(saved == identity and len(z.namelist()) == len(expected)+1
                and set(z.namelist()) == expected | {"snapshot.json"})
        for rel,h in hashes.items():
            require(all(part not in ("",".","..") and not part.endswith((" ", "."))
                        for part in rel.split("/")) and not re.search(r"[:\\\x00-\x1f]",rel))
            p = base/rel
            require(base.resolve() in p.resolve().parents)
            p.parent.mkdir(parents=True,exist_ok=True)
            if rel == external_ca(app, exe):
                with qualified_ca().open("rb") as f, p.open("xb") as out:
                    shutil.copyfileobj(f,out)
                require(digest(p) == h)
                p.chmod(0o644)
                continue
            with z.open(rel) as f, p.open("xb") as out:
                shutil.copyfileobj(f,out,1024**2)
            require(digest(p) == h)
            p.chmod(0o755 if z.getinfo(rel).external_attr >> 16 & 0o111 else 0o644)
        require(files(base,app,exe).keys() == hashes.keys())
        validate(base,app,exe,version,build)
        for lib in (base/app).iterdir():
            if lib.suffix.lower()==".dll" or ".so" in lib.name:
                if lib.is_file():
                    (base/"bin").mkdir(exist_ok=True)
                    shutil.copyfile(lib,base/"bin"/lib.name)
        base.rename(dist)
    E["MOZ_BUILD_DATE"] = build
    print("Reusing verified package; repeating checks", stage, build, file=sys.stderr)
    return build


def checkpoint(*args):
    try:
        return transfer(*args)
    except Exception as error:
        print("::warning::Checkpoint unavailable ("+type(error).__name__+"); normal checks remain mandatory", file=sys.stderr)


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        try:
            fetch(sys.argv[2])
        except Exception as error:
            print("::warning::No usable checkpoint ("+type(error).__name__+")")
    else:
        result = checkpoint(*sys.argv[1:])
        if result:
            print(result)
