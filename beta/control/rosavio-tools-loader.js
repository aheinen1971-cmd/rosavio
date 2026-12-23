// SPDX-License-Identifier: MPL-2.0
// Leave the UI, storage and watcher unloaded until an explicit chrome command.
window.addEventListener("load", async () => {
  const cmd = document.getElementById("cmd_rosavioTools");
  const item = document.getElementById("menu_rosavioTools");
  const de = Services.locale.appLocaleAsBCP47.startsWith("de");
  const title = de ? "Rosavio · Werkzeuge" : "Rosavio · Tools";
  item.setAttribute("label", title + "…");
  const blocked = () => window.closed || PrivateBrowsingUtils.isWindowPrivate(window);
  if (!blocked()) cmd.removeAttribute("disabled");
  let tools;
  function show(event) {
    if (!event.isTrusted || event.target !== event.currentTarget || blocked()) return;
    if (event.target !== cmd) PanelUI.hide();
    try {
      if (!tools) {
        const { createTools } = ChromeUtils.importESModule("resource:///actors/RosavioTools.sys.mjs");
        tools = createTools(window, de, {
          engine: ChromeUtils.importESModule("resource:///actors/RosavioActionEngine.sys.mjs"),
          actions: ChromeUtils.importESModule("resource:///actors/RosavioActionsParent.sys.mjs").RosavioActionsParent,
          blocked, prefs: Services.prefs, prompt: Services.prompt
        });
      }
      tools.open();
    } catch (error) {
      Cu.reportError(error);
      Services.prompt.alert(window, title, de ? "Werkzeuge nicht verfügbar." : "Tools unavailable.");
    }
  }
  cmd.addEventListener("command", show);
  await PanelUI.ensureReady();
  if (window.closed) return;
  const button = PanelUI.mainView.querySelector("#appMenu-rosavio-tools");
  button.setAttribute("label", title);
  button.disabled = blocked();
  button.addEventListener("command", show);
}, {once:true});
