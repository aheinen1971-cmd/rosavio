"""MPL-2.0. Build, verify and release one Linux Beta. No Stable or Windows writes."""
import json
import beta_track as track
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from linux_gate import BASE, BRANCH, BETA_FEED, BETA_XML, REPO, URL, check, context, previous, require
from release import api, digest, gh, version

QA = Path("linux-qa")
OUT = Path("linux-out")
MAR = "rosavio-beta-linux-x64.mar"
ARCHIVE = "Rosavio-Beta-Linux-x64.tar.xz"
DATA = "upstream.json"
TEST = "checks.json"
SUMS = "SHA256SUMS.txt"
FILES = (ARCHIVE, MAR, BETA_XML, DATA, TEST)


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def tool(source, name):
    return next(p for directory in ("bin", "host/bin")
                if (p := Path(source)/"obj-rose/dist"/directory/name).is_file())


def package(paths, info):
    report = json.loads((QA/"native-check/report.json").read_text())
    require(report["passed"] and report["name"] == "RosavioBeta" and
            report["abi"].startswith("x86_64") and report["updateURL"] == URL and
            report["buildID"] == info["buildID"] and report["version"] == info["version"] and
            report["signatureVerificationDisabled"] is False and
            report["quickActions"]["shortcuts"] == 32 and report["quickActions"]["executed"] is True and
            report["quickActions"]["passed"] is True, "Unverified application")
    src = Path(paths["source"])
    env = dict(os.environ, MAR=str(tool(src, "mar")), MOZ_PRODUCT_VERSION=info["version"],
               MAR_CHANNEL_ID="rosavio-beta-linux")
    run("bash", src/"tools/update-packaging/make_full_update.sh", (QA/"unsigned.mar").resolve(),
        paths["package"], "rosaviobeta", cwd=src, env=env)


def verify(paths, info):
    cert = "certificates/rosavio-update.der"
    with tempfile.TemporaryDirectory() as tmp:
        db = "sql:" + tmp
        run("certutil", "-N", "--empty-password", "-d", db)
        run("certutil", "-A", "-d", db, "-n", "Rosavio Update", "-t", ",,", "-i", cert)
        args = [tool(paths["source"], "signmar"), "-d", db, "-n", "Rosavio Update", "-v"]
        run(*args, OUT/MAR)
        bad = Path(tmp)/"bad.mar"
        import shutil
        shutil.copyfile(OUT/MAR, bad)
        with bad.open("r+b") as f:
            f.seek(-1, 2)
            b = f.read(1)
            f.seek(-1, 2)
            f.write(bytes([b[0] ^ 1]))
        require(subprocess.run([*args, bad]).returncode > 0, "Tamper rejection missing")
    metadata = dict(platform="linux-x64", appVersion=info["version"], buildID=info["buildID"],
                    size=(OUT/MAR).stat().st_size, hashValue=digest(OUT/MAR, "sha512"), file=MAR,
                    signatureVerified=True, tamperNegativeTestPassed=True)
    (QA/"release.json").write_text(json.dumps(metadata))


def tag(info):
    import re
    require(re.fullmatch("[0-9]{14}", info["buildID"]), "Invalid build")
    version(info["version"])
    return "rosavio-beta-linux-x64-" + info["buildID"]


def xml(folder, info):
    v = info["version"]
    root = ET.Element("updates")
    update = ET.SubElement(root, "update", type="minor", displayVersion=info.get("displayVersion",v), appVersion=v,
                           platformVersion=v, buildID=info["buildID"])
    ET.SubElement(update, "patch", type="complete", URL=BASE + tag(info) + "/" + MAR,
                  hashFunction="sha512", hashValue=digest(folder/MAR, "sha512"),
                  size=str((folder/MAR).stat().st_size))
    return ET.tostring(root, encoding="unicode") + "\n"


def evidence(folder, info):
    return dict(commit=info["commit"], run=info["run"], buildID=info["buildID"],
                archive=digest(folder/ARCHIVE), mar=digest(folder/MAR), signatureVerified=True,
                tamperRejected=True, updateAndRestart=True, profilePreserved=True, quickActions=True,
                previousBuildID=info["previous"]["buildID"], controlSlots=32, actionsPreserved=True)


def upgrade(paths, info):
    run("node", "scripts/linux-beta-update.cjs", paths["baseline"], QA, "linux-x64",
        env=dict(os.environ, ROSAVIO_CHECK_WORKSPACE="1", ROSAVIO_CHECK_BROWSER_PAGES="1"))
    result = json.loads((QA/"local-update-test.json").read_text())
    require(result["before"]["buildID"] == info["previous"]["buildID"] and
            result["actionsPreserved"] is True and result["passed"] and result["workspaceAfterUpdatePassed"] and result["browserPagesAfterUpdatePassed"]
            and result["after"]["buildID"] == info["buildID"] and result["after"]["updateURL"] == URL
            and result["after"]["signatureDisabled"] is False, "Update proof")
    (OUT/BETA_XML).write_text(xml(OUT, info))
    (OUT/TEST).write_text(json.dumps(evidence(OUT, info), indent=2))


