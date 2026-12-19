"""Read-only GitHub source check. Consumes an existing Linux archive, never starts a build."""
import argparse, hashlib, json, os, re, runpy, urllib.request
from pathlib import Path

RELEASE_API = 'https://api.github.com/repos/aheinen1971-cmd/rosavio/releases/tags/'

def read(url, limit):
    request = urllib.request.Request(url)
    if url.startswith(RELEASE_API) and os.environ.get('GH_TOKEN'):
        # Never pass the runner credential to redirects or public asset hosts.
        request.add_unredirected_header('Authorization', 'Bearer ' + os.environ['GH_TOKEN'])
    with urllib.request.urlopen(request,timeout=60) as response:
        raw = response.read(limit+1)
        if len(raw)>limit or not response.url.startswith('https://'):
            raise ValueError('Invalid release metadata')
        return raw

def source(tag):
    match = re.fullmatch(r'v(\d+(?:\.\d+)+)-rosavio-linux-x64\.\d+',tag)
    if not match:
        raise ValueError('Expected immutable Linux run tag')
    release = json.loads(read(RELEASE_API+tag,2000000))
    if release['tag_name'] != tag or release['draft'] or release['prerelease']:
        raise ValueError('Unpublished release')
    def asset(name):
        item, = [a for a in release['assets'] if a['name']==name]
        if (item['state']!='uploaded' or not re.fullmatch('sha256:[a-f0-9]{64}',item['digest'])
            or item['browser_download_url']!='https://github.com/aheinen1971-cmd/rosavio/releases/download/'+tag+'/'+name):
            raise ValueError('Unexpected asset')
        return item
    def report(name):
        item = asset(name)
        raw = read(item['browser_download_url'],4000000)
        if hashlib.sha256(raw).hexdigest()!=item['digest'][7:]:
            raise ValueError('Report digest mismatch')
        result = json.loads(raw)
        if result['passed'] is not True:
            raise ValueError('Failed public verification')
        return result
    verified = report('public-update-test.json')
    report('public-video-finder-test.json')
    after = verified['after']
    if (verified['platform']!='linux-x64' or after['name']!='Rosavio'
        or after['version']!=match[1] or after['signatureDisabled'] is not False
        or not all(verified[k] is True for k in ('publicUpdateTestPassed','desktopLaunchTestPassed',
            'workspaceAfterUpdatePassed','browserPagesAfterUpdatePassed'))):
        raise ValueError('Incomplete Linux release verification')
    archive = asset('Rosavio-Linux-x64.tar.xz')
    return archive['digest'][7:],match[1],after['buildID']

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tag')
    parser.add_argument('archive',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--check-only',action='store_true')
    args=parser.parse_args()
    digest,version,build=source(args.tag)
    if args.check_only:
        with args.archive.open('rb') as f:
            if hashlib.file_digest(f,'sha256').hexdigest()!=digest:
                raise ValueError('Wrong archive')
        print('Verified',version,build,digest)
    else:
        package=runpy.run_path(str(Path(__file__).with_name('package-deb.py')))['package']
        print(package(args.archive,digest,version,build,args.output))
