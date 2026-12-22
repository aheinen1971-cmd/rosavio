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

  function check(condition) {
    if (!condition) throw Error("Unconfirmed Beta");
  }
  async function get(url) {
    const response = await fetch(url, {credentials:"omit", cache:"no-store", redirect:"error",
      signal:AbortSignal.timeout(12000)});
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
    async function runs(read = get) {
      const result = await read(api + "actions/runs?branch=" + encodeURIComponent(p.branch) + "&per_page=100");
      return result.workflow_runs.filter(r => r.path === ".github/workflows/" + p.file &&
        r.head_branch === p.branch && ["push","workflow_dispatch"].includes(r.event) &&
        r.head_repository?.full_name === repository && Number.isSafeInteger(r.id) &&
        Number.isSafeInteger(r.run_number) && Number.isSafeInteger(r.run_attempt) &&
        /^[a-f0-9]{40}$/.test(r.head_sha) && Number.isFinite(Date.parse(r.run_started_at || r.created_at)))
        .sort((a,b) => b.run_number - a.run_number);
    }
    async function verified(list, newestJobs, read = get) {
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
        u.getAttribute("displayVersion") === version && u.getAttribute("platformVersion") === version);
      const tag = stem + "-" + build, base = root + "download/" + tag + "/";
      check(patch?.getAttribute("type") === "complete" && patch.getAttribute("URL") === base + stem + ".mar" &&
        patch.getAttribute("hashFunction") === "sha512" && /^[a-f0-9]{128}$/.test(patch.getAttribute("hashValue")));
      const rel = await read(api + "releases/tags/" + tag);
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
      check(hash === await sha256(text) || (key === "windows" && hash === await sha256(text.replace(/\r?\n/g,"\r\n"))));
      const proof = run.id === list[0].id && newestJobs ? newestJobs :
        await read(api+"actions/runs/"+run.id+"/jobs?per_page=100");
      check(proof.total_count === proof.jobs.length && proof.jobs.every(j => j.run_id === run.id &&
        j.head_sha === run.head_sha && j.run_attempt === run.run_attempt && j.conclusion === "success"));
      check(p.phases.every((name,i) => proof.jobs.find(j=>j.name===job(i))?.steps?.some(s =>
        s.name === name && s.conclusion === "success")));
      return {version,build,timestamp,release:root+"tag/"+tag,archive:assets.get(p.archive)};
    }
    return {...p,job,runs,verified};
  }
  return {platform};
})();

for (const block of document.querySelectorAll("[data-download-platform]")) {
  const p = betaPlatforms.platform(block.dataset.downloadPlatform);
  const el = role => block.querySelector('[data-role="'+role+'"]');
  let busy = false, last = 0;
  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    last = Date.now();
    for (const role of ["download","release"]) {
      el(role).hidden = true;
      el(role).removeAttribute("href");
    }
    el("sum").hidden = true;
    el("sum").textContent = "";
    try {
      const list = await p.runs();
      const published = await p.verified(list);
      if (!published) {
        el("version").textContent = "Noch keine bestätigte Freigabe.";
        return;
      }
      el("version").textContent = "Beta " + published.version + " · Build " + published.build;
      el("release").href = published.release;
      el("download").href = published.archive.browser_download_url;
      el("sum").textContent = "SHA-256 · " + published.archive.digest.slice(7);
      el("sum").hidden = el("release").hidden = el("download").hidden = false;
    } catch {
      el("version").textContent = "Freigabe derzeit nicht überprüfbar.";
    } finally { busy = false; }
  }
  const due = () => { if (Date.now() - last >= 600000) refresh(); };
  document.addEventListener("visibilitychange",due);
  window.addEventListener("pageshow",e=>{ if(e.persisted) refresh(); });
  setInterval(due, 60000);
  refresh();
}
