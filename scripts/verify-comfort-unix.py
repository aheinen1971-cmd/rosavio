"""Recover exactly the previously successful Unix job for the Windows-only fix."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

BASE = "fcbc9c24f5173434cbb4e2a4c6ec9b21087c443b"
REPO = "aheinen1971-cmd/rosavio"
RUN = 51040168624
def require(condition):
    if not condition:
        raise SystemExit("Unix evidence does not match the approved source or archive")


def api(endpoint):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{endpoint}"]))


def check():
    require(os.environ["GITHUB_REPOSITORY"] == REPO)
    diff = api(f"compare/{BASE}...{os.environ['GITHUB_SHA']}")
    require(diff["merge_base_commit"]["sha"] == BASE and len(diff["files"]) < 300)
    allowed = {".github/rosavio-approved.json", ".github/workflows/rosavio-feature-tests.yml",
               "scripts/verify-comfort-unix.py", "tests/browser-pages.test.mjs"}
    require(all((x["filename"] in allowed or x["filename"].startswith("docs/")) and x["status"] in ("modified","added") for x in diff["files"]))
    test = Path("tests/browser-pages.test.mjs").read_bytes().replace(b"\r\n", b"\n")
    require(hashlib.sha256(test).hexdigest() == "c7c3977293455a332d0e13749739017cf45d86bddfea9ef3094e83098354e19f")
    run = api(f"actions/runs/{RUN}")
    require(run["head_sha"] == BASE and run["run_attempt"] == 1 and run["status"] == "completed")
    jobs = api(f"actions/runs/{RUN}/jobs")
    good = [j for j in jobs["jobs"] if j["name"] == "linux-flatpak" and j["conclusion"] == "success"]
    require(len(good) == 1 and good[0]["steps"] and all(s["conclusion"] == "success" for s in good[0]["steps"]))
    require(good[0]["id"] == 157586068820 and run["event"] == "push" and run["head_branch"] == "feature/comfort22")
    artifacts = api(f"actions/runs/{RUN}/artifacts?per_page=100")
    require(artifacts["total_count"] == len(artifacts["artifacts"]))
    matches = [a for a in artifacts["artifacts"] if a["name"] == f"rosavio-feature-linux-flatpak-{RUN}"]
    require(len(matches) == 1 and matches[0]["digest"].startswith("sha256:"))
    ARTIFACT = matches[0]["id"]
    DIGEST = matches[0]["digest"][7:]
    meta = api(f"actions/artifacts/{ARTIFACT}")
    require(meta["workflow_run"]["id"] == RUN and not meta["expired"] and
            meta["name"] == f"rosavio-feature-linux-flatpak-{RUN}" and meta["digest"] == "sha256:"+DIGEST)
    with tempfile.TemporaryFile() as out:
        subprocess.run(["gh", "api", f"repos/{REPO}/actions/artifacts/{ARTIFACT}/zip"], stdout=out, check=True)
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
