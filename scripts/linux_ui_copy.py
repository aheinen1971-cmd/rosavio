"""Run Linux UI probes on a disposable installation, never on the MAR inputs."""
import configparser
import json
import os
import re
import shutil
import tempfile
from contextlib import contextmanager
from pathlib import Path


def check_build(package, expected):
    ini = configparser.ConfigParser(interpolation=None)
    ini.read(package / 'application.ini', encoding='utf-8-sig')
    actual = ini.get('App', 'BuildID', fallback=None)
    if not re.fullmatch(r'[0-9]{14}', expected) or actual != expected:
        raise ValueError(f'Unexpected Linux UI build {actual}, expected {expected}')


@contextmanager
def ui_binary(binary, platform, root, *, expected=None):
    if platform != 'linux-x64':
        yield binary
        return
    if expected is None:
        expected = os.environ['MOZ_BUILD_DATE']
    check_build(binary.parent, expected)
    with tempfile.TemporaryDirectory(prefix='ui-'+expected+'-', dir=root) as tmp:
        app = Path(tmp) / 'rosavio'
        shutil.copytree(binary.parent, app, symlinks=True)
        policy = app / 'distribution' / 'policies.json'
        if policy.parent.is_symlink() or policy.is_symlink() or (app / binary.name).resolve().parent != app.resolve():
            raise ValueError('Unsafe UI copy path')
        policy.parent.mkdir(exist_ok=True)
        data = json.loads(policy.read_bytes()) if policy.exists() else {}
        data.setdefault('policies', {})['DisableAppUpdate'] = True
        policy.write_text(json.dumps(data), encoding='utf-8')
        check_build(app, expected)
        key = 'ROSAVIO_UI_EXPECTED_BUILD'
        before = os.environ.get(key)
        os.environ[key] = expected
        try:
            yield app / binary.name
        finally:
            if before is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = before
        check_build(app, expected)
        check_build(binary.parent, expected)
