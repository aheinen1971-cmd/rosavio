"""Weekly retention cutoffs, applied in bounded batches by the existing cleanup job."""
import datetime as dt
import json
import os
from pathlib import Path
import re
import subprocess
import time
import urllib.request
from zoneinfo import ZoneInfo
import test_package_retention

REPO = "aheinen1971-cmd/rosavio"
BASE = f"https://api.github.com/repos/{REPO}/"
DAYS = {"success": 14, "failure": 30, "timed_out": 30, "cancelled": 7, "skipped": 3}
ROUTINE = {".github/workflows/rosavio-" + key + ".yml"
           for key in ("status", "cloud", "website-links")}
LIMIT = 500


def week(now):
    local = now.astimezone(ZoneInfo("Europe/Berlin"))
    return (local - dt.timedelta(days=(local.weekday()+1) % 7)).replace(
        hour=0, minute=0, second=0, microsecond=0)


def protected(releases):
    files = subprocess.check_output(["git", "ls-files", "-z"]).split(b"\0")
    ids = set(re.findall(r"\b\d{10,12}\b", json.dumps(releases)))
    for raw in files:
        if raw:
            path = Path(os.fsdecode(raw))
            if path.is_file() and not path.is_symlink() and path.suffix.lower() in (
                    ".md", ".js", ".cjs", ".mjs", ".py", ".json", ".yml", ".yaml",
                    ".ps1", ".sh", ".html", ".xml", ".txt", ".toml"):
                ids.update(re.findall(r"\b\d{10,12}\b", path.read_text(errors="ignore")))
    return ids


def candidates(runs, keep, cutoff):
    # Keep a newer success as evidence of recovery, even for rarely used jobs.
    latest = {}
    for run in runs:
        if run["status"] == "completed" and run["conclusion"] == "success":
            key = run["path"]
            latest[key] = max(latest.get(key, ""), run["updated_at"])
    for run in sorted(runs, key=lambda x: x["updated_at"]):
        result, path = run["conclusion"], run["path"]
        if (path not in ROUTINE or result not in DAYS or run["status"] != "completed"
                or run.get("head_branch") != "main"
                or str(run["id"]) in keep or run["run_attempt"] != 1
                or run["updated_at"] >= latest.get(path, "")):
            continue
        # A successful link refresh may itself have published new release links.
        if path.endswith("/rosavio-website-links.yml") and result == "success":
            continue
        updated = dt.datetime.fromisoformat(run["updated_at"].replace("Z", "+00:00"))
        if updated <= cutoff - dt.timedelta(days=DAYS[result]):
            yield run


def api(path, method="GET"):
    req = urllib.request.Request(BASE + path, method=method, headers={
        "Authorization": "Bearer " + os.environ["GH_TOKEN"],
        "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        if method == "DELETE":
            if resp.status != 204:
                raise RuntimeError("Unexpected deletion response")
            return
        return json.load(resp)


def pages(path, key=None):
    for i in range(1, 501):
        data = api(f"{path}?per_page=100&page={i}")
        rows = data[key] if key else data
        yield from rows
        if len(rows) < 100:
            return
    raise RuntimeError("Incomplete history")


def process(run, dry):
    endpoint = "actions/runs/" + str(int(run["id"]))
    if api(endpoint + "/artifacts?per_page=1")["total_count"] != 0:
        return "kept-artifacts"
    fresh = api(endpoint)
    if fresh["head_branch"] != "main" or any(fresh[k] != run[k] for k in (
            "id", "status", "conclusion", "run_attempt", "updated_at", "path", "head_sha")):
        return "kept-changed"
    if dry:
        return "preview"
    api(endpoint, "DELETE")
    return "deleted"


def main():
    if (os.getenv("GITHUB_ACTIONS") != "true" or os.getenv("GITHUB_REPOSITORY") != REPO
            or os.getenv("GITHUB_REF") != "refs/heads/main"):
        raise SystemExit("Only Rosavio main")
    dry = os.getenv("GITHUB_EVENT_NAME") != "schedule" or os.getenv("DRY_RUN") != "false"
    cutoff = week(dt.datetime.now(dt.timezone.utc))
    keep = protected(list(pages("releases")))
    runs = {r["id"]: r for r in pages("actions/runs", "workflow_runs")}
    # Exclude non-main and artifact owners before batching so they cannot block the queue.
    references = keep.copy()
    artifacts = list(pages("actions/artifacts", "artifacts"))
    for artifact in artifacts:
        owner = artifact.get("workflow_run")
        if owner:
            keep.add(str(owner["id"]))
    routine = [r for r in runs.values() if r["head_branch"] == "main"]
    selected = list(candidates(routine, keep, cutoff))
    report = dict(dryRun=dry, cutoff=cutoff.isoformat(), scanned=len(runs),
                  eligibleBeforeArtifactCheck=len(selected), results=[])
    try:
        test_package_retention.clean(artifacts, runs, references, dt.datetime.now(dt.timezone.utc),
                                     dry, api, report.setdefault("testPackages", {}))
        for run in selected[:LIMIT]:
            action = process(run, dry)
            report["results"].append(dict(id=run["id"], path=run["path"], action=action))
            if action == "deleted":
                time.sleep(2)
    finally:
        Path("history-report.json").write_text(json.dumps(report, indent=2))
        print(json.dumps({k:v for k,v in report.items() if k != "results"}))


if __name__ == "__main__":
    main()
