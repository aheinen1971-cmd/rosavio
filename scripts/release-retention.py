"""Remove only obsolete browser releases after verified three-platform delivery.

No package downloads, builds, tag deletion, or changes to update channels.
The current version, previous verified native version and literal dependencies stay.
"""
import argparse
import datetime
import json
import os
from pathlib import Path
import re
import urllib.request
import xml.etree.ElementTree as ET

REPO = 'aheinen1971-cmd/rosavio'
TAG = re.compile(r'^v(\d+\.\d+(?:\.\d+)?)-rosavio(-linux-x64)?\.\d+$')
ACTIVE = ('queued', 'in_progress', 'waiting', 'pending', 'requested')
PRODUCTS = ('video-finder-publish', 'rosavio-feature-tests', 'rosavio-linux-automatic',
            'rosavio-build.yml', 'rosavio-flatpak')
ROOT = Path(__file__).resolve().parents[1]


def version(value):
    parts = tuple(map(int, value.split('.')))
    return parts + (0,) * (3 - len(parts))


def browser(release):
    match = TAG.fullmatch(release['tag_name'])
    if not match or release['draft'] or release['prerelease']:
        return None
    return (match[1], 'linux' if match[2] else 'windows')


def api(path, method='GET'):
    request = urllib.request.Request('https://api.github.com/repos/' + REPO + '/' + path,
        headers={'Authorization': 'Bearer ' + os.environ['GH_TOKEN'],
                 'User-Agent': 'Rosavio-release-retention', 'Accept': 'application/vnd.github+json'}, method=method)
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response) if method == 'GET' else response.status


def public(url):
    # Never send the repository credential to public asset/CDN redirects.
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Rosavio-release-retention'}), timeout=60) as response:
        return response.read()


def pages(path, key=None):
    result = []
    for page in range(1, 1001):
        data = api(path + ('&' if '?' in path else '?') + f'per_page=100&page={page}')
        batch = data[key] if key else data
        result.extend(batch)
        if len(batch) < 100:
            return result
    raise RuntimeError('Incomplete pagination; no deletion permitted')


class ProductActive(RuntimeError): pass

def idle():
    for state in ACTIVE:
        for run in pages('actions/runs?status=' + state, 'workflow_runs'):
            if any(name in run['path'] for name in PRODUCTS):
                raise ProductActive('Product workflow still active: ' + str(run['id']))


def update_report(release):
    assets = [a for a in release['assets'] if a['name'] == 'public-update-test.json']
    if len(assets) != 1:
        raise RuntimeError('Missing unique public update proof: ' + release['tag_name'])
    report = json.loads(public(assets[0]['browser_download_url']))
    expected, platform = browser(release)
    assert report.get('passed') is True
    assert report['after']['version'] == expected
    assert re.fullmatch(r'\d{14}', report['after']['buildID'])
    if platform == 'windows':
        assert report.get('signatureVerificationDisabled') is False
    else:
        assert report['after'].get('signatureDisabled') is False
    return report


def delivery():
    windows = api('releases/latest')
    assert browser(windows) and browser(windows)[1] == 'windows'
    feed = ET.fromstring(public(f'https://github.com/{REPO}/releases/download/rosavio-linux-x64-latest/rosavio-linux-x64-update.xml')).find('update')
    assert feed is not None
    patch = feed.find('patch')
    assert patch is not None
    match = re.fullmatch(r'https://github.com/aheinen1971-cmd/rosavio/releases/download/(v\d+\.\d+(?:\.\d+)?-rosavio-linux-x64\.\d+)/[^/]+\.complete\.mar', patch.attrib['URL'])
    assert match
    linux = api('releases/tags/' + match[1])
    assert browser(linux) == (browser(windows)[0], 'linux')
    win_report, linux_report = update_report(windows), update_report(linux)
    assert linux_report['after']['buildID'] == feed.attrib['buildID']
    win_feed = ET.fromstring(public(f'https://github.com/{REPO}/releases/latest/download/rosavio-win64-update.xml')).find('update')
    assert win_feed is not None and win_feed.attrib['buildID'] == win_report['after']['buildID']
    flatpak = json.loads(public(f'https://github.com/{REPO}/releases/download/rosavio-flatpak-repository/public-update-report.json'))
    for flag in ('passed', 'publicInstallationPassed', 'publicUpdateTestPassed', 'gpgVerificationRequired',
                 'profilePreservationPassed', 'extensionFunctionAndSettingsPreserved', 'containerPageLoadedAfterUpdate',
                 'browserPagesAfterUpdatePassed', 'workspaceAfterUpdatePassed'):
        assert flatpak.get(flag) is True, flag
    assert flatpak.get('desktopIconAndExtensionTestsPending') is False and flatpak.get('languages') == 20
    assert flatpak['newNativeRelease'] == linux['tag_name']
    assert flatpak['newBuildID'] == linux_report['after']['buildID']
    return {'version': browser(windows)[0], 'windows': windows['id'], 'linux': linux['id'],
            'windowsBuild': win_report['after']['buildID'], 'linuxBuild': linux_report['after']['buildID'],
            'flatpakCommit': flatpak['newCommit']}


