// SPDX-License-Identifier: MPL-2.0
// Unprivileged editor. Profile access and validation remain in the parent actor.
window.RosavioControl = ({locale, changed, status, send, current, dirty, request, words, text}) => {
  const labels=(null /*CENTER*/)?.[locale];
  const de = locale === "de";
  const tr = (german, english) => de ? german : english;
  const $ = id => document.getElementById(id);
  const title = (labels?.[29] ?? tr("Schaltzentrum", "Control center"));
  document.title = title + " · Rosavio Beta";
  document.querySelector("h1").textContent = title;
  const globals = $("preferences");
  const opts = $("placement");
  for (const node of document.querySelectorAll("[data-de]")) {
    const index=Number(node.dataset.center);
    node.textContent=(index>=22&&index<=25?["← ","→ ","↑ ","↓ "][index-22]:"")+
      (labels?.[index] ?? (de ? node.dataset.de : node.dataset.en));
  }
  for (const icon of ["★","●","♥","✿","☀","⌂","♫","✉","⚙","↻","⌕","✓"]) $("icon").add(new Option(icon,icon));
  const engines = Array.from(globals.querySelectorAll("[name=engine]"));
  let preview, pending = false;
  function show(state, draft, index) {
    const {settings,slots} = state;
    const o = draft.options || {icon:"★", gesture:"", site:"", toolbar:false, menu:false};
    for (const id of ["icon","gesture","site"]) $(id).value = o[id];
    for (const id of ["toolbar","menu"]) $(id).checked = o[id];
    for (const option of $("gesture").options) {
      option.disabled = !!option.value && slots.some((s, i) => i !== index && s?.options.gesture === option.value);
    }
    $("compact").checked = settings.compact;
    $("accent").value = settings.accent;
    $("interval").value = settings.interval;
    for (const e of engines) e.checked = settings.engines.includes(e.value);
    $("total").textContent = slots.filter(Boolean).length + " / 32";
    $("apply").disabled = true;
    $("site").setCustomValidity("");
    $("preview").hidden = true;
    $("generalStatus").textContent = $("report").textContent = $("inspection").textContent = "";
    preview = null;
    pending = false;
    $("restore").value = "";
    const nav = $("slots"), selected = nav.children[index];
    const y = selected.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (y < 0 || y + selected.offsetHeight > nav.clientHeight) nav.scrollTop += y;
  }
  opts.addEventListener("input", () => {
    $("site").setCustomValidity("");
    changed();
  });
  globals.addEventListener("input", () => {
    pending = true;
    $("apply").disabled = false;
    status(text("Noch nicht gespeichert"));
  });
  function decorate(next, item, index) {
    const list = engines.filter(e => e.checked).map(e => e.value);
    if (list.length < 2) {
      $("general").open = true;
      $("generalStatus").textContent = (labels?.[30] ?? tr("Wähle mindestens zwei Suchdienste.", "Choose at least two providers."));
      engines[0].focus();
      return false;
    }
    $("generalStatus").textContent = "";
    next.settings = {engines:list, compact:$("compact").checked, accent:$("accent").value,
      interval:Number($("interval").value)};
    if (!item) return true;
    const site = $("site").value.trim();
    if (site) {
      try {
        if (!/^https:\/\/[^/\\\s?#@]+\/?$/i.test(site) || new URL(site).origin.length > 512) throw Error();
      } catch {
        $("site").setCustomValidity((labels?.[31] ?? tr("Nur die HTTPS-Adresse ohne Pfad eingeben.", "Enter the HTTPS origin without a path.")));
        $("site").reportValidity();
        return false;
      }
    }
    next.slots[index] = {...item, options:{toolbar:$("toolbar").checked, menu:$("menu").checked,
      site, icon:$("icon").value, gesture:$("gesture").value}};
    return true;
  }
  $("apply").onclick = () => {
    if (dirty()) {
      $("generalStatus").textContent = (labels?.[32] ?? tr("Speichere zuerst die Aktion. Die Optionen werden dabei übernommen.",
        "Save the action first. This also applies your preferences."));
      return;
    }
    const next = structuredClone(current());
    if (decorate(next, null)) send("Save", next);
  };
  $("backup").onclick = () => {
    const file = new Blob([JSON.stringify(current())], {type:"application/json"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "rosavio-beta-control.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  function invalid() {
    $("restore").disabled = false;
    preview = null;
    $("inspection").textContent = "";
    $("preview").hidden = true;
    $("report").textContent = (labels?.[33] ?? tr("Ungültige Sicherung. Nichts geändert.", "Invalid backup. Nothing changed."));
  }
  $("restore").onchange = async () => {
    const file = $("restore").files[0];
    invalid();
    if (!file) return;
    if (file.size > 1024 * 1024) return;
    try {
      const data = JSON.parse(await file.text());
      if (file !== $("restore").files[0]) return;
      $("report").textContent = "…";
      $("restore").disabled = true;
      request("Preview", data);
    } catch { invalid(); }
  };
  function review(data) {
    $("restore").disabled = false;
    preview = data;
    $("report").textContent = (labels?.[34] ?? tr("Vorschau · ", "Preview · "))+" · " + data.slots.filter(Boolean).length +
      " "+(labels?.[35] ?? tr(" Aktionen", " actions"));
    $("inspection").textContent = JSON.stringify(data, null, 2);
    $("preview").hidden = false;
  }
  $("replace").onclick = () => {
    if (!preview || !confirm((labels?.[36] ?? tr("Alle Aktionen und Optionen einschließlich Gesten ersetzen? Prüfe zuerst die Ziele. Es wird nichts gestartet.",
      "Replace all actions and settings including gestures? Check the destinations first. Nothing will run.")))) return;
    send("Save", {...preview, revision:current().revision});
  };
  return {show, decorate, review, invalid,
    pending:() => pending,
    busy(value) { globals.disabled = $("files").disabled = value; },
    titles:{search:(labels?.[8] ?? tr("Mehrfachsuche", "Multi-search")), timer:(labels?.[37] ?? tr("Neuladen starten / stoppen", "Toggle auto-reload"))}};
};
