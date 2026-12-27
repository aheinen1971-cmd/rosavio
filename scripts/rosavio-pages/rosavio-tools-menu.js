 'use strict';
var RosavioToolsStrings={};
Services.scriptloader.loadSubScript('chrome://browser/content/rosavio-workspace-l10n.js',RosavioToolsStrings,'UTF-8');
var rosavioToolText=RosavioToolsStrings.RosavioWorkspaceL10n.forLocale(Services.locale.appLocaleAsBCP47).text;

var RosavioTools = {
  duplicateTabs() {
    // Limit matches to visible tabs in this window and the same container.
    const groups = new Map();
    for (const tab of gBrowser.visibleTabs) {
      const url = tab.linkedBrowser?.currentURI?.spec;
      if (tab.closing || !/^https?:\/\//i.test(url)) continue;
      const key = JSON.stringify([tab.getAttribute('usercontextid') || '0', url]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(tab);
    }
    return [...groups.values()].filter(group=>group.length>1).flat();
  },
  reviewGroups(now=Date.now()) {
    const duplicates=this.duplicateTabs();
    const idle=gBrowser.visibleTabs.filter(tab=>{
      const last=tab.lastAccessed;
      return !tab.selected && !tab.pinned && !tab.closing && !tab.hasAttribute("soundplaying") &&
        !tab.hasAttribute("sharing") && /^https?:/.test(tab.linkedBrowser?.currentURI?.spec) &&
        Number.isFinite(last) && last>0 && now-last>=7*86400000 && !duplicates.includes(tab);
    });
    return [["Doppelte Tabs", duplicates],["Seit mindestens 7 Tagen inaktiv",idle]];
  },
  showReview(){
    const popup=document.createXULElement("menupopup");
    popup.id="rosavio-tab-review";
    for(const [key,tabs] of this.reviewGroups()){
      if(!tabs.length) continue;
      const title=document.createXULElement("menuitem");
      title.setAttribute("label",rosavioToolText(key)+" ("+tabs.length+")");
      title.disabled=true;
      popup.append(title);
      for(const tab of tabs){
        const item=document.createXULElement("menuitem");
        const uri=tab.linkedBrowser.currentURI;
        const host=uri.schemeIs("http") || uri.schemeIs("https") ? uri.displayHost : "";
        item.setAttribute("label",[host,tab.label.slice(0,90)].filter(Boolean).join(" · "));
        item.addEventListener("command",()=>{
          if(!tab.closing && gBrowser.visibleTabs.includes(tab))gBrowser.selectedTab=tab;
        });
        popup.append(item);
      }
    }
    if(!popup.childElementCount)return;
    document.getElementById("mainPopupSet").append(popup);
    popup.addEventListener("popuphidden",()=>popup.remove(),{once:true});
    popup.openPopup(document.getElementById("PanelUI-menu-button"),"after_end");
  },
  async execute(action) {
    if(action==="review"){this.showReview();return;}
    if(action==='duplicates'){
      const tabs=this.duplicateTabs();
      if(tabs.length)gBrowser.selectedTab=tabs[(tabs.indexOf(gBrowser.selectedTab)+1)%tabs.length];
      return;
    }
    const browser=gBrowser.selectedBrowser;
    if(action==='home'||action==='notes'){
      openTrustedLinkIn('about:rosavio-'+action,'tab');return;
    }
    if(action==='speak') return this.readAloud(browser);
    if(action==='reader'){
      if(browser.isArticle||browser.currentURI.spec.startsWith('about:reader?'))
        AboutReaderParent.toggleReaderMode({target:document.documentElement});
      return;
    }
    if(action==='split'){
      if(gBrowser.selectedTab.splitview)BrowserCommands.separateTabSplitView();
      else if(Services.prefs.getBoolPref('browser.tabs.splitView.enabled',false))BrowserCommands.addTabSplitView();
      return;
    }
    if(action==='qr'){
      const url=browser.currentURI.spec;
      if(!/^https?:\/\//i.test(url))return;
      const parsed=new URL(url);if(parsed.username||parsed.password)return;
      const {QRCodeGenerator}=ChromeUtils.importESModule('moz-src:///browser/components/qrcode/QRCodeGenerator.sys.mjs');
      const qrCodeDataURI=await QRCodeGenerator.generateQRCode(url);
      gBrowser.getTabDialogBox(browser).open('chrome://browser/content/qrcode/qrcode-dialog.html',{}, {url,qrCodeDataURI});
    }
  },
  reading: null,
  stopReading() {
    if (!this.reading) return;
    this.reading = null;
    window.speechSynthesis?.cancel();
  },
  async readAloud(browser) {
    if (this.reading) return this.stopReading();
    const actor = browser.browsingContext.currentWindowGlobal;
    const synth = window.speechSynthesis;
    const token = this.reading = {};
    const valid = () => this.reading === token && browser === gBrowser.selectedBrowser &&
      actor === browser.browsingContext?.currentWindowGlobal;
    const fail = () => {
      if (this.reading !== token) return;
      this.reading = null;
      Services.prompt.alert(window,'Rosavio',rosavioToolText('Vorlesen nicht möglich. Lokale Stimme und Text prüfen.'));
    };
    try {
      const content = await actor.getActor('RosavioReadAloud').sendQuery('ReadText');
      if (!valid()) { if (this.reading === token) this.stopReading(); return; }
      if (!content?.text || !synth) return fail();
      if (!synth.getVoices().length) await new Promise(resolve => window.setTimeout(resolve,750));
      const lang = (content.lang || Services.locale.appLocaleAsBCP47).toLowerCase();
      const voices = synth.getVoices().filter(v => v.localService && v.lang.toLowerCase().split('-')[0] === lang.split('-')[0]);
      const voice = voices.find(v => v.lang.toLowerCase() === lang) || voices[0];
      if (!voice) return fail();
      let rest = content.text;
      const next = () => {
        if (this.reading !== token) return;
        if (!valid() || !rest) { this.reading = null; return; }
        const sample = rest.slice(0,240);
        let end = rest.length <= 240 ? rest.length : sample.lastIndexOf(' ');
        if (end < 1) end = /[\uD800-\uDBFF]$/.test(sample) ? 239 : 240;
        const speech = new window.SpeechSynthesisUtterance(rest.slice(0,end));
        rest = rest.slice(end).trimStart();
        speech.voice = voice; speech.lang = voice.lang;
        speech.onend = next; speech.onerror = fail;
        synth.speak(speech);
      };
      next();
    } catch { fail(); }
  },
  refresh(){
    const view=PanelUI.mainView,browser=gBrowser.selectedBrowser,tab=gBrowser.selectedTab;
    for(const [id,label] of [['qr','Webseite als QR-Code'],['notes','Meine Notizen'],['home','Meine Startseite'],['reader','Lesemodus ein/aus']])view.querySelector('#appMenu-rosavio-'+id).setAttribute('label',rosavioToolText(label));
    const duplicates=view.querySelector('#appMenu-rosavio-duplicates');
    let review=view.querySelector("#appMenu-rosavio-review");
    if(!review){
      review=document.createXULElement("toolbarbutton");
      review.id="appMenu-rosavio-review";
      review.className="subviewbutton";
      duplicates.after(review);
    }
    const groups=this.reviewGroups();
    const count=groups[0][1].length;
    const total=count+groups[1][1].length;
    review.disabled=!total;
    review.setAttribute("label",rosavioToolText("Tabs aufräumen")+" ("+total+")");
    duplicates.disabled=!count;
    duplicates.setAttribute('label',rosavioToolText('Doppelte Tabs')+' ('+count+')');
    duplicates.setAttribute('tooltiptext',rosavioToolText('Zum nächsten doppelten Tab wechseln'));
    const speak = view.querySelector('#appMenu-rosavio-speak');
    speak.setAttribute('label',rosavioToolText(this.reading ? 'Vorlesen stoppen' : 'Offline vorlesen'));
    speak.disabled = !this.reading && !/^https?:/.test(browser.currentURI.spec);
    view.querySelector('#appMenu-rosavio-reader').disabled=!(browser.isArticle||browser.currentURI.spec.startsWith('about:reader?'));
    view.querySelector('#appMenu-rosavio-qr').disabled=!/^https?:\/\//i.test(browser.currentURI.spec);
    view.querySelector('#appMenu-rosavio-split').disabled=tab.pinned||!Services.prefs.getBoolPref('browser.tabs.splitView.enabled',false);
    view.querySelector('#appMenu-rosavio-split').setAttribute('label',tab.splitview?rosavioToolText("Webseiten wieder trennen"):rosavioToolText("Zwei Webseiten nebeneinander"));
  }
};
document.addEventListener('command',event=>{
 const match=/^appMenu-rosavio-(qr|notes|home|reader|split|speak|duplicates|review)$/.exec(event.target.id);
 if(event.isTrusted && match && PanelUI.mainView.querySelector('#'+event.target.id)===event.target && !event.target.disabled){PanelUI.hide();RosavioTools.execute(match[1]).catch(error=>Cu.reportError(error));}
});
window.addEventListener('load',async()=>{await PanelUI.ensureReady();PanelUI.mainView.addEventListener('ViewShowing',()=>RosavioTools.refresh());},{once:true});

// Use Firefox's selection-specific text fragment, including its disambiguating context.
window.addEventListener('load', () => {
  const menu = document.getElementById('contentAreaContextMenu');
  const native = document.getElementById('context-copy-link-to-highlight');
  if (!menu || !native) return;
  const item = document.createXULElement('menuitem');
  item.id = 'context-rosavio-reading-place';
  item.setAttribute('label', rosavioToolText('Später hier weiterlesen'));
  item.hidden = true;
  native.after(item);
  let selection = null;
  function refresh() {
    item.disabled = !selection || native.disabled || !selection.context.textFragmentURL;
  }
  const observer = new MutationObserver(refresh);
  menu.addEventListener('popupshowing', event => {
    if (event.target !== menu) return;
    const ctx = gContextMenu;
    selection = null;
    if (ctx && !native.hidden && !ctx.inFrame && !ctx.onEditable && !ctx.onTextInput &&
        ctx.isTextSelected && ctx.browser === gBrowser.selectedBrowser &&
        !PrivateBrowsingUtils.isWindowPrivate(window)) {
      const uri = ctx.browser.currentURI;
      if ((uri.schemeIs('https') || uri.schemeIs('http')) && !new URL(uri.spec).username && !new URL(uri.spec).password) {
        selection = {context:ctx, source:uri.spec, quote:ctx.selectionInfo.fullText.trim()};
      }
    }
    item.hidden = !selection;
    refresh();
    observer.observe(native,{attributes:true,attributeFilter:['disabled']});
  });
  menu.addEventListener('popuphidden', event => {
    if (event.target === menu) observer.disconnect();
  });
  item.addEventListener('command', async event => {
    if (!event.isTrusted || item.hidden || item.disabled || !selection) return;
    const {context, source, quote} = selection;
    try {
      if (context.browser !== gBrowser.selectedBrowser || context.browser.currentURI.spec !== source) return;
      const target = new URL(context.textFragmentURL);
      const original = new URL(source);
      if (target.href.split('#')[0] !== original.href.split('#')[0]) return;
      const {RosavioWorkspaceParent} = ChromeUtils.importESModule('resource:///actors/RosavioWorkspaceParent.sys.mjs');
      const excerpt = quote.slice(0,1000).replace(/[\uD800-\uDBFF]$/, '');
      const current=context.browser.browsingContext.currentWindowGlobal;
      let position=null;
      try{position=await current.getActor("RosavioPlus").sendQuery("RosavioPlus:Position")}catch{}
      if(context.browser!==gBrowser.selectedBrowser||context.browser.currentURI.spec!==source||context.browser.browsingContext.currentWindowGlobal!==current)return;
      await RosavioWorkspaceParent.addPlace(window,{url:target.href,position,quote:excerpt+(excerpt.length<quote.length?'…':'')});
      openTrustedLinkIn('about:rosavio-notes','tab');
    } catch (error) {
      Cu.reportError(error);
      Services.prompt.alert(window,'Rosavio',rosavioToolText('Lesestelle konnte nicht gespeichert werden (höchstens 30).'));
    }
  });
},{once:true});


window.addEventListener('load', () => {
  gBrowser.tabContainer.addEventListener('TabSelect', () => RosavioTools.stopReading());
  gBrowser.tabContainer.addEventListener('TabClose', event => {
    if (event.target === gBrowser.selectedTab) RosavioTools.stopReading();
  });
}, {once:true});
window.addEventListener('unload', () => RosavioTools.stopReading(), {once:true});