def dependencies(releases):
    tags = {r['tag_name'] for r in releases if browser(r)}
    found = set()
    for folder in ('scripts', '.github/workflows', 'docs', 'native', 'media'):
        for path in (ROOT / folder).rglob('*'):
            if path.is_file() and path.suffix in ('.py', '.ps1', '.yml', '.json', '.html', '.js', '.cjs', '.mjs', '.md', '.xml'):
                text = path.read_text(encoding='utf-8-sig', errors='replace')
                found.update(tag for tag in tags if tag in text)
    return found


def choose(releases, current, previous, protected):
    assert version(previous) < version(current)
    return [r for r in releases if browser(r) and version(browser(r)[0]) < version(previous)
            and r['tag_name'] not in protected]


def plan():
    idle()
    state = delivery()
    releases = pages('releases')
    groups = {}
    for release in releases:
        item = browser(release)
        if item and version(item[0]) < version(state['version']):
            groups.setdefault(item[0], {}).setdefault(item[1], []).append(release)
    # Keep the immediately preceding version only when both native public proofs
    # exist and pass. An incomplete/ambiguous predecessor blocks deletion.
    if not groups:
        return {'delivery': state, 'previousVersion': None, 'targets': [], 'reason': 'No older version'}
    previous = max(groups, key=version)
    assert set(groups[previous]) == {'windows', 'linux'}, 'Incomplete predecessor; retain everything'
    for platform in ('windows', 'linux'):
        newest = max(groups[previous][platform], key=lambda r: r['id'])
        update_report(newest)
    targets = choose(releases, state['version'], previous, dependencies(releases))
    assert len(targets) <= 100, 'Unexpected deletion scope; manual review required'
    return {'delivery': state, 'previousVersion': previous, 'targets': targets,
            'policy': 'Keep current and previous verified version, drafts, prereleases, technical channels, dependencies and all Git tags',
            'createdAtUTC': datetime.datetime.now(datetime.timezone.utc).isoformat()}


def identity(release):
    return (release['id'], release['tag_name'], release['draft'], release['prerelease'],
            sorted((a['id'], a['name'], a['size']) for a in release['assets']))


def apply(saved, path):
    fresh = plan()
    assert fresh['delivery'] == saved['delivery'] and fresh['previousVersion'] == saved['previousVersion'], 'Delivery changed'
    assert [identity(r) for r in fresh['targets']] == [identity(r) for r in saved['targets']], 'Release inventory changed'
    result = {'removed': [], 'tagsDeleted': False, 'delivery': fresh['delivery'], 'previousVersion': fresh['previousVersion']}
    for release in fresh['targets']:
        idle()
        assert delivery() == fresh['delivery'], 'Publication changed during cleanup'
        actual = api('releases/' + str(release['id']))
        assert identity(actual) == identity(release)
        # Record the freshest download counters before any irreversible mutation.
        Path(path).with_name('deleting-release.json').write_text(json.dumps(actual, indent=2))
        assert api('releases/' + str(release['id']), method='DELETE') == 204
        result['removed'].append(actual)
        Path(path).write_text(json.dumps(result, indent=2))
    remaining = pages('releases')
    assert not {r['id'] for r in result['removed']}.intersection(r['id'] for r in remaining)
    assert delivery() == fresh['delivery']
    result['passed'] = True
    Path(path).write_text(json.dumps(result, indent=2))
    print(f"Removed {len(result['removed'])} obsolete browser releases; current {fresh['delivery']['version']} and previous {fresh['previousVersion']} retained")


def ready():
    # The last platform to finish triggers a fresh check, without occupying a runner.
    try:
        idle()
    except ProductActive as exc:
        print('Deferred until product completion:', exc)
        return False
    win = browser(api('releases/latest'))
    flat = json.loads(public(f'https://github.com/{REPO}/releases/download/rosavio-flatpak-repository/public-update-report.json'))
    native = TAG.fullmatch(flat['newNativeRelease'])
    if not win or win[1] != 'windows' or not native or not native[2] or flat.get('passed') is not True:
        raise RuntimeError('Invalid delivery metadata')
    if win[0] != native[1]:
        print('Deferred until Windows and Flatpak versions agree')
        return False
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['ready', 'plan', 'apply'])
    args = parser.parse_args()
    if os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('GITHUB_REPOSITORY') != REPO:
        raise SystemExit('Authorized GitHub runner required')
    if args.mode == 'ready':
        flag = ready()
        with open(os.environ['GITHUB_OUTPUT'], 'a') as output:
            print('ready=' + str(flag).lower(), file=output)
    elif args.mode == 'plan':
        value = plan()
        Path('release-retention-plan.json').write_text(json.dumps(value, indent=2))
        print(json.dumps({'current': value['delivery']['version'], 'previous': value['previousVersion'], 'removalCount': len(value['targets']), 'tags': [r['tag_name'] for r in value['targets']]}))
    else:
        apply(json.loads(Path('release-retention-plan.json').read_text()), 'release-retention-result.json')


if __name__ == '__main__':
    main()
