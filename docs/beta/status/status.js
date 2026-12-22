"use strict";
(() => {
  const repo = "aheinen1971-cmd/rosavio";
  const api = "https://api.github.com/repos/" + repo + "/actions/runs";
  const path = ".github/workflows/rosavio-windows-beta.yml";
  const names = [
    "Check release boundaries and quick actions",
    "Build Windows Beta from verified Firefox source",
    "Test setup, browser, profile location, shortcuts and uninstall",
    "Sign only a validated Rosavio Beta MAR",
    "Get the previous verified Beta for upgrade testing",
    "Verify the native signature and test upgrade from the previous Beta",
    "Publish only a Beta prerelease and advance the separate Beta feed"
  ];
  const labels = {
    success: "Erfolgreich", running: "Läuft gerade", waiting: "Ausstehend",
    failed: "Fehlgeschlagen", cancelled: "Abgebrochen", skipped: "Übersprungen",
    missing: "Nicht bestätigt", stopped: "Nicht gestartet"
  };
  const id = name => document.getElementById(name);
  const items = Array.from(document.querySelectorAll("#phases li"));
  const titles = items.map(item => item.querySelector("h3").textContent);
  const fields = items.map((item, index) => {
    const row = document.createElement("div");
    row.className = "outcome";
    const field = document.createElement("span");
    field.className = "badge";
    field.textContent = "Wird geprüft";
    const time = document.createElement("small");
    row.append(field, time);
    item.append(row);

    // One segment per check, starting at twelve o'clock and proceeding clockwise.
    const arc = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const length = 2 * Math.PI * 94;
    arc.setAttribute("cx","100");
    arc.setAttribute("cy","100");
    arc.setAttribute("r","94");
    arc.setAttribute("transform","rotate(" + (-86 + 360 * index / names.length) + " 100 100)");
    arc.setAttribute("stroke-dasharray", (length / names.length - 13) + " " + length);
    id("ring").append(arc);
    return {field, time, arc};
  });
  const duration = (start, end) => {
    let seconds = Math.round((Date.parse(end) - Date.parse(start)) / 1000);
    if (!Number.isFinite(seconds) || seconds < 0) return "";
    if (!seconds) return "< 1 s";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    seconds %= 60;
    if (hours) return hours + " h " + minutes + " min";
    return (minutes ? minutes + " min " : "") + seconds + " s";
  };
  const date = new Intl.DateTimeFormat("de-DE", {
    timeZone:"Europe/Berlin", dateStyle:"medium", timeStyle:"short"
  });
  const interval = 5 * 60 * 1000;
  let busy = false, lastRequest = 0, lastSuccess = 0, retryAt = 0;

  async function get(url) {
    const response = await fetch(url, {
      credentials:"omit", cache:"no-store", redirect:"error", signal:AbortSignal.timeout(12000)
    });
    if (response.status === 403 || response.status === 429) {
      const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
      retryAt = reset > Date.now() ? reset : Date.now() + interval;
    }
    if (!response.ok) throw Error("GitHub");
    return response.json();
  }

  function valid(run) {
    return run.path === path && run.head_branch === "beta/windows" &&
      ["push","workflow_dispatch"].includes(run.event) && run.head_repository?.full_name === repo &&
      Number.isSafeInteger(run.id) && Number.isSafeInteger(run.run_number) &&
      Number.isSafeInteger(run.run_attempt) && /^[a-f0-9]{40}$/.test(run.head_sha) &&
      Number.isFinite(Date.parse(run.run_started_at || run.created_at));
  }

  function stepState(step, finished) {
    if (step?.conclusion === "success") return "success";
    if (step?.conclusion === "skipped") return "skipped";
    if (step?.conclusion === "cancelled") return "cancelled";
    if (step?.conclusion === "neutral") return "missing";
    if (step?.conclusion) return "failed";
    if (finished) return step ? "missing" : "stopped";
    return step?.status === "in_progress" ? "running" : "waiting";
  }

  function stepsFor(run, result) {
    if (!Array.isArray(result.jobs) || result.total_count !== result.jobs.length ||
        result.jobs.some(job => job.run_id !== run.id || job.head_sha !== run.head_sha ||
          job.run_attempt !== run.run_attempt)) throw Error("Inconsistent run");
    return names.map((name, i) => {
      const job = result.jobs.find(j => j.name === (i === 6 ? "prerelease" : "windows"));
      const step = job?.steps?.find(s => s.name === name);
      return {job, step, state:stepState(step, run.status === "completed" || job?.status === "completed")};
    });
  }

  // A later failure does not invalidate an older published version. No installer
  // is linked here. The Beta home page verifies downloads independently.
  function releaseMessage(message) {
    id("version").textContent = message;
    id("release").hidden = true;
    id("release").removeAttribute("href");
  }

  async function published(runs, latest, latestJobs) {
    const successes = runs.filter(r => r.status === "completed" && r.conclusion === "success");
    if (!successes.length) {
      releaseMessage("Noch keine bestätigte Windows-Beta.");
      return;
    }
    const response = await fetch("https://raw.githubusercontent.com/" + repo +
      "/rosavio-beta-feed/rosavio-beta-win64.xml", {
      credentials:"omit", cache:"no-store", redirect:"error", signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error("Feed");
    const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
    const update = xml.querySelector("updates > update");
    const build = update?.getAttribute("buildID");
    const version = update?.getAttribute("appVersion");
    const patch = update?.querySelector("patch");
    const tag = "rosavio-beta-win64-" + build;
    const root = "https://github.com/" + repo + "/releases/";
    const base = root + "download/" + tag + "/";
    if (xml.documentElement.nodeName !== "updates" || xml.documentElement.children.length !== 1 ||
        !/^\d{14}$/.test(build) || !/^\d+\.\d+(\.\d+)?$/.test(version) ||
        update.children.length !== 1 || patch?.getAttribute("type") !== "complete" ||
        patch.getAttribute("URL") !== base + "rosavio-beta-win64.mar" ||
        patch.getAttribute("hashFunction") !== "sha512" ||
        !/^[a-f0-9]{128}$/.test(patch.getAttribute("hashValue"))) throw Error("Unconfirmed feed");
    const rel = await get("https://api.github.com/repos/" + repo + "/releases/tags/" + tag);
    const assets = ["Rosavio-Beta-Setup.exe","rosavio-beta-win64.mar","rosavio-beta-win64.xml","SHA256SUMS.txt","upstream.json"];
    const timestamp = Date.parse(rel.published_at);
    const run = successes.find(r => r.head_sha === rel.target_commitish &&
      Date.parse(r.run_started_at) <= timestamp && timestamp <= Date.parse(r.updated_at));
    if (!run || rel.tag_name !== tag || rel.prerelease !== true || rel.draft !== false ||
        rel.assets.length !== assets.length || !assets.every(name => rel.assets.some(a =>
          a.name === name && a.state === "uploaded" && a.size > 0 && a.browser_download_url === base + name &&
          /^sha256:[a-f0-9]{64}$/.test(a.digest)))) throw Error("Unconfirmed release");
    const proof = run.id === latest.id ? latestJobs : await get(api + "/" + run.id + "/jobs?per_page=100");
    if (!stepsFor(run,proof).every(s => s.state === "success") ||
        !proof.jobs.every(job => job.conclusion === "success")) throw Error("Incomplete checks");
    id("version").textContent = "Beta " + version + " · " + date.format(timestamp) + " Uhr";
    id("release").href = root + "tag/" + tag;
    id("release").hidden = false;
  }

  function render(run, result) {
    const finished = run.status === "completed";
    const steps = stepsFor(run, result);
    const states = steps.map(s => s.state);
    const done = states.filter(s => s === "success").length;
    const current = states.indexOf("running");
    const failed = states.indexOf("failed");
    let state = "waiting", heading = "In der Warteschlange", detail = "GitHub bereitet den nächsten Schritt vor.";
    if (finished) {
      if (run.conclusion === "success" && done === names.length) {
        state = "success";
        heading = "Alle Prüfungen bestanden";
        detail = "Die Veröffentlichung auf GitHub war erfolgreich.";
      } else if (run.conclusion === "cancelled" || run.conclusion === "skipped") {
        state = "cancelled";
        heading = run.conclusion === "cancelled" ? "Lauf abgebrochen" : "Lauf übersprungen";
        detail = "Aus diesem Lauf ist keine neue Freigabe bestätigt.";
      } else if (["failure","timed_out","startup_failure","action_required"].includes(run.conclusion) || failed >= 0) {
        state = "failed";
        heading = run.conclusion === "timed_out" ? "Zeitlimit erreicht" : failed >= 0 ? titles[failed] + " fehlgeschlagen" : "Lauf fehlgeschlagen";
        detail = failed >= 0 ? "Schritt " + (failed + 1) + " von 7 · " +
          (failed === 2 ? "Der Browser wurde gebaut. Die Freigabe steht noch aus." :
           items[failed].querySelector("p").textContent) : "Die Ursache steht im GitHub-Protokoll.";
      } else {
        state = "missing";
        heading = "Freigabe nicht bestätigt";
        detail = "Für diesen Lauf fehlen eindeutige Ergebnisse.";
      }
    } else if (run.status === "in_progress") {
      state = "running";
      heading = current === 1 ? "Windows-Build läuft" : current === 6 ? "Veröffentlichung läuft" : "Beta-Lauf aktiv";
      detail = current >= 0 ? "Schritt " + (current + 1) + " · " + titles[current] : "GitHub verarbeitet den Lauf.";
    }
    id("headline").textContent = heading;
    id("headline").dataset.state = state;
    id("detail").textContent = detail;
    id("count").textContent = done + " von 7 erfolgreich";
    id("meter").value = done;
    id("meter").hidden = false;
    id("when").textContent = "Start am " + date.format(new Date(run.run_started_at || run.created_at)) + " Uhr";
    const elapsed = duration(run.run_started_at, run.updated_at);
    id("elapsed").textContent = finished && elapsed && run.run_attempt === 1 ? "Dauer · " + elapsed : "";
    id("run").textContent = "GitHub-Lauf #" + run.run_number + (run.run_attempt > 1 ? " · Versuch " + run.run_attempt : "") + " ↗";
    id("run").href = "https://github.com/" + repo + "/actions/runs/" + run.id;
    if (failed >= 0 && Number.isSafeInteger(steps[failed].job?.id) && Number.isSafeInteger(steps[failed].step?.number)) {
      id("run").href += "/job/" + steps[failed].job.id + "#step:" + steps[failed].step.number + ":1";
      id("run").textContent = "Fehlerprotokoll · Lauf #" + run.run_number + " ↗";
    }
    states.forEach((s,i) => {
      items[i].dataset.state = s;
      const {arc, time, field} = fields[i];
      arc.dataset.state = s;
      field.textContent = labels[s];
      const step = steps[i].step;
      time.textContent = step && ["success","failed","cancelled"].includes(s) ?
        duration(step.started_at, step.completed_at) : "";
    });
    lastSuccess = Date.now();
    id("stamp").textContent = "Zuletzt abgerufen am " + date.format(lastSuccess) + " Uhr · Berliner Zeit";
    id("notice").hidden = true;
  }

  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    lastRequest = Date.now();
    id("refresh").disabled = true;
    releaseMessage("Freigabe wird geprüft …");
    try {
      if (retryAt > Date.now()) throw Error("Rate limit");
      const data = await get(api + "?branch=beta%2Fwindows&per_page=100");
      const runs = data.workflow_runs.filter(valid).sort((a,b) => b.run_number - a.run_number);
      const run = runs[0];
      if (!run) throw Error("No run");
      const jobs = await get(api + "/" + run.id + "/jobs?per_page=100");
      render(run, jobs);
      try {
        await published(runs, run, jobs);
      } catch {
        releaseMessage("Freigabe derzeit nicht überprüfbar.");
      }
    } catch {
      releaseMessage("Freigabe derzeit nicht überprüfbar.");
      id("headline").textContent = lastSuccess ? "Letzter bekannter Stand" : "Status derzeit nicht abrufbar";
      id("headline").dataset.state = "missing";
      id("detail").textContent = "";
      id("notice").textContent = retryAt > Date.now()
        ? "GitHub begrenzt die Abfragen. Erneut möglich ab " + date.format(retryAt) + " Uhr."
        : "GitHub liefert gerade keine bestätigten Daten. Das bedeutet nicht, dass der Build fehlgeschlagen ist.";
      id("notice").hidden = false;
      fields.forEach(({field, arc},i) => {
        if (!lastSuccess || items[i].dataset.state === "running") {
          items[i].dataset.state = arc.dataset.state = "missing";
          field.textContent = lastSuccess ? "Zuletzt aktiv" : "Unbekannt";
        }
      });
    } finally {
      busy = false;
      id("refresh").disabled = false;
    }
  }

  function updateIfDue() {
    if (Date.now() - lastRequest >= interval && Date.now() >= retryAt) refresh();
  }
  id("refresh").addEventListener("click", refresh);
  document.addEventListener("visibilitychange", updateIfDue);
  window.addEventListener("pageshow", updateIfDue);
  setInterval(updateIfDue, 30000);
  refresh();
})();
