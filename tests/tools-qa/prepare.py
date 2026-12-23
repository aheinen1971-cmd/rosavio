"""MPL-2.0. Test only pinned, public Beta binaries in disposable hosted runners."""
import configparser
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
CONTROL = ROOT / "beta/control"
BASE = "https://github.com/aheinen1971-cmd/rosavio/releases/download/rosavio-beta-"
WIN = ("win64", "20261223003654", "Rosavio-Beta-Setup.exe",
       "46f4e540f8dacefb0a344b9b06db51d5098d21fe40256d83f22bc824d8c5b96c")
LINUX = ("linux-x64", "20261223012422", "Rosavio-Beta-Linux-x64.tar.xz",
         "ee366405334da9c58c99175d30cf6b410b0e03e3fb14377189ef2b19e8cff782")


def require(ok, label):
    if not ok:
        raise RuntimeError(label)


def stage(dest):
    # The Linux baseline still has the old action engine. Use the same candidate
    # module graph on both runners. Only the test resource prefix changes.
    dest.mkdir()
    for name in ("RosavioTools.sys.mjs", "RosavioControl.sys.mjs", "RosavioWatchChild.sys.mjs",
                 "RosavioWatchParent.sys.mjs", "rosavio-tools.css"):
        shutil.copyfile(CONTROL / name, dest / name)
    for name in ("RosavioActionEngine.sys.mjs", "RosavioActionsParent.sys.mjs"):
        text = (ROOT / "scripts/rosavio-pages" / name).read_text(encoding="utf-8")
        if "Engine" in name:
            marker = "export const Control = null;"
            require(text.count(marker) == 1, "Unknown engine")
            text = text.replace(marker, 'import { Control } from "resource:///actors/RosavioControl.sys.mjs";\nexport { Control };')
        require("resource:///actors/" in text, "Unexpected import path")
        (dest / name).write_text(text.replace("resource:///actors/", "resource://rosavioqa/"), encoding="utf-8")


def main():
    env = os.environ
    require(env.get("GITHUB_REPOSITORY") == "aheinen1971-cmd/rosavio"
            and env.get("GITHUB_REF") == "refs/heads/qa/rosavio-six-native"
            and env.get("RUNNER_ENVIRONMENT") == "github-hosted"
            and env.get("RUNNER_ARCH") == "X64" and env.get("GITHUB_EVENT_NAME") == "push",
            "Only isolated hosted QA")
    win = env["RUNNER_OS"] == "Windows"
    require(win or env["RUNNER_OS"] == "Linux", "Unsupported system")
    platform, build, name, digest = WIN if win else LINUX
    root = Path(tempfile.mkdtemp(prefix="six-tools-", dir=env["RUNNER_TEMP"]))
    package = root / name
    subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--proto", "=https",
                    "--proto-redir", "=https", "--max-time", "150", "--retry", "2",
                    "-o", str(package), BASE + platform + "-" + build + "/" + name], check=True)
    with package.open("rb") as stream:
        require(hashlib.file_digest(stream, "sha256").hexdigest() == digest, "Wrong Beta digest")
    if win:
        app = Path(env["LOCALAPPDATA"]) / "Programs/Rosavio Beta"
        require(not app.exists(), "Directory already occupied")
        subprocess.run([str(package), "/S"], check=True, timeout=160)
        exe = app / "rosaviobeta.exe"
    else:
        subprocess.run(["tar", "-xJf", str(package), "-C", str(root)], check=True)
        app = root / "rosaviobeta"
        exe = app / "rosaviobeta"
    ini = configparser.ConfigParser(interpolation=None)
    ini.read(app / "application.ini", encoding="utf-8-sig")
    require(ini.get("App", "Name") == "RosavioBeta" and ini.get("App", "BuildID") == build and
            exe.is_file() and not exe.is_symlink() and not app.is_symlink(), "Unexpected Beta")
    policy = app / "distribution/policies.json"
    require(not policy.parent.is_symlink() and not policy.is_symlink(), "Unexpected policy link")
    policy.parent.mkdir(exist_ok=True)
    settings = json.loads(policy.read_bytes()) if policy.exists() else {}
    settings.setdefault("policies", {})["DisableAppUpdate"] = True
    policy.write_text(json.dumps(settings), encoding="utf-8")
    stage(app / "rosavio-six-qa")
    print("Verified SHA-256 and application identity", platform, build)
    with open(env["GITHUB_ENV"], "a", encoding="utf-8") as output:
        print("ROSAVIO_QA_EXE=" + str(exe), file=output)
        print("ROSAVIO_UI_EXPECTED_BUILD=" + build, file=output)


if __name__ == "__main__":
    main()
