"""MPL-2.0. Publish versioned Beta assets, then advance only the Beta feed."""
import argparse
import beta_track as track
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

REPO = "aheinen1971-cmd/rosavio"
BRANCH = "rosavio-beta-feed"
XML = "rosavio-beta-win64.xml"
MAR = "rosavio-beta-win64.mar"
SETUP = "Rosavio-Beta-Setup.exe"
SUMS = "SHA256SUMS.txt"
BASE = f"https://github.com/{REPO}/releases/download/"
ROOT = Path("D:/rv")


def digest(file, algo="sha256"):
    h = hashlib.new(algo)
    with file.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def tag(build):
    if not re.fullmatch(r"\d{14}", build):
        raise ValueError("Invalid Beta build ID")
    return "rosavio-beta-win64-" + build


def version(value):
    if not re.fullmatch(r"\d+\.\d+(\.\d+)?", value):
        raise ValueError("Invalid Firefox version")
    return tuple(map(int, value.split(".")))


def generate(out, build, app, display=None):
    if display and display!=app and track.identity(display)[0]!=app:raise ValueError("Wrong Beta display")
    version(app)
    url = BASE + tag(build) + "/" + MAR
    root = ET.Element("updates")
    update = ET.SubElement(root, "update", type="minor", displayVersion=display or app,
                           appVersion=app, platformVersion=app, buildID=build)
    ET.SubElement(update, "patch", type="complete", URL=url, hashFunction="sha512",
                  hashValue=digest(out / MAR, "sha512"), size=str((out / MAR).stat().st_size))
    return ET.tostring(root, encoding="unicode") + "\n"


def gh(*args, data=None):
    command = ["gh", *args]
    if data is not None:
        command += ["--input", "-"]
    return subprocess.check_output(command, input=json.dumps(data).encode() if data is not None else None)


def api(path, data=None, method=None):
    args = ["api", "repos/" + REPO + "/" + path]
    if method:
        args += ["--method", method]
    return json.loads(gh(*args, data=data))


def previous():
    refs = api("git/matching-refs/heads/" + BRANCH)
    if not refs:
        return None
    ref, = refs
    if ref["ref"] != "refs/heads/" + BRANCH:
        raise ValueError("Unexpected feed reference")
    head = ref["object"]["sha"]
    tree = api("git/trees/" + head)
    if tree["truncated"] or [item["path"] for item in tree["tree"]] != [XML]:
        raise ValueError("Feed branch must contain exactly one XML file")
    import base64
    blob = api("git/blobs/" + tree["tree"][0]["sha"])
    root = ET.fromstring(base64.b64decode(blob["content"]))
    update, = root.findall("update")
    build = update.attrib["buildID"]
    app = update.attrib["appVersion"]
    version(app)
    if update.find("patch").get("URL") != BASE + tag(build) + "/" + MAR:
        raise ValueError("Previous Beta is outside its channel")
    return {"head": head, "id": build, "version": app, "display": update.get("displayVersion",app)}


def assets(build):
    name = tag(build)
    release = api("releases/tags/" + name)
    if release["draft"] or not release["prerelease"] or release["tag_name"] != name:
        raise ValueError("Expected public Beta prerelease")
    return {item["name"]: item["digest"] for item in release["assets"] if item["state"] == "uploaded"}


def fetch_previous():
    old = previous()
    if old:
        expected = assets(old["id"])[SETUP]
        gh("release", "download", tag(old["id"]), "--repo", REPO, "--pattern", SETUP, "--dir", str(ROOT))
        if expected != "sha256:" + digest(ROOT / SETUP):
            raise ValueError("Previous installer did not match GitHub metadata")
    (ROOT / "previous.json").write_text(json.dumps(old), encoding="utf-8")


