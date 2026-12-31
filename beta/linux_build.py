"""MPL-2.0. Linux x86_64 only. Use the previous verified Beta for upgrade testing."""
import datetime
import beta_track as track
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import tarfile

from linux_gate import BASE, FEED, XML, URL, check, context, previous, read, require
import prepare
from PIL import Image

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT / "scripts"))
from linux_ui_copy import ui_binary

out = PROJECT / "linux-qa"
dist = PROJECT / "linux-out"


def run(*args, cwd=PROJECT):
    print("Running", *args, flush=True)
    subprocess.run(args, cwd=cwd, check=True)


def script(file, *args):
    run(sys.executable, PROJECT / "scripts" / file, *args)


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M%S")


def unpack_previous(root, prior):
    archive = root / "previous.tar.xz"
    run("curl", "--fail", "--location", "--proto", "=https", "--proto-redir", "=https",
        "--retry", "2", "--max-time", "900", "--output", archive, prior["url"])
    with archive.open("rb") as stream:
        require(archive.stat().st_size == prior["size"] and
                hashlib.file_digest(stream, "sha256").hexdigest() == prior["sha256"], "Previous archive mismatch")
    with tarfile.open(archive, "r:xz") as tf:
        tf.extractall(root / "baseline", filter="data")
    archive.unlink()
    package = root / "baseline/rosaviobeta"
    from linux_ui_copy import check_build
    check_build(package, prior["buildID"])
    require((package / "rosaviobeta").is_file() and not (package / "distribution/policies.json").exists(),
            "Invalid previous Beta")
    return package


def build():
    require(platform.system() == "Linux" and platform.machine() == "x86_64", "Wrong host")
    prior = previous()
    check()
    display = track.target()
    version = track.identity(display)[0]
    from linux_gate import _API_TOKEN
    from unittest.mock import patch
    with patch.dict(os.environ, GH_TOKEN=_API_TOKEN):
        require(track.studio_run("linux",display,prior["version"],prior["display"],prior["buildID"]), "Beta downgrade or stale reservation")
    require(tuple(map(int, version.split("."))) >= tuple(map(int, prior["version"].split("."))), "Downgrade")
    require(display == os.environ["FIREFOX_BETA"], "Firefox Beta changed since admission")
    root = Path(os.environ["RUNNER_TEMP"]) / "rosavio-beta-linux"
    root.mkdir()
    out.mkdir()
    dist.mkdir()
    os.environ.update(MOZBUILD_STATE_PATH=str(root / "state"), CARGO_BUILD_JOBS="2", MOZ_BUILD_DATE=now())
    require(os.environ["MOZ_BUILD_DATE"] > prior["buildID"], "Stale build ID")
    baseline = unpack_previous(root, prior)
    base = f"https://archive.mozilla.org/pub/firefox/releases/{display}"
    filename = f"source/firefox-{display}.source.tar.xz"
    sums = read(base + "/SHA512SUMS").decode().splitlines()
    expected, = [line.split()[0] for line in sums if line.split() and line.split()[-1].lstrip("*") == filename]
    archive = root / "source.tar.xz"
    run("curl", "--fail", "--location", "--retry", "2", "--max-time", "900",
        "--output", archive, base + "/" + filename)
    with archive.open("rb") as f:
        require(hashlib.file_digest(f, "sha512").hexdigest() == expected, "Mozilla SHA512")
    with tarfile.open(archive) as tf:
        tf.extractall(root, filter="data")
    archive.unlink()
    src = root / ("firefox-" + version)
    require((src/"browser/config/version_display.txt").read_text().strip()==display,"Wrong Beta archive")
    config = PROJECT / "rosavio.config.json"
    config.write_text(json.dumps({**json.loads(config.read_text()), "upstreamVersion": version}))
    script("build-video-finder.py")
    script("prepare-source.py", src, "--github-repo", "aheinen1971-cmd/rosavio", "--platform", "linux-x64")
    # Reuse the qualified blue artwork, UI, defaults, profile and process identity.
    prepare.STABLE = BASE + FEED + "/" + XML
    prepare.FEED = URL
    prepare.prepare(src)
    moz = src / "mozconfig"
    prepare.change(moz, "rosavio-beta", "rosavio-beta-linux", 3)
    prepare.change(src / "toolkit/mozapps/update/updater/moz.build", '"rosavio-beta"', '"rosavio-beta-linux"')
    prepare.change(src / "rosavio-build.json", '"rosavio-beta"', '"rosavio-beta-linux"')
    prepare.change(moz, "MOZ_MAKE_FLAGS=-j8", "MOZ_MAKE_FLAGS=-j2")
    prepare.change(moz, "ac_add_options --disable-maintenance-service\n", "")
    with moz.open("a") as f:
        f.write("\nac_add_options --enable-bootstrap\nac_add_options --disable-debug-symbols\n")
    run("git", "init", "--quiet", cwd=src)
    run("git", "add", "--all", cwd=src)
    run("git", "-c", "user.name=Rosavio", "-c", "user.email=build@rosavio.invalid",
        "commit", "--quiet", "-m", "Verified Firefox source with Linux Beta overlay", cwd=src)
    locales = json.loads((PROJECT/"scripts/requested-languages.json").read_text())["locales"]
    translations = [lang for lang in locales if lang != "en-US"]
    pins = json.loads((src/"browser/locales/l10n-changesets.json").read_text())
    l10n = root / "l10n"
    run("git", "clone", "--filter=blob:none", "--no-checkout", "https://github.com/mozilla-l10n/firefox-l10n", l10n)
    run("git", "sparse-checkout", "set", *translations, cwd=l10n)
    run("git", "checkout", "--detach", pins["de"]["revision"], cwd=l10n)
    script("prepare-german.py", src, l10n)
    script("prepare-multilocale.py", src, l10n)
    for lang in translations:
        prepare.localize(l10n / lang)

    def mach(*args):
        run(sys.executable, "mach", "--no-interactive", *args, cwd=src)

    sys.path.append(str(PROJECT/"scripts"))
    from build_checkpoint import checkpoint
    package = src / "obj-rose/dist/rosaviobeta"
    inputs = (src, version, expected, "rosaviobeta", "1", prior["buildID"])
    if not checkpoint("restore", *inputs):
        mach("bootstrap", "--application-choice", "browser", "--no-system-changes")
        for cmd in ("configure", "build", "package"):
            mach(cmd)
        mach("package-multi-locale", "--locales", *translations)
        checkpoint("save", *inputs)
    require(os.environ["MOZ_BUILD_DATE"] > prior["buildID"], "Stale package")
    require((package / "rosaviobeta").is_file() and not (package / "rosavio").exists(), "Package identity")
    (package/"install-radeon-wsl.py").write_bytes((PROJECT/"beta/install-radeon-wsl.py").read_bytes())
    (package/"install-linux-ai.py").write_bytes((PROJECT/"beta/install-linux-ai.py").read_bytes())
    (package/"rosavio-linux-ai.py").write_bytes((PROJECT/"beta/linux_ai.py").read_bytes())
    require(not (package / "distribution/policies.json").exists(), "Unexpected policy")
    (out/"paths.json").write_text(json.dumps(dict(source=str(src), package=str(package), baseline=str(baseline))))
    (dist/"upstream.json").write_text(json.dumps(dict(version=version, displayVersion=display, sourceSHA512=expected, previous=prior,
        buildID=os.environ["MOZ_BUILD_DATE"], commit=os.environ["GITHUB_SHA"], run=os.environ["GITHUB_RUN_ID"])))


