"use strict";
// Last step of the disposable locale session only. Restore even on assertion failure.
const select = require("./select-test-content.cjs");
module.exports = async function checkModes(s) {
  const chrome = () => s.command("Marionette:SetContext",{value:"chrome"});
  const names = ["ui.systemUsesDarkTheme","browser.display.document_color_use",
    "layout.css.prefers-color-scheme.content-override"];
  const read = "return "+JSON.stringify(names)+".map(n=>Services.prefs.prefHasUserValue(n)?Services.prefs.getIntPref(n):null)";
  const apply = values => s.script(JSON.stringify(names)+".forEach((n,i)=>{const v="+JSON.stringify(values)+"[i]; if(v===null)Services.prefs.clearUserPref(n);else Services.prefs.setIntPref(n,v)});return true;");
  await chrome();
  const original = await s.script(read);
  if (!Array.isArray(original)) throw Error("Cannot read isolated settings test state");
  const rect = (await s.command("WebDriver:GetWindowRect",{})).value;
  const reports = [];
  try {
    await s.command("WebDriver:SetWindowRect",{width:800,height:640});
    await select(s);
    await s.command("WebDriver:Navigate",{url:"about:preferences#languages"});
    for (const [mode,values] of [["light",[0,1,1]],["dark",[1,1,0]],["contrast",[0,2,1]]]) {
      await chrome();
      if (await apply(values)!==true) throw Error("Cannot set test mode "+mode);
      await select(s);
      const state=await s.script(`
        await document.l10n.ready;
        const mode=${JSON.stringify(mode)};
        for(let i=0;i<60;i++){
          await new Promise(r=>setTimeout(r,50));
          const dark=matchMedia("(prefers-color-scheme: dark)").matches;
          const forced=matchMedia("(forced-colors: active)").matches;
          const style=getComputedStyle(document.documentElement);
          const themed=!!style.getPropertyValue("--rv-rose").trim();
          const pane=document.querySelector("setting-pane:not([hidden])");
          if (forced===(mode==="contrast") && themed!==forced && (forced||dark===(mode==="dark")) &&
              innerWidth<=820 && pane && pane.getClientRects().length && document.querySelector(".rv-fold"))
            return {mode,width:innerWidth,forced,dark,background:style.backgroundColor};
        }
        throw Error("Small window or theme mismatch "+mode+" "+innerWidth);`);
      if (state?.mode!==mode) throw Error(JSON.stringify(state));
      reports.push(state);
    }
    if (reports[0].background===reports[1].background) throw Error("Identical light/dark backgrounds");
    return reports;
  } finally {
    await chrome();
    if (await apply(original)!==true || JSON.stringify(await s.script(read))!==JSON.stringify(original))
      throw Error("Test session color settings not restored");
    if (rect?.width) await s.command("WebDriver:SetWindowRect",rect);
  }
};
