"""Verify every Flatpak summary signature using the pinned export before installation."""
import subprocess
import sys
import tempfile
from pathlib import Path
from gi.repository import GLib

def verify(repository, keyring, fingerprint):
    with tempfile.TemporaryDirectory() as home:
        for name in ('summary', 'summary.idx'):
            payload = repository / name
            detached = repository / (name + '.sig')
            if name == 'summary.idx' and not payload.exists() and not detached.exists():
                continue
            if not payload.is_file() or payload.is_symlink() or detached.is_symlink():
                raise ValueError('Missing or unsafe ' + name)
            data = GLib.Bytes.new(detached.read_bytes())
            metadata = GLib.Variant.new_from_bytes(GLib.VariantType.new('a{sv}'), data, False)
            signatures = metadata.unpack().get('ostree.gpgsigs', [])
            if not signatures:
                raise ValueError('Unsigned ' + name)
            for sig in signatures:
                result = subprocess.run(['gpgv', '--homedir', home, '--status-fd', '1',
                                         '--keyring', str(keyring.resolve()), '-', str(payload)],
                                        input=bytes(sig), stdout=subprocess.PIPE, check=True)
                valid = [line.split()[2] for line in result.stdout.splitlines()
                         if line.startswith(b'[GNUPG:] VALIDSIG ')]
                if valid != [fingerprint.encode('ascii')]:
                    raise ValueError('Wrong signing identity for ' + name)
            print('Verified Flatpak ' + name, flush=True)

if __name__ == '__main__':
    verify(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3])
