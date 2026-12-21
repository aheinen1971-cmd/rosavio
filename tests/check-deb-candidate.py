"""Repackage the already tested Linux candidate. No signing, publishing or system changes."""
import hashlib
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def run(*args):
    subprocess.run(args, check=True)


native = json.loads(Path('unix-results/linux-x64/build.json').read_text())
flatpak = json.loads(Path('flatpak-results/report.json').read_text())
check(native['signedLocalUpdateTestPassed'] and native['nativeStartAndTwentyLanguagesPassed']
      and not native['published'] and flatpak['passed'] and flatpak['candidateOnly']
      and flatpak['signedLocalFlatpakUpdatePassed'] and flatpak['newBuildID'] == native['buildID'],
      'Expected matching, isolated Linux and Flatpak tests')
archive = Path('flatpak-results/native-candidate.tar.xz')
out = Path('deb-results')
out.mkdir(exist_ok=True)
package = runpy.run_path('scripts/package-deb.py')['package']
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    deb = package(archive, flatpak['sourcesSHA256'][1], native['version'], native['buildID'], root)
    tree = root/'inspect'
    run('dpkg-deb', '-R', deb, tree)
    check([f.name for f in (tree/'DEBIAN').iterdir()] == ['control'], 'Unexpected maintainer scripts')
    check(os.readlink(tree/'etc/apt/sources.list.d/rosavio.sources') == '/usr/share/rosavio/rosavio.sources',
          'Unexpected APT source')
    run('desktop-file-validate', tree/'usr/share/applications/rosavio-deb.desktop')
    run('apt-get', '-s', '--no-install-recommends', 'install', deb.resolve())
    app = tree/'usr/lib/rosavio'
    run('python', 'tests/check_video_finder_bundle.py', app/'video-finder')
    run('node','scripts/check-locales.cjs',app/'rosavio',root/'locales','--rosavio-pages','--workspace')
    languages = json.loads((root/'locales/report.json').read_text())
    check(languages['passed'] and len(languages['languages']) == 20, 'Missing DEB languages')
    with deb.open('rb') as stream:
        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
    report = dict(passed=True, candidateOnly=True, buildID=native['buildID'], version=native['version'],
                  linuxSHA256=flatpak['sourcesSHA256'][1], debSHA256=digest, aptSimulation=True,
                  embeddedAAC=True, languages=languages['languages'])
    (out/'report.json').write_text(json.dumps(report,indent=2))
