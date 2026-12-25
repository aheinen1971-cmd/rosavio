# SPDX-License-Identifier: MPL-2.0
"""Install from two local files only. Python 3.12+, Linux x86_64."""
import os, sys, shutil, tarfile, tempfile
from pathlib import Path
import runpy

RUNTIME_SHA = '6ba5cdcfdaba4168a839c376a87619314eaa0fa2722d8e2653572556d8387c1c'

def install(model, archive):
    ai=runpy.run_path(str(Path(__file__).with_name('rosavio-linux-ai.py')))
    root=ai['ROOT']
    os.umask(0o077)
    root.parent.mkdir(parents=True,exist_ok=True)
    if root.exists():
        raise FileExistsError(root)
    with tempfile.TemporaryDirectory(dir=root.parent) as tmp:
        folder=Path(tmp)
        local=folder/ai['MODEL'].name
        shutil.copyfile(model,local)
        if ai['digest'](local)!=ai['HASH']:
            raise ValueError('Qwen3.8-27B-UD-Q4_K_M.gguf SHA-256')
        packed=folder/'runtime.tgz'
        shutil.copyfile(archive,packed)
        if ai['digest'](packed)!=RUNTIME_SHA:
            raise ValueError('llama-b13710-bin-ubuntu-x64.tar.gz SHA-256')
        with tarfile.open(packed,'r:gz') as tf:
            tf.extractall(folder,filter='data')
        packed.unlink()
        (folder/'llama-b13710').rename(folder/'runtime')
        if not os.access(folder/'runtime/llama-server',os.X_OK):
            raise ValueError('llama-server')
        folder.rename(root)

if __name__=='__main__':
    if len(sys.argv)!=3:
        sys.exit('python3 -I install-linux-ai.py Qwen3.8-27B-UD-Q4_K_M.gguf llama-b13710-bin-ubuntu-x64.tar.gz')
    install(*sys.argv[1:])
