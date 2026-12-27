const names={rosavio:1423490431,'pdf-digital':1449472766};
const flows={'windows-beta':'beta','linux-beta':'beta','feature-tests':'stable','build':'stable','linux-automatic':'stable','linux-public':'stable',deb:'stable',flatpak:'stable','flatpak-automatic':'stable','flatpak-public':'stable','flatpak-deploy':'stable','promote-rosenpfad':'stable'};
const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(s)=>new Response(null,{status:s,headers});
export function channel(path,repo){
 if(repo==='pdf-digital')return path?.endsWith('/linux-preview.yml')?null:'pdf';
 const key=path?.match(/^\.github\/workflows\/rosavio-([a-z-]+)\.yml$/)?.[1];
 return Object.hasOwn(flows,key)?flows[key]:null;
}
export async function signed(key,body,sig){
 if(!key||!/^sha256=[a-f0-9]{64}$/.test(sig||''))return false;
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 return crypto.subtle.verify('HMAC',k,Uint8Array.from(sig.slice(7).match(/../g),v=>parseInt(v,16)),body);
}
export default {async fetch(req,env){
 const url=new URL(req.url);
 const board=env.BOARD.getByName('public-v1');
 if(req.method==='GET'&&url.pathname==='/status'&&(!req.headers.has('Upgrade')||req.headers.get('Origin')==='https://aheinen1971-cmd.github.io'))return board.fetch(req);
 if(req.method!=='POST'||url.pathname!=='/github')return reply(404);
 if(!env.HOOK_KEY)return reply(503);
 if(+req.headers.get('content-length')>4000000)return reply(413);
 const body=await req.arrayBuffer();
 if(body.byteLength>4000000||!await signed(env.HOOK_KEY,body,req.headers.get('x-hub-signature-256')))return reply(403);
 const data=JSON.parse(new TextDecoder().decode(body)),repo=data.repository?.name;
 if(!Object.hasOwn(names,repo)||names[repo]!==data.repository.id||data.repository.private!==false||data.repository.full_name!=='aheinen1971-cmd/'+repo)return reply(403);
 const type=req.headers.get('x-github-event');
 if(type==='ping')return reply(200);
 const item=data[type];
 if(!['workflow_job','workflow_run','release'].includes(type)||!Number.isSafeInteger(item?.id))return reply(400);
 return board.fetch('https://internal/event',{method:'POST',body:JSON.stringify({repo,type,item})});
}};
export function merge(db,repo,type,item){
 if(type==='release'){
  const tag=item.tag_name;
  if(item.draft||!item.published_at||!/^[\w.-]{1,140}$/.test(tag))return;
  const ch=repo==='pdf-digital'?'pdf':tag.startsWith('rosavio-beta-')?'beta':'stable';
  if(ch==='pdf'&&(item.prerelease||!/^v\d+\.\d+\.\d+$/.test(tag)))return;
  if(ch==='stable'&&(item.prerelease||!/^v[\d.]+-rosavio(?:-linux-x64)?\.\d+$/.test(tag)))return;
  if(ch==='beta'&&!/^rosavio-beta-(win64|linux-x64)-\d{14}$/.test(tag))return;
  const key=ch+(tag.includes('linux-x64')?'L':'W');
  if(!db.releases[key]||db.releases[key].at<item.published_at)db.releases[key]={ch,repo,tag,at:item.published_at};
  return;
 }
 const job=type==='workflow_job',id=job?item.run_id:item.id,key=repo+id;
 const old=db.runs[key],attempt=item.run_attempt||1;
 if(!Number.isSafeInteger(id)||old?.attempt>attempt)return;
 if(job){
  if(!old||old.attempt!==attempt||old.state==='completed')return;
  const prev=old.jobs[item.id];
  if(prev?.state==='completed'||(prev?.state==='in_progress'&&item.status==='queued'))return;
  const steps=(item.steps||[]).filter(s=>!/^Post |^Set up job$|^Complete job$/.test(s.name));
  const done=steps.filter(s=>s.status==='completed'&&s.conclusion==='success').length;
  if(prev&&item.status==='in_progress'&&done<prev.done)return;
  old.jobs[item.id]={state:item.status,result:item.conclusion,name:item.name.slice(0,80),done,total:steps.filter(s=>s.conclusion!=='skipped').length,step:steps.find(s=>s.status==='in_progress')?.name.slice(0,110)||''};
  return;
 }
 const ch=channel(item.path,repo);
 if(!ch||!item.updated_at||old?.attempt===attempt&&(old.state==='completed'||old.at>item.updated_at||old.state==='in_progress'&&item.status==='queued'))return;
 db.runs[key]={ch,repo,id,attempt,at:item.updated_at,state:item.status,result:item.conclusion,name:item.name.slice(0,75),jobs:old?.attempt===attempt?old.jobs:{}};
 if(item.status==='completed')db.runs[key].jobs={};
 for(const k of Object.keys(db.runs).filter(k=>db.runs[k].ch===ch&&db.runs[k].state==='completed').sort((a,b)=>db.runs[b].at.localeCompare(db.runs[a].at)).slice(3))delete db.runs[k];
}
export class Board{
 constructor(ctx,env){this.reader=env.READER;this.ctx=ctx;this.storage=ctx.storage}
 webSocketMessage(ws){ws.close(1000)}
 webSocketClose(ws){ws.close()}
 async fetch(req){
 if(req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
  const pair=new WebSocketPair();
  this.ctx.acceptWebSocket(pair[1]);
  return new Response(null,{status:101,webSocket:pair[0]});
 }
 const db=await this.storage.get('v1')||{runs:{},releases:{}};
 if(req.method==='POST'){
  const {repo,type,item}=await req.json();
  await this.ctx.blockConcurrencyWhile(async()=>{
   const fresh=await this.storage.get('v1')||db;
   const before=JSON.stringify(fresh);
   merge(fresh,repo,type,item);
   if(before===JSON.stringify(fresh))return;
   fresh.event=Date.now();
   await this.storage.put('v1',fresh);
   for(const ws of this.ctx.getWebSockets())try{ws.send("refresh")}catch{}
  });
  return reply(200);
 }
 if(!this.sync&&Date.now()-(db.sync||0)>=29000){
  this.sync=this.refresh(db).finally(()=>{this.sync=null});
  await this.sync;
 }
 return Response.json({...await this.storage.get('v1'),now:Date.now()},{headers});
 }
 async refresh(db){
  const events=[];
  let failed=false;const errors=[];
  const get=(repo,path)=>this.reader.read(repo,path);
  const recover=Date.now()-(db.recovered||0)>=300000;
  if(recover){
   await Promise.all(['rosavio','pdf-digital'].map(async repo=>{
    try{
     const releases=await get(repo,'releases?per_page=30');
     for(const x of releases)events.push([repo,'release',x]);
     const recent=await get(repo,'actions/runs?per_page=40');
     for(const r of recent.workflow_runs)events.push([repo,'workflow_run',r]);
    }catch(e){failed=true;errors.push([400,401,403,404,429,500,502,503].includes(+e.message)?+e.message:"Unavailable")}
   }));
  }
  await Promise.all(Object.values(db.runs).filter(r=>r.state!=='completed').slice(0,8).map(async r=>{
   try{
    const j=await get(r.repo,'actions/runs/'+r.id+'/jobs?per_page=100');
    for(const job of j.jobs)events.push([r.repo,'workflow_job',job]);
    if(j.jobs.length&&j.jobs.every(x=>x.status==='completed'))events.push([r.repo,'workflow_run',await get(r.repo,'actions/runs/'+r.id)]);
   }catch(e){failed=true;errors.push([400,401,403,404,429,500,502,503].includes(+e.message)?+e.message:"Unavailable")}
  }));
  await this.ctx.blockConcurrencyWhile(async()=>{
   const fresh=await this.storage.get('v1')||db;
   for(const args of events)merge(fresh,...args);
   if(recover&&!failed)fresh.recovered=Date.now();fresh.sync=Date.now();fresh.errors=errors;fresh.delayed=failed;
   await this.storage.put('v1',fresh);
  });
 }
}
