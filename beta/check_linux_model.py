# SPDX-License-Identifier: MPL-2.0
"""Manual Linux integration test. No network, no browser profile, no real documents."""
import concurrent.futures
import tempfile
import time
import subprocess
from pathlib import Path
import linux_ai as ai

EXPECTED = dict(zip(ai.LANG, "blau blue bleu azul blauw blu azul niebieski modrá blå blå blå sininen mavi синій μπλε 青 파란색 أزرق כחול".split()))

def check(lang):
    data = ai.payload(dict(lang=lang,text="Rose: blue. Iris: red.",task="ask",
                           question="What colour is the rose? One word."))
    data["max_tokens"] = 12
    value = ai.rpc(data)["choices"][0]["message"]["content"].strip().strip("。.!").casefold()
    return lang,value,value == EXPECTED[lang]

def main():
    if ai.digest(ai.MODEL) != ai.HASH:
        raise ValueError("Unexpected model")
    device = ai.accelerator()
    print("Device",device or "CPU",flush=True)
    with tempfile.TemporaryDirectory() as folder:
        ai.SOCK = Path(folder)/"test.sock"
        args = ai.arguments(device,slots=len(ai.LANG))+["-kvu"]
        with subprocess.Popen(args,env=ai.runtime_env(device),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL) as proc:
            try:
                for _ in range(150):
                    if proc.poll() is not None:
                        raise RuntimeError("Runtime stopped")
                    try:
                        if ai.rpc().get("status")=="ok":break
                    except OSError:
                        pass
                    time.sleep(1)
                else:raise TimeoutError("Model load")
                with concurrent.futures.ThreadPoolExecutor(len(ai.LANG)) as pool:
                    results=list(pool.map(check,ai.LANG))
                for row in results:print(*row)
                if len(results)!=20 or not all(row[2] for row in results):
                    raise RuntimeError("Language check failed")
            finally:
                proc.terminate()
                try:proc.wait(8)
                except subprocess.TimeoutExpired:proc.kill()

if __name__=="__main__":
    main()
