// For disposable browser qualification profiles only. Never run on a personal profile.
const assert = require("node:assert/strict");
const select = require("./select-test-content.cjs");

module.exports = async function checkQuickActions(session, locale, slots = 8) {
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

  assert.ok(slots === 8 || slots === 32);
  if (slots === 32) {
    await navigate("about:rosavio-control");
    await wait("return !!document.querySelector('#placement') && document.querySelectorAll('#slots button').length === 32;");
    assert.equal(await session.script(`
      document.querySelector("#slots button:last-child").click();
      return document.getElementById("slot").textContent === "Rosavio 32" &&
        document.getElementById("count").textContent === "1 / 12" &&
        !!document.querySelector('#steps option[value="search"]') &&
        !!document.querySelector('#steps option[value="timer"]');
    `), true);
    await chrome();
    assert.equal(await session.script(`
      return !gBrowser.selectedBrowser.contentPrincipal.isSystemPrincipal &&
        !!window.RosavioControlHost && !!document.getElementById("rosavio-control-bar") &&
        Array.from({length:32}, (_, i) => i + 1).every(n => {
          const key = document.getElementById("key_rosavioAction" + n);
          const menu = document.getElementById("menu_rosavioAction" + n);
          const command = document.getElementById("cmd_rosavioAction" + n);
          return key && menu && command && key.getAttribute("command") === command.id &&
            menu.getAttribute("key") === key.id && menu.getAttribute("command") === command.id;
        });
    `), true);
  }
  await navigate("about:rosavio-actions");
  await wait(`return document.querySelectorAll('#slots button').length === ${slots} && !document.getElementById('editor').disabled;`);
  assert.equal(await session.script("return document.documentElement.lang;"), locale);
  assert.equal(await session.script("return document.documentElement.scrollWidth <= innerWidth+2;"), true);
  await chrome();
  assert.equal(await session.script(`
    await PanelUI.ensureReady();
    return !gBrowser.selectedBrowser.contentPrincipal.isSystemPrincipal &&
      !!PanelUI.mainView.querySelector("#appMenu-rosavio-actions") &&
      document.querySelectorAll("#rosavio-actions-menu menuitem[key]").length === ${slots};
  `), true);
  if (locale !== "de") return {passed:true, locale};

  await select(session);
  assert.equal(await session.script(`
    const name = document.getElementById("name");
    if (name.value && name.value !== "Rosavio QA") return false;
    if (${slots} === 32) {
      document.getElementById("toolbar").checked = true;
      const accent = document.getElementById("accent");
      accent.value = "teal";
      accent.dispatchEvent(new Event("input", {bubbles:true}));
      if (document.getElementById("apply").disabled) return false;
    }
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
  if (slots === 32) {
    assert.equal(await session.script(`
      return document.getElementById("accent").value === "teal" &&
        document.getElementById("apply").disabled && !document.getElementById("editor").disabled;
    `), true);
    await chrome();
    await wait(`return !!document.querySelector('#rosavio-control-bar[accent="teal"]:not([hidden]) toolbarbutton[aria-label="Rosavio QA"]');`);
  }
  await navigate("about:keyboard");
  await wait(`return document.querySelectorAll('[data-id^="key_rosavioAction"]').length === ${slots};`);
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
  return {passed:true, locale, saved:true, shortcuts:slots, executed:true};
};
