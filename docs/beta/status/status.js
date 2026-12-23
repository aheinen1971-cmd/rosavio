"use strict";
(() => {
  const repo = "aheinen1971-cmd/rosavio";
  const api = "https://api.github.com/repos/" + repo + "/actions/runs";
  const linux = new URLSearchParams(location.search).get("platform") === "linux";
  const key = linux ? "linux" : "windows";
  const platform = betaPlatforms.platform(key);
  const names = platform.phases;
  const labels = {
    success: "Erfolgreich", running: "Läuft gerade", waiting: "Ausstehend",
    failed: "Fehlgeschlagen", cancelled: "Abgebrochen", skipped: "Übersprungen",
    missing: "Nicht bestätigt", stopped: "Nicht gestartet"
  };
  const id = name => document.getElementById(name);
  const items = Array.from(document.querySelectorAll("#phases li"));
  id(key).setAttribute("aria-current","page");
  document.title = "Beta-Status · Rosavio für " + platform.label;
  id("source").href = "https://github.com/" + repo + "/tree/" + platform.branch;
  id("run").href = "https://github.com/" + repo + "/actions?query=branch%3A" + encodeURIComponent(platform.branch);
  id("latest").textContent = platform.label + " · Neuester Lauf";
  if (linux) {
    const phases = [
      ["Vorprüfung", "Öffentliche Linux-Stable und Update-Test bestätigen"],
      ["Linux-Build", "Browser aus geprüftem Firefox-Quellcode bauen"],
      ["Praxistest", "Archiv, Profil, blaue Rose und Tastenkürzel testen"],
      ["Signierung", "Linux-Update digital signieren"],
      ["Signaturprüfung", "Verändertes Paket muss abgewiesen werden"],
      ["Update-Test", "Lokal aktualisieren, neu starten und Profil prüfen"],
      ["Veröffentlichung", "Linux-Vorabversion und eigenen Update-Kanal freigeben"]
    ];
    items.forEach((item,i) => {
      item.querySelector("h3").textContent = phases[i][0];
      item.querySelector("p").textContent = phases[i][1];
    });
  }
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

  function stepState(step, finished) {
    if (step?.conclusion === "success") return "success";
    if (step?.conclusion === "skipped") return "skipped";
    if (step?.conclusion === "cancelled") return "cancelled";
    if (step?.conclusion === "neutral") return "missing";
    if (step?.conclusion) return "failed";
    if (finished) return step ? "missing" : "stopped";
    return step?.status === "in_progress" ? "running" : "waiting";
  }

  function stepsFor(run, result, target = platform) {
    if (!Array.isArray(result.jobs) || result.total_count !== result.jobs.length ||
        result.jobs.some(job => job.run_id !== run.id || job.head_sha !== run.head_sha ||
          job.run_attempt !== run.run_attempt)) throw Error("Inconsistent run");
    // Windows now checks Stable in a separate job before the original preflight.
    // Older runs have no admission job. Linux already maps its own first step.
    const admission = target.branch === "beta/windows" && result.jobs.find(j => j.name === "admission");
    return target.phases.map((name, i) => {
      if (i === 0 && admission && admission.conclusion !== "success") {
        const step = admission.steps?.find(s => ["failed", "cancelled"].includes(stepState(s, false))) ||
          admission.steps?.find(s => s.status === "in_progress");
        const state = stepState(admission.conclusion ? admission : step || admission, run.status === "completed");
        return {job:admission, step, state, stable:true};
      }
      const job = result.jobs.find(j => j.name === target.job(i));
      const step = job?.steps?.find(s => s.name === name);
      return {job, step, state:stepState(step, run.status === "completed" || job?.status === "completed")};
    });
  }

  const otherKey = linux ? "windows" : "linux";
  const other = betaPlatforms.platform(otherKey);
  const completed = new Map();

  // Finished jobs are immutable within a run attempt. Always recheck the branch.
  async function jobsFor(run) {
    const cacheKey = [run.id, run.run_attempt, run.updated_at, run.conclusion].join("/");
    if (completed.has(cacheKey)) return completed.get(cacheKey);
    const jobs = await get(api + "/" + run.id + "/jobs?per_page=100");
    if (run.status === "completed" && jobs.jobs?.length &&
        jobs.jobs.every(j => j.status === "completed" && j.run_id === run.id &&
          j.run_attempt === run.run_attempt && j.head_sha === run.head_sha)) {
      if (completed.size >= 4) completed.clear();
      completed.set(cacheKey, jobs);
    }
    return jobs;
  }

  function overview(which, run, steps = []) {
    const track = id(which).querySelector(".track");
    const states = steps.map(s => s.state);
    const done = states.filter(s => s === "success").length;
    const active = states.indexOf("running");
    const failed = states.indexOf("failed");
    const phase = ["Vorprüfung", "Build", "Praxistest", "Signierung",
      which === "linux" ? "Signaturprüfung" : "Vorgängerversion", "Update-Test", "Veröffentlichung"];
    if (steps[0]?.stable) phase[0] = "Stable-Prüfung";
    const bars = phase.map((_, i) => {
      const bar = document.createElement("i");
      bar.dataset.state = states[i] || "missing";
      return bar;
    });
    track.replaceChildren(...bars);
    id(which + "-count").textContent = run ? done + " von 7 erfolgreich" : "";
    let message = "Stand nicht abrufbar";
    if (run) {
      if (failed >= 0) message = phase[failed] + " fehlgeschlagen";
      else if (run.status === "completed") {
        message = run.conclusion === "success" ? (done === 7 ? "Alle Prüfungen bestanden" : "Prüfungen unvollständig")
          : run.conclusion === "cancelled" ? "Lauf abgebrochen"
          : run.conclusion === "skipped" ? "Lauf übersprungen" : "Lauf fehlgeschlagen";
      } else if (active >= 0) message = "Schritt " + (active + 1) + " · " + phase[active] + " läuft";
      else message = run.status === "in_progress" ? "Lauf aktiv" : "In der Warteschlange";
    }
    id(which + "-state").textContent = message;
  }

  async function refreshOther() {
    try {
      if (retryAt > Date.now()) throw Error("Rate limit");
      const [run] = await other.runs(get);
      if (!run) throw Error("No run");
      overview(otherKey, run, stepsFor(run, await jobsFor(run), other));
    } catch { overview(otherKey, null); }
  }

  // A later failure does not invalidate an older published version. No installer
  // is linked here. The Beta home page verifies downloads independently.
  function releaseMessage(message) {
    id("version").textContent = message;
    id("release").hidden = true;
    id("release").removeAttribute("href");
  }

  async function published(runs, latestJobs) {
    const result = await platform.verified(runs, latestJobs, get);
    if (!result) {
      releaseMessage("Noch keine bestätigte " + platform.label + "-Beta.");
      return;
    }
    id("version").textContent = "Beta " + result.version + " · " + date.format(result.timestamp) + " Uhr";
    id("release").href = result.release;
    id("release").hidden = false;
  }

  function render(run, result) {
    const finished = run.status === "completed";
    const steps = stepsFor(run, result);
    if (!linux) {
      items[0].querySelector("p").textContent = steps[0].stable
        ? "Windows-Stable für dieselbe Firefox-Version bestätigen"
        : "Freigaberegeln und Schnellaktionen";
    }
    overview(key, run, steps);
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
    } else if (current === 0 && steps[0].stable) {
      state = "running";
      heading = "Windows-Stable wird geprüft";
      detail = "Schritt 1 · Der Beta-Build wartet auf die bestätigte Stable-Freigabe für dieselbe Firefox-Version.";
    } else if (run.status === "in_progress") {
      state = "running";
      heading = current === 1 ? platform.label + "-Build läuft" : current === 6 ? "Veröffentlichung läuft" : "Beta-Lauf aktiv";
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
    const secondary = refreshOther();
    try {
      if (retryAt > Date.now()) throw Error("Rate limit");
      const runs = await platform.runs(get);
      const run = runs[0];
      if (!run) throw Error("No run");
      const jobs = await jobsFor(run);
      render(run, jobs);
      try {
        await published(runs, jobs);
      } catch {
        releaseMessage("Freigabe derzeit nicht überprüfbar.");
      }
    } catch {
      releaseMessage("Freigabe derzeit nicht überprüfbar.");
      overview(key, null);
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
      await secondary;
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
