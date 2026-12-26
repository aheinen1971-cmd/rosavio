from pathlib import Path
import sys, shutil
import ublock
app=Path(sys.argv[1])
ublock.bundle(app)
if sys.platform=="linux":
    for name in ("linux_ai.py","install-linux-ai.py","install-radeon-wsl.py"):
        shutil.copyfile(Path(__file__).with_name(name),app/("rosavio-linux-ai.py" if name=="linux_ai.py" else name))
