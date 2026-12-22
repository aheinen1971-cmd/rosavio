// For disposable browser qualification profiles only. Never run on a personal profile.
const assert = require("node:assert/strict");
const select = require("./select-test-content.cjs");

module.exports = async function checkQuickActions(session, locale) {
  const chrome = () => session.command("Marionette:SetContext", {value:"chrome"});
  const navigate = async url => {
    await select(session);
    await session.command("WebDriver:Navigate", {url});
  };
  async function wait(script) {
    for (let i = 0; i < 80; ++i) {
      if (await session.script(script) === true) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw Error("Quick actions check timed out: " + script);
  }

  await navigate("about:rosavio-actions");
  await wait("return document.querySelectorAll('#slots button').length === 8 && !document.getElementById('editor').disabled;");
  assert.equal(await session.script("return document.documentElement.lang;"), locale);
  assert.equal(await session.script("return document.documentElement.scrollWidth <= innerWidth+2;"), true);
  await chrome();
  assert.equal(await session.script(`
    await PanelUI.ensureReady();
    return !gBrowser.selectedBrowser.contentPrincipal.isSystemPrincipal &&
      !!PanelUI.mainView.querySelector("#appMenu-rosavio-actions") &&
      document.querySelectorAll("#rosavio-actions-menu menuitem[key]").length === 8;
  `), true);
  if (locale !== "de") return {passed:true, locale};

  await select(session);
  assert.equal(await session.script(`
    const name = document.getElementById("name");
    if (name.value && name.value !== "Rosavio QA") return false;
    name.value = "Rosavio QA";
    name.dispatchEvent(new Event("input"));
    const op = document.querySelector("#steps select");
    op.value = "notes";
    op.dispatchEvent(new Event("change"));
    return !document.getElementById("save").disabled;
  `), true);
  const el = await session.command("WebDriver:FindElement", {using:"css selector", value:"#save"});
  await session.command("WebDriver:ElementClick", {id:(el.value || el)["element-6066-11e4-a52e-4f735466cecf"]});
  await wait("return document.getElementById('status').textContent === 'Gespeichert';");
  await session.command("WebDriver:Refresh");
  await wait("return document.getElementById('name')?.value === 'Rosavio QA';");
  await navigate("about:keyboard");
  await wait(`return document.querySelectorAll('[data-id^="key_rosavioAction"]').length === 8;`);
  await chrome();
  assert.equal(await session.script(`
    const key = document.getElementById("key_rosavioAction1");
    const command = document.getElementById(key.getAttribute("command"));
    if (command.hasAttribute("disabled") || key.hasAttribute("key")) return false;
    const { CustomKeys } = ChromeUtils.importESModule("moz-src:///browser/components/customkeys/CustomKeys.sys.mjs");
    CustomKeys.changeKey(key.id, {modifiers:"accel,shift", keycode:"VK_F8"});
    return key.getAttribute("keycode") === "VK_F8" && command.id === "cmd_rosavioAction1";
  `), true);
  try {
    // Send a real browser shortcut, not a content key sequence to about:keyboard.
    await chrome();
    const before = await session.script(`
      const command = document.getElementById("cmd_rosavioAction1");
      window.rosavioQACommand = false;
      command.addEventListener("command", event => {
        window.rosavioQACommand = event.isTrusted && event.target === command;
      }, {once:true});
      return gBrowser.tabs.length;
    `);
    // Control + Shift + F8 on the project's Windows and Linux test runners.
    const keys = ["\uE009", "\uE008", "\uE038"];
    await session.command("WebDriver:PerformActions", {actions:[{
      type:"key", id:"rosavio-action", actions:[
        ...keys.map(value => ({type:"keyDown",value})),
        ...keys.reverse().map(value => ({type:"keyUp",value}))
      ]
    }]});
    await chrome();
    await wait("return window.rosavioQACommand === true;");
    await wait("return gBrowser.selectedBrowser.currentURI.spec === 'about:rosavio-notes';");
    assert.equal(await session.script("return gBrowser.tabs.length;"), before + 1);
  } finally {
    await chrome();
    assert.equal(await session.script(`
      const { CustomKeys } = ChromeUtils.importESModule("moz-src:///browser/components/customkeys/CustomKeys.sys.mjs");
      delete window.rosavioQACommand;
      CustomKeys.resetKey("key_rosavioAction1");
      return !document.getElementById("key_rosavioAction1").hasAttribute("keycode");
    `), true);
  }
  return {passed:true, locale, saved:true, shortcuts:8, executed:true};
};
