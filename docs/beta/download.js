"use strict";
(() => {
  const by = id => document.getElementById(id);
  const card = by("beta-card");
  const state = by(card ? "beta-state" : "status");
  const download = by(card ? "beta-download" : "download");
  const release = by("release"), progress = by("beta-progress");
  const [copy,waiting,building,failed,unknown,label,count,steps,warning] = betaLabels[document.documentElement.lang];
  if (card) by("beta-copy").textContent = copy;
  const repo = "aheinen1971-cmd/rosavio";
  const api = "https://api.github.com/repos/" + repo + "/";
  const web = "https://github.com/" + repo + "/";
  const feed = "https://raw.githubusercontent.com/" + repo + "/rosavio-beta-feed/rosavio-beta-win64.xml";
  const workflow = ".github/workflows/rosavio-windows-beta.yml";
  const phases = ["Check release boundaries and quick actions","Build Windows Beta from verified Firefox source",
    "Test setup, browser, profile location, shortcuts and uninstall","Sign only a validated Rosavio Beta MAR",
    "Get the previous verified Beta for upgrade testing","Verify the native signature and test upgrade from the previous Beta",
    "Publish only a Beta prerelease and advance the separate Beta feed"];
  function check(ok) { if (!ok) throw Error("Beta verification"); }
  async function read(url) {
    const r = await fetch(url,{credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
    check(r.ok);
    return url === feed ? r.text() : r.json();
  }
  function valid(r) {
    return r.path === workflow && r.head_branch === "beta/windows" && ["push","workflow_dispatch"].includes(r.event) &&
      r.head_repository?.full_name === repo && Number.isSafeInteger(r.id) && /^[a-f0-9]{40}$/.test(r.head_sha);
  }
  async function jobs(r) {
    const result = await read(api+"actions/runs/"+r.id+"/jobs?per_page=100");
    check(result.total_count === result.jobs.length);
    return result.jobs;
  }
  function passed(list,i) {
    return list.find(j => j.name === (i===6?"prerelease":"windows"))?.steps?.some(s =>
      s.name === phases[i] && s.conclusion === "success");
  }
  function clear() {
    for (const a of [download,release,progress]) if(a){ a.hidden=true; a.removeAttribute("href"); }
    by("beta-warning").hidden=true;
  }
  let busy=false;
  async function refresh() {
    if (busy || document.hidden) return;
    busy=true;
    try {
      const runs=(await read(api+"actions/runs?branch=beta%2Fwindows&per_page=100")).workflow_runs.filter(valid);
      const latest=runs[0];
      check(latest);
      const list=await jobs(latest);
      clear();
      const done=phases.filter((_,i)=>passed(list,i)).length;
      const active=latest.status!=="completed";
      const note=active?building:latest.conclusion==="success"?"":failed;
      if(progress && card.dataset.view==="status"){
        progress.href=web+"actions/runs/"+latest.id;
        progress.textContent=[note,steps+" · "+done+"/7 · "+Math.floor(done*100/7)+" %","№ "+latest.id].filter(Boolean).join(" · ");
        progress.hidden=false;
      }
      const successful=runs.filter(r=>r.status==="completed" && r.conclusion==="success");
      if (!successful.length) {state.textContent=note===failed?failed:waiting;return;}
      const xml=new DOMParser().parseFromString(await read(feed),"application/xml");
      const u=xml.querySelector("updates > update"),patch=u?.querySelector("patch");
      const id=u?.getAttribute("buildID"),version=u?.getAttribute("appVersion");
      check(xml.documentElement.nodeName==="updates" && xml.documentElement.children.length===1 && u?.children.length===1 &&
        /^\d{14}$/.test(id) && /^\d+\.\d+(\.\d+)?$/.test(version));
      const tag="rosavio-beta-win64-"+id;
      const base=web+"releases/download/"+tag+"/";
      check(patch?.getAttribute("type")==="complete" && patch.getAttribute("URL")===base+"rosavio-beta-win64.mar" &&
        patch.getAttribute("hashFunction")==="sha512" && /^[a-f0-9]{128}$/.test(patch.getAttribute("hashValue")));
      const rel=await read(api+"releases/tags/"+tag);
      check(rel.tag_name===tag && rel.prerelease===true && rel.draft===false && rel.published_at);
      const run=successful.find(r=>r.head_sha===rel.target_commitish && Date.parse(r.run_started_at)<=Date.parse(rel.published_at) &&
        Date.parse(rel.published_at)<=Date.parse(r.updated_at));
      check(run);
      const proof=run.id===latest.id?list:await jobs(run);
      const admission=proof.find(j=>j.name==="admission");
      check((proof.length===2 && run.event==="push" || proof.length===3 && admission) && proof.every(j=>j.conclusion==="success" && j.head_sha===run.head_sha &&
        j.run_attempt===run.run_attempt) && phases.every((_,i)=>passed(proof,i)));
      const names=["Rosavio-Beta-Setup.exe","rosavio-beta-win64.mar","rosavio-beta-win64.xml","SHA256SUMS.txt","upstream.json"];
      check(rel.assets.length===names.length && names.every(name=>rel.assets.some(a=>a.name===name && a.state==="uploaded" &&
        a.size>0 && /^sha256:[a-f0-9]{64}$/.test(a.digest) && a.browser_download_url===base+name)));
      const exe=rel.assets.find(a=>a.name===names[0]);
      check(Number.isSafeInteger(exe.download_count) && exe.download_count>=0);
      const display=u.getAttribute("displayVersion")||version;
      check(display===version||(/^\d+\.\d+b[1-9]\d*$/.test(display)&&display.split("b")[0]===version));
      state.textContent="✓ Beta "+display+" · "+id+(card?.dataset.view==="status"?" · "+count+" · "+exe.download_count:"");
      by("beta-warning").textContent=warning;
      by("beta-warning").hidden=false;
      download.href=base+names[0];download.textContent=label+" ↓";download.hidden=false;
      if(release){release.href=web+"releases/tag/"+tag;release.hidden=false;}
    } catch {clear();state.textContent=unknown;}
    finally {busy=false;}
  }
  refresh();
  setInterval(refresh,600000);
  window.addEventListener("pageshow",e=>{if(e.persisted){clear();refresh();}});
})();
