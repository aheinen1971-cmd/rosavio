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
    success: "✓ Erfolgreich", running: "Läuft gerade", waiting: "Ausstehend",
    failed: "Fehlgeschlagen", cancelled: "Abgebrochen", skipped: "Übersprungen",
    missing: "Nicht bestätigt", stopped: "Nicht gestartet"
  };
  const id = name => document.getElementById(name);
  const items = Array.from(document.querySelectorAll("#phases li"));
  const titles = items.map(item => item.textContent);
  const fields = items.map(item => {
    const field = document.createElement("span");
    item.append(field);
    return field;
  });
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

  function render(run, result) {
    if (!Array.isArray(result.jobs) || result.total_count !== result.jobs.length ||
        result.jobs.some(job => job.run_id !== run.id || job.head_sha !== run.head_sha ||
          job.run_attempt !== run.run_attempt)) throw Error("Inconsistent run");
    const finished = run.status === "completed";
    const states = names.map((name, i) => {
      const job = result.jobs.find(j => j.name === (i === 6 ? "prerelease" : "windows"));
      const step = job?.steps?.find(s => s.name === name);
      return stepState(step, finished || job?.status === "completed");
    });
    const done = states.filter(s => s === "success").length;
    const current = states.indexOf("running");
    const failed = states.indexOf("failed");
    let state = "waiting", heading = "In der Warteschlange", detail = "GitHub bereitet den nächsten Schritt vor.";
    if (finished) {
      if (run.conclusion === "success" && done === names.length) {
        state = "success";
        heading = "Beta veröffentlicht";
        detail = "Alle sieben Schritte sind erfolgreich abgeschlossen. Den geprüften Download findest du auf der Beta-Startseite.";
      } else if (run.conclusion === "cancelled" || run.conclusion === "skipped") {
        state = "cancelled";
        heading = run.conclusion === "cancelled" ? "Lauf abgebrochen" : "Lauf übersprungen";
        detail = "Aus diesem Lauf ist keine neue Freigabe bestätigt.";
      } else if (["failure","timed_out","startup_failure","action_required"].includes(run.conclusion) || failed >= 0) {
        state = "failed";
        heading = run.conclusion === "timed_out" ? "Zeitlimit erreicht" : "Lauf fehlgeschlagen";
        detail = failed >= 0 ? "Betroffener Schritt „" + titles[failed] + "“." : "Die Ursache steht im GitHub-Protokoll.";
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
    id("run").textContent = "GitHub-Lauf #" + run.run_number + (run.run_attempt > 1 ? " · Versuch " + run.run_attempt : "") + " ↗";
    id("run").href = "https://github.com/" + repo + "/actions/runs/" + run.id;
    states.forEach((s,i) => {
      items[i].dataset.state = s;
      fields[i].textContent = labels[s];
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
    try {
      if (retryAt > Date.now()) throw Error("Rate limit");
      const data = await get(api + "?branch=beta%2Fwindows&per_page=20");
      const run = data.workflow_runs.filter(valid).sort((a,b) => b.run_number - a.run_number)[0];
      if (!run) throw Error("No run");
      render(run, await get(api + "/" + run.id + "/jobs?per_page=100"));
    } catch {
      id("headline").textContent = lastSuccess ? "Letzter bekannter Stand" : "Status derzeit nicht abrufbar";
      id("headline").dataset.state = "missing";
      id("detail").textContent = "";
      id("notice").textContent = retryAt > Date.now()
        ? "GitHub begrenzt die Abfragen. Erneut möglich ab " + date.format(retryAt) + " Uhr."
        : "GitHub liefert gerade keine bestätigten Daten. Das bedeutet nicht, dass der Build fehlgeschlagen ist.";
      id("notice").hidden = false;
      fields.forEach((field,i) => {
        if (!lastSuccess || items[i].dataset.state === "running") {
          items[i].dataset.state = "missing";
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
