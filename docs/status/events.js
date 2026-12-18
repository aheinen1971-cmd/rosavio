'use strict';
// Store only bounded public summaries in this browser, never URLs or personal data.
function createStatusEvents(storage) {
 const key='rosavio-status-seen-v1';let baseline=null,latest=null,latestTime=-Infinity,persistent=true;
 const valid=v=>v&&v.schema===1&&Number.isFinite(v.time)&&v.time>=0&&v.time<=Date.now()+60000&&Array.isArray(v.rows)&&v.rows.length<=30&&v.rows.every(r=>Array.isArray(r)&&r.length===6&&r.every(x=>typeof x==='string'&&x.length<=200));
 try{const raw=storage.getItem(key);if(raw&&raw.length<=40000){const parsed=JSON.parse(raw);if(valid(parsed))baseline=parsed;}}catch{persistent=false;}
 function summary(data){return {schema:1,time:Date.parse(data.checkedAt),rows:data.rows.map(r=>[
  r.label,r.version,r.state,String(r.available?.version||''),String(r.available?.build||''),
  r.label==='DEB'&&r.downloads ? String(r.downloads.current)+'/'+String(r.downloads.total) : r.state==='red' ? (/\/actions\/runs\/(\d+)/.exec(r.url||'')?.[1]||'') : ''
 ])};}
 function save(value){try{storage.setItem(key,JSON.stringify(value));}catch{persistent=false;}}
 return {
  observe(data){
   const next=summary(data);if(!valid(next)||next.time<latestTime||(baseline&&next.time<baseline.time))return new Set();
   latest=next;latestTime=next.time;
   if(!baseline)baseline=next;
   const old=new Map(baseline.rows.map(r=>[r[0],JSON.stringify(r)]));
   const changed=new Set(next.rows.filter(r=>old.get(r[0])!==JSON.stringify(r)).map(r=>r[0]));
   save(next);return changed;
  },
  acknowledge(){if(latest){baseline=latest;save(latest);}},
  get persistent(){return persistent;}
 };
}
const statusEvents=createStatusEvents({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
