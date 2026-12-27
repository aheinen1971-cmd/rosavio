"""MPL-2.0. Read-only admission for the Linux Beta control center, before any compilation."""
import hashlib, base64
import json
import os
import re
import urllib.request
import urllib.error
import time
from xml.etree import ElementTree as ET

REPO = "aheinen1971-cmd/rosavio"
API = f"https://api.github.com/repos/{REPO}/"
BASE = f"https://github.com/{REPO}/releases/download/"
MOZ = "https://product-details.mozilla.org/1.0/firefox_versions.json"
FEED = "rosavio-linux-x64-latest"
XML = "rosavio-linux-x64-update.xml"
BRANCH = "beta/linux-x64"
BETA_FEED = "rosavio-linux-beta-feed"
BETA_XML = "rosavio-beta-linux-x64.xml"
URL = f"https://raw.githubusercontent.com/{REPO}/{BETA_FEED}/{BETA_XML}"


def require(ok, label):
    if not ok:
        raise ValueError(label)


def read(url):
    for delay in (3, 10, 25, None):
        try:
            return read_once(url)
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or delay is None:
                raise
            error.close()
            print(f"Temporary HTTP {error.code}, retry in {delay}s", flush=True)
            time.sleep(delay)


# Remove the build-only token from the environment before launching tools.
_API_TOKEN = os.environ.pop("BETA_FEED_TOKEN", "") or os.environ.get("GH_TOKEN", "")


def read_once(url):
    prefix=f"https://raw.githubusercontent.com/{REPO}/"
    if url.startswith(prefix) and re.fullmatch(r"[a-f0-9]{40}/rosavio-beta-(linux-x64|win64)\.xml",url[len(prefix):]):
        head,name=url[len(prefix):].split("/")
        require(re.fullmatch("[a-f0-9]{40}",head) and name in (BETA_XML,"rosavio-beta-win64.xml"),"Feed path")
        blob=json.loads(read_once(API+"contents/"+name+"?ref="+head))
        data=base64.b64decode(blob["content"])
        require(blob["path"]==name and blob["sha"]==hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest(),"Feed blob")
        return data
    request = urllib.request.Request(url, headers={"User-Agent": "Rosavio-Linux-Beta"})
    if _API_TOKEN and url.startswith(API):
        request.add_unredirected_header("Authorization", "Bearer " + _API_TOKEN)
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read(16_000_001)
        require(response.url.startswith("https://") and len(data) <= 16_000_000, "Unsafe response")
    return data


def checked_asset(release, name, download=True, *, fetch=read):
    item, = [a for a in release["assets"] if a["name"] == name]
    url = BASE + release["tag_name"] + "/" + name
    require(item["state"] == "uploaded" and item["size"] > 0 and
            item["browser_download_url"] == url and
            re.fullmatch("sha256:[a-f0-9]{64}", item["digest"]), name)
    if not download:
        return item
    data = fetch(url)
    require(len(data) == item["size"] and
            "sha256:" + hashlib.sha256(data).hexdigest() == item["digest"], "Digest " + name)
    return data


PREVIOUS = "e7b3b6b866511d0d92318b9fb47154a12b2235ee"
WINDOWS = "d516f1fb6b99d8c0e0a74351e2b0076ae3f4028c"
NEXT_WINDOWS = "3eee83351de9377c12c3ca0ddea21348ed77ecca"
OLDER = "refs/tags/rosavio-beta-linux-x64-20261223050146"
FALLBACK = "refs/tags/rosavio-beta-linux-x64-20261223012422"
ARCHIVE = "Rosavio-Beta-Linux-x64.tar.xz"


