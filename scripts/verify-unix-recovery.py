"""Recover exactly the previously successful Unix job for the Windows-only fix."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

BASE = "d2987f70c396f757087f2189d44660960118a0df"
REPO = "aheinen1971-cmd/rosavio"
RUN = 50679375758
ARTIFACT = 17401123301
DIGEST = "7e0f0054148cd9055efe40fb143fb130541ec54a54a7ac7311a2e62b9ec0137c"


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
               "scripts/cloud-build.ps1", "scripts/verify-unix-recovery.py", "scripts/native-session.cjs"}
    require(all(x["filename"] in allowed and x["status"] in ("modified", "added") for x in diff["files"]))
    # Only the Windows-specific session assertion is allowed in the shared driver.
    driver = Path("scripts/native-session.cjs").read_bytes().replace(b"\r\n", b"\n")
    require(hashlib.sha256(driver).hexdigest() == "2cb23916c9746ace77458112128a84c18d7b7cabf530c4135049130aa137d7dc")
    run = api(f"actions/runs/{RUN}")
    require(run["head_sha"] == BASE and run["run_attempt"] == 1 and run["status"] == "completed")
    jobs = api(f"actions/runs/{RUN}/jobs")
    good = [j for j in jobs["jobs"] if j["name"] == "linux-flatpak" and j["conclusion"] == "success"]
    require(len(good) == 1 and good[0]["steps"] and all(s["conclusion"] == "success" for s in good[0]["steps"]))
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
