const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"../scripts/rosavio-pages",file),"utf8");
const words=JSON.parse(read("rosavio-workspace-locales.json"));
const l10n=read("rosavio-workspace-l10n.js");
const pref=read("rosavio-preferences.js");
const search=vm.runInNewContext(l10n+"\n"+pref.slice(pref.indexOf("function rosavioShortcuts"),pref.lastIndexOf("(() =>"))+"\nrosavioShortcuts");
const tools=read("rosavio-tools-menu.js");
const details=read("rosavio-details.js");
const parent=read("RosavioDetailsParent.sys.mjs");
for(const [locale,dict] of Object.entries(words)){
  test("shortcuts, tab groups and history "+locale,async()=>{
    for(const [key,target] of Object.entries({"Schrift größer":"appearance","Startseite ändern":"home","Downloads speichern":"downloads","Passwörter verwalten":"passwordsAutofill"})){
      assert.equal(search(dict[key],locale)[0][1],target);
    }
    assert.equal(search("",locale).length,0);
    assert.equal(search("zzz99xxxx",locale).length,0);
    const tab=(spec,container=0)=>({linkedBrowser:{currentURI:{spec}},getAttribute:()=>container,hasAttribute:()=>false,lastAccessed:1});
    const first=tab("https://a.org/"),second=tab("https://a.org/");
    const separate=tab("https://a.org/",1);
    const gBrowser={visibleTabs:[first,second,separate,tab("about:home"),{...tab("https://b.org"),pinned:true}]};
    const t=vm.runInNewContext(tools.slice(tools.indexOf("var RosavioTools ="),tools.indexOf("document.addEventListener('command',event=>"))+";RosavioTools",{gBrowser});
    const groups=t.reviewGroups(7*86400000+1);
    assert.deepEqual([...groups[0][1]],[first,second]);
    assert.deepEqual([...groups[1][1]],[separate]);
    assert.equal(t.reviewGroups(7*86400000)[1][1].length,0);
    for(const [key] of groups)assert.ok(dict[key]);
    const entry={appVersion:"162.0.2",state:"succeeded",installDate:1700000000000};
    const installed=await vm.runInNewContext("(async()=>{"+parent.slice(parent.indexOf("const installed"),parent.indexOf("const text = name"))+"return installed})()",{
      uri:"about:rosavio-updates",Ci:{},Cc:{"@mozilla.org/updates/update-manager;1":{getService:()=>({getHistory:async()=>[entry,{...entry,state:"failed"},{...entry,installDate:0}]})}}
    });
    assert.equal(installed.length,1);
    for(const entries of [[],installed]){
      const output=[];
      vm.runInNewContext(details.slice(details.indexOf("const history="),details.indexOf("const sources =")),{
        s:{installed:entries},l10n:{locale},workspaceText:k=>dict[k],content:{append(){}},
        element:(tag,v)=>({append(){},value:output.push(v)})
      });
      assert.ok(output.includes(dict["Installierte Updates"]));
      assert.ok(output.includes(entries.length?"Rosavio 162.0.2":dict["Kein lokaler Verlauf verfügbar"]));
    }
  });
}
test("every supported language and German synonyms",()=>{
  assert.equal(Object.keys(words).length,20);
  assert.equal(search("schrift groesser","de")[0][1],"appearance");
  assert.equal(search("Download Ordner","de")[0][1],"downloads");
});
