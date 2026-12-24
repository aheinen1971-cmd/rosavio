// SPDX-License-Identifier: MPL-2.0
// Chrome UI only. Never read tabs, documents, clipboard or web messages.
;(async () => {
  const labels = null /*ASSISTANT_WORDS*/;
  await gBrowserInit.delayedStartupPromise;
  if (Services.appinfo.OS !== "WINNT" || PrivateBrowsingUtils.isWindowPrivate(window)) return;
  await PanelUI.ensureReady();
  const lang = Services.locale.appLocaleAsBCP47;
  const w = labels[lang] || labels["en-US"];
  const anchor = document.getElementById("appMenu-rosavio-status") ||
    PanelUI.mainView.querySelector("#appMenu-rosavio-status,#appMenu-rosavio-home,#appMenu-settings-button");
  if (!anchor || PanelUI.mainView.querySelector("#rosavio-ai-button") || document.getElementById("rosavio-ai-button")) return;
  const button = document.createXULElement("toolbarbutton");
  button.id = "rosavio-ai-button";
  button.className = "subviewbutton";
  button.setAttribute("label", w[0]);
  anchor.after(button);
  button.addEventListener("command", event => {
    if (!event.isTrusted) return;
    PanelUI.hide();
    openAssistant();
  });

  function openAssistant() {
    if (document.getElementById("rosavio-ai")) return;
    const html = name => document.createElementNS("http://www.w3.org/1999/xhtml",name);
    const dialog = html("dialog");
    dialog.id = "rosavio-ai";
    dialog.dir = ["ar","he"].includes(lang) ? "rtl" : "ltr";
    dialog.setAttribute("aria-label",w[0]);
    const add = (name, value, parent=dialog) => {
      const n = html(name);
      n.textContent = value;
      parent.append(n);
      return n;
    };
    add("h2",w[0]);
    add("p",w[1]);
    const text = add("textarea","");
    text.placeholder = w[2];
    text.maxLength = 4000;
    const mode = add("select","");
    mode.setAttribute("aria-label",w[0]);
    ["summary","explain","ask"].forEach((value,i)=>add("option",w[3+i],mode).value=value);
    const question = add("input","");
    question.placeholder = w[6];
    question.maxLength = 400;
    for(const input of [question,text]){
      input.autocomplete = "off";
      input.spellcheck = false;
      input.dir = "auto";
      input.setAttribute("aria-label",input.placeholder);
    }
    const actions = add("div","");
    const run = add("button",w[7],actions);
    const close = add("button",w[9],actions);
    const status = add("p","");
    status.setAttribute("role","status");
    const result = add("div","");
    result.className = "ai-result";
    result.dir = "auto";
    let active;
    function refresh(){
      question.hidden = mode.value !== "ask";
      run.disabled = !!active || !text.value.trim() || (!question.hidden && !question.value.trim());
      text.disabled = mode.disabled = question.disabled = !!active;
      close.textContent = active ? w[8] : w[9];
    }
    for(const n of [mode,text,question]) n.addEventListener("input",refresh);
    mode.addEventListener("change",refresh);
    function cancel(){
      active?.abort();
      active = null;
      status.textContent = "";
      refresh();
    }
    close.onclick = () => active ? cancel() : dialog.close();
    dialog.onclose = () => {
      cancel();
      window.removeEventListener("unload",cancel);
      dialog.remove();
    };
    window.addEventListener("unload",cancel,{once:true});
    run.onclick = async event => {
      if (!event.isTrusted || run.disabled) return;
      const request = active = new AbortController();
      refresh();
      status.textContent = w[10];
      result.textContent = "";
      const timeout = setTimeout(()=>request.abort(),600000);
      let failure = w[11];
      try {
        const path = PathUtils.join(Services.dirsvc.get("LocalAppData",Ci.nsIFile).path,
          "PDF Werkbank","KI","beta-session.json");
        const {port,token} = await IOUtils.readJSON(path);
        if (!Number.isInteger(port) || port < 1024 || port > 65535 ||
            typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token) || active !== request) throw Error();
        const response = await fetch("http://127.0.0.1:"+port+"/assist",{
          method:"POST", credentials:"omit", cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",
          signal:request.signal, headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
          body:JSON.stringify({lang,task:mode.value,text:text.value,question:question.hidden?"":question.value})
        });
        failure = w[12];
        if (!response.ok) throw Error();
        const answer = await response.json();
        if (typeof answer.text !== "string" || !answer.text.trim()) throw Error();
        if (active !== request) return;
        result.textContent = answer.text;
        status.textContent = (answer.clipped ? w[14]+" · " : "") + w[13];
      } catch {
        if (active === request) status.textContent = request.signal.aborted?w[12]:failure;
      } finally {
        clearTimeout(timeout);
        if(active === request){active = null;refresh();}
      }
    };
    refresh();
    document.documentElement.append(dialog);
    dialog.showModal();
    text.focus();
  }
})().catch(error=>Cu.reportError(error));
