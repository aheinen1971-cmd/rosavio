"""MPL-2.0. Linux Beta only, based on scripts/sign-mar.py. No key files."""
import json
import configparser
import sys
import os
import pathlib
import re
from cryptography import x509
from cryptography.hazmat.primitives import serialization
from mardor.reader import MarReader
from mardor.writer import MarWriter

def sign_mar(source, destination, private_key, certificate, password, build, app):
    if source.resolve() == destination.resolve():
        raise ValueError('Input and output must differ')
    key = serialization.load_pem_private_key(private_key, password=password)
    if key.key_size != 4096:
        raise ValueError('SHA-384 MAR signing requires an RSA-4096 key')
    cert = x509.load_der_x509_certificate(certificate.read_bytes())
    public_bytes = lambda k: k.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    if public_bytes(key.public_key()) != public_bytes(cert.public_key()):
        raise ValueError('Signing key does not match the embedded update certificate')
    public_pem = cert.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    private_pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    with source.open('rb') as src:
        reader = MarReader(src)
        version, channel = reader.productinfo or (None, None)
        if channel != 'rosavio-beta-linux' or not version or not re.fullmatch(r'\d+(?:\.\d+){0,3}', version):
            raise ValueError('MAR channel or version does not match the requested release')
        entries = reader.mardata.index.entries
        names = [entry.name for entry in entries]
        if len(set(names)) != len(names) or any('..' in pathlib.PurePosixPath(name).parts or name.startswith(('/', '\\')) or ':' in name for name in names):
            raise ValueError('Unsafe or duplicate MAR paths')
        if 'rosavio' in names or 'rosaviobeta.exe' in names or 'distribution/policies.json' in names:
            raise ValueError('Mixed identity or policy override')
        required = {'application.ini', 'rosaviobeta', 'precomplete', 'updatev3.manifest', 'update-settings.ini'}
        ini_path = 'application.ini'
        settings = next(entry for entry in entries if entry.name == 'update-settings.ini')
        policy = configparser.ConfigParser(interpolation=None)
        policy.read_string(b''.join(reader.extract_entry(settings)).decode())
        if policy.get('Settings', 'ACCEPTED_MAR_CHANNEL_IDS') != 'rosavio-beta-linux':
            raise ValueError('Unexpected Linux Beta channel')
        if not required.issubset(names):
            raise ValueError('MAR is missing required Rosavio package entries')
        ini_entry = next(entry for entry in entries if entry.name == ini_path)
        ini = configparser.ConfigParser()
        ini.read_string(b''.join(reader.extract_entry(ini_entry)).decode())
        if (ini.get('App', 'Vendor') != 'RosavioBeta' or
                     ini.get('AppUpdate', 'URL') != 'https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-linux-beta-feed/rosavio-beta-linux-x64.xml'):
            raise ValueError('Unexpected Beta update identity')
        if build != ini.get('App', 'BuildID') or app != version or ini.get('App', 'Name') != 'RosavioBeta' or ini.get('App', 'Version') != version:
            raise ValueError('MAR application identity or version does not match')
        manifest = next(entry for entry in entries if entry.name == 'updatev3.manifest')
        if not b''.join(reader.extract_entry(manifest)).startswith(b'type "complete"'):
            raise ValueError('Only complete update MARs are supported')
        with destination.open('w+b') as dst:
            with MarWriter(dst, productversion=version, channel=channel, signing_key=private_pem, signing_algorithm='sha384') as writer:
                for entry in entries:
                    writer.add_stream(reader.extract_entry(entry, decompress=None), entry.name, compress=None, flags=entry.flags)
    with destination.open('rb') as signed:
        if not MarReader(signed).verify(public_pem):
            raise ValueError('Signed MAR did not verify')


if __name__ == "__main__":
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]/"beta"))
    from linux_gate import context
    context()
    info = json.loads(pathlib.Path("linux-out/upstream.json").read_text())
    sign_mar(pathlib.Path("linux-qa/unsigned.mar"), pathlib.Path("linux-out/rosavio-beta-linux-x64.mar"),
             os.environ.pop("ROSAVIO_UPDATE_KEY").encode(), pathlib.Path("certificates/rosavio-update.der"),
             os.environ.pop("ROSAVIO_SIGNING_PASSWORD").encode(), info["buildID"], info["version"])
