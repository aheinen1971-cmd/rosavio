"use strict";
// Shared by the Beta homepage and dashboard. Existing Stable cards are independent.
const betaPlatforms = (() => {
  const repository = "aheinen1971-cmd/rosavio";
  const api = "https://api.github.com/repos/" + repository + "/";
  const root = "https://github.com/" + repository + "/releases/";
  const definitions = {
    windows: {
      label:"Windows", branch:"beta/windows", file:"rosavio-windows-beta.yml",
      target:"win64", feed:"rosavio-beta-feed", archive:"Rosavio-Beta-Setup.exe",
      phases:[
        "Check release boundaries and quick actions",
        "Build Windows Beta from verified Firefox source",
        "Test setup, browser, profile location, shortcuts and uninstall",
        "Sign only a validated Rosavio Beta MAR",
        "Get the previous verified Beta for upgrade testing",
        "Verify the native signature and test upgrade from the previous Beta",
        "Publish only a Beta prerelease and advance the separate Beta feed"
      ]
    },
    linux: {
      label:"Linux", branch:"beta/linux-x64", file:"rosavio-linux-beta.yml",
      target:"linux-x64", feed:"rosavio-linux-beta-feed", archive:"Rosavio-Beta-Linux-x64.tar.xz",
      phases:[
        "Verify public Linux Stable and test Beta boundaries",
        "Build Linux Beta from verified Firefox source",
        "Test Linux archive, profile, blue rose and shortcuts",
        "Sign Linux Beta MAR",
        "Verify Linux signature and reject tampering",
        "Test Linux native update, restart and profile",
        "Publish Linux Beta prerelease and separate feed"
      ]
    }
  };

  // Bind descriptions to the exact source verified by the release check.
  const deskLabels = {
  "de": [
    "Mausgesten",
    "Datenschutzleiste",
    "Werkzeugleiste",
    "Schnellstarter",
    "Arbeitsbereiche"
  ],
  "en": [
    "Mouse gestures",
    "Privacy bar",
    "Toolbar",
    "Quick launcher",
    "Workspaces"
  ],
  "fr": [
    "Gestes de souris",
    "Barre de confidentialité",
    "Barre d’outils",
    "Lancement rapide",
    "Espaces de travail"
  ],
  "es": [
    "Gestos del ratón",
    "Barra de privacidad",
    "Barra de herramientas",
    "Inicio rápido",
    "Espacios de trabajo"
  ],
  "nl": [
    "Muisgebaren",
    "Privacybalk",
    "Werkbalk",
    "Snel starten",
    "Werkruimten"
  ],
  "it": [
    "Gesti del mouse",
    "Barra della privacy",
    "Barra degli strumenti",
    "Avvio rapido",
    "Aree di lavoro"
  ],
  "pt": [
    "Gestos do rato",
    "Barra de privacidade",
    "Barra de ferramentas",
    "Início rápido",
    "Espaços de trabalho"
  ],
  "pl": [
    "Gesty myszy",
    "Pasek prywatności",
    "Pasek narzędzi",
    "Szybkie uruchamianie",
    "Obszary robocze"
  ],
  "cs": [
    "Gesta myši",
    "Lišta soukromí",
    "Nástrojová lišta",
    "Rychlé spuštění",
    "Pracovní prostory"
  ],
  "da": [
    "Musebevægelser",
    "Privatlivslinje",
    "Værktøjslinje",
    "Hurtigstart",
    "Arbejdsområder"
  ],
  "sv": [
    "Musgester",
    "Integritetsfält",
    "Verktygsfält",
    "Snabbstart",
    "Arbetsytor"
  ],
  "nb": [
    "Musebevegelser",
    "Personvernlinje",
    "Verktøylinje",
    "Hurtigstart",
    "Arbeidsområder"
  ],
  "fi": [
    "Hiirieleet",
    "Tietosuojapalkki",
    "Työkalupalkki",
    "Pikakäynnistys",
    "Työtilat"
  ],
  "tr": [
    "Fare hareketleri",
    "Gizlilik çubuğu",
    "Araç çubuğu",
    "Hızlı başlatma",
    "Çalışma alanları"
  ],
  "uk": [
    "Жести миші",
    "Панель приватності",
    "Панель інструментів",
    "Швидкий запуск",
    "Робочі простори"
  ],
  "el": [
    "Χειρονομίες ποντικιού",
    "Γραμμή απορρήτου",
    "Γραμμή εργαλείων",
    "Γρήγορη εκκίνηση",
    "Χώροι εργασίας"
  ],
  "ja": [
    "マウスジェスチャー",
    "プライバシーバー",
    "ツールバー",
    "クイック起動",
    "ワークスペース"
  ],
  "ko": [
    "마우스 제스처",
    "개인정보 보호 도구 모음",
    "도구 모음",
    "빠른 실행",
    "작업 공간"
  ],
  "ar": [
    "إيماءات الفأرة",
    "شريط الخصوصية",
    "شريط الأدوات",
    "التشغيل السريع",
    "مساحات العمل"
  ],
  "he": [
    "מחוות עכבר",
    "סרגל פרטיות",
    "סרגל כלים",
    "הפעלה מהירה",
    "סביבות עבודה"
  ]
};
  function notes(sha) {
    if (['681509e10523dac9d93328efc32695030bf3ace1','83b57cd051a6d095f8e6b88229bc4568b3809060'].includes(sha)) {
      const language = (document.getElementById("ubo-language")?.value ||
        new URLSearchParams(location.search).get("lang") || navigator.language || "de").split("-")[0].toLowerCase();
      return "uBlock Origin · " + (deskLabels[language] || deskLabels.de).join(" · ");
    }
    if (["b4606b8b0f77ac25829878f0b3b97f00324d18aa",
         "065117365f39b57fdba8faa523af255e0c8f234b"].includes(sha))
      return "uBlock Origin · Schutzübersicht, Website-Hilfe, Speicher je Prozess, gruppierte Rosenpfad-Einträge und bis zu drei Wiederaufnahmeversuche für direkte Video-Downloads";
    if (["39aa9b4afad5072f74613d299a0c7588e69382d0",
         "e0a32fdc32c3931eaaae314605348e254b869756",
         "a69086546de89497952de8b4b863389990b74b24"].includes(sha))
      return "Fünf neue Werkzeuge · Tab-Suche, Designstudio, automatischer Tab-Schlaf, Lesezeichenprüfung und Video-Finder-Ordnersortierung";
    if (["cdfe787201da17779f9e32d05f30ecc650c3475d",
         "b543272b9431eb46bc46aeef1cbabf6e02adfd16"].includes(sha))
      return "Schaltzentrum, Rosenpfad-Zeitreise, Tab-Gruppen, Leistungsübersicht, anpassbares Menü und Video-Finder-Suche";
    return "";
  }

  function check(condition) {
    if (!condition) throw Error("Unconfirmed Beta");
  }
  // Share public GitHub metadata across the Beta pages on this origin.
  // Slots are bounded per platform. Never cache download decisions or XML.
  const minute = 60000;
  const prefix = "rosavio:beta:v1:";
  const memory = new Map();
  function load(slot) {
    try {
      return memory.get(slot) ?? JSON.parse(localStorage.getItem(prefix + slot));
    } catch { return memory.get(slot); }
  }
  function save(slot, value) {
    try {
      localStorage.setItem(prefix + slot, JSON.stringify(value));
      memory.delete(slot);
    } catch { memory.set(slot, value); }
  }
  function retryAt() {
    const until = load("pause");
    return Number.isFinite(until) && until > Date.now() ? until : 0;
  }
  function noteLimit(response) {
    const now = Date.now();
    const reset = Number(response.headers?.get("x-ratelimit-reset")) * 1000;
    const remaining = response.headers?.get("x-ratelimit-remaining");
    if (response.status === 403 || response.status === 429 || remaining === "0") {
      const after = Number(response.headers?.get("retry-after")) * 1000;
      const until = Math.max(reset || 0, after > 0 ? now + after : 0);
      save("pause", Math.max(retryAt(), until > now ? until : now + 5 * minute));
    } else if (remaining != null && reset > now && Number(remaining) < 0.8 * (reset - now) / minute + 6) {
      // Leave headroom for other pages using the same public IP.
      save("slow", reset);
    }
  }

  async function shared(slot, key, ttl, request, valid, complete = () => true) {
    const read = async () => {
      const saved = load(slot);
      const age = Date.now() - saved?.time;
      const maxAge = ttl === 5 && load("slow") > Date.now() ? 10 : ttl;
      if (saved?.key === key && age >= 0 && age < maxAge * minute &&
          valid(saved.data) && complete(saved.data)) return saved;
      if (retryAt()) throw Error("Rate limit");
      const time = Date.now();
      const data = await request();
      check(valid(data));
      const entry = {key, time, data};
      if (complete(data)) save(slot, entry);
      return entry;
    };
    // Read inside the lock so simultaneously opened tabs share the result.
    let locks;
    try { locks = navigator.locks; } catch {}
    if (!locks) return read();
    let entered = false;
    try {
      return await locks.request(prefix + slot, () => { entered = true; return read(); });
    } catch (error) {
      if (entered) throw error;
      return read();
    }
  }

  async function get(url) {
    const response = await fetch(url, {credentials:"omit", cache:"no-store", redirect:"error",
      signal:AbortSignal.timeout(12000)});
    noteLimit(response);
    check(response.ok);
    return response.json();
  }
  async function sha256(text) {
    const data = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return "sha256:" + Array.from(new Uint8Array(data), b => b.toString(16).padStart(2,"0")).join("");
  }
  function platform(key) {
    const p = definitions[key];
    const stem = "rosavio-beta-" + p.target;
    const job = i => i === 6 ? "prerelease" : key === "linux" && !i ? "admission" : key;
    async function runs() {
      const url = api + "actions/runs?branch=" + encodeURIComponent(p.branch) + "&per_page=100";
      const result = await shared(key + ":runs", url, 5, async () => {
        const response = await get(url);
        // Keep only the fields used for display and release verification.
        return response.workflow_runs.map(r => ({
          id:r.id, run_number:r.run_number, run_attempt:r.run_attempt, head_sha:r.head_sha,
          head_branch:r.head_branch, head_repository:{full_name:r.head_repository?.full_name},
          status:r.status, conclusion:r.conclusion, path:r.path, event:r.event,
          run_started_at:r.run_started_at, updated_at:r.updated_at, created_at:r.created_at
        }));
      }, data => Array.isArray(data) && data.length > 0);
      return matchingRuns(result);
    }

    function matchingRuns(result) {
      return result.data.filter(r => r.path === ".github/workflows/" + p.file &&
        r.head_branch === p.branch && ["push","workflow_dispatch"].includes(r.event) &&
        r.head_repository?.full_name === repository && Number.isSafeInteger(r.id) &&
        Number.isSafeInteger(r.run_number) && Number.isSafeInteger(r.run_attempt) &&
        /^[a-f0-9]{40}$/.test(r.head_sha) && Number.isFinite(Date.parse(r.run_started_at || r.created_at)))
        .sort((a,b) => b.run_number - a.run_number)
        .map(r => ({...r, checkedAt:result.time}));
    }

    function jobKey(run) {
      const done = run.status === "completed";
      const slot = key + (!done ? ":active" : run.conclusion === "success" ? ":passed" : ":finished");
      // Refresh active steps with their run list, even if the previous jobs
      // request finished a little later. A rerun never inherits an old proof.
      const identity = [run.id, run.head_sha, run.run_attempt, run.status, run.updated_at,
        run.conclusion, done ? "" : run.checkedAt].join("/");
      return {slot,identity,done};
    }

    // Display only. Never pass an expired snapshot to verified() or the downloader.
    // Keep a complete pair even if the next run list succeeds but the jobs fail.
    function lastStatus() {
      const saved = load(key + ":view");
      const list = load(key + ":runs");
      for (const source of [list, saved].sort((a,b) => (b?.time || 0) - (a?.time || 0))) {
        try {
          if (!Number.isFinite(source?.time) || source.time > Date.now() ||
              Date.now() - source.time > 24 * 60 * minute) continue;
          const [run] = matchingRuns(source);
          if (!run) continue;
          const {slot,identity} = jobKey(run);
          const entry = source === saved ? saved.jobs : load(slot);
          if (entry?.key !== identity || !entry.data?.jobs?.length ||
              entry.data.total_count !== entry.data.jobs.length ||
              !entry.data.jobs.every(j => j.run_id === run.id && j.run_attempt === run.run_attempt &&
                j.head_sha === run.head_sha && Array.isArray(j.steps))) continue;
          return {run,jobs:entry.data};
        } catch { /* Ignore incomplete or unreadable local data. */ }
      }
      return null;
    }

    function rememberStatus(run, jobs) {
      if (!jobs.jobs.length || load(key + ":view")?.time >= run.checkedAt) return;
      save(key + ":view", {time:run.checkedAt, data:[run], jobs:{key:jobKey(run).identity, data:jobs}});
    }

    async function jobsFor(run) {
      const {slot,identity,done} = jobKey(run);
      const entry = await shared(slot, identity, done ? 360 : 5, async () => {
        const result = await get(api+"actions/runs/"+run.id+"/jobs?per_page=100");
        return {total_count:result.total_count, jobs:result.jobs.map(j => ({
          name:j.name, id:j.id, run_id:j.run_id, run_attempt:j.run_attempt, head_sha:j.head_sha,
          status:j.status, conclusion:j.conclusion, steps:j.steps
        }))};
      }, data => Array.isArray(data?.jobs) && data.total_count === data.jobs.length &&
        data.jobs.every(j => j?.run_id === run.id && j.head_sha === run.head_sha && j.run_attempt === run.run_attempt),
        data => !done || (data.jobs.length > 0 && data.jobs.every(j => j.status === "completed")));
      return entry.data;
    }
    async function verified(list, newestJobs) {
      const successful = list.filter(r => r.status === "completed" && r.conclusion === "success");
      if (!successful.length) return null;
      const response = await fetch("https://raw.githubusercontent.com/" + repository + "/" +
        p.feed + "/" + stem + ".xml", {credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
      check(response.ok);
      const text = await response.text();
      const xml = new DOMParser().parseFromString(text,"application/xml");
      const u = xml.querySelector("updates > update"), patch = u?.querySelector("patch");
      const build = u?.getAttribute("buildID"), version = u?.getAttribute("appVersion");
      check(xml.documentElement.nodeName === "updates" && xml.documentElement.children.length === 1 &&
        u?.children.length === 1 && /^\d{14}$/.test(build) && /^\d+\.\d+(\.\d+)?$/.test(version) &&
        (u.getAttribute("displayVersion") === version || (/^\d+\.\d+b[1-9]\d*$/.test(u.getAttribute("displayVersion")) && u.getAttribute("displayVersion").split("b")[0] === version)) && u.getAttribute("platformVersion") === version);
      const tag = stem + "-" + build, base = root + "download/" + tag + "/";
      check(patch?.getAttribute("type") === "complete" && patch.getAttribute("URL") === base + stem + ".mar" &&
        patch.getAttribute("hashFunction") === "sha512" && /^[a-f0-9]{128}$/.test(patch.getAttribute("hashValue")));
      const url = api + "releases/tags/" + tag;
      // The download page always rechecks mutable release metadata directly.
      // Status views can reuse a recent check for this exact feed.
      const feedHash = await sha256(text);
      const release = await shared(key + ":release", feedHash, newestJobs ? 10 : 0, async () => {
        save(key + ":release", null);
        const r = await get(url);
        // Model metadata belongs to the release matching the verified update feed.
        const model = /(?:^|\n)AI-Model: ([A-Za-z0-9][A-Za-z0-9._+ /-]{0,80})(?:\r?$)/m.exec(r.body)?.[1]
          || /und lokalem ([A-Za-z0-9._+-]+) startet die KI/.exec(r.body)?.[1] || null;
        return {model,tag_name:r.tag_name, published_at:r.published_at, target_commitish:r.target_commitish,
          prerelease:r.prerelease, draft:r.draft, assets:r.assets.map(a => ({
            name:a.name, state:a.state, size:a.size, download_count:a.download_count, browser_download_url:a.browser_download_url, digest:a.digest
          }))};
      }, r => r?.tag_name === tag && r.prerelease === true && r.draft === false && Array.isArray(r.assets));
      const rel = release.data;
      const timestamp = Date.parse(rel.published_at);
      const run = successful.find(r => r.head_sha === rel.target_commitish &&
        Date.parse(r.run_started_at) <= timestamp && timestamp <= Date.parse(r.updated_at));
      check(run && rel.tag_name === tag && rel.prerelease === true && rel.draft === false);
      const names = [p.archive,stem+".mar",stem+".xml","SHA256SUMS.txt","upstream.json"];
      if (key === "linux") names.push("checks.json");
      const assets = new Map(rel.assets.map(a => [a.name,a]));
      check(rel.assets.length === names.length && names.every(name => {
        const a = assets.get(name);
        return a?.state === "uploaded" && a.size > 0 && a.browser_download_url === base + name &&
          /^sha256:[a-f0-9]{64}$/.test(a.digest);
      }));
      check(patch.getAttribute("size") === String(assets.get(stem+".mar").size));
      // Git normalizes the Windows release's CRLF to LF on the feed branch.
      const hash = assets.get(stem+".xml").digest;
      check(hash === feedHash || (key === "windows" && hash === await sha256(text.replace(/\r?\n/g,"\r\n"))));
      const proof = run.id === list[0].id && newestJobs ? newestJobs :
        await jobsFor(run);
      check(proof.total_count === proof.jobs.length && proof.jobs.every(j => j.status === "completed" && j.run_id === run.id &&
        j.head_sha === run.head_sha && j.run_attempt === run.run_attempt && j.conclusion === "success"));
      check(p.phases.every((name,i) => proof.jobs.find(j=>j.name===job(i))?.steps?.some(s =>
        s.name === name && s.conclusion === "success")));
      // Only describe changes of a confirmed release, never those of a running build.
      const features = notes(run.head_sha) || {
        "rosavio-beta-linux-x64-20261223012422":"Schnellaktionen ohne Schaltzentrum",
        "rosavio-beta-win64-20261223003654":"Mit Schaltzentrum",
        "rosavio-beta-linux-x64-20261223050146":"Mit Schaltzentrum"
      }[tag] || "Änderungen siehe Versionshinweise";
      return {version:u.getAttribute("displayVersion"),build,timestamp,sha:run.head_sha,release:root+"tag/"+tag,archive:assets.get(p.archive),model:rel.model,features};
    }
    return {...p,job,runs,jobsFor,verified,lastStatus,rememberStatus};
  }
  return {platform,retryAt,notes};
})();

for (const block of document.querySelectorAll("[data-download-platform]")) {
  const p = betaPlatforms.platform(block.dataset.downloadPlatform);
  const el = role => block.querySelector('[data-role="'+role+'"]');
  let busy = false, last = 0;
  let latestNotes = "", releasedNotes = "";
  document.getElementById("ubo-language")?.addEventListener("change", () => {
    for (const [role,sha] of [["version",releasedNotes],["work",latestNotes]]) {
      const label = el(role);
      if (!sha || label.hidden || !label.textContent.includes("uBlock Origin · ")) continue;
      label.textContent = label.textContent.split("uBlock Origin · ")[0] + betaPlatforms.notes(sha);
    }
  });
  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    last = Date.now();
    for (const role of ["download","release"]) {
      el(role).hidden = true;
      el(role).removeAttribute("href");
    }
    block.dataset.shield = "";
    const work = el("work");
    work.hidden = true;
    el("sum").hidden = true;
    el("sum").textContent = "";
    try {
      const list = await p.runs();
      const latest = list[0];
      latestNotes = latest?.head_sha;
      if (latest && ["in_progress","queued","waiting","pending"].includes(latest.status)) {
        const label = latest.status === "in_progress" ? "In Prüfung" : "Prüfung ausstehend";
        work.textContent = label + " · " + (betaPlatforms.notes(latest.head_sha) || "Details im neuesten Lauf");
        work.hidden = false;
      }
      const published = await p.verified(list);
      if (!published) {
        el("version").textContent = "Noch keine bestätigte Freigabe.";
        return;
      }
      releasedNotes = published.sha;
      el("version").textContent = "Beta " + published.version + " · Build " + published.build +
        (published.features ? " · " + published.features : "");
      block.dataset.shield = published.features?.startsWith("uBlock Origin ·") ? "verified" : "";
      el("release").href = published.release;
      el("download").href = published.archive.browser_download_url;
      el("sum").textContent = "SHA-256 · " + published.archive.digest.slice(7);
      el("sum").hidden = el("release").hidden = el("download").hidden = false;
    } catch {
      const until = betaPlatforms.retryAt();
      el("version").textContent = until ? "GitHub-Abfragelimit erreicht. Erneut möglich ab " +
        new Date(until).toLocaleTimeString("de-DE") + " Uhr." : "Freigabe derzeit nicht überprüfbar.";
    } finally {
      busy = false;
      document.dispatchEvent(new Event("rosavio-beta-checked"));
    }
  }
  const due = () => { if (Date.now() - last >= 600000) refresh(); };
  document.addEventListener("visibilitychange",due);
  window.addEventListener("pageshow",e=>{ if(e.persisted) refresh(); });
  setInterval(due, 60000);
  refresh();
}