def previous(fetch=read):
    """Pin both prerequisite releases and the exact Linux feed head for this one update."""
    def api(path):
        return json.loads(fetch(API + path))

    def verify(platform, branch, sha, run_id, feed):
        head = api("git/ref/heads/" + feed)["object"]["sha"]
        require(re.fullmatch(r"[a-f0-9]{40}", head), "Invalid feed head")
        xml = "rosavio-beta-" + platform + ".xml"
        data = fetch(f"https://raw.githubusercontent.com/{REPO}/{head}/{xml}")
        root = ET.fromstring(data)
        update, = root
        patch, = update
        build, version = update.get("buildID", ""), update.get("appVersion", "")
        require(root.tag == "updates" and update.tag == "update" and patch.tag == "patch"
                and re.fullmatch(r"[0-9]{14}", build) and re.fullmatch(r"[0-9]+\.[0-9]+(?:\.[0-9]+)?", version),
                "Beta metadata")
        tag = "rosavio-beta-" + platform + "-" + build
        rel = api("releases/tags/" + tag)
        # The concurrently requested Windows release may finish first.
        if platform == "win64" and rel.get("target_commitish") == NEXT_WINDOWS:
            runs = api("actions/workflows/rosavio-windows-beta.yml/runs?head_sha=" + NEXT_WINDOWS)["workflow_runs"]
            candidate, = [r for r in runs if r["head_branch"] == branch and r["conclusion"] == "success"]
            sha, run_id = NEXT_WINDOWS, str(candidate["id"])
        run = api("actions/runs/" + run_id)
        require(run["head_repository"]["full_name"] == REPO and run["head_sha"] == sha
                and run["head_branch"] == branch and run["status"] == "completed"
                and run["conclusion"] == "success" and run["run_attempt"] == 1, "Prerequisite " + branch)
        require(rel["tag_name"] == tag and rel["target_commitish"] == sha and rel["prerelease"] is True
                and rel["draft"] is False and rel["published_at"], "Wrong Beta release")
        published = checked_asset(rel, xml, fetch=fetch)
        # One pinned Windows artifact was uploaded with CRLF and committed with LF.
        # Require the verified asset, exact feed digest and one final CR difference.
        if data != published:
            require(platform == "win64" and build == "20261223003654"
                    and hashlib.sha256(data).hexdigest() ==
                    "2342400155701d233ec7d5e73c84b044367828195a6a5add9863b12b26ec01cc"
                    and data.endswith(b"\n") and published == data[:-1] + b"\r\n",
                    "Beta XML mismatch")
        mar = checked_asset(rel, "rosavio-beta-" + platform + ".mar", False)
        require(patch.get("URL") == mar["browser_download_url"] and patch.get("size") == str(mar["size"])
                and patch.get("type") == "complete" and patch.get("hashFunction") == "sha512"
                and re.fullmatch("[a-f0-9]{128}", patch.get("hashValue", "")), "Beta MAR")
        if platform == "win64":
            checked_asset(rel, "Rosavio-Beta-Setup.exe", False)
            return
        tags = api("git/matching-refs/tags/rosavio-beta-linux-x64-")
        require(sorted(t["ref"] for t in tags) == sorted([OLDER, FALLBACK, "refs/tags/rosavio-beta-linux-x64-20261227003652", "refs/tags/rosavio-beta-linux-x64-20261227102804", "refs/tags/rosavio-beta-linux-x64-20261227130343", "refs/tags/rosavio-beta-linux-x64-20261224224254", "refs/tags/rosavio-beta-linux-x64-20261225041323", "refs/tags/rosavio-beta-linux-x64-20261225121804","refs/tags/rosavio-beta-linux-x64-20261225174257","refs/tags/rosavio-beta-linux-x64-20261226110826","refs/tags/rosavio-beta-linux-x64-20261226183953","refs/tags/rosavio-beta-linux-x64-20261226213905", "refs/tags/rosavio-beta-linux-x64-20261224194640", "refs/tags/rosavio-beta-linux-x64-20261224105545", "refs/tags/rosavio-beta-linux-x64-20261223163613", "refs/tags/rosavio-beta-linux-x64-20261224022947", "refs/tags/rosavio-beta-linux-x64-20261223105542", "refs/tags/" + tag]), "Another Linux Beta already exists")
        archive = checked_asset(rel, ARCHIVE, False)
        checks = json.loads(checked_asset(rel, "checks.json", fetch=fetch))
        require(checks["run"] == run_id and checks["commit"] == sha and checks["buildID"] == build
                and "sha256:" + checks["archive"] == archive["digest"]
                and "sha256:" + checks["mar"] == mar["digest"]
                and all(checks[k] is True for k in ("signatureVerified", "tamperRejected",
                        "updateAndRestart", "profilePreserved", "quickActions")), "Previous Linux proof")
        return dict(head=head, buildID=build, version=version, url=archive["browser_download_url"],
                    size=archive["size"], sha256=checks["archive"])

    verify("win64", "beta/windows", WINDOWS, "52167982551", "rosavio-beta-feed")
    return verify("linux-x64", BRANCH, PREVIOUS, "52150103958", BETA_FEED)


