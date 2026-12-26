import gzip, hashlib, json, os, runpy, subprocess, tempfile
from pathlib import Path
from unittest.mock import patch

root = Path(__file__).resolve().parents[1]
if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, RUNNER_TEMP=tmp):
        module = runpy.run_path(str(root/'scripts/publish-deb.py'))
        home = Path(tmp)/'test'
        home.mkdir(mode=0o700)
        def gpg(*args):
            return subprocess.check_output(['gpg','--homedir',str(home),'--batch',*args])
        gpg('--passphrase','','--quick-gen-key','Test <test@example.invalid>','ed25519','sign','1d')
        fp = gpg('--with-colons','--list-keys').decode().split('fpr:::::::::')[1].split(':')[0]
        key = gpg('--armor','--export-secret-keys').decode()
        Path('public.gpg').write_bytes(gpg('--export'))
        Path('flatpak-signing.json').write_text(json.dumps(dict(fingerprint=fp)))
        folder = Path('repo')
        folder.mkdir()
        index = gzip.compress(b'Package: rosavio\nVersion: 1.0-20260101000000\nFilename: ./rosavio_1.0-20260101000000_amd64.deb\nSHA256: abc\n')
        (folder/'Packages.gz').write_bytes(index)
        Path('Release').write_text(f'SHA256:\n {hashlib.sha256(index).hexdigest()} {len(index)} Packages.gz\n')
        target = folder/'InRelease'
        read = module['signed_payload']
        for failures in (0,1,3):
            target.unlink(missing_ok=True)
            calls = []
            def probe(path):
                if path.suffix == '.pending':
                    calls.append(path)
                    if len(calls)<=failures:
                        path.write_bytes(path.read_bytes().replace(b'Packages.gz',b'Packages.xx'))
                return read(path)
            with patch.dict(module['sign'].__globals__,ROOT=Path.cwd(),signed_payload=probe), patch.dict(os.environ,SIGN_KEY=key,SIGN_PASSWORD=''):
                try:
                    module['sign']()
                    assert failures<3 and read(target)==Path('Release').read_bytes()
                except module['InvalidSignature']:
                    assert failures==3 and not target.exists()
                assert len(calls)==min(3,failures+1)
        print('Valid, recovered and persistent bad signatures checked')
