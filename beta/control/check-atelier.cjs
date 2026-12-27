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
     return Array.from(menu.children,x=>x.textContent);
   }finally{dlg.close();await sleep(100)}
 `);
 assert.deepEqual(result,expected,locale+' '+JSON.stringify(result));
};
