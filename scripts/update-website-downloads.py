"""Refresh package links and version headings from publicly tested releases."""
from maintenance_http import read_url, run_gh
import time, urllib.error
import json,pathlib,re,subprocess,urllib.request

def read_public_report(url):
    # A release can be visible before the public trial uploads its proof.
    for delay in (5, 10, 20, 30, 45, 60, None):
        try:
            return json.loads(read_url(url, timeout=60))
        except urllib.error.HTTPError as error:
            if error.code != 404 or delay is None:
                raise
            print(f"Public report pending (404). Retrying in {delay}s: {url}", flush=True)
            time.sleep(delay)

LABELS=dict(zip('de en fr es nl it pt-PT pl cs da sv-SE nb-NO fi tr uk el ja ko ar he'.split(),['Aktuelle Version','Current version','Version actuelle','Versión actual','Huidige versie','Versione attuale','Versão atual','Aktualna wersja','Aktuální verze','Aktuel version','Aktuell version','Gjeldende versjon','Nykyinen versio','Güncel sürüm','Поточна версія','Τρέχουσα έκδοση','現在のバージョン','현재 버전','الإصدار الحالي','הגרסה הנוכחית']))
VERSION_BLOCK=re.compile(r'<!-- rosavio-versions -->.*?<!-- /rosavio-versions -->',re.S)
NEWS_BLOCK=re.compile(r'<section\b[^>]*\bid="rosavio-news"[^>]*>.*?</section>',re.S)

def version_of(tag):
    match=re.fullmatch(r'v(\d+(?:\.\d+)+)-rosavio(?:-(?:linux-x64|macos-arm64|macos-x64))?\.\d+',tag)
    if not match:raise ValueError('Invalid release version')
    return match[1]

def windows_version(release,proof):
    version=version_of(release['tag_name'])
    if release.get('draft') or release.get('prerelease') or not re.fullmatch(r'v[0-9.]+-rosavio\.\d+',release['tag_name']):raise ValueError('Regular Windows release required')
    if proof.get('passed') is not True or proof.get('browserPagesAfterUpdatePassed') is not True or proof.get('signatureVerificationDisabled') is not False:raise ValueError('Verified Windows update required')
    if proof['after']['version']!=version:raise ValueError('Version mismatch')
    if not any(a['name']=='Rosavio-Setup-Deutsch.exe' for a in release['assets']):raise ValueError('Windows installer missing')
    return version

def version_text(versions):
    if not versions or any(not re.fullmatch(r'\d+(?:\.\d+)+',v) for v in versions.values()):raise ValueError('Invalid displayed version')
    if set(versions)-{'Windows','Linux','Flatpak'}:raise ValueError('Unsupported active platform')
    if len(set(versions.values()))==1:
        return '<bdi>Rosavio '+next(iter(versions.values()))+'</bdi>'
    return '<br>'.join('<bdi>'+p+' · Rosavio '+v+'</bdi>' for p,v in versions.items())

def show_news_version(source,versions):
    blocks=list(NEWS_BLOCK.finditer(source))
    if len(blocks)!=1:raise ValueError('Unique news section required')
    block=blocks[0]; headings=list(re.finditer(r'<h3>.*?</h3>',block[0],re.S))
    rosavio=[h for h in headings if re.search(r'\bRosavio \d',h[0])]
    if len(rosavio)!=1:raise ValueError('Unique Rosavio news heading required')
    h=rosavio[0];content=block[0][:h.start()]+'<h3>'+version_text(versions)+'</h3>'+block[0][h.end():]
    return source[:block.start()]+content+source[block.end():]

def show_versions(source,versions):
    lang=re.search(r'<html\b[^>]*\blang="([^"]+)"',source)[1]
    label=LABELS[lang]
    text=version_text(versions)
    block='<!-- rosavio-versions --><p id="rosavio-versions" style="font-size:16px;font-weight:700;color:#7c1935;line-height:1.7">'+label+': '+text+'</p><!-- /rosavio-versions -->'
    if VERSION_BLOCK.search(source):return VERSION_BLOCK.sub(lambda _:block,source)
    if source.count('</h1>')!=1:raise ValueError('Unique page heading required')
    return source.replace('</h1>','</h1>'+block,1)

REPO='aheinen1971-cmd/rosavio'
BASE=f'https://github.com/{REPO}/releases/download/'
PATTERN=re.compile(re.escape(BASE)+r'(v[^/"\s<>]+)/(Rosavio-Linux-x64\.tar\.xz|Rosavio\.dmg)')

