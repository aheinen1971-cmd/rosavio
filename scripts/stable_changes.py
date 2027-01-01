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
    # This edition shipped with the previous notes digest. Limit the editorial
    # correction to the exact public pair, after all normal proof checks.
    if (version=='162.0.2' and win.get('tag_name')=='v162.0.2-rosavio.53196199881' and
        linux['build']=='20270101190323' and linux_proof['after'].get('buildID')==linux['build'] and
        windows_proof['after'].get('buildID')=='20270101172749'):
        tools=json.loads(Path(__file__).with_name('site-tools-news.json').read_bytes())
        if set(tools)!=set(rows) or not all(isinstance(v,str) and v.strip() for v in tools.values()):
            raise ValueError('Incomplete site tools notes')
        return date,{key:[text] for key,text in tools.items()}
    if (version=='162.0.2' and win.get('tag_name')=='v162.0.2-rosavio.53012177571' and
        linux['build']=='20261231170352' and linux_proof['after'].get('buildID')==linux['build'] and
        windows_proof['after'].get('buildID')=='20261231151037'):
        greetings=json.loads(Path(__file__).with_name('newyear-personal-news.json').read_bytes())
        if set(greetings)!=set(rows) or not all(isinstance(v,str) and v.strip() for v in greetings.values()):
            raise ValueError('Incomplete personal greeting notes')
        return date,{key:[text] for key,text in greetings.items()}
    if (win.get('tag_name')=='v162.0.2-rosavio.52413828634' and
        linux['build']=='20261228182656' and windows_proof['after'].get('buildID')=='20261228211100'):
        news=json.loads(Path(__file__).with_name('newyear-2027-news.json').read_bytes())
        if set(news)!=set(rows) or not all(len(v)==2 and all(v) for v in news.values()):
            raise ValueError('Incomplete New Year notes')
        return date,news
    return date,{k:[a+' – '+b for a,b in v] for k,v in rows.items()},f'<!-- stable-notes {digest} {version} -->'
