// SPDX-License-Identifier: MPL-2.0
// Manual release test only. Use a disposable profile and our public HTTPS page.
const path=require("node:path"), assert=require("node:assert/strict");
const root=path.resolve(process.argv[2]),binary=path.resolve(process.argv[3]),dir=path.resolve(process.argv[4]);
const start=require(root+"/scripts/native-session.cjs");
const languages=require(root+"/scripts/requested-languages.json").locales;
(async()=>{
const errors=[];
for(const [i,lang] of languages.entries()){
let s;
try{
 s=await start(binary,path.join(dir,lang+Date.now()),38800+i,{testLanguage:lang,orderlyQuit:true});
 await require(root+"/scripts/select-test-content.cjs")(s);
 await s.command("WebDriver:Navigate",{url:"https://aheinen1971-cmd.github.io/rosavio/"});
 const ctx=value=>s.command("Marionette:SetContext",{value});
 const digest=async()=>{
  await ctx("chrome");
  const x=await s.script('return await gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor("RosavioPlus").sendQuery("RosavioPlus:Watch")');
  assert.equal(typeof x,"string",JSON.stringify(x));
  assert.equal(x.split("-").length,32);
  return x;
 };
 const before=await digest();
 await ctx("content");
 assert.equal(await s.script('const e=document.querySelector("main,article")||document.body;const test=document.createElement("p");test.textContent="Changed content for testing";e.prepend(test);return e.innerText.includes(test.textContent)'),true);
 const after=await digest();
 assert.notEqual(after,before);
 assert.equal(await digest(),after);
 console.log(lang,"PASS");
}catch(e){console.log(lang,"FAIL",String(e).slice(0,200));errors.push(lang)}
finally{if(s)await s.close()}
if(errors.length>=2)break;
}
assert.equal(errors.length,0);
})();
