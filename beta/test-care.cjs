"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=name=>fs.readFileSync(__dirname+"/control/"+name,"utf8");
const table=name=>new Map(read(name).trim().split(/\r?\n/).map(line=>{
  const [locale,...words]=line.split("|");return [locale,words];
}));
const lib=read("beta-library.js"),atelier=read("atelier.js");
const care=table("care.txt"),labels=table("atelier.txt");
async function test(){
  assert.equal(care.size,20);
  let starts=0;
  const d={stopped:true,hasPartialData:true,tryToKeepPartialData:true,error:{becauseSourceFailed:true},
    source:{url:"https://example.invalid/a"},start(){starts++}};
  const Downloads={PUBLIC:1,async getList(kind){assert.equal(kind,1);return {getAll:()=>[d]}}};
  const {interrupted,resumeInterrupted}=vm.runInNewContext(lib.slice(lib.indexOf("const interrupted ="),
    lib.indexOf("// Only resume downloads deliberately"))+";({interrupted,resumeInterrupted})",
    {ChromeUtils:{importESModule:()=>({Downloads})}});
  for(const override of [{stopped:false},{canceled:true},{succeeded:true},{hasPartialData:false},
    {tryToKeepPartialData:false},{hasBlockedData:true},{source:{...d.source,isPrivate:true}},
    {source:{url:"file:///a"}},{error:null},{error:{...d.error,becauseBlocked:true}},
    {error:{...d.error,becauseTargetFailed:true}}])assert.equal(interrupted({...d,...override}),false);
  const row={isConnected:true};
  await resumeInterrupted({...d},row);
  await resumeInterrupted(d,{isConnected:false});
  assert.equal(starts,0);
  await Promise.all([resumeInterrupted(d,row),resumeInterrupted(d,row)]);
  assert.equal(starts,1);
  const today=Date.UTC(2026,1,1,12);
  class Clock extends Date {constructor(...a){super(...(a.length?a:[today]))}static now(){return today}}
  const db={getEventsByDateRange:(from,to)=>{
    assert.equal(from,Date.UTC(2026,0,19));assert.equal(to,today);
    return [0,6,7,13,14].map(i=>({getResultByName:k=>k==="count"?i+1:new Date(today-i*86400000).toISOString()}));
  }};
  for(const [locale,words] of care){
    assert.equal(words.length,3);assert.ok(words.every(x=>x.trim()));
    const nodes=[],w=labels.get(locale);
    const report=vm.runInNewContext(atelier.slice(atelier.indexOf("async function report(box)"),
      atelier.indexOf("const tools=[beside"))+";report",{locale,w,care:words,blueText:table("studio28.txt").get(locale),Date:Clock,
      Cc:{"@mozilla.org/tracking-db-service;1":{getService:()=>db}},Ci:{},
      add(tag,parent,text){const node={tag,text,style:{setProperty(k,v){this[k]=v}},setAttribute(){},prepend(...items){this.leading=items}};nodes.push(node);return node}});
    await report({});
    const number=n=>new Intl.NumberFormat(locale).format(n);
    assert.deepEqual(nodes.filter(n=>n.tag==="meter").map(n=>n.value),[1,8,22]);
    const weekly=nodes.find(n=>n.tag==="h3"&&n.leading);
    assert.equal(weekly.text,w[18]+" · "+number(8));
    const [badge,ring]=weekly.leading;
    assert.equal(badge.className,"rv-protection-emblem");
    assert.equal(ring.className,"rv-week-ring");
    assert.equal(ring.style["--today-share"],"12.5%");
    assert.equal(nodes.find(n=>n.tag==="p"&&n.text?.includes("Δ")).text,words[1]+" · "+number(22)+" · Δ "+number(-14));
    assert.deepEqual(nodes.filter(n=>n.tag==="progress"&&!n.className).map(n=>n.value),[7,0,0,0,0,0,1]);
    assert.deepEqual(nodes.filter(n=>n.className==="rv-prior").map(n=>n.value),[14,0,0,0,0,0,8]);
  }
  console.log("PASS download guards and 20 localized protection reports");
}
test().catch(e=>{console.error(e);process.exitCode=1});
