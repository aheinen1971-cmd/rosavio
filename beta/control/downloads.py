# SPDX-License-Identifier: MPL-2.0
import json
from pathlib import Path

HERE = Path(__file__).parent

def code():
    rows = [r.split("|") for r in (HERE/"five.txt").read_text("utf8").splitlines()]
    names = {r[0]:r[7:9] for r in rows}
    if len(names)!=20 or any(not s.replace("’","").isalpha() for pair in names.values() for s in pair):
        raise ValueError("Invalid folder labels")
    return (HERE/"sort-download.js").read_text("utf8").replace("null /*FOLDER_NAMES*/", json.dumps(names))

def install(source, change):
    toolkit = source/"toolkit"
    for filename, marker, hook in [
        ("HelperAppDlg.sys.mjs", "let defaultFolder = new FileUtils.File(preferredDir);",
         "defaultFolder = rosavioTypeFolder(defaultFolder, aDefaultFileName);"),
        ("contentAreaUtils.js", "dir.append(aFpP.fileInfo.fileName);",
         "dir = rosavioTypeFolder(dir, aFpP.fileInfo.fileName);"),
    ]:
        candidates = [p for p in toolkit.rglob(filename) if marker in p.read_text("utf8")]
        if len(candidates)!=1:
            raise ValueError("Check automatic save path in "+filename)
        replacement = marker+"\n          "+hook if filename.startswith("Helper") else hook+"\n      "+marker
        change(candidates[0], marker, code()+"\n"+replacement)
