"""Recover exactly the previously successful Unix job for the Windows-only fix."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

BASE = "180920bb1e4ff12d764025f7645b683c1c84c23a"
REPO = "aheinen1971-cmd/rosavio"
RUN = 52336203707
def require(condition):
    if not condition:
        raise SystemExit("Unix evidence does not match the approved source or archive")


def api(endpoint):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{endpoint}"]))


def check():
    require(os.environ["GITHUB_REPOSITORY"] == REPO)
    require(os.environ["GITHUB_REF"]=="refs/heads/feature/ny-status-52336203707" and os.environ["GITHUB_RUN_ATTEMPT"]=="1")
    diff = api(f"compare/{BASE}...{os.environ['GITHUB_SHA']}")
    require(diff["merge_base_commit"]["sha"] == BASE and len(diff["files"]) < 300)
    allowed = {".github/rosavio-approved.json", ".github/workflows/rosavio-feature-tests.yml",
               "scripts/verify-ny-unix.py", "scripts/open-stable-package-page.cjs", "tests/package-status-retry.test.cjs"}
    require(all((x["filename"] in allowed or x["filename"].startswith("docs/")) and x["status"] in ("modified","added") for x in diff["files"]))
    run = api(f"actions/runs/{RUN}")
    require(run["head_sha"] == BASE and run["run_attempt"] == 1 and run["status"] == "completed")
    jobs = api(f"actions/runs/{RUN}/jobs")
    good = [j for j in jobs["jobs"] if j["name"] == "linux-flatpak" and j["conclusion"] == "success"]
    require(len(good) == 1 and good[0]["steps"] and all(s["conclusion"] == "success" for s in good[0]["steps"]))
    require(good[0]["id"] == 161867556594 and run["event"] == "push" and run["head_branch"] == "feature/newyear27")
    artifacts = api(f"actions/runs/{RUN}/artifacts?per_page=100")
    require(artifacts["total_count"] == len(artifacts["artifacts"]))
    matches = [a for a in artifacts["artifacts"] if a["name"] == f"rosavio-feature-linux-flatpak-{RUN}"]
    require(len(matches) == 1 and matches[0]["digest"].startswith("sha256:"))
    ARTIFACT = matches[0]["id"]
    DIGEST = matches[0]["digest"][7:]
    require(ARTIFACT == 18079928318 and DIGEST == "40a723d6614f7ceffe716e93dc818bef8799d8e2351f823a07d2ebcf8ca63c66")
    meta = api(f"actions/artifacts/{ARTIFACT}")
    require(meta["workflow_run"]["id"] == RUN and not meta["expired"] and
            meta["name"] == f"rosavio-feature-linux-flatpak-{RUN}" and meta["digest"] == "sha256:"+DIGEST)
    with tempfile.TemporaryFile() as out:
        import urllib.request, shutil
        req=urllib.request.Request(f"https://api.github.com/repos/{REPO}/actions/artifacts/{ARTIFACT}/zip")
        req.add_unredirected_header("Authorization", "Bearer "+os.environ["GH_TOKEN"])
        class SecureRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self,request,fp,code,msg,headers,newurl):
                require(newurl.startswith("https://"))
                return super().redirect_request(request,fp,code,msg,headers,newurl)
        with urllib.request.build_opener(SecureRedirect).open(req,timeout=120) as response:
            shutil.copyfileobj(response,out)
        out.seek(0)
        require(hashlib.file_digest(out, "sha256").hexdigest() == DIGEST)
        with zipfile.ZipFile(out) as z:
            for n in z.namelist():
                require(n.split("/")[0] in {"unix-results", "flatpak-results", "deb-results", "flatpak-profile-tests"}
                        and ".." not in Path(n).parts)
            z.extractall()
    print(f"Verified Linux, Flatpak and DEB archive from {RUN}, SHA256 {DIGEST}")


if __name__ == "__main__":
    check()
