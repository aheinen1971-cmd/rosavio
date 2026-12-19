;(() => {
  const strings = /*ABOUT_STRINGS*/{};
  const lang = Services.locale.appLocaleAsBCP47.split("-")[0];
  const [page, slogan, title] = strings[lang] || strings.en;
  const get = id => document.getElementById(id);
  const html = tag => document.createElementNS("http://www.w3.org/1999/xhtml", tag);
  const heading = html("h1");
  heading.textContent = "Rosavio";
  const subtitle = html("p");
  subtitle.textContent = slogan;
  get("rightBox").prepend(heading, subtitle);

  const actions = document.createXULElement("hbox");
  actions.id = "rosavio-actions";
  const news = document.createXULElement("label", { is: "text-link" });
  news.textContent = title;
  news.setAttribute("href", "https://aheinen1971-cmd.github.io/rosavio/" + page + "#rosavio-news");
  actions.append(news);
  get("updateBox").after(actions);

  if (!AppConstants.MOZ_UPDATER || !window.gAppUpdater) {
    return;
  }
  const check = document.createXULElement("button");
  document.l10n.setAttributes(check, "update-checkForUpdatesButton");
  check.addEventListener("command", () => {
    if (get("updateDeck").selectedPanel?.id === "noUpdatesFound") {
      gAppUpdater.checkForUpdates();
    }
  });
  actions.prepend(check);

  const updater = gAppUpdater._appUpdater;
  if (!updater?.addListener) {
    return;
  }
  const bar = html("progress");
  bar.id = "rosavio-transfer";
  bar.setAttribute("aria-labelledby", "downloading");
  actions.before(bar);
  const render = (status, received, total) => {
    if (status === window.AppUpdater.STATUS.DOWNLOADING &&
        Number.isFinite(total) && total > 0 && Number.isFinite(received)) {
      bar.max = total;
      bar.value = received;
    } else {
      bar.removeAttribute("value");
    }
  };
  updater.addListener(render);
  window.addEventListener("unload", () => updater.removeListener(render), { once: true });
})();
