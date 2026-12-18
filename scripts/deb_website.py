"""Resolve only the DEB named in the signed APT repository."""
import gzip, hashlib, re, subprocess, tempfile
from pathlib import Path

BASE='https://github.com/aheinen1971-cmd/rosavio/releases/download/rosavio-deb-apt/'
LINK=re.compile(re.escape(BASE)+r'rosavio_(\d+(?:\.\d+)+)-(\d{14})_amd64\.deb')

def verified_link(release,read):
    if release['tag_name']!='rosavio-deb-apt' or release['draft'] or release['prerelease']:
        raise ValueError('Not a public DEB repository')
    with tempfile.TemporaryDirectory() as tmp:
        key=Path(tmp)/'key.gpg'
        sig=Path(tmp)/'InRelease'
        sig.write_bytes(read(BASE+'InRelease'))
        subprocess.run(['gpg','--batch','--dearmor','-o',key,Path(__file__).resolve().parents[1]/'certificates/rosavio-flatpak.asc'],check=True)
        signed=subprocess.check_output(['gpgv','--keyring',key,'--output','-',sig]).decode()
    raw=read(BASE+'Packages.gz')
    if not re.search(r'^ '+hashlib.sha256(raw).hexdigest()+r'\s+'+str(len(raw))+r' Packages\.gz$',signed,re.M):
        raise ValueError('Invalid DEB index')
    index=gzip.decompress(raw).decode()
    def field(name):
        item,=re.findall('^'+name+r': (.+)$',index,re.M)
        return item
    url=BASE+field('Filename').removeprefix('./')
    if not LINK.fullmatch(url) or field('Package')!='rosavio' or field('Architecture')!='amd64':
        raise ValueError('Unexpected DEB')
    asset,=[a for a in release['assets'] if a['browser_download_url']==url]
    if asset['digest']!='sha256:'+field('SHA256') or asset['size']!=int(field('Size')):
        raise ValueError('Unverified DEB asset')
    return url

def rewrite_deb(page,url):
    match=LINK.fullmatch(url)
    old,=LINK.finditer(page)
    if not match or match[2]<old[2]:
        raise ValueError('Invalid DEB target or rollback')
    return LINK.sub(url,page)