def verified(release,report,platform):
    if release.get('draft') or release.get('prerelease'):raise ValueError('Regular release required')
    if report.get('platform')!=platform:raise ValueError('Wrong platform')
    if not all(report.get(k) is True for k in ('passed','publicUpdateTestPassed','browserPagesAfterUpdatePassed')):raise ValueError('Public tests required')
    after=report['after']
    if after.get('signatureDisabled') is not False:raise ValueError('Signature verification required')
    if not re.fullmatch(r'\d{14}',after['buildID']):raise ValueError('Invalid BuildID')
    if platform.startswith('macos'):
        if not all(report.get(k) is True for k in ('resourceSealAfterPublicUpdateVerified','macLaunchServicesStartPassed')):raise ValueError('Mac integrity/start checks required')
        if report.get('finderDockIconExtensionSecurityChecksPending') is not False:raise ValueError('Incomplete Mac checks')
    elif report.get('desktopLaunchTestPassed') is not True:raise ValueError('Linux desktop check required')
    return after['buildID']

def rewrite(source,targets,builds):
    def replace(m):
        platform=next((p for p in targets if f'-rosavio-{p}.' in m[1]),None)
        if platform is None:raise ValueError('Unrecognized package link')
        old=builds[m[1]];new=targets[platform]
        if new['build']<old:raise ValueError('Refusing website downgrade')
        return new['url'] if new['build']>old else m[0]
    return PATTERN.sub(replace,source)

def published_edition(api,win,linux,flatpak,deb_url):
    """Require the same approved product on all four public channels."""
    import base64,datetime
    from zoneinfo import ZoneInfo
    tag=win['tag_name']
    version=version_of(tag)
    number=tag.rsplit('.',1)[1]
    recovered=tag=='v162.0.2-rosavio.51002933238'
    if recovered:
        number='51025952040'
    expected=f'v{version}-rosavio-linux-x64.{number}'
    if (linux['url']!=BASE+expected+'/Rosavio-Linux-x64.tar.xz'
            or flatpak['newNativeRelease']!=expected
            or not deb_url.endswith(f"/rosavio_{version}-{linux['build']}_amd64.deb")):
        return None
    edition=json.loads(pathlib.Path('scripts/rosavio-pages/edition.json').read_bytes())
    if edition['version']!=version:
        return None
    approval=json.loads(pathlib.Path('.github/rosavio-approved.json').read_bytes())
    if approval.get('publish') is not True or not re.fullmatch('[a-f0-9]{40}',approval['sha']):
        return None
    run=api('actions/runs/'+number)
    if run['conclusion']!='success':
        return None
    if recovered:
        if (run['path']!='.github/workflows/linux-public-51002933238.yml'
                or run['head_sha']!='aebb5d7216076bcf646caf9b0639a13e8ad1ca49'
                or run['run_attempt']!=1 or linux['build']!='20261222000550'
                or approval.get('run')!=50997841507
                or approval['sha']!='004b793d01811c7d8f0180dffa4edeb63551f351'):
            return None
        original=api('actions/runs/51002933238')
        if (original['path']!='.github/workflows/video-finder-publish.yml'
                or original['head_sha']!='2ce45b48a0792e90c69ef5a85f3f49b1af8e0137'
                or original['run_attempt']!=1):
            return None
        passed={j['name'] for j in api('actions/runs/51002933238/jobs')['jobs'] if j['conclusion']=='success'}
        if not {'approval','verify','windows'}<=passed:
            return None
    elif run['path']!='.github/workflows/video-finder-publish.yml':
        return None
    source=api('contents/.github/rosavio-approved.json?ref='+run['head_sha'])
    if json.loads(base64.b64decode(source['content']))!=approval:
        return None
    approved=api('contents/scripts/rosavio-pages/edition.json?ref='+approval['sha'])
    if json.loads(base64.b64decode(approved['content']))!=edition:
        return None
    date=datetime.datetime.fromisoformat((run['updated_at'] if recovered else win['published_at']).replace('Z','+00:00')).astimezone(ZoneInfo('Europe/Berlin')).date().isoformat()
    return date,edition['notes']


