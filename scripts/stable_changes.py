from pathlib import Path
import json,re,hashlib

def load(folder=None):
    root=Path(folder or Path(__file__).parent)
    rows=json.loads((root/'stable-changes.json').read_bytes())
    locales=json.loads((root/'rosavio-pages/rosavio-workspace-locales.json').read_bytes())
    if len(rows)!=20 or set(rows)!=set(locales):
        raise ValueError('Stable release notes require exactly 20 languages')
    for items in rows.values():
        if not isinstance(items,list) or not items or len(items)!=len(rows['de']):
            raise ValueError('Incomplete change list')
        for pair in items:
            if not isinstance(pair,list) or len(pair)!=2 or not all(isinstance(t,str) and t.strip() for t in pair):
                raise ValueError('Expected heading and explanation for each change')
    digest=hashlib.sha256(json.dumps(rows,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    return digest,rows

def packaged(folder,version):
    digest,rows=load(folder)
    source=(folder.parent/'docs/index.html').read_text(encoding='utf8')
    match=re.search(r'<!-- stable-notes '+digest+r' ([0-9.]+) -->',source)
    if match and match[1]!=version:
        return {}
    return dict(changeId=digest,notes={k:[i[1] for i in v] for k,v in rows.items()},
                headings={k:[i[0] for i in v] for k,v in rows.items()})

def confirmed(win,linux,flatpak,deb_url,version,windows_proof,linux_proof):
    from datetime import datetime
    from zoneinfo import ZoneInfo
    digest,rows=load()
    if not all(p.get('passed') is True and p.get('changeId')==digest and
               p.get('after',{}).get('version')==version for p in (windows_proof,linux_proof)):
        return None
    if (flatpak.get('newBuildID')!=linux['build'] or
        flatpak.get('newNativeRelease')!=linux['url'].split('/')[-2] or
        not deb_url.endswith(f"/rosavio_{version}-{linux['build']}_amd64.deb")):
        return None
    date=datetime.fromisoformat(win['published_at'].replace('Z','+00:00')).astimezone(ZoneInfo('Europe/Berlin')).date().isoformat()
    return date,{k:[a+' – '+b for a,b in v] for k,v in rows.items()},f'<!-- stable-notes {digest} {version} -->'

def upstream(folder,version):
    data=json.loads((folder/'firefox-changes.json').read_bytes()).get(version,{})
    if data and (set(data)!=set(load(folder)[1]) or not all(isinstance(t,str) and t.strip() for t in data.values())):
        raise ValueError('Incomplete Firefox notes')
    return data

def firefox_section(source,versions,folder):
    import html
    locale=re.search(r'<html\b[^>]*\blang="([^"]+)"',source)[1]
    locale={'en':'en-US','es':'es-ES'}.get(locale,locale)
    source=re.sub(r'<!-- firefox-notes -->.*?<!-- /firefox-notes -->','',source,flags=re.S)
    blocks=[]
    for version in dict.fromkeys(versions.values()):
        if not re.fullmatch(r'\d+(?:\.\d+){1,3}',version):
            raise ValueError('Invalid Firefox version')
        text=upstream(folder,version).get(locale)
        url=f'https://www.firefox.com/en-US/firefox/{version}/releasenotes/'
        link=f'<a href="{url}" dir="ltr">Mozilla · Firefox {version} ↗</a>'
        blocks.append(f'<details><summary><bdi>Firefox {version} · Mozilla</bdi></summary><p>{html.escape(text)}</p><p>{link}</p></details>' if text else f'<p>{link}</p>')
    block='<!-- firefox-notes -->'+''.join(blocks)+'<!-- /firefox-notes -->'
    return re.sub(r'(<p class="video-finder-news">.*?</p>)',lambda m:m[1]+block,source,count=1,flags=re.S)