def publish(out):
    update = ET.parse(out / XML).getroot().find("update")
    build, app = update.attrib["buildID"], update.attrib["appVersion"]
    name = tag(build)
    display = update.attrib["displayVersion"]
    if generate(out, build, app, display) != (out / XML).read_text(encoding="utf-8"):
        raise ValueError("Unexpected update metadata")
    old = previous()
    tested = json.loads((out / "tested.json").read_text(encoding="utf-8"))
    sha = os.environ["GITHUB_SHA"]
    if tested != {"from": old, "to": build, "commit": sha} or api("git/ref/heads/beta/windows")["object"]["sha"] != sha:
        raise ValueError("Stale test result or branch")
    if old and (build <= old["id"] or version(app) < version(old["version"])):
        raise ValueError("Beta downgrade refused")
    if display!=app:
        upstream=json.loads((out/"upstream.json").read_text(encoding="utf-8-sig"))
        if display!=track.target() or upstream["version"]!=display or upstream["run"]!=os.environ["GITHUB_RUN_ID"] or not upstream["verified"] or not track.studio_run("windows",display,old["version"],old["display"],old["id"]):
            raise ValueError("Stale Firefox Beta or unverified source")
    files = [SETUP, MAR, XML, "upstream.json"]
    sums = {file: digest(out / file) for file in files}
    (out / SUMS).write_text("".join(f"{h}  {f}\n" for f, h in sums.items()), encoding="utf-8")
    sums[SUMS] = digest(out / SUMS)
    notes = (f"Basis: Firefox Beta {display}. Tausche A und B im lokalen Vergleich, benenne KI-Gruppen und öffne gesicherte Gruppen erneut. Vergleiche Schutzwerte mit der Vorwoche und lege inaktive Tabs schlafen. Video Finder zeigt verfügbare lokale Vorschaubilder und erkennt gespeicherte Videos erneut. Wähle Schimmer und Lesefokus mit lokaler Vorlesestimme. "
             f"Testversion für Windows x64 mit eigenem Profil. Das Setup hat keine Authenticode-Signatur. "
             f"Der lokale KI-Assistent wartet beim ersten Start in allen 20 Sprachen, bis das Modell bereit ist. KI-Assistent in 20 Sprachen zum Zusammenfassen, Erklären und Beantworten von Fragen zu selbst eingefügtem oder bewusst übernommenem Seitentext. "
             f"Mit installiertem PDF Digital ab 1.110.0 und lokalem Qwen3.8-27B startet die KI bei Bedarf auch bei geschlossenem PDF Digital. Nach drei Minuten Leerlauf endet der Hintergrunddienst. Keine automatische Seitenübernahme. Antworten prüfen. Browser-Updates sind als MAR signiert. "
             f"Quellcode (MPL 2.0 und enthaltene Lizenzen): https://github.com/{REPO}/tree/{sha} "
             f"und https://archive.mozilla.org/pub/firefox/releases/{display}/source/ . "
             f"Installation und Hinweise: https://aheinen1971-cmd.github.io/rosavio/beta/")
    gh("release", "create", name, "--repo", REPO, "--prerelease", "--latest=false",
       "--target", sha, "--title", f"Rosavio Beta {display} · Windows x64 · {build}",
       "--notes", notes, *(str(out / file) for file in sums))
    if assets(build) != {f: "sha256:" + h for f, h in sums.items()}:
        raise ValueError("Published assets differ, leaving feed unchanged")
    tree = api("git/trees", {"tree": [{"path": XML, "mode": "100644", "type": "blob",
                                      "content": (out / XML).read_text(encoding="utf-8")}]})
    commit = api("git/commits", {"message": "Rosavio Beta " + build, "tree": tree["sha"],
                                 "parents": [old["head"]] if old else []})
    if old:
        api("git/refs/heads/" + BRANCH, {"sha": commit["sha"], "force": False}, "PATCH")
    else:
        api("git/refs", {"ref": "refs/heads/" + BRANCH, "sha": commit["sha"]})
    if previous()["id"] != build:
        raise ValueError("Unexpected remote Beta feed")
    print("Published " + name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=["feed", "previous", "tested", "publish"])
    args = parser.parse_args()
    if os.getenv("GITHUB_REPOSITORY") != REPO or os.getenv("GITHUB_REF") != "refs/heads/beta/windows":
        raise RuntimeError("Only run on the Rosavio Windows Beta branch")
    out = ROOT / "beta-out"
    if args.phase == "publish":
        publish(Path("verified"))
    elif args.phase == "previous":
        fetch_previous()
    else:
        state = json.loads((ROOT / "build-state.json").read_text(encoding="utf-8-sig"))
        if args.phase == "feed":
            (out / XML).write_text(generate(out, state["buildID"], state["version"], state["displayVersion"]), encoding="utf-8", newline="\n")
        else:
            old = json.loads((ROOT / "previous.json").read_text(encoding="utf-8"))
            proof = {"from": old, "to": state["buildID"], "commit": os.environ["GITHUB_SHA"]}
            (out / "tested.json").write_text(json.dumps(proof), encoding="utf-8")
