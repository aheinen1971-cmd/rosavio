// SPDX-License-Identifier: MPL-2.0
window.RosavioPlus=(()=>{
  const words=null /*PLUS_WORDS*/;
  const prefix="browser.rosavio.beta.plus.";
  const sceneLabels=null /*AURORA*/;
  const scenes=["classic","aurora","ocean","crystal"];
  function scene(){
    const custom=["colour","opacity","pattern"].some(k=>Services.prefs.prefHasUserValue(prefix+k));
    const choice=Services.prefs.getStringPref(prefix+"scene",custom?"classic":"aurora");
    return scenes.includes(choice)?choice:"classic";
  }
  function scenePicker(body,add,locale){
    const labels=sceneLabels?.[locale]||sceneLabels?.["en-US"];
    if(!labels)return;
    const field=add("fieldset",body);
    field.id="rv-scenes";
    add("legend",field,labels[0]);
    const prefs=Services.prefs;
    for(const i of [1,2,3,0]){
      const label=add("label",field);
      label.dataset.scene=scenes[i];
      const input=add("input",label);
      input.name="rv-scene";input.type="radio";input.value=scenes[i];
      input.checked=scene()===input.value;
      input.disabled=prefs.prefIsLocked(prefix+"scene");
      const copy=add("span",label);
      add("bdi",copy,[labels[1],"Aurora","Deep Ocean","Crystal Blue"][i]);
      if(i)add("small",copy,labels[i+2]);
      input.onchange=e=>{
        if(e.isTrusted&&input.checked&&!prefs.prefIsLocked(prefix+"scene"))prefs.setStringPref(prefix+"scene",scenes[i]);
      };
    }
    const label=add("label",field);
    const motion=add("input",label);
    motion.type="checkbox";motion.checked=prefs.getBoolPref(prefix+"motion",true);
    motion.disabled=prefs.prefIsLocked(prefix+"motion");
    add("span",label,labels[2]);
    motion.onchange=e=>{if(e.isTrusted&&!prefs.prefIsLocked(prefix+"motion"))prefs.setBoolPref(prefix+"motion",motion.checked)};
  }
  const blue=null /*BLUE28*/;
  const studioText=blue?.[Services.locale.appLocaleAsBCP47]||blue?.["en-US"];
  async function restTab(tab){
    if(!idle(tab,Date.now(),1)||tab.splitview)return false;
    const source=tab.linkedBrowser.browsingContext.currentWindowGlobal;
    if(await ask(source,"Idle",null)!==true||window.closed||!idle(tab,Date.now(),1)||tab.splitview||
       tab.linkedBrowser.browsingContext.currentWindowGlobal!==source)return false;
    gBrowser.discardBrowser(tab,{renderDiscarded:true});
    return true;
  }
  const modes=[0,15,30,60,120];
  const colours=["#123864","#154544","#483463","#49283f"];
  function read(name,choices){
    const value=Services.prefs.getIntPref(prefix+name,choices[0]);
    return choices.includes(value)?value:choices[0];
  }
  function urlOf(value) {
    try {
      const url=new URL(value);
      if(/^https?:$/.test(url.protocol)&&!url.username&&!url.password)return url;
    } catch {}
    return null;
  }
  function live(tab){
    const b=tab.linkedBrowser;
    return !tab.closing && !tab.hasAttribute("pending") && b?.isConnected &&
      !!urlOf(b.currentURI?.spec) && !b.browsingContext?.isDiscarded &&
      !!b.browsingContext?.currentWindowGlobal;
  }
  function idle(tab,now,delay){
    const b=tab.linkedBrowser;
    return delay>0 && live(tab) && tab!==gBrowser.selectedTab && !tab.selected && !tab.multiselected &&
      !tab.pinned && !tab.hidden && !tab.splitView && !b.audioMuted && !b.hasBeforeUnload &&
      !b.browsingContext.hasActiveMediaSession && !b.browsingContext.currentWindowGlobal.hasUserInteraction &&
      tab.lastAccessed>0 && now-tab.lastAccessed>=delay*60000 &&
      ["busy","soundplaying","sharing","activemedia-blocked","pictureinpicture","attention","muted"]
        .every(k=>!tab.hasAttribute(k));
  }
  async function ask(global,name,data) {
    let timer;
    try {
      return await Promise.race([global.getActor("RosavioPlus").sendQuery("RosavioPlus:"+name,data),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2000);})]);
    } catch {return null;} finally {clearTimeout(timer);}
  }
  const theme={colour:[0,1,2,3],size:[0,13,15,17,19],opacity:[100,90,80],pattern:[0,1,2],spacing:[0,2,4,6]};
