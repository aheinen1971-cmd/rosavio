"""MPL-2.0. Read-only admission for the first Linux Beta, before any compilation."""
import hashlib
import json
import os
import re
import urllib.request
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
    request = urllib.request.Request(url, headers={"User-Agent": "Rosavio-Linux-Beta"})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read(16_000_001)
        require(response.url.startswith("https://") and len(data) <= 16_000_000, "Unsafe response")
    return data


def check(fetch=read):
    def api(path):
        return json.loads(fetch(API + path))

    def asset(release, name, download=True):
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
    require(not api("git/matching-refs/heads/" + BETA_FEED)
            and not api("git/matching-refs/tags/rosavio-beta-linux-x64-"), "Already released")
    return version


def context():
    require(os.environ.get("GITHUB_REPOSITORY") == REPO and
            os.environ.get("GITHUB_REF") == "refs/heads/" + BRANCH and
            os.environ.get("GITHUB_ACTIONS") == "true" and
            os.environ.get("GITHUB_RUN_ATTEMPT") == "1", "Only the first Linux Beta run")


if __name__ == "__main__":
    context()
    version = check()
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("version=" + version, file=out)
    print("Verified public Linux Stable, signed feed and public update test", version)
