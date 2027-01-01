"use strict";
// Only run in an isolated package-test profile. Never invoke a menu command.
async function inspectMenus() {
  await gBrowserInit.delayedStartupPromise;
  await document.l10n.ready;
  const byId = id => document.getElementById(id);
  const bar = byId("main-menubar");
  const menus = {
    "file-menu":"menu_newNavigatorTab", "edit-menu":"menu_undo",
    "view-menu":"viewToolbarsMenu", "history-menu":"menu_showAllHistory",
    bookmarksMenu:"bookmarksShowAll", "profiles-menu":"menu_newProfile",
    "tools-menu":"menu_openFirefoxView", helpMenu:"aboutName"
  };
  const wait = () => new Promise(resolve => setTimeout(resolve, 40));
  const rows = [];
  const visible = el => !el.hidden && getComputedStyle(el).display !== "none";
  for (const [id, anchor] of Object.entries(menus)) {
    const menu = byId(id);
    if (!menu || menu.parentElement !== bar || !menu.menupopup) throw Error("Missing " + id);
    const popup = menu.menupopup;
    const profile = id === "profiles-menu";
    const disabled = profile && menu.hidden;
    if (disabled) {
      // A standalone -profile session has no registered group profile.
      const ids = ["menu-profiles-menu","menu-profiles-new-profile","menu-profiles-manage-profiles"];
      const msgs = await document.l10n.formatMessages(ids.map(id => ({id})));
      if (!popup.contains(byId(anchor)) || !popup.contains(byId("menu_manageProfiles")) ||
          msgs.some(m => !m?.attributes?.some(a => a.name === "label" && a.value.trim())))
        throw Error("Missing profile menu commands or translations");
      // Exercise the real popup only in this test window. No profile creation,
      // selection, preference writes, or change to profile-management policy.
      if (!Services.policies.isAllowed("profileManagement")) throw Error("Profile menu forbidden");

    }
    const hiddenAttribute = menu.getAttribute("hidden");
    try {
      if (disabled) menu.hidden = false;
      if (!visible(menu) || !menu.label?.trim()) throw Error("Hidden or unnamed " + id);
      popup.openPopupAtScreen(120,100,false);
      for (let n=0; n<50 && popup.state !== "open"; n++) await wait();
      await wait();
      const items = [...popup.children].filter(e => ["menu","menuitem"].includes(e.localName) && visible(e));
      if (popup.state !== "open" || !items.includes(byId(anchor)) ||
          items.some(e => e.id && !e.label?.trim())) throw Error("Missing menu entries in " + id);
      if (!matchMedia("(forced-colors: active)").matches &&
          !getComputedStyle(popup).getPropertyValue("--rv-menu-accent").trim())
        throw Error("Missing rose palette " + id);
      if (items.some(e => e.id === "menu_FileRestartItem")) throw Error("Developer restart visible");
      if (["tools-menu","helpMenu"].includes(id) && !byId(anchor).label.includes("Rosavio"))
        throw Error("Incorrect desktop brand " + id);
      if (profile && !items.includes(byId("menu_manageProfiles"))) throw Error("Missing profile management");
      rows.push({id, mode:disabled ? "test-revealed" : "opened", count:items.length});
    } finally {
      try { popup.hidePopup(); }
      finally { if (disabled) menu.setAttribute("hidden", hiddenAttribute); }
      for (let n=0; n<50 && popup.state !== "closed"; n++) await wait();
      if (popup.state !== "closed") throw Error("Menu did not close " + id);
    }
  }
  const defaults = new Localization(["browser/profile/default-bookmarks.ftl"]);
  const heading = await defaults.formatValue("default-bookmarks-firefox-heading");
  if (heading !== "Rosavio Beta") throw Error("Incorrect default bookmark heading");
  return {locale:Services.locale.appLocaleAsBCP47, rows};
}

module.exports = async function checkClassicMenus(session, locale) {
  const report = await session.script("return await (" + inspectMenus.toString() + ")();");
  if (report?.locale !== locale || report.rows?.length !== 8)
    throw Error("Classic menu check failed " + locale + " " + JSON.stringify(report));
  return {passed:true,...report};
};
