"""MPL-2.0. Bundle the original signed Mozilla package and matching GPL sources."""
from pathlib import Path
import http.client, re
import hashlib, io, json, os, sys, urllib.request, zipfile

ID = "uBlock0@raymondhill.net"
VERSION = "1.78.2"
XPI = ("https://addons.mozilla.org/firefox/downloads/file/5456990/ublock_origin-1.78.2.xpi",
       "8e2ab7a53250b3543318fe5bf98c5017333296b5d24d6070add67142818d10fe")
SOURCE = ("https://codeload.github.com/gorhill/uBlock/zip/refs/tags/1.78.2",
          "8a2dd12c91a57c2fee4e191b976a57d1de75d61f787aba14950e14637155c9b8")


AMO = "https://addons.mozilla.org/api/v5/addons/addon/ublock-origin/"


def catalog_status(data):
    version = data["current_version"]
    file = version["file"]
    latest = version["version"]
    if (data["guid"] != ID or data["status"] != "public" or
            file["status"] != "public" or not version["reviewed"] or
            not re.fullmatch(r"[0-9]{1,6}(?:\.[0-9]{1,6}){1,3}", latest) or
            not re.fullmatch(r"sha256:[a-f0-9]{64}", file["hash"]) or
            not file["url"].startswith("https://addons.mozilla.org/firefox/downloads/file/")):
        raise ValueError("Invalid public AMO release")
    def parts(v):
        return tuple(map(int, v.split("."))) + (0,) * (3 - v.count("."))
    if parts(latest) > parts(VERSION):
        return "warning", f"Mozilla reviewed {latest}. Test XPI and matching GPL sources before changing the pin."
    if latest != VERSION or file["hash"] != "sha256:" + XPI[1]:
        raise ValueError("AMO version or digest differs from approved package")
    return "notice", "Mozilla version and SHA-256 match."


def check_catalog():
    # Advisory only. Never let a remote response replace approved build inputs.
    for attempt in range(2):
        try:
            with urllib.request.urlopen(AMO, timeout=12) as response:
                if response.url != AMO:
                    raise ValueError("Unexpected catalog redirect")
                level, message = catalog_status(json.loads(response.read(2_000_000)))
            break
        except (OSError, ValueError, KeyError, TypeError, AttributeError, http.client.HTTPException):
            level, message = "warning", "Could not confirm Mozilla version or digest. Review required."
    line = f"uBlock Origin {VERSION}: {message}"
    print(f"::{level}::{line}", flush=True)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        try:
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
                print(f"\n**{level}** {line}\n", file=summary)
        except OSError:
            print("::warning::Cannot write uBlock summary")


def read(spec):
    with urllib.request.urlopen(spec[0], timeout=90) as response:
        if not response.url.startswith("https://"):
            raise ValueError("HTTPS required")
        data = response.read(16000000)
    if hashlib.sha256(data).hexdigest() != spec[1]:
        raise ValueError("Wrong uBlock Origin digest")
    return data


def bundle(app):
    if app.name != "rosaviobeta" or not (app/"application.ini").is_file():
        raise ValueError("Expected Beta package")
    check_catalog()
    xpi, source = read(XPI), read(SOURCE)
    with zipfile.ZipFile(io.BytesIO(xpi)) as z:
        manifest = json.loads(z.read("manifest.json"))
        if (manifest["browser_specific_settings"]["gecko"]["id"] != ID or
                manifest["version"] != VERSION or "META-INF/mozilla.rsa" not in z.namelist()):
            raise ValueError("Unexpected extension")
        license_text = z.read("LICENSE.txt")
    with zipfile.ZipFile(io.BytesIO(source)) as z:
        if z.read("uBlock-"+VERSION+"/LICENSE.txt") != license_text:
            raise ValueError("License mismatch")
    root = app/"distribution"
    target = root/"extensions"/(ID+".xpi")
    notice = root/"ublock-origin"
    target.parent.mkdir(parents=True,exist_ok=True)
    notice.mkdir(exist_ok=True)
    target.write_bytes(xpi)
    (notice/"LICENSE.txt").write_bytes(license_text)
    (notice/"source.zip").write_bytes(source)
    (notice/"NOTICE.txt").write_text(
        "uBlock Origin "+VERSION+" by Raymond Hill and contributors. GPL-3.0-only.\n"
        "Unmodified Mozilla-signed add-on. Copyright and third-party notices retained in XPI.\n"
        "Source with build scripts: source.zip (tools/make-firefox.sh).\n"
        "https://github.com/gorhill/uBlock/tree/1.78.2\n"+XPI[0]+"\n",encoding="utf-8")
    print("Bundled uBlock Origin",VERSION,"with GPL sources")


if __name__ == "__main__":
    bundle(Path(sys.argv[1]))
