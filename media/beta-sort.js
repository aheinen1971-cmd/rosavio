// SPDX-License-Identifier: MPL-2.0
// No path supplied by a web page. Use a single generated segment.
function sortedVideoPath(name,page,ask,mode,date=new Date()) {
  if (!name || ask || !["date","site"].includes(mode) || /[/\\]/.test(name)) return name;
  let segment;
  if(mode==="date"){
    segment=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,"0")).join("-");
  }else{
    try{
      const url=new URL(page);
      if(!/^https?:$/.test(url.protocol)||url.username||url.password)return name;
      segment=url.hostname.toLowerCase().replace(/\.$/,"");
      if(!/^[a-z0-9][a-z0-9.-]{0,89}$/.test(segment)||segment.includes("..")||
        /^(con|aux|nul|prn|com[1-9]|lpt[1-9])(\.|$)/i.test(segment))return name;
    }catch{return name;}
  }
  return "Video Finder/"+segment+"/"+name;
}
window.rosavioSortMode="off";
