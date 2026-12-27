"""Generate an explicit NSIS removal list and check the package before testing."""
import configparser
import json
from pathlib import Path
import subprocess
import sys
from prepare import FEED

root = Path("D:/rv")
state = json.loads((root / "build-state.json").read_text(encoding="utf-8-sig"))
source = Path(state["source"])
app = source / "obj-rose/dist/rosaviobeta"
config = configparser.ConfigParser(interpolation=None)
config.read([app / "application.ini", app / "update-settings.ini"], encoding="utf-8-sig")
for section, key, expected in [
    ("App", "Name", "RosavioBeta"), ("App", "Vendor", "RosavioBeta"),
    ("App", "BuildID", state["buildID"]), ("App", "Version", state["version"]),
    ("App", "RemotingName", "rosaviobeta"), ("AppUpdate", "URL", FEED),
    ("Settings", "ACCEPTED_MAR_CHANNEL_IDS", "rosavio-beta"),
]:
    if config.get(section, key) != expected:
        raise ValueError(f"Incorrect {section}/{key}")
if (app / "rosavio.exe").exists() or not (app / "rosaviobeta.exe").is_file():
    raise ValueError("Invalid Beta executable layout")
subprocess.run([sys.executable, str(Path(__file__).resolve().parents[1] / "scripts/check-windows-rose.py"),
                str(app / "rosaviobeta.exe"), str(source / "browser/branding/rosavio/firefox.ico")], check=True)
from ublock import bundle
bundle(app)
out = root / "beta-out"
out.mkdir()
with (root / "beta-files.nsh").open("w", encoding="utf-8-sig") as file:
    for item in sorted(app.rglob("*"), reverse=True):
        rel = str(item.relative_to(app))
        if any(c in rel for c in '$"\n\r') or item.is_symlink():
            raise ValueError(rel)
        cmd = "RMDir" if item.is_dir() else "Delete"
        print(f'{cmd} "$INSTDIR\\{rel}"', file=file)
subprocess.run([sys.argv[1], "/V2", f"/DPACKAGE={app}",
                f"/DROSE={source / 'browser/branding/rosavio/rosavio-beta.ico'}",
                str(Path(__file__).with_name("setup.nsi").resolve())], check=True)
