// SPDX-License-Identifier: MPL-2.0
// Run the editor's message and navigation handlers with a small in-memory DOM.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

function editor() {
  const elements = new Map(), prompts = [], messages = [];
  class Element extends EventTarget {
    children = [];
    setAttribute() {}
    setCustomValidity() {}
    focus() {}
    append(...items) { this.children.push(...items); }
    replaceChildren() { this.children = []; }
    add(item) { this.append(item); }
    querySelectorAll() { return []; }
  }
  function get(id) {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  }
  const document = Object.assign(new Element(), {
    documentElement: {}, getElementById:get, createElement:()=>new Element(),
  });
  const window = new Element();
  let pending = false, accept = false, save;
  window.RosavioControl = api => {
    save = () => api.send("Save", api.current());
    return {titles:{}, busy() {}, pending:()=>pending, show() { pending = false; }};
  };
  for (const op of ["Save", "Read", "Keys"]) {
    document.addEventListener("RosavioActions" + op, () => messages.push(op));
  }
  const source = readFileSync(new URL("../scripts/rosavio-pages/rosavio-actions.js", import.meta.url), "utf8");
  vm.runInNewContext(source, {
    document, window, CustomEvent, structuredClone, Option:Element, navigator:{language:"de"},
    RosavioWorkspaceL10n:{forLocale:()=>({locale:"de", dir:"ltr", text:t=>t})},
    rosavioActionWords:()=>({saved:"Gespeichert"}),
    confirm:msg=>{ prompts.push(msg); return accept; },
  });
  const data = {revision:0, slots:Array(32).fill(null)};
  const reply = (op, result=data) => document.dispatchEvent(
    new CustomEvent("RosavioActionsResult", {detail:{op,result}}));
  reply("Read");
  return {get, prompts, messages, reply, save, change(){ pending = true; },
    allow(){ accept = true; }, switchSlot(){ get("slots").children[31].dispatchEvent(new Event("click")); }};
}

test("saving preferences completes without a discard dialog or a stuck editor", () => {
  const ui = editor();
  ui.change();
  ui.save();
  assert.equal(ui.get("editor").disabled, true);
  ui.reply("Save");
  assert.deepEqual(ui.prompts, []);
  assert.equal(ui.get("editor").disabled, false);
  assert.equal(ui.get("status").textContent, "Gespeichert");
  ui.switchSlot();
  assert.equal(ui.get("slot").textContent, "Rosavio 32");
  assert.deepEqual(ui.prompts, []);
});

test("cancel keeps the draft, a confirmed reload after a conflict prompts only once", () => {
  const ui = editor();
  ui.change();
  ui.switchSlot();
  assert.equal(ui.prompts.length, 1);
  assert.equal(ui.get("slot").textContent, "Rosavio 1");
  ui.save();
  ui.reply("Save", {conflict:true});
  assert.equal(ui.get("reload").hidden, false);
  ui.allow();
  ui.get("reload").onclick();
  assert.equal(ui.messages.at(-1), "Read");
  ui.reply("Read");
  assert.equal(ui.prompts.length, 2);
  assert.equal(ui.get("editor").disabled, false);
});
