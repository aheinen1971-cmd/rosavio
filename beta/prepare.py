"""MPL-2.0. Apply the Windows Beta identity to a fresh Rosavio overlay."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://aheinen1971-cmd.github.io/rosavio/beta/"
FEED = "https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-beta-feed/rosavio-beta-win64.xml"
STABLE = "https://github.com/aheinen1971-cmd/rosavio/releases/latest/download/rosavio-win64-update.xml"


def updates_rose(content):
    page = content / "rosavio-details.html"
    html = page.read_text(encoding="utf-8")
    start = '<header><svg class="bloom"'
    if html.count(start) != 1 or html.count("default-src 'none';") != 1 or 'img-src' in html:
        raise ValueError("Unexpected Beta updates template")
    url = "chrome://browser/content/beta-bloom.webp"
    html = html.replace("default-src 'none';", f"default-src 'none'; img-src {url};")
    html = html.replace(start, f'<header><img class="updates-bloom" alt="" aria-hidden="true" src="{url}"><svg class="bloom"')
    page.write_text(html, encoding="utf-8", newline="\n")
    with (content / "rosavio-details.css").open("a", encoding="utf-8") as css:
        css.write("\n" + (ROOT / "beta/control/updates-rose.css").read_text(encoding="utf-8"))


def beta_pages(content):
    url = "chrome://browser/content/beta-bloom.webp"
    script = content / "rosavio-details.js"
    js = script.read_text(encoding="utf-8")
    start = js.index("const edition = ")
    js = js[:start] + js[js.index("\n", start):]
    start = js.index("    const matches = edition?.version")
    js = js[:start] + js[js.index("    const headline =", start):]
    start = js.index("    if (notes) {")
    js = js[:start] + js[js.index("    const history=", start):]
    start = js.index("    if (matches && edition.links[l10n.locale])")
    link = "    sources.append(link(title+' ↗','" + SITE + "?lang='+encodeURIComponent(l10n.locale)+'#beta-news'));\n"
    js = js[:start] + link + js[js.index("    content.append(sources);", start):]
    if "edition.links" in js or "edition.archive" in js or "#rosavio-news" in js:
        raise ValueError("Unexpected Stable link")
    script.write_text(js, encoding="utf-8", newline="\n")
    marker = '<span class="rose" aria-hidden="true">🌹</span>'
    for page in ("details", "addons", "workspace"):
        path = content / ("rosavio-" + page + ".html")
        html = path.read_text(encoding="utf-8")
        if html.count(marker) != 1:
            raise ValueError("Unexpected rose in " + page)
        if page != "details":
            if "img-src" in html or html.count("default-src 'none';") != 1:
                raise ValueError("Unexpected image policy in " + page)
            html = html.replace("default-src 'none';", f"default-src 'none'; img-src {url};")
        html = html.replace(marker, f'<img class="catalog-bloom" alt="" width="76" height="76" src="{url}">' if page == "addons" else "")
        if page == "workspace":
            html, count = re.subn(r'<svg class="bloom".*?</svg>', f'<img class="bloom" alt="" src="{url}">', html, flags=re.S)
            if count != 1:
                raise ValueError("Unexpected home header")
            html = html.replace('<h2>🌹 ', f'<h2><img class="trail-bloom" alt="" width="32" height="32" src="{url}"> ')
            if 'class="trail-bloom"' not in html:
                raise ValueError("Missing trail rose")
        if "🌹" in html or url not in html:
            raise ValueError("Legacy rose in " + page)
        path.write_text(html, encoding="utf-8", newline="\n")


def modern_about(ext, overlay):
    if ext == "css":
        css = (ROOT / "beta/about-beta.css").read_text(encoding="utf-8")
        return overlay + "\n" + css
    anchor = "actions.before(bar);"
    if overlay.count(anchor) != 1 or overlay.count("bar.value = received;") != 1:
        raise ValueError("Check Beta update progress integration")
    return overlay.replace(anchor, """
  const meter = html("div");
  meter.id = "rosavio-meter";
  const percent = html("bdi");
  percent.setAttribute("aria-hidden", "true");
  const format = new Intl.NumberFormat(Services.locale.appLocaleAsBCP47, {style: "percent"});
  meter.append(bar, percent);
  actions.before(meter);""").replace("bar.value = received;", """bar.value = received;
      percent.textContent = format.format(Math.floor(bar.value * 100 / bar.max) / 100);""").replace(
        'bar.removeAttribute("value");', 'bar.removeAttribute("value"); percent.textContent = "";')


def change(file, old, new, count=1):
    text = file.read_text(encoding="utf-8")
    if text.count(old) != count:
        raise ValueError(f"Unexpected {old!r} in {file}")
    file.write_text(text.replace(old, new), encoding="utf-8", newline="\n")


import runpy
brand_text = runpy.run_path(str(ROOT / 'scripts/locale_brand.py'))['brand_text']


def menu_identity(text, name, locale):
    if locale == "fi" and name == "brandings.ftl":
        return re.sub(r"(?m)^(-firefoxview-brand-name = )Firefox-näkymä$", r"\1Rosavio Beta -näkymä", text)
    if locale == "en-US" and name == "default-bookmarks.ftl":
        return re.sub(r"(?m)^(default-bookmarks-firefox-heading = )Rosavio$", r"\1Rosavio Beta", text)
    return text


def localize(directory):
    for file in directory.rglob("*"):
        if file.suffix not in (".ftl", ".properties", ".dtd"):
            continue
        text = file.read_text(encoding="utf-8")
        updated = brand_text(text, file.suffix, "Rosavio Beta")
        updated = menu_identity(updated, file.name, directory.name)
        if updated != text:
            file.write_text(updated, encoding="utf-8", newline="\n")


def blue(match):
    # Reuse the contrast of the red accents on the built-in pages.
    color = match[1]
    r, g, b = bytes.fromhex(color[:6])
    if r > max(b, g) and b >= g - 4:
        return f"#{g:02x}{(r + b)//2:02x}{r:02x}" + color[6:]
    return match[0]


def prepare(source):
    browser = source / "browser"
    branding = browser / "branding/rosavio"
    config = source / "mozconfig"
    change(config, "--with-app-name=rosavio\n", "--with-app-name=rosaviobeta\n")
    change(config, "--with-app-basename=Rosavio\n", "--with-app-basename=RosavioBeta\n")
    change(config, "MOZ_APP_REMOTINGNAME=rosavio\n", "MOZ_APP_REMOTINGNAME=rosaviobeta\n")
    change(config, "rosavio-release", "rosavio-beta", 3)
    change(browser / "moz.configure", '"MOZ_APP_VENDOR", "Rosavio"', '"MOZ_APP_VENDOR", "RosavioBeta"')
    change(branding / "configure.sh", "MOZ_APP_DISPLAYNAME=Rosavio\n", 'MOZ_APP_DISPLAYNAME="Rosavio Beta"\n')
    change(branding / "configure.sh", "rosavio.browser", "rosavio.beta.browser")
    change(source / "toolkit/mozapps/update/updater/moz.build", '"rosavio-release"', '"rosavio-beta"')
    change(source / "build/application.ini.in", STABLE, FEED)
    prefs = branding / "pref/firefox-branding.js"
    change(prefs, STABLE, FEED)
    change(prefs, "https://github.com/aheinen1971-cmd/rosavio/releases", SITE, 2)
    with prefs.open("a", encoding="utf-8", newline="\n") as out:
        out.write('pref("browser.shell.checkDefaultBrowser", false);\n'
                  'pref("browser.migrate.automigrate.enabled", false);\n'
                  'pref("app.update.checkInstallTime.days", 7);\n'
                  'pref("identity.fxaccounts.enabled", false);\n')
    meta = source / "rosavio-build.json"
    data = json.loads(meta.read_text(encoding="utf-8"))
    data.update(name="RosavioBeta", updateUrl=FEED, channel="rosavio-beta")
    meta.write_text(json.dumps(data, indent=2), encoding="utf-8")
    nsi = branding / "branding.nsi"
    text = nsi.read_text(encoding="utf-8")
    for key, value in {"BrandFullNameInternal": "RosavioBeta", "BrandFullName": "Rosavio Beta",
                       "CompanyName": "RosavioBeta", "Channel": "rosavio-beta",
                       "URLInfoAbout": SITE, "URLManualDownload": SITE}.items():
        text, n = re.subn(r'(?m)^(!define ' + key + r'\s+)"[^"]+"', r'\1"' + value + '"', text)
        if n != 1:
            raise ValueError(key)
    nsi.write_text(text, encoding="utf-8", newline="\n")
    for file in (browser / "locales/en-US").rglob("default-bookmarks.ftl"):
        original = file.read_text(encoding="utf-8")
        updated = menu_identity(original, file.name, "en-US")
        if updated != original:
            file.write_text(updated, encoding="utf-8", newline="\n")
    localize(branding / "locales")
    subprocess.run([sys.executable, str(ROOT / "scripts/create-icons.py"), str(branding),
                    str(ROOT / "docs/beta/rose.png")], check=True)

    runpy.run_path(str(ROOT / "beta/control/install.py"))["install"](browser, change)
    runpy.run_path(str(ROOT / "beta/control/downloads.py"))["install"](source, change)
    content = browser / "base/content"
    runpy.run_path(str(ROOT / "beta/control/comparison.py"))["install"](content)
    (content / "beta-bloom.webp").write_bytes((ROOT / "docs/beta/blue-bloom.webp").read_bytes())
    change(browser / "base/jar.mn", "browser.jar:", "browser.jar:\n        content/browser/beta-bloom.webp (content/beta-bloom.webp)")
    for ext in ("js", "css"):
        name = "aboutDialog." + ext
        file = content / name
        if not file.exists():
            file, = [p for p in browser.rglob(name) if "branding" not in p.parts]
        original, overlay = file.read_text(encoding="utf-8").split("/* Rosavio About */")
        if ext == "js":
            overlay = overlay.replace('heading.textContent = "Rosavio";', 'heading.textContent = "Rosavio Beta";')
            overlay = re.sub(r'news\.setAttribute\("href", .*?\);', f'news.setAttribute("href", "{SITE}?lang=" + encodeURIComponent(Services.locale.appLocaleAsBCP47) + "#beta-news");', overlay)
        else:
            overlay = re.sub(r"#([0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\b", blue, overlay)
        overlay = modern_about(ext, overlay)
        file.write_text(original + "/* Rosavio About */" + overlay, encoding="utf-8", newline="\n")
    for file in content.glob("rosavio-*.js"):
        text = file.read_text(encoding="utf-8")
        updated = text.replace(' · Rosavio"', ' · Rosavio Beta"').replace(" · Rosavio'", " · Rosavio Beta'")
        if text != updated:
            file.write_text(updated, encoding="utf-8", newline="\n")
    for file in content.glob("rosavio-*"):
        if file.suffix not in (".html", ".css"):
            continue
        text = file.read_text(encoding="utf-8")
        text = re.sub(r"#([0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\b", blue, text)
        text = text.replace(">Rosavio<", ">Rosavio Beta<").replace(">ROSAVIO<", ">ROSAVIO BETA<")
        file.write_text(text, encoding="utf-8", newline="\n")

    updates_rose(content)
    beta_pages(content)

    for target, overlay in (
        ("rosavio-workspace.js", "home-search.js"),
        ("rosavio-workspace.css", "blue-home.css"),
        ("rosavio-preferences.css", "blue-preferences.css"),
    ):
        with (content / target).open("ab") as dest:
            dest.write((ROOT / "beta/control" / overlay).read_bytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--locales", action="store_true")
    args = parser.parse_args()
    if args.locales:
        for language in json.loads((ROOT / "scripts/requested-languages.json").read_text())["locales"]:
            if language != "en-US":
                localize(args.directory / language)
    else:
        prepare(args.directory)