def publish(folder):
    require({p.name for p in folder.iterdir()} == set(FILES)
            and all(p.is_file() and not p.is_symlink() and p.stat().st_size for p in folder.iterdir()), "Artifacts")
    info = json.loads((folder/DATA).read_text())
    name = tag(info)
    sha = os.environ["GITHUB_SHA"]
    display=info.get("displayVersion",info["version"])
    if display!=info["version"]:
        require(display==track.target() and track.identity(display)[0]==info["version"] and
                track.studio_run("linux",display,info["previous"]["version"],info["previous"]["display"],info["previous"]["buildID"]),"Wrong Firefox Beta")
    stable_version=check()
    require(info["commit"] == sha and info["run"] == os.environ["GITHUB_RUN_ID"]
            and (display!=info["version"] or info["version"]==stable_version), "Stale build or Stable changed")
    require((folder/BETA_XML).read_text() == xml(folder, info) and
            json.loads((folder/TEST).read_text()) == evidence(folder, info), "Invalid proof")
    prior = previous()
    require(info["previous"] == prior and info["buildID"] > prior["buildID"]
            and version(info["version"]) >= version(prior["version"]), "Previous Beta changed or downgrade")
    sums = {file: digest(folder/file) for file in FILES}
    (folder/SUMS).write_text("".join(f"{h}  {f}\n" for f,h in sums.items()))
    sums[SUMS] = digest(folder/SUMS)
    require(api("git/ref/heads/" + BRANCH)["object"]["sha"] == sha and
            api("git/ref/heads/" + BETA_FEED)["object"]["sha"] == prior["head"], "Branch changed")
    notes = (f"Basis: Firefox Beta {display}. Tausche A und B im lokalen Vergleich, benenne KI-Gruppen und öffne gesicherte Gruppen erneut. Vergleiche Schutzwerte mit der Vorwoche und lege inaktive Tabs schlafen. Video Finder zeigt verfügbare lokale Vorschaubilder und erkennt gespeicherte Videos erneut. Wähle Schimmer und Lesefokus mit lokaler Vorlesestimme. Unter Linux wird eSpeak NG benötigt. "
             "Linux x86_64 · Archiv in einen eigenen beschreibbaren Ordner entpacken und "
             "./rosaviobeta/rosaviobeta starten. Separates Beta-Profil, blaue Rose, Schaltzentrum mit 32 Aktionen "
             "und bis zu 12 Schritten je Aktion. Rosenpfad-Zeitreise, Tab-Gruppen, Leistungsübersicht, anpassbares Beta-Menü und Video-Finder-Suche. Neu sind die Tab-Suche, das Designstudio, der automatische Tab-Schlaf, die Lesezeichenprüfung und Video-Unterordner nach Website oder Datum. Signiertes MAR mit Update-Test von der vorigen Beta. "
             "In 20 Sprachen: Suche in eigenen Webseiten, datierte Chronik, hervorgehobene Lesezeichenordner, überarbeitete Schutzübersicht und Einstellungen, Antwortkopie und Ladeanzeige im KI-Assistenten, Downloadring und abgerundete Adressleiste. Startprüfung und neue Tabs korrigiert. Qwen3.8-27B und Laufzeit separat einrichten. Optional für die RX 7900 XTX unter WSL2: ROCm mit ROCDXG. "
             f"Anleitung: https://github.com/{REPO}/blob/{sha}/beta/LINUX-AI.md\nAI-Model: Qwen3.8-27B\n"
             f"Quellcode (MPL 2.0 und enthaltene Lizenzen) https://github.com/{REPO}/tree/{sha} "
             f"und https://archive.mozilla.org/pub/firefox/releases/{display}/source/")
    gh("release", "create", name, "--repo", REPO, "--prerelease", "--latest=false", "--target", sha,
       "--title", f"Rosavio Beta {display} · Linux x86_64 · {info['buildID']}",
       "--notes", notes, *(str(folder/f) for f in sums))
    rel = api("releases/tags/" + name)
    require(rel["prerelease"] is True and rel["draft"] is False and rel["published_at"]
            and rel["target_commitish"] == sha and api("releases/latest")["tag_name"] != name
            and len(rel["assets"]) == len(sums) and {a["name"] for a in rel["assets"]} == set(sums)
            and all(a["state"] == "uploaded" and a["digest"] == "sha256:" + sums[a["name"]]
                    and a["browser_download_url"] == BASE + name + "/" + a["name"] for a in rel["assets"]),
            "Unexpected prerelease assets")
    tree = api("git/trees", {"tree": [{"path": BETA_XML, "mode":"100644", "type":"blob",
                                      "content": (folder/BETA_XML).read_text()}]})
    commit = api("git/commits", {"message": "Linux Beta " + info["buildID"], "tree":tree["sha"], "parents":[prior["head"]]})
    for branch, expected in ((BRANCH, sha), (BETA_FEED, prior["head"])):
        require(api("git/ref/heads/" + branch)["object"]["sha"] == expected, "Ref changed during publication")
    api("git/refs/heads/" + BETA_FEED, {"sha":commit["sha"], "force":False}, "PATCH")
    import base64
    blob = api("git/blobs/" + tree["tree"][0]["sha"])
    require(api("git/ref/heads/" + BETA_FEED)["object"]["sha"] == commit["sha"] and
            base64.b64decode(blob["content"]) == (folder/BETA_XML).read_bytes(), "Feed verification")
    print(rel["html_url"], URL)


if __name__ == "__main__":
    context()
    if sys.argv[1] == "publish":
        publish(Path("verified"))
    else:
        phase = {"package":package, "verify":verify, "upgrade":upgrade}[sys.argv[1]]
        phase(json.loads((QA/"paths.json").read_text()), json.loads((OUT/DATA).read_text()))
