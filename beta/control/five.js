// SPDX-License-Identifier: MPL-2.0
// Scoped to the non-private library dialog. Only the cleanup token lives beyond it.
const fiveNames = null /*FIVE_LABELS*/;
const five = fiveNames[locale] || fiveNames["en-US"];
const keepKey = "browser.rosavio.beta.plus.awake";
const sortKey = "browser.rosavio.beta.sortByType";
const batchKey = "rosavioCleanup";
function undoRows(){
  const token=window.RosavioCleanupToken;
  if(!token)return [];
  return store().getClosedTabDataForWindow(window).filter(row=>
    Number.isInteger(row.closedId) && row.state?.extData?.[batchKey]===token
  ).sort((a,b)=>b.closedId-a.closedId);
}
function undoControl(box){
  const count=undoRows().length;
  if(!count)return;
  button(box,five[0]+" · "+count,()=>{
    const list=undoRows();
    for(const row of list){
      const tab=store().undoCloseById(row.closedId,false,window);
      if(tab?.linkedBrowser)store().deleteCustomTabValue(tab,batchKey);
    }
    if(!undoRows().length)delete window.RosavioCleanupToken;
    close();
  }).id="rv-undo-cleanup";
}
function calendar(rows){
  if(!rows.length)return ()=>{};
  const group=add("details",body);
  group.id="rv-calendar";
  add("summary",group,five[8]);
  const dates=new Map();
  const day=ms=>new Date(ms).toLocaleDateString(locale,{dateStyle:"medium"});
  function filter(key){
    for(const [date,items] of dates)for(const item of items)item.hidden=!!key&&date!==key;
    for(const btn of group.querySelectorAll("button"))
      btn.setAttribute("aria-pressed",String(btn.dataset.date===key));
  }
  for(const key of ["",...new Set(rows.map(r=>day(r.at)))]){
    dates.set(key,[]);
    const btn=button(group,key||five[9],()=>filter(key));
    btn.dataset.date=key;
    btn.setAttribute("aria-pressed",String(!key));
  }
  return (row,node)=>dates.get(day(row.at)).push(node);
}
function fiveTools(menu,action){
  function awake(){
    page();
    button(body,"‹ "+wTitle,()=>home());
    add("h2",body,five[1]);
    const prefs=Services.prefs;
    const hosts=()=>new Set(prefs.getStringPref(keepKey,"").split(",").filter(Boolean));
    const host=cleanURL(gBrowser.selectedBrowser.currentURI.spec)?.hostname;
    function change(target,on){
      const current=hosts();
      if(on)current.add(target);else current.delete(target);
      prefs.setStringPref(keepKey,[...current].join(","));
      awake();
    }
    if(host)button(body,five[2]+" · "+host,()=>change(host,true)).disabled=hosts().has(host)||prefs.prefIsLocked(keepKey);
    for(const name of hosts()){
      const row=add("div",body);
      add("bdi",row,name);
      button(row,t[6],()=>change(name,false)).disabled=prefs.prefIsLocked(keepKey);
    }
  }
  const wTitle=menu.querySelector("summary").textContent;
  action(menu,five[1],awake).id="rv-awake";
  const dim=add("input",menu);
  dim.type="range";dim.min="25";dim.max="90";dim.value="72";
  dim.setAttribute("aria-label",five[3]);
  action(menu,five[3]+" · Esc",async()=>{
    const actor=gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor("RosavioPlus");
    if(await actor.sendQuery("RosavioPlus:Cinema",{level:dim.valueAsNumber}))close();
    else status.textContent=five[4];
  }).id="rv-cinema";
  const label=add("label",menu),toggle=add("input",label);
  toggle.type="checkbox";
  toggle.id="rv-sort-type";
  toggle.checked=Services.prefs.getBoolPref(sortKey,false);
  toggle.disabled=Services.prefs.prefIsLocked(sortKey);
  toggle.onchange=e=>{
    if(e.isTrusted)Services.prefs.setBoolPref(sortKey,toggle.checked);
  };
  add("span",label,five[5]+" · PDF / "+five[6]+" / "+five[7]);
}
