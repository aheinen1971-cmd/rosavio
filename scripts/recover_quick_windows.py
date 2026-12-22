"""Resume only the exact Quick Actions candidate after its Windows job exits."""
import hashlib, json, os, subprocess as sp, tempfile, zipfile
from pathlib import Path

BASE="b5bcdeb43094f9f4ea4336b428143a8ad23e29dd"
RUN=51083289794
JOB=157733756703
ROOT=Path("D:/rv/release")
REPO="aheinen1971-cmd/rosavio"

def require(ok):
    if not ok: raise ValueError("Unverified Windows recovery, stop")

def api(path):
    return json.loads(sp.check_output(["gh","api","repos/"+REPO+"/"+path]))

def decide(run, job, logs):
    require(run["head_sha"]==BASE and run["id"]==RUN and run["status"]=="completed"
            and run["run_attempt"]==1 and run["head_branch"]=="feature/quick-actions-phase1")
    require(job["id"]==JOB and job["head_sha"]==BASE and job["status"]=="completed"
            and job["name"]=="windows" and job["run_attempt"]==1 and job["steps"])
    if job["conclusion"]=="success":
        require(all(s["conclusion"]=="success" for s in job["steps"]))
        return "reuse"
    require(job["conclusion"]=="failure" and [s["name"] for s in job["steps"] if s["conclusion"]=="failure"]
            ==["Verify Windows qualification or sign and test a new candidate"])
    text=logs()
    require("Quick actions check timed out: return gBrowser.selectedBrowser.currentURI.spec === 'about:rosavio-notes';" in text
            and "check-quick-actions.cjs:70" in text)
    return "corrected"

def read_job_log():
    # Keep the bearer credential on api.github.com, never print the log or signed URL.
    from urllib.request import build_opener, HTTPRedirectHandler, Request
    from urllib.error import HTTPError
    from urllib.parse import urlsplit
    class NoRedirect(HTTPRedirectHandler):
        def redirect_request(self,*args): return None
    client=build_opener(NoRedirect)
    request=Request(f"https://api.github.com/repos/{REPO}/actions/jobs/{JOB}/logs")
    request.add_unredirected_header("Authorization","Bearer "+os.environ["GH_TOKEN"])
    try:
        try:
            response=client.open(request,timeout=45)
        except HTTPError as e:
            require(e.code==302)
            location=e.headers["Location"]
            require(urlsplit(location).scheme=="https")
            response=client.open(Request(location),timeout=45)
        with response:
            require(response.status==200)
            data=response.read(32*1024*1024+1)
            require(0<len(data)<=32*1024*1024)
            return data.decode("utf-8",errors="replace")
    except Exception:
        raise ValueError("Windows check log unavailable; no rebuild") from None

def main():
    require(os.environ["GITHUB_REPOSITORY"]==REPO and os.environ["GITHUB_RUN_ATTEMPT"]=="1"
            and os.environ["GITHUB_REF"] in ("refs/heads/feature/shortcut-recovery-51083289794","refs/heads/feature/windows-log-51114260283"))
    diff=api(f"compare/{BASE}...{os.environ['GITHUB_SHA']}")
    allowed={".github/rosavio-approved.json",".github/workflows/rosavio-feature-tests.yml",
             "scripts/verify-quick-unix.py","scripts/check-quick-actions.cjs","scripts/recover_quick_windows.py","tests/test_quick_recovery.py"}
    require(diff["merge_base_commit"]["sha"]==BASE and 0<len(diff["files"])<300 and
            all((x["filename"] in allowed or x["filename"].startswith("docs/")) and x["status"] in ("modified","added") for x in diff["files"]))
    run=api(f"actions/runs/{RUN}")
    job=api(f"actions/jobs/{JOB}")
    mode=decide(run,job,read_job_log)
    if mode=="reuse":
        data=api(f"actions/runs/{RUN}/artifacts?per_page=100")
        require(data["total_count"]==len(data["artifacts"]))
        asset,=[x for x in data["artifacts"] if x["name"]==f"rosavio-feature-windows-{RUN}"]
        require(not asset["expired"] and asset["workflow_run"]["id"]==RUN)
        with tempfile.TemporaryFile() as f:
            sp.run(["gh","api",f"repos/{REPO}/actions/artifacts/{asset['id']}/zip"],stdout=f,check=True)
            f.seek(0)
            require("sha256:"+hashlib.file_digest(f,"sha256").hexdigest()==asset["digest"])
            with zipfile.ZipFile(f) as z:
                for n in z.namelist():
                    require(not Path(n).is_absolute() and ".." not in Path(n).parts and ":" not in n and "\\" not in n)
                    z.extract(n,ROOT)
        read=lambda p:json.loads((ROOT/p).read_bytes())
        release=read("release.json")
        update=read("local-update-test.json")
        require(release["signatureVerified"] and update["passed"] and update["after"]["buildID"]==release["buildID"]
                and not update.get("signatureVerificationDisabled",False))
        locales=read("locale-check/report.json")
        require(locales["passed"] and sorted(x["locale"] for x in locales["languages"])==
                sorted(json.loads(Path("scripts/requested-languages.json").read_bytes())["locales"]))
    with open(os.environ["GITHUB_OUTPUT"],"a",encoding="utf8") as out:
        print("mode="+mode,file=out)
    print("Windows:",mode)

if __name__=="__main__":main()