// SPDX-License-Identifier: MPL-2.0
  const studioLabels=null /*STUDIO_WORDS*/;
  const effects={glass:true,glow:true,address:true,menus:true,compactNav:false};
  const vertical="sidebar.verticalTabs", visibility="sidebar.visibility";
  const backup=prefix+"previousVisibility";
  function applyStudio(){
    const pref=Services.prefs;
    for(const [key,fallback] of Object.entries(effects)){
      document.documentElement.toggleAttribute("rv-"+key.toLowerCase(),pref.getBoolPref(prefix+key,fallback));
    }
  }
  function appearance(body,add,locale){
    const pref=Services.prefs;
    const labels=studioLabels[locale]||studioLabels["en-US"];
    const group=add("div",body);
    group.id="rv-appearance";
    const controls=[];
    function check(name,action){
      const label=add("label",group);
      const input=add("input",label);
      input.type="checkbox";
      input.id="rv-choice-"+name;
      add("span",label,labels[controls.length]);
      controls.push(input);
      input.onchange=e=>{
        if(e.isTrusted && !input.disabled)action(input.checked);
        sync();
      };
      return input;
    }
    for(const key of Object.keys(effects))check(key,on=>pref.setBoolPref(prefix+key,on));
    const auto=()=>pref.getStringPref(visibility,"")==="expand-on-hover";
    function restoreVisibility(){
      if(pref.prefIsLocked(visibility))return;
      if(auto()){
        const previous=pref.getStringPref(backup,"");
        if(["hide-on-close","always-show"].includes(previous))pref.setStringPref(visibility,previous);
        else pref.clearUserPref(visibility);
        if(auto())pref.setStringPref(visibility,"always-show");
      }
      pref.clearUserPref(backup);
    }
    const tabs=check("vertical",on=>{
      if(!on && pref.prefHasUserValue(backup))restoreVisibility();
      pref.setBoolPref(vertical,on);
    });
    const hover=check("hover",on=>{
      if(!pref.getBoolPref(vertical,false))return;
      if(on){
        pref.setStringPref(backup,pref.prefHasUserValue(visibility)?pref.getStringPref(visibility,""):"");
        pref.setStringPref(visibility,"expand-on-hover");
      }else restoreVisibility();
    });
    function sync(){
      Object.entries(effects).forEach(([key,fallback],i)=>{
        controls[i].checked=pref.getBoolPref(prefix+key,fallback);
        controls[i].disabled=pref.prefIsLocked(prefix+key);
      });
      tabs.checked=pref.getBoolPref(vertical,false);
      tabs.disabled=pref.prefIsLocked(vertical)||!pref.getBoolPref("sidebar.revamp",true);
      hover.disabled=!tabs.checked||pref.prefIsLocked(visibility)||!pref.getBoolPref("sidebar.revamp",true);
      hover.checked=tabs.checked&&auto();
    }
    sync();
  }
  function resetEffects(){
    const pref=Services.prefs;
    for(const key of Object.keys(effects))if(!pref.prefIsLocked(prefix+key))pref.clearUserPref(prefix+key);
  }

  function apply(){
    applyStudio();
    document.documentElement.setAttribute("rv-scene",scene());
    document.documentElement.toggleAttribute("rv-motion",Services.prefs.getBoolPref(prefix+"motion",true));
    document.documentElement.toggleAttribute("rv-bloom",Services.prefs.getBoolPref(prefix+"bloom",true));
    const root=document.documentElement;
    const {colour,size,opacity,pattern,spacing}=Object.fromEntries(Object.entries(theme).map(([k,v])=>[k,read(k,v)]));
    root.toggleAttribute("rosavio-studio",!!(spacing||wallpaper||colour||size||pattern||opacity!==100));
    root.style.setProperty("--rv-gap",spacing+"px");
    root.style.setProperty("--rv-base",colours[colour]);
    root.style.setProperty("--rv-size",size?size+"px":"inherit");
    root.style.setProperty("--rv-opacity",opacity+"%");
    root.setAttribute("rosavio-pattern",String(pattern));
  }
  let checking=false, timer, wallpaper;
  function setImage(file){
    const root=document.documentElement;
    if(wallpaper)URL.revokeObjectURL(wallpaper);
    wallpaper=file?URL.createObjectURL(file):null;
    if(wallpaper)root.style.setProperty("--rv-wallpaper",'url("'+wallpaper+'")');
    else root.style.removeProperty("--rv-wallpaper");
    root.toggleAttribute("rosavio-wallpaper",!!wallpaper);
    apply();
  }
  function keptAwake(tab){
    const host=urlOf(tab.linkedBrowser.currentURI.spec)?.hostname;
    return !!host && Services.prefs.getStringPref(prefix+"awake","").split(",").includes(host);
  }
  async function sleep(){
    const delay=read("sleep",modes);
    if(!delay||checking||window.closed)return;
    checking=true;
    try {
      for(const tab of [...gBrowser.tabs]){
        if(!idle(tab,Date.now(),delay)||keptAwake(tab))continue;
        const global=tab.linkedBrowser.browsingContext.currentWindowGlobal;
        if(await ask(global,"Idle",null)!==true)continue;
        if(window.closed||delay!==read("sleep",modes))return;
        if(idle(tab,Date.now(),delay)&&!keptAwake(tab)&&tab.linkedBrowser.browsingContext.currentWindowGlobal===global){
          gBrowser.discardBrowser(tab,{renderDiscarded:true});
          break;
        }
      }
    } finally {checking=false;}
  }
  function update(){
    apply();
    clearInterval(timer);
    if(read("sleep",modes)) timer=setInterval(()=>sleep().catch(e=>Cu.reportError(e)),60000);
  }
  function duplicateGroups(tree){
    const map=new Map(), stack=[tree];
    while(stack.length){
      const node=stack.pop();
      if(node?.children){for(const item of node.children)stack.push(item);continue;}
      const u=urlOf(node?.uri);
      if(!u)continue;
      if(!map.has(u.href))map.set(u.href,[]);
      map.get(u.href).push(node);
    }
    return [...map.entries()].sort((a,b)=>b[1].length-a[1].length);
  }
  function checkable(address){
    const u=urlOf(address);
    return !!u && u.protocol==="https:" && !u.port && !u.search && !u.hash &&
      /^[a-z0-9.-]+\.[a-z]{2,63}$/.test(u.hostname) && !/\.(local|internal|localhost|home|lan|test|invalid)$/.test(u.hostname);
  }
  function mount({body,dialog,button,add,home,status,close}){
    const locale=Services.locale.appLocaleAsBCP47;
    const t=words[locale]||words["en-US"];
    const group=add("div",body);
    group.className="rv-plus";
    add("strong",group,t[20]);
    function page(id,desc){
      body.replaceChildren();
      button(body,"‹ Rosavio Beta",home);
      add("h2",body,t[id]);
      if(desc)add("p",body,t[desc]);
    }
    function search(){
      page(0,21);
      const input=add("input",body);
      input.type="search";input.placeholder=t[1];input.maxLength=160;
      input.setAttribute("aria-label",t[1]);input.dir="auto";
      let revision=0;
      button(body,t[2],()=>scan().catch(()=>status.textContent=t[16]));
      const list=add("div",body);list.className="rv-plus";
      input.addEventListener("input",()=>{revision++;list.replaceChildren();status.textContent="";});
      input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.isComposing){event.preventDefault();scan().catch(()=>status.textContent=t[16]);}});
      async function scan(){
        const term=input.value.trim(), request=++revision;
        list.replaceChildren();
        if(!term)return;
        const context=gBrowser.selectedBrowser.browsingContext.originAttributes.userContextId;
        const allowed=tab=>live(tab)&&tab.linkedBrowser.browsingContext.originAttributes.userContextId===context;
        const tabs=[];
        for(const win of Services.wm.getEnumerator("navigator:browser")){
          if(!win.closed && win.gBrowser && !PrivateBrowsingUtils.isWindowPrivate(win))
            tabs.push(...[...win.gBrowser.tabs].filter(allowed));
        }
        let count=0,partial=0;const matches=[];
        for(const [index,tab] of tabs.entries()){
          if(request!==revision||!dialog.open||!list.isConnected)return;
          if(!allowed(tab))continue;
          const global=tab.linkedBrowser.browsingContext.currentWindowGlobal;
          status.textContent=(index+1)+" / "+tabs.length;
          const result=await ask(global,"Find",{term,locale});
          if(request!==revision||!dialog.open||!list.isConnected)return;
          if(!result||result.limited)partial++;
          if(result?.match!==true||!allowed(tab)||tab.linkedBrowser.browsingContext.currentWindowGlobal!==global)continue;
          count++;
          matches.push({result,tab,global});
        }
        if(request!==revision||!dialog.open||!list.isConnected)return;
        for(const {result,tab,global} of matches.sort((a,b)=>b.result.score-a.result.score)){
          if(!allowed(tab)||tab.linkedBrowser.browsingContext.currentWindowGlobal!==global){count--;continue;}
          const hit=button(list,tab.label,()=>{
            if(allowed(tab)&&global===tab.linkedBrowser.browsingContext.currentWindowGlobal){const win=tab.ownerGlobal;close();win.gBrowser.selectedTab=tab;win.focus();}
          });
          hit.dir="auto";
          add("small",list,String(result.excerpt).slice(0,300)).dir="auto";
        }
        status.textContent=(count?count+" / "+tabs.length:t[3])+(partial?" · ⚠ "+partial:"");
      }
      input.focus();
    }
    function option(name,label,choices,labels,draft,paint){
      const line=add("label",body);
      add("span",line,label);
      const select=add("select",line);
      choices.forEach((v,i)=>{const item=add("option",select,labels[i]);item.value=String(v);});
      select.value=String(read(name,choices));
      select.disabled=Services.prefs.prefIsLocked(prefix+name);
      select.onchange=()=>{
        const v=Number(select.value);
        if(!choices.includes(v)||select.disabled)return;
        if(draft){draft[name]=v;paint()}
        else Services.prefs.setIntPref(prefix+name,v);
      };
    }
    function studio(){
      page(4);
      scenePicker(body,add,locale);
      appearance(body,add,locale);
      if(studioText){
        const line=add("label",body,studioText[2]+" "),toggle=add("input",line);
        toggle.type="checkbox";toggle.checked=Services.prefs.getBoolPref(prefix+"bloom",true);
        toggle.disabled=Services.prefs.prefIsLocked(prefix+"bloom");
        toggle.onchange=e=>{if(e.isTrusted)Services.prefs.setBoolPref(prefix+"bloom",toggle.checked)};
      }
      const words=window.rosavioCenterWords;
      const draft=Object.fromEntries(Object.entries(theme).map(([k,v])=>[k,read(k,v)]));
      let fileDraft;
      const original={...draft};
      const preview=add("div",body,words[34]+" · Rosavio Beta");
      preview.id="rv-theme-preview";
      const sample=add("div",preview);
      sample.style.display="flex";sample.style.flexWrap="wrap";
      for(const v of [t[0],t[4],t[12]])add("span",sample,v).style.cssText="padding:4px 8px;border:1px solid currentColor;border-radius:8px";
      function paint(){
        sample.style.gap=draft.spacing+"px";
        preview.style.backgroundColor=colours[draft.colour];
        preview.style.fontSize=draft.size?draft.size+"px":"inherit";
        preview.style.opacity=String(draft.opacity/100);
        if(!fileDraft)preview.style.backgroundImage=["none","radial-gradient(#ffffff44 1px, transparent 2px)","linear-gradient(135deg,#ffffff33,transparent)"][draft.pattern];
      }
      paint();
      option("colour",t[5],theme.colour,["🔵","🟢","🟣","🔴"],draft,paint);
      option("spacing",window.rvBetaLabels[1],theme.spacing,["0 px","2 px","4 px","6 px"],draft,paint);
      option("size",t[6],theme.size,["Auto","13 px","15 px","17 px","19 px"],draft,paint);
      option("opacity",t[7],theme.opacity,["100 %","90 %","80 %"],draft,paint);
      option("pattern",t[8],theme.pattern,["◩","●","◈"],draft,paint);
      const label=add("label",body);
      add("span",label,t[8]+" · JPG / PNG / WebP ≤ 4 MiB");
      const image=add("input",label);

      button(body,words[47],()=>{
        if(["colour","opacity","pattern"].some(key=>draft[key]!==original[key])&&!Services.prefs.prefIsLocked(prefix+"scene")){
          Services.prefs.setStringPref(prefix+"scene","classic");
          const custom=body.querySelector('#rv-scenes input[value="classic"]');
          if(custom)custom.checked=true;
        }
        for(const [key,value] of Object.entries(draft)){
          if(value!==original[key] && theme[key].includes(value)&&!Services.prefs.prefIsLocked(prefix+key)){
            Services.prefs.setIntPref(prefix+key,value);
            original[key]=value;
          }
        }
        if(fileDraft)setImage(fileDraft);
        apply();
        status.textContent="✓ "+t[4];
      });
      image.type="file";image.accept="image/png,image/jpeg,image/webp";
      image.onchange=()=>{
        const file=image.files[0];
        if(!file)return;
        if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>4194304){
          status.textContent=t[8]+" · JPG / PNG / WebP ≤ 4 MiB";return;
        }
        status.textContent="";
        fileDraft=file;
        const reader=new FileReader();
        reader.onload=()=>{if(preview.isConnected&&fileDraft===file)preview.style.backgroundImage="url("+reader.result+")"};
        reader.readAsDataURL(file);
      };
      button(body,t[25],()=>{for(const k of ["scene","motion"])if(!Services.prefs.prefIsLocked(prefix+k))Services.prefs.clearUserPref(prefix+k);resetEffects();if(!Services.prefs.prefIsLocked(prefix+"bloom"))Services.prefs.clearUserPref(prefix+"bloom");setImage(null);for(const k of Object.keys(theme))Services.prefs.clearUserPref(prefix+k);studio();});
    }
    async function bookmarks(){
      page(12,23);
      const q=add("input",body);q.type="search";q.placeholder=t[1];q.setAttribute("aria-label",t[1]);
      const list=add("div",body);list.className="rv-plus";
      const {PlacesUtils}=ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
      const rows=duplicateGroups(await PlacesUtils.promiseBookmarksTree(PlacesUtils.bookmarks.rootGuid));
      if(!list.isConnected)return;
      function render(start=0){
        list.replaceChildren();
        const value=q.value.trim().toLocaleLowerCase(locale);
        const shown=rows.filter(([address,items])=>[address,...items.map(x=>x.title||"")].some(s=>s.toLocaleLowerCase(locale).includes(value)));
        add("strong",list,t[13]+" · "+shown.filter(([,a])=>a.length>1).length);
        for(const [address,items] of shown.slice(start,start+25)){
          const panel=add("details",list);
          add("summary",panel,items.length+" × "+(items[0].title||address)).dir="auto";
          add("p",panel,address).dir="auto";
          for(const row of items) add("div",panel,row.title||"—").dir="auto";
          button(panel,t[15],()=>{openWebLinkIn(address,"tab");close();});
          if(!checkable(address))continue;
          const out=add("span",panel);
          const probe=button(panel,t[14],async()=>{
            probe.disabled=true;
            const controller=new AbortController();
            const stop=()=>controller.abort();
            const timer=setTimeout(stop,6500);
            dialog.addEventListener("close",stop,{once:true});
            try {
              const res=await fetch(address,{method:"HEAD",credentials:"omit",referrerPolicy:"no-referrer",
                cache:"no-store",redirect:"manual",signal:controller.signal});
              out.textContent=res.ok?"✓ HTTP "+res.status:t[16]+(res.status?" · HTTP "+res.status:"");
            } catch {out.textContent=t[16];}
            finally {clearTimeout(timer);dialog.removeEventListener("close",stop);probe.disabled=false;}
          });
        }
        if(!shown.length)add("p",list,t[3]);
        if(start)button(list,"‹ "+start,()=>render(start-25));
        if(shown.length>start+25)button(list,(start+26)+" ›",()=>render(start+25));
      }
      q.oninput=()=>render();render();
    }
    button(group,t[0],search);
    button(group,t[4],studio);
    button(group,t[9],()=>{page(9,22);option("sleep",t[9],modes,modes.map(v=>v?v+" "+t[11]:t[10]));});
    button(group,t[12],()=>bookmarks().catch(()=>status.textContent=t[16]));
    button(group,"Video Finder · "+t[17],()=>{page(17,24);add("p",body,[t[10],t[18],t[19]].join(" · "));});
  }
  window.addEventListener("load",()=>{
    if(PrivateBrowsingUtils.isWindowPrivate(window))return;
    Services.prefs.addObserver(prefix,update);
    window.addEventListener("unload",()=>{clearInterval(timer);if(wallpaper)URL.revokeObjectURL(wallpaper);Services.prefs.removeObserver(prefix,update);},{once:true});
    update();
  },{once:true});
  return {mount,studioText,restTab,canRest:tab=>idle(tab,Date.now(),1)&&!tab.splitview};
})();
