/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. https://mozilla.org/MPL/2.0/ */
window.addEventListener("load", async () => {
  const { RosavioActionsParent: actions } =
    ChromeUtils.importESModule("resource:///actors/RosavioActionsParent.sys.mjs");
  const strings = {};
  Services.scriptloader.loadSubScript("chrome://browser/content/rosavio-actions-l10n.js", strings, "UTF-8");
  const words = strings.rosavioActionWords(Services.locale.appLocaleAsBCP47);
  const byId = id => document.getElementById(id);
  const isPrivate = PrivateBrowsingUtils.isWindowPrivate(window);
  const menu = byId("rosavio-actions-menu");
  const manage = byId("rosavio-actions-manage");
  const keyboard = byId("rosavio-actions-keyboard");
  const title = "Rosavio · " + words.title;
  menu.setAttribute("label", title);
  menu.disabled = isPrivate;
  manage.setAttribute("label", words.edit + "…");
  keyboard.setAttribute("label", words.keys + "…");

  function bind(node, callback) {
    node.addEventListener("command", event => {
      if (!isPrivate && event.isTrusted && event.target === node && !node.disabled) callback();
    });
  }
  function editor() {
    openTrustedLinkIn(window.RosavioControlHost ? "about:rosavio-control" : "about:rosavio-actions", "tab");
  }
  bind(manage, editor);
  bind(keyboard, () => openTrustedLinkIn("about:keyboard", "tab"));

  const commands = Array.from({length:actions.slotCount}, (_, index) => {
    const command = byId("cmd_rosavioAction" + (index + 1));
    bind(command, () => actions.run(window, index).catch(() => {
      if (!window.closed) Services.prompt.alert(window, title, words.failed);
    }));
    return command;
  });
  function labels(names) {
    commands.forEach((command, i) => {
      const prefix = "Rosavio " + (i + 1);
      const name = names[i];
      byId("menu_rosavioAction" + (i + 1)).setAttribute("label",
        prefix + " · " + (name || words.empty));
      if (name) command.removeAttribute("disabled");
      else command.setAttribute("disabled", "true");
    });
  }
  labels([]);
  if (!isPrivate) {
    const refresh = async () => {
      try {
        const names = await actions.names(window);
        if (!window.closed) labels(names);
      } catch {
        if (!window.closed) labels([]);
      }
    };
    Services.obs.addObserver(refresh, "rosavio-actions-changed");
    window.addEventListener("unload", () =>
      Services.obs.removeObserver(refresh, "rosavio-actions-changed"), {once:true});
    refresh();
  }
  await PanelUI.ensureReady();
  const button = PanelUI.mainView.querySelector("#appMenu-rosavio-actions");
  button.setAttribute("label", window.RosavioControlHost?.title || words.title);
  button.disabled = isPrivate;
  bind(button, () => {
    PanelUI.hide();
    editor();
  });
}, {once:true});
