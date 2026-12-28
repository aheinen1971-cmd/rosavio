// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict");
module.exports=async function check(s,locale){
 const expected=require('fs').readFileSync(require('path').join(__dirname,'atelier.txt'),'utf8').trim().split(/\r?\n/).find(x=>x.startsWith(locale+'|')).split('|').slice(1,10);
 assert.equal(expected.length,9);
 await s.command('Marionette:SetContext',{value:'chrome'});
 const result=await s.script(`
   await gBrowserInit.delayedStartupPromise;
   await PanelUI.ensureReady();
   const sleep=ms=>new Promise(r=>setTimeout(r,ms));
   for(let i=0;i<80&&(!document.getElementById("rosavio-beta-library-menu")||!window.rvLocalTopics);i++)await sleep(100);
   document.getElementById("rosavio-beta-library-menu").doCommand();
   const dlg=document.getElementById("rosavio-beta-library");
   try{
     if(!window.rvLocalTopics)throw Error('Missing local assistant');
     const menu=dlg.querySelector('#rv-atelier');
     menu.open=true;
     const titles=Array.from(menu.children,x=>x.textContent);
     dlg.querySelectorAll(".rv-plus button")[1].click();
     const picker=dlg.querySelector("#rv-scenes");
     const options=Array.from(picker.querySelectorAll("input[type=radio]"));
     const root=document.documentElement;
     const key="browser.rosavio.beta.plus.scene";
     const saved=Services.prefs.prefHasUserValue(key)?Services.prefs.getStringPref(key):null;
     try{
       if(options.map(o=>o.value).join(",")!=="aurora,ocean,crystal,classic")throw Error("Design choices");
       const words=${JSON.stringify(require("fs").readFileSync(require("path").join(__dirname,"aurora.txt"),"utf8").trim().split(/\r?\n/).find(x=>x.startsWith(locale+"|")).split("|").slice(1))};
       if(!words.every(word=>picker.textContent.includes(word)))throw Error("Design translations");
       for(const el of options){
         el.click();await sleep(30);
         if(!el.checked||root.getAttribute("rv-scene")!==el.value)throw Error("Design switch "+el.value);
       }
     }finally{
       if(saved===null)Services.prefs.clearUserPref(key);else Services.prefs.setStringPref(key,saved);
     }
     return titles;
   }finally{dlg.close();await sleep(100)}
 `);
 assert.deepEqual(result,expected,locale+' '+JSON.stringify(result));
};