def test():
    paths = json.loads((out/"paths.json").read_text())
    info = json.loads((dist/"upstream.json").read_text())
    pkg = Path(paths["package"])
    from ublock import bundle
    bundle(pkg)
    script("verify-video-finder-package.py", pkg)
    rose = Image.open(PROJECT/"docs/beta/rose.png").convert("RGBA")
    for size in (16, 32, 48, 64, 128):
        with Image.open(pkg / f"browser/chrome/icons/default/default{size}.png") as icon:
            require(icon.convert("RGBA").tobytes() == rose.resize((size, size), Image.Resampling.LANCZOS).tobytes(), "Blue rose")
    archive = dist/"Rosavio-Beta-Linux-x64.tar.xz"
    run("tar", "-cJf", archive, "-C", pkg.parent, pkg.name)
    unpack = out / "install"
    with tarfile.open(archive) as tf:
        tf.extractall(unpack, filter="data")
    for installed, source in [("rosavio-linux-ai.py","linux_ai.py"),("install-linux-ai.py","install-linux-ai.py"),("install-radeon-wsl.py","install-radeon-wsl.py")]:
        require((unpack/"rosaviobeta"/installed).read_bytes()==(PROJECT/"beta"/source).read_bytes(), "Linux AI file mismatch: "+installed)
    with ui_binary(unpack/"rosaviobeta/rosaviobeta", "linux-x64", out, expected=info["buildID"]) as probe:
        run("node", "scripts/linux-beta-check.cjs", probe, out/"native-check", URL)
        run("node", "beta/control/package-locales.cjs", probe, out/"five-locales")
        for name in ("extensions", "browser-pages", "workspace"):
            run("node", f"scripts/check-{name}.cjs", probe, out/name)


if __name__ == "__main__":
    context()
    {"build": build, "test": test}[sys.argv[1]]()