def check(fetch=read):
    def api(path):
        return json.loads(fetch(API + path))

    def asset(release, name, download=True):
        return checked_asset(release, name, download, fetch=fetch)

    version = json.loads(fetch(MOZ))["LATEST_FIREFOX_VERSION"]
    require(re.fullmatch(r"[0-9]+\.[0-9]+(?:\.[0-9]+)?", version), "Firefox version")
    channel = api("releases/tags/" + FEED)
    require(channel["tag_name"] == FEED and channel["draft"] is False and channel["published_at"], "Feed")
    root = ET.fromstring(asset(channel, XML))
    update, = root
    patch, = update
    build = update.get("buildID", "")
    require(root.tag == "updates" and update.tag == "update" and patch.tag == "patch"
            and update.get("appVersion") == version and re.fullmatch("[0-9]{14}", build)
            and patch.get("type") == "complete" and patch.get("hashFunction") == "SHA512"
            and re.fullmatch("[a-f0-9]{128}", patch.get("hashValue", "")), "Stable XML")
    mar = f"rosavio-linux-x64-{build}.complete.mar"
    match = re.fullmatch(re.escape(BASE) + "(v" + re.escape(version)
                         + r"-rosavio-linux-x64\.([0-9]+))/" + re.escape(mar), patch.get("URL", ""))
    require(match, "Wrong Linux update channel")
    tag, run = match.groups()
    stable = api("releases/tags/" + tag)
    require(stable["tag_name"] == tag and stable["draft"] is False and
            stable["prerelease"] is False and stable["published_at"], "Stable release")
    asset(stable, "Rosavio-Linux-x64.tar.xz", False)
    require(str(asset(stable, mar, False)["size"]) == patch.get("size"), "Stable MAR size")
    info = json.loads(asset(stable, "release.json"))
    require(info["file"] == mar and info["hashValue"] == patch.get("hashValue")
            and info["buildID"] == build and info["appVersion"] == version
            and info["signatureVerified"] is True and info["tamperNegativeTestPassed"] is True,
            "Stable signed MAR")
    proof = json.loads(asset(stable, "public-update-test.json"))
    after = proof["after"]
    require(proof["passed"] is True and proof["publicUpdateTestPassed"] is True
            and proof["platform"] == "linux-x64" and proof["desktopLaunchTestPassed"] is True
            and after["name"] == "Rosavio" and after["buildID"] == build
            and after["version"] == version and after["signatureDisabled"] is False
            and after["updateURL"] == BASE + FEED + "/" + XML, "Public update proof")
    workflow = api("actions/runs/" + run)
    require(workflow["status"] == "completed" and workflow["conclusion"] == "success"
            and workflow["head_repository"]["full_name"] == REPO, "Stable workflow")
    return version


def context():
    require(os.environ.get("GITHUB_REPOSITORY") == REPO and
            os.environ.get("GITHUB_REF") == "refs/heads/" + BRANCH and
            os.environ.get("GITHUB_ACTIONS") == "true" and
            os.environ.get("GITHUB_RUN_ATTEMPT") == "1", "Only the first attempt of the Linux Beta update")


if __name__ == "__main__":
    context()
    previous()
    version = check()
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("version=" + version, file=out)
    print("Verified public Linux Stable, signed feed and public update test", version)
