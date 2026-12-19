"""Extend only the About window. Keep Mozilla's updater and markup intact."""
from pathlib import Path
import sys
import json

here = Path(__file__).parent
browser = Path(sys.argv[1]) / "browser"
strings = json.loads((here / "about-strings.json").read_text(encoding="utf8"))
languages = json.loads((here / "requested-languages.json").read_text())["locales"]
if set(strings) != {lang.split("-")[0] for lang in languages}:
    raise ValueError("Missing About translations")

for ext in ("js", "css"):
    name = "aboutDialog." + ext
    path = browser / "base/content" / name
    if not path.exists():
        path, = [p for p in browser.rglob(name) if "branding" not in p.parts]
    original = path.read_text(encoding="utf8").split("/* Rosavio About */")[0]
    extra = (here / ("rosavio-about." + ext)).read_text(encoding="utf8")
    extra = extra.replace("/*ABOUT_STRINGS*/{}", json.dumps(strings))
    path.write_text(original.rstrip() + "\n\n/* Rosavio About */\n" + extra,
                    encoding="utf8", newline="\n")
