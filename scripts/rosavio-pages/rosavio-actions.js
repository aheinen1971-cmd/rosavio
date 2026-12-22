/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. https://mozilla.org/MPL/2.0/ */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const {locale, dir, text} = RosavioWorkspaceL10n.forLocale(navigator.language);
  const words = rosavioActionWords(locale);
  const titles = {
    openTab:words.web, home:text("Meine Startseite"), notes:text("Meine Notizen"),
    zoomIn:words.plus, zoomOut:words.minus, reader:words.reader,
    speak:text("Offline vorlesen"), qr:text("Webseite als QR-Code"),
  };
  const last = ["reader", "speak", "qr"];
  const address = text("Webadresse (https://…)");
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.title = words.title + " · Rosavio";
  for (const el of document.querySelectorAll("[data-text]")) el.textContent = text(el.dataset.text);
  for (const el of document.querySelectorAll("[data-word]")) el.textContent = words[el.dataset.word];
  $("slots").setAttribute("aria-label", words.title);
  let state, draft, index = 0, dirty = false, busy = false, keys = [];
  const control = window.RosavioControl?.({
    locale, changed, status, send, current:() => state, dirty:() => dirty, request, words, text
  });
  const limit = control ? 12 : 6;
  if (control) {
    Object.assign(titles, control.titles);
    last.push(...Object.keys(control.titles));
  }
  const unsaved = () => dirty || control?.pending();
  function request(op, detail = null) {
    document.dispatchEvent(new CustomEvent("RosavioActions" + op, {detail}));
  }
  function status(message) { $("status").textContent = message; }
  function changed() {
    dirty = true;
    $("save").disabled = false;
    status(text("Noch nicht gespeichert"));
  }
  function controls() {
    control?.busy(busy || !state);
    $("editor").disabled = busy || !state;
    $("keyboard").disabled = busy || !state;
    for (const button of $("slots").children) button.disabled = busy;
    $("reload").disabled = busy;
  }
  function button(label, content, callback) {
    const node = document.createElement("button");
    node.type = "button";
    node.title = label;
    node.setAttribute("aria-label", label);
    node.textContent = content;
    node.addEventListener("click", callback);
    return node;
  }
  function renderSteps(focus) {
    $("steps").replaceChildren();
    const steps = draft.steps;
    $("count").textContent = steps.length + " / " + limit;
    $("add").disabled = steps.length >= limit || last.includes(steps.at(-1).action);
    steps.forEach((step, i) => {
      const row = document.createElement("li");
      const select = document.createElement("select");
      select.setAttribute("aria-label", words.steps + " " + (i + 1));
      for (const [action, title] of Object.entries(titles)) {
        const option = new Option(title, action);
        option.disabled = last.includes(action) && i !== steps.length - 1;
        select.add(option);
      }
      select.value = step.action;
      select.addEventListener("change", () => {
        steps[i] = select.value === "openTab" ? {action:"openTab", url:""} : {action:select.value};
        changed();
        renderSteps(i);
      });
      row.append(select);
      for (const [offset, label, icon] of [[-1,"Nach oben","↑"],[1,"Nach unten","↓"]]) {
        const j = i + offset;
        const move = button(text(label) + " · " + (i + 1), icon, () => {
          [steps[i], steps[j]] = [steps[j], steps[i]];
          changed();
          renderSteps(j);
        });
        move.disabled = !steps[j] || last.includes(step.action) || last.includes(steps[j]?.action);
        row.append(move);
      }
      const remove = button(text("Entfernen") + " · " + (i + 1), "×", () => {
        steps.splice(i, 1);
        changed();
        renderSteps(Math.min(i, steps.length - 1));
      });
      remove.disabled = steps.length === 1;
      row.append(remove);
      if (step.action === "openTab") {
        const input = document.createElement("input");
        input.type = "url";
        input.dir = "ltr";
        input.required = true;
        input.maxLength = 2048;
        input.placeholder = "https://…";
        input.setAttribute("aria-label", address + " · " + (i + 1));
        input.value = step.url;
        input.addEventListener("input", () => {
          step.url = input.value.trim();
          input.setCustomValidity("");
          changed();
        });
        row.append(input);
      }
      $("steps").append(row);
      if (focus === i) select.focus();
    });
  }
  function binding() {
    $("binding").textContent = keys[index] || words.keys + " —";
  }
  function mayDiscard() {
    return !busy && (!unsaved() || confirm(text("Ungespeicherte Änderungen verwerfen?")));
  }
  // Prompt only before changing slots or reloading. A successful read or save
  // has already been accepted and must finish resetting the editor.
  function show(next) {
    index = next;
    dirty = false;
    $("slots").replaceChildren();
    state.slots.forEach((item, i) => {
      const label = item?.name || words.empty;
      const node = button("Rosavio " + (i + 1) + " · " + label, "", () => {
        if (index !== i && mayDiscard()) { show(i); $("name").focus(); }
      });
      const number = document.createElement("b"), name = document.createElement("span");
      number.textContent = i + 1;
      name.dir = "auto";
      name.textContent = label;
      node.append(number, name);
      if (index === i) node.setAttribute("aria-current", "true");
      $("slots").append(node);
    });
    draft = structuredClone(state.slots[index] || {name:"", steps:[{action:"openTab", url:""}]});
    control?.show(state, draft, index);
    $("name").value = draft.name;
    $("name").setCustomValidity("");
    $("slot").textContent = "Rosavio " + (index + 1);
    $("delete").disabled = !state.slots[index];
    $("save").disabled = true;
    $("reload").hidden = true;
    status("");
    binding();
    renderSteps();
    controls();
  }
  function send(op, data) {
    busy = true;
    controls();
    status(text("Wird geladen …"));
    request(op, data);
  }
  function save(item) {
    const next = structuredClone(state);
    next.slots[index] = item;
    if (control && !control.decorate(next, item, index)) return;
    send("Save", next);
  }
  $("name").addEventListener("input", () => {
    $("name").setCustomValidity("");
    draft.name = $("name").value.trim();
    changed();
  });
  $("add").onclick = () => {
    draft.steps.push({action:"openTab", url:""});
    changed();
    renderSteps(draft.steps.length - 1);
  };
  $("form").onsubmit = event => {
    event.preventDefault();
    if (!dirty || busy) return;
    if (!draft.name) {
      $("name").setCustomValidity(text("Name"));
      $("name").reportValidity();
      return;
    }
    for (const input of $("steps").querySelectorAll("input")) {
      try {
        const url = new URL(input.value);
        if (!/^https?:\/\/[^/\\\s]/i.test(input.value) || url.username || url.password ||
            input.value.includes("\\") || url.href.length > 2048) throw Error();
      } catch {
        input.setCustomValidity(address);
        input.reportValidity();
        return;
      }
    }
    save(draft);
  };
  $("delete").onclick = () => {
    if (confirm(words.remove + "\n" + state.slots[index].name)) save(null);
  };
  $("reload").onclick = () => {
    if (mayDiscard()) send("Read");
  };
  $("keyboard").onclick = () => request("Keyboard");
  window.addEventListener("focus", () => { if (state) request("Keys"); });
  window.addEventListener("beforeunload", event => {
    if (unsaved() || busy && state) event.preventDefault();
  });
  document.addEventListener("RosavioActionsResult", event => {
    const {op, result} = event.detail;
    if (op === "Preview") { control?.review(result); return; }
    if (op === "Keys") { keys = result; binding(); return; }
    if (op !== "Read" && op !== "Save") return;
    busy = false;
    if (result.conflict) {
      controls();
      status(words.conflict);
      $("reload").hidden = false;
      return;
    }
    state = result;
    dirty = false;
    show(index);
    if (op === "Save") status(words.saved);
    request("Keys");
  });
  document.addEventListener("RosavioActionsError", event => {
    if (event.detail === "Preview") { control?.invalid(); return; }
    if (event.detail === "Keys") return;
    if (event.detail !== "Keyboard") {
      busy = false;
      controls();
      $("reload").hidden = false;
    }
    status(words.failed);
  });
  send("Read");
})();
