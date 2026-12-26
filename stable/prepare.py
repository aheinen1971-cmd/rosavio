from pathlib import Path
import sys
from control.install import install
ROOT=Path(__file__).resolve().parents[1]
def change(file, old, new, count=1):
    text = file.read_text(encoding="utf-8")
    if text.count(old) != count:
        raise ValueError(f"Unexpected {old!r} in {file}")
    file.write_text(text.replace(old, new), encoding="utf-8", newline="\n")



if __name__=="__main__":
    browser=Path(sys.argv[1])/"browser"
    install(browser,change)
    content=browser/"base/content"
    for target, overlay in (
        ("rosavio-workspace.js", "home-search.js"),
        ("rosavio-workspace.css", "blue-home.css"),
        ("rosavio-preferences.css", "blue-preferences.css"),
    ):
        with (content / target).open("ab") as dest:
            dest.write((ROOT / "stable/control" / overlay).read_bytes())