def localized_news(source,edition):
    import html
    if not edition:
        return source
    date,notes=edition[:2]
    lang=re.search(r'<html\b[^>]*\blang="([^"]+)"',source)[1]
    locale={'en':'en-US','es':'es-ES'}.get(lang,lang)
    entries=notes[locale]
    block=NEWS_BLOCK.search(source)
    article=re.search(r'<article>.*?</article>',block[0],re.S)
    if 'Rosavio ' not in article[0]:
        raise ValueError('Missing Rosavio article')
    start=block.start()+article.start()
    text=html.escape(' '.join(entries))
    updated,n=re.subn(r'<p><time datetime="[\d-]+">[\d-]+</time></p><p class="video-finder-news">.*?</p>',
        lambda _:f'<p><time datetime="{date}">{date}</time></p><p class="video-finder-news">{text}</p>',article[0],flags=re.S)
    if n!=1:
        raise ValueError('Missing news text '+lang)
    if len(edition)==3:
        updated=re.sub(r'<!-- stable-notes [a-f0-9]+ [0-9.]+ -->','',updated)
        updated=updated.replace('</article>',edition[2]+'</article>')
    return source[:start]+updated+source[start+len(article[0]):]


def main():
    from pdf_website_release import verified_pdf,rewrite_pdf_news
    pdf_release=json.loads(run_gh(['gh','api','repos/aheinen1971-cmd/pdf-digital/releases/latest']).stdout)
    pdf_version=verified_pdf(pdf_release,read_url)
    def api(route):return json.loads(run_gh(['gh','api',f'repos/{REPO}/'+route]).stdout)
    def report(tag):
        return read_public_report(BASE+tag+'/public-update-test.json')
    releases=api('releases?per_page=100');targets={};builds={}
    win=api('releases/latest')
    winproof=report(win['tag_name'])
    versions={'Windows':windows_version(win,winproof)}
    flatpak=read_public_report(BASE+'rosavio-flatpak-repository/public-update-report.json')
    if not all(flatpak.get(k) is True for k in ('passed','publicUpdateTestPassed','gpgVerificationRequired','browserPagesAfterUpdatePassed')):raise ValueError('Verified Flatpak release required')
    versions['Flatpak']=version_of(flatpak['newNativeRelease'])
    for platform,filename in [('linux-x64','Rosavio-Linux-x64.tar.xz')]:
        candidates=[r for r in releases if re.fullmatch(r'v[0-9.]+-rosavio-'+platform+r'\.\d+',r['tag_name']) and not r['draft'] and not r['prerelease']]
        if not candidates:raise ValueError('Missing regular release: '+platform)
        # Publication order can differ from build order; use verified BuildIDs.
        for release in candidates:
            tag=release['tag_name'];proof=report(tag)
            try:build=verified(release,proof,platform)
            except ValueError:continue
            url=BASE+tag+'/'+filename
            if not any(a['name']==filename and a['browser_download_url']==url for a in release['assets']):raise ValueError('Package asset missing')
            builds[tag]=build
            if platform not in targets or build>targets[platform]['build']:targets[platform]={'build':build,'url':url,'proof':proof}
        if platform not in targets:raise ValueError('No fully tested release: '+platform)
        versions[{'linux-x64':'Linux','macos-arm64':'macOS Apple Silicon','macos-x64':'macOS Intel'}[platform]]=version_of(targets[platform]['url'][len(BASE):].split('/')[0])
    pages=list(pathlib.Path('docs').glob('*.html'))
    if len(pages)!=20:raise ValueError('Exactly twenty language pages required')
    pending=[]
    from deb_website import verified_link,rewrite_deb
    deb_url=verified_link(api('releases/tags/rosavio-deb-apt'),read_url)
    edition=published_edition(api,win,targets['linux-x64'],flatpak,deb_url)
    if len(set(versions.values()))==1:
        from stable_changes import confirmed
        linux=targets['linux-x64']
        edition=confirmed(win,linux,flatpak,deb_url,versions['Windows'],winproof,linux['proof']) or edition
    from stable_changes import firefox_section
    for page in pages:
        source=page.read_text(encoding='utf-8-sig')
        if 'Rosavio.dmg' in source:raise ValueError('Retired Mac download must not be promoted')
        for m in PATTERN.finditer(source):
            if m[1] not in builds:
                release=api('releases/tags/'+m[1]);platform=next(p for p in targets if f'-rosavio-{p}.' in m[1])
                builds[m[1]]=verified(release,report(m[1]),platform)
        updated=show_versions(rewrite(source,targets,builds),versions)
        # Keep the last confirmed article under its own version during partial releases.
        if edition:
            updated=show_news_version(updated,versions)
        updated=rewrite_pdf_news(updated,pdf_version)
        updated=localized_news(rewrite_deb(updated,deb_url),edition)
        updated=firefox_section(updated,versions,pathlib.Path('scripts'))
        if source!=updated:pending.append((page,updated))
    # Validate every page before writing any; all other content remains intact.
    for page,updated in pending:page.write_text(updated,encoding='utf-8')
    print(f'Updated {len(pending)} language pages; unchanged releases require no commit.')

if __name__=='__main__':main()
