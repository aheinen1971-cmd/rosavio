"""Use the project's Windows MAR writer with the Beta channel guard."""
from pathlib import Path
import runpy
import sys

writer = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts/write-large-mar.py"))
writer["write"](*sys.argv[1:], beta=True)
