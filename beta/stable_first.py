"""MPL-2.0. Read-only gate. Never dispatch, replace or cancel any build."""
import argparse
import json
import re
import os
import urllib.error
import urllib.parse
import time
import urllib.request
from xml.etree import ElementTree as ET

REPO = "aheinen1971-cmd/rosavio"
MOZILLA = "https://product-details.mozilla.org/1.0/firefox_versions.json"
LATEST = f"https://api.github.com/repos/{REPO}/releases/latest"
DOWNLOAD = f"https://github.com/{REPO}/releases/download/"
WINDOWS_FEED = "rosavio-win64-update.xml"
VERSION = re.compile(r"[0-9]+\.[0-9]+(?:\.[0-9]+)?")


def _read(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Rosavio-Beta-Admission"})
    if url == LATEST and os.environ.get("GH_TOKEN"):
        request.add_unredirected_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
    with urllib.request.urlopen(request, timeout=30) as response:
        data = response.read(4 * 1024 * 1024 + 1)
    if len(data) > 4 * 1024 * 1024:
        raise ValueError("Unexpected response size")
    return data


def read(url):
    for delay in (5, 15, 45, None):
        try:
            return _read(url)
        except urllib.error.HTTPError as error:
            print("Stable verification:", urllib.parse.urlsplit(url).hostname, error.code, flush=True)
            error.close()
            if delay is None or error.code not in (403, 408, 429, 500, 502, 503, 504):
                raise
        except OSError:
            if delay is None:
                raise
        time.sleep(delay)


def matches(version, fetch=read):
    """Match the public Stable channel, full MAR and post-publication test."""
    if not VERSION.fullmatch(version):
        return False
    release = json.loads(fetch(LATEST))
    tag = release["tag_name"]
    if (release["draft"] is not False or release["prerelease"] is not False
            or not release["published_at"]
            or not re.fullmatch(r"v" + re.escape(version) + r"-rosavio\.[0-9]+", tag)):
        return False

    base = DOWNLOAD + tag + "/"
    assets = {asset["name"]: asset for asset in release["assets"]
              if asset["state"] == "uploaded" and asset["size"] > 0
              and asset["browser_download_url"] == base + asset["name"]}
    if not {WINDOWS_FEED, "Rosavio-Setup-Deutsch.exe", "public-update-test.json",
            "public-video-finder-test.json"} <= assets.keys():
        return False
    feed = ET.fromstring(fetch(base + WINDOWS_FEED))
    if feed.tag != "updates" or len(feed) != 1 or feed[0].tag != "update":
        return False
    update = feed[0]
    build = update.get("buildID", "")
    if (update.get("appVersion") != version or not re.fullmatch("[0-9]{14}", build)
            or len(update) != 1 or update[0].tag != "patch"):
        return False
    patch = update[0]
    mar = f"rosavio-{version}-{build}-de.complete.mar"
    if (mar not in assets or patch.get("URL") != base + mar or patch.get("type") != "complete"
            or patch.get("size") != str(assets[mar]["size"]) or patch.get("hashFunction") != "sha512"
            or not re.fullmatch("[0-9a-fA-F]{128}", patch.get("hashValue", ""))):
        return False
    report = json.loads(fetch(base + "public-update-test.json"))
    return (report["passed"] is True and report["signatureVerificationDisabled"] is False
            and report["after"]["version"] == version and report["after"]["buildID"] == build)


def check(required=None, fetch=read):
    target = json.loads(fetch(MOZILLA))["LATEST_FIREFOX_VERSION"]
    if required is not None and required != target:
        return False
    return matches(target, fetch)


def admit(required=None, wait_seconds=0, fetch=read, clock=time.monotonic, sleep=time.sleep):
    deadline = clock() + wait_seconds
    while True:
        try:
            if check(required, fetch):
                print("Verified Windows Stable is public for the requested Firefox version.")
                return True
        except (OSError, ValueError, TypeError, KeyError, ET.ParseError) as exc:
            print("Cannot confirm Windows Stable:", type(exc).__name__, flush=True)
        remaining = deadline - clock()
        if remaining <= 0:
            return False
        print("Waiting for verified Windows Stable before allocating a Beta builder.", flush=True)
        sleep(min(300, remaining))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--wait", action="store_true")
    mode.add_argument("--require", metavar="FIREFOX_VERSION")
    args = parser.parse_args()
    if not admit(args.require, 330 * 60 if args.wait else 0):
        raise SystemExit("Windows Stable not confirmed for this Firefox version. Beta build blocked.")
