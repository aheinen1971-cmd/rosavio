def recovered(api):
    run=api("actions/runs/51952555306")
    if (run["head_repository"]["full_name"],run["head_branch"],run["head_sha"],run["path"],run["run_attempt"],run["status"],run["conclusion"]) != ("aheinen1971-cmd/rosavio","prepared/recover-linux26","b026bf9b1f2f58309bf9612da5f2964a240bed13",".github/workflows/recover-linux26.yml",1,"completed","success"):
        raise ValueError("Recovery proof missing")
    jobs=api("actions/runs/51938750448/jobs")["jobs"]
    if {(j["id"],j["name"],j["conclusion"]) for j in jobs}!={(160584219953,"admission","success"),(160584300938,"linux","success"),(160620516019,"prerelease","failure")}:
        raise ValueError("Original Linux package checks missing")
    return True
