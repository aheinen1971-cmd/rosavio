"""Retention for superseded test archives only. No release or workflow deletion."""
import datetime as dt
import re

TESTS = {".github/workflows/rosavio-feature-tests.yml",
         ".github/workflows/video-finder-browser-tests.yml"}
NAME = re.compile(r"rosavio-feature-(windows|linux-flatpak)-(\d+)")
AGE = dt.timedelta(days=5)


def timestamp(value):
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))


def eligible(artifact, run, keep, now):
    match = NAME.fullmatch(artifact["name"])
    if not match or not run or artifact["expired"] or run["path"] not in TESTS:
        return False
    owner = artifact["workflow_run"]
    return (match[2] == str(owner["id"]) == str(run["id"])
            and str(run["id"]) not in keep and str(artifact["id"]) not in keep
            and owner["head_sha"] == run["head_sha"]
            and owner["head_branch"] == run["head_branch"]
            and run["head_branch"].startswith("feature/")
            and run["event"] == "push" and run["run_attempt"] == 1
            and run["status"] == "completed"
            and run["conclusion"] in ("failure", "cancelled", "timed_out")
            and max(timestamp(artifact["created_at"]), timestamp(run["updated_at"])) <= now - AGE)


def replacement(old, new):
    return (old["path"] == new["path"] and old["head_branch"] == new["head_branch"]
            and new["event"] == "push" and new["status"] == "completed"
            and new["conclusion"] == "success" and new["created_at"] > old["updated_at"])


def clean(artifacts, runs, keep, now, dry, api, report):
    report.update(scanned=len(artifacts), freedBytes=0, results=[])
    for item in artifacts:
        run = runs.get((item.get("workflow_run") or {}).get("id"))
        if not eligible(item, run, keep, now):
            continue
        newer = next((r for r in runs.values() if replacement(run, r)), None)
        if not newer:
            continue
        endpoint = "actions/artifacts/" + str(int(item["id"]))
        fresh = api(endpoint)
        success = api("actions/runs/" + str(int(newer["id"])))
        current = api("actions/runs/" + str(int(run["id"])))
        if (fresh["id"] != item["id"] or fresh["name"] != item["name"]
                or not eligible(fresh, current, keep, now)
                or not replacement(current, success)):
            continue
        if not dry:
            api(endpoint, "DELETE")
            report["freedBytes"] += fresh["size_in_bytes"]
        report["results"].append(dict(id=item["id"], name=item["name"],
            replacement=success["id"], bytes=fresh["size_in_bytes"],
            action="preview" if dry else "deleted"))
        if len(report["results"]) >= 10:
            break
