"""Package an already verified x86-64 Rosavio archive. Never compile or publish."""
import argparse, configparser, hashlib, json, os, re, shutil, subprocess, tarfile, tempfile
from pathlib import Path

def package(archive, sha256, version, build, output):
    if not re.fullmatch(r'\d+(?:\.\d+)+', version) or not re.fullmatch(r'\d{14}', build):
        raise ValueError("Invalid version or BuildID")
    with archive.open('rb') as src, tempfile.TemporaryDirectory() as tmp:
        if hashlib.file_digest(src, 'sha256').hexdigest() != sha256:
            raise ValueError("Linux archive SHA256 mismatch")
        src.seek(0)
        root = Path(tmp)
        lib = root/'usr/lib'
        lib.mkdir(parents=True)
        with tarfile.open(fileobj=src, mode='r:xz') as tar:
            def safe(entry, dest):
                if entry.name.split('/')[0] != 'rosavio' or not (entry.isfile() or entry.isdir()):
                    raise ValueError(f'Unexpected package entry {entry.name}')
                return tarfile.data_filter(entry, dest)
            tar.extractall(lib, filter=safe)
        app = lib/'rosavio'
        ini = configparser.ConfigParser(interpolation=None)
        ini.read(app/'application.ini')
        if [ini['App'][k] for k in ('Name','Version','BuildID')] != ['Rosavio',version,build]:
            raise ValueError("Wrong Linux build")
        with (app/'rosavio').open('rb') as exe:
            header = exe.read(20)
        if header[:6] != b'\x7fELF\x02\x01' or header[18:] != b'\x3e\x00':
            raise ValueError("Expected amd64")
        # Some native archives ship the graphics probe without its executable bit.
        if (app/'gfxtest').exists():
            (app/'gfxtest').chmod(0o755)
        policy = app/'distribution/policies.json'
        policy.parent.mkdir(exist_ok=True)
        data = json.loads(policy.read_text()) if policy.exists() else {}
        data.setdefault('policies', {})['DisableAppUpdate'] = True
        policy.write_text(json.dumps(data))
        launcher = root/'usr/bin/rosavio'
        launcher.parent.mkdir()
        launcher.write_text('#!/bin/sh\nexec /usr/lib/rosavio/rosavio "$@"\n')
        launcher.chmod(0o755)
        desktop = root/'usr/share/applications/rosavio-deb.desktop'
        desktop.parent.mkdir(parents=True)
        desktop.write_text("""[Desktop Entry]
Type=Application
Name=Rosavio (DEB)
Exec=/usr/bin/rosavio %u
Icon=rosavio-deb
Terminal=false
Categories=Network;WebBrowser;
MimeType=text/html;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
StartupNotify=true
""")
        subprocess.run(['desktop-file-validate',desktop],check=True)
        for size in (16,32,48,64,128):
            dest = root/f'usr/share/icons/hicolor/{size}x{size}/apps'
            dest.mkdir(parents=True)
            shutil.copyfile(app/f'browser/chrome/icons/default/default{size}.png', dest/'rosavio-deb.png')
        meta = root/'DEBIAN'
        meta.mkdir()
        # Scope trust to this repository. APT removes the source on purge.
        assets = Path(__file__).resolve().parents[1]
        public = assets/'certificates/rosavio-flatpak.asc'
        fp = json.loads((assets/'flatpak-signing.json').read_text())['fingerprint']
        info = subprocess.check_output(['gpg','--batch','--with-colons','--show-keys',public],text=True)
        if info.count('pub:') != 1 or next(x.split(':')[9] for x in info.splitlines() if x.startswith('fpr:')) != fp:
            raise ValueError('Unexpected public signing identity')
        keys = root/'usr/share/keyrings'
        keys.mkdir()
        subprocess.run(['gpg','--batch','--dearmor','-o',keys/'rosavio-archive-keyring.gpg',public],check=True)
        sources = root/'etc/apt/sources.list.d'
        sources.mkdir(parents=True)
        (root/'usr/share/rosavio').mkdir()
        (root/'usr/share/rosavio/rosavio.sources').write_text("""Types: deb
URIs: https://github.com/aheinen1971-cmd/rosavio/releases/download/rosavio-deb-apt/
Suites: ./
Architectures: amd64
Signed-By: /usr/share/keyrings/rosavio-archive-keyring.gpg
""")
        (sources/'rosavio.sources').symlink_to('/usr/share/rosavio/rosavio.sources')
        release = f'{version}-{build}'
        size = sum((p.stat().st_size+1023)//1024 for p in (root/'usr').rglob('*') if p.is_file())
        (meta/'control').write_text(f"""Package: rosavio
Version: {release}
Section: web
Priority: optional
Architecture: amd64
Maintainer: Rosavio <338766446+aheinen1971-cmd@users.noreply.github.com>
Homepage: https://aheinen1971-cmd.github.io/rosavio/
Installed-Size: {size}
Depends: libc6 (>= 2.36), libstdc++6, libgcc-s1, libgtk-3-0t64 | libgtk-3-0, libasound2t64 | libasound2, libdbus-glib-1-2, libx11-xcb1, libxt6t64 | libxt6, libxcomposite1, libxdamage1, libxfixes3, libxrandr2, libxss1, libgl1, libegl1, libnss3, libpulse0, libdrm2, libgbm1, libxtst6, libxkbcommon0, ca-certificates, fonts-dejavu-core
Recommends: xdg-utils, fonts-noto-cjk
Description: Rosavio web browser with twenty interface languages
 Updates are managed by the system package manager.
""")
        for p in root.rglob('*'):
            if p.is_symlink():
                continue
            p.chmod(0o755 if p.is_dir() or p.stat().st_mode & 0o111 else 0o644)
        output.mkdir(parents=True,exist_ok=True)
        target = output/f'rosavio_{release}_amd64.deb'
        with tempfile.TemporaryDirectory(dir=output) as stage:
            pkg = Path(stage)/target.name
            subprocess.run(['dpkg-deb','--root-owner-group','-Zxz','-z1','--build',root,pkg],check=True)
            os.replace(pkg,target)
        return target

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path)
    parser.add_argument('sha256')
    parser.add_argument('version')
    parser.add_argument('build')
    parser.add_argument('output',type=Path)
    print(package(**vars(parser.parse_args())))
