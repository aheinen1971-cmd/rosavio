"""Compile localized release information inside the signed application, never at page load."""
import json
import re
from html import unescape

MARKER = 'null /* packaged edition */'


def bundle(script, assets, version, *, stable=False):
    if not re.fullmatch(r'[0-9]+(?:\.[0-9]+){1,3}', version) or script.count(MARKER) != 1:
        raise ValueError('Invalid release version or template')
    locales = set(json.loads((assets/'rosavio-workspace-locales.json').read_bytes()))
    edition = json.loads((assets/'edition.json').read_bytes())
    rows = edition['notes']
    if len(locales) != 20 or set(rows) != locales or not all(
            isinstance(row, list) and len(row) == 2 and
            all(isinstance(t, str) and 0 < len(t.strip()) <= 1200 for t in row)
            for row in rows.values()):
        raise ValueError('Expected two localized notes for each of the 20 locales')
    # A maintenance release must not claim features of an earlier edition as new.
    current = rows if version == edition['version'] else {}
    archive = {}
    links = {}
    for locale in sorted(locales):
        slug = {'de':'index','en-US':'en','es-ES':'es'}.get(locale,locale)
        if not re.fullmatch('[a-z]{2}(?:-[A-Z]{2})?|index', slug):
            raise ValueError('Invalid website language')
        links[locale] = 'https://aheinen1971-cmd.github.io/rosavio/'+slug+'.html#rosavio-news'
        page = (assets.parents[1]/'docs'/(slug+'.html')).read_text(encoding='utf-8')
        block = re.search(r'<section\b[^>]*id="rosavio-news"[^>]*>(.*?)</section>',page,re.S)
        item = re.search(r'<article>.*?\bRosavio [0-9].*?</article>',block[1],re.S) if block else None
        if not item:
            continue
        date = re.search(r'<time datetime="(\d{4}-\d\d-\d\d)"',item[0])
        body = re.search(r'<p class="video-finder-news">(.+?)</p>',item[0],re.S)
        if date and body:
            text = unescape(re.sub('<[^>]*>', '', body[1])).strip()
            if 0 < len(text) <= 1600:
                archive[locale] = [date[1],text]
    if len(archive) != 20 or len({row[0] for row in archive.values()}) != 1:
        archive = {}
    data = dict(version=version, notes=current, archive=archive, links=links)
    if stable:
        from stable_changes import packaged, upstream
        data["firefox"] = upstream(assets.parent,version)
        data.update(packaged(assets.parent,version))
    return script.replace(MARKER, json.dumps(data,ensure_ascii=True).replace('<',r'\u003c'))
