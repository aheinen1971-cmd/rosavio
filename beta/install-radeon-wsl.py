# SPDX-License-Identifier: MPL-2.0
"""Optional per-user RX 7900 XTX runtime for the Linux Beta under WSL2."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

HIP = "40e282e438504ca11abf78bc1b86b77cd54e40dcabf4a64f706d47633ec114f9"
DXG = "28ded1254811192ebace1f76c0227580184af7b27ab2475fb9728295a702d541"

COMPAT = {
    "hsa-rocr": "6af02a99d15efbf21ba0e20a333aac32e2d712aa4b325dd0617842f4cde64ab4",
    "rocprofiler-register": "3b13874e567fa40b6eaf9f8d572d5c9a4ac780eb37496b31565755463a378295",
    "hip-runtime-amd": "70961d0f79708148a54f23bdde2ebab5c389d5ab4373170d8df94f3e54d87a0b",
}

def verified_copy(source, target, digest):
    shutil.copyfile(source, target)
    with target.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError(f"{target.name}: SHA-256")

def install(root, hip, dxg):
    dest = root/"radeon-wsl"
    if root.is_symlink() or root.stat().st_uid != os.getuid() or root.stat().st_mode & 0o077:
        raise PermissionError(root)
    if dest.exists() or dest.is_symlink():
        raise FileExistsError(dest)
    with tempfile.TemporaryDirectory(dir=root) as temp:
        stage = Path(temp)
        verified_copy(hip, stage/"runtime.zip", HIP)
        verified_copy(dxg, stage/"dxg.deb", DXG)
        # Extract files only. Do not execute package scripts or install a system driver.
        subprocess.run(["/usr/bin/dpkg-deb", "-x", stage/"dxg.deb", stage/"dxg"], check=True)
        for name, digest in COMPAT.items():
            package = name+".deb"
            verified_copy(Path(dxg).parent/package, stage/package, digest)
            subprocess.run(["/usr/bin/dpkg-deb","-x",stage/package,stage/"compat"],check=True)
            (stage/package).unlink()
        with zipfile.ZipFile(stage/"runtime.zip") as archive:
            archive.extractall(stage/"bin")
        server = stage/"bin/llama-server"
        server.chmod(0o700)
        if not (stage/"dxg/opt/rocm/lib/librocdxg.so").is_file():
            raise ValueError("Missing ROCDXG")
        (stage/"runtime.zip").unlink()
        (stage/"dxg.deb").unlink()
        stage.rename(dest)

if __name__=="__main__":
    os.umask(0o077)
    if len(sys.argv)!=3:
        sys.exit("python3 -I install-radeon-wsl.py llama-b1417-ubuntu-rocm-gfx110X-x64.zip rocdxg-roct_1.2.2_amd64.deb")
    install(Path.home()/".local/share/rosavio-beta/ai", *sys.argv[1:])
