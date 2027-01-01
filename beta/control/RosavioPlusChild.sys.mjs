// SPDX-License-Identifier: MPL-2.0
export class RosavioPlusChild extends JSWindowActorChild {
  didDestroy(){this.stopCinema?.()}
  cinema(doc,level){
    if(this.stopCinema){this.stopCinema();return true}
    if(this.browsingContext.parent||doc.hidden||doc.fullscreenElement)return false;
    const win=doc.defaultView;
    const area=v=>{
      const r=v.getBoundingClientRect();
      return Math.max(0,Math.min(win.innerWidth,r.right)-Math.max(0,r.left))*
        Math.max(0,Math.min(win.innerHeight,r.bottom)-Math.max(0,r.top));
    };
    const [video]=[...doc.querySelectorAll("video")].filter(v=>
      v.checkVisibility({opacityProperty:true,visibilityProperty:true})&&area(v)>0
    ).sort((a,b)=>Number(a.paused)-Number(b.paused)||area(b)-area(a));
    if(!video)return false;
    const mask=doc.createElement("div");
    mask.setAttribute("aria-hidden","true");
    const opacity=Math.min(90,Math.max(25,Number(level)||72))/100;
    mask.style.cssText="all:initial!important;position:fixed!important;pointer-events:none!important;z-index:2147483647!important;box-shadow:0 0 24px #348aff88,0 0 0 200vmax rgba(2,7,22,"+opacity+")!important";
    doc.documentElement.append(mask);
    const stop=()=>{
      this.stopCinema=null;
      observer.disconnect();
      win.removeEventListener("keydown",key,true);
      win.removeEventListener("scroll",draw,true);
      win.removeEventListener("resize",draw);
      win.removeEventListener("pagehide",stop);
      doc.removeEventListener("fullscreenchange",stop);
      doc.removeEventListener("visibilitychange",stop);
      mask.remove();
    };
    const key=e=>{if(e.key==="Escape")stop()};
    const draw=()=>{
      if(!video.isConnected||!mask.isConnected||!area(video))return stop();
      const rect=video.getBoundingClientRect();
      for(const k of ["left","top","width","height"])mask.style.setProperty(k,rect[k]+"px","important");
    };
    const observer=new win.ResizeObserver(draw);
    this.stopCinema=stop;
    observer.observe(video);
    win.addEventListener("keydown",key,true);
    win.addEventListener("scroll",draw,true);
    win.addEventListener("resize",draw);
    win.addEventListener("pagehide",stop);
    doc.addEventListener("fullscreenchange",stop);
    doc.addEventListener("visibilitychange",stop);
    draw();
    return true;
  }
  handleEvent(event) {
    if (event.isTrusted && (event.type==="input" || event.type==="change")) this.edited=true;
  }
  receiveMessage({name,data}) {
    const doc=this.document;
    if(!doc || !/^https?:$/.test(doc.location.protocol) || doc.readyState!=="complete") return null;
    if(name==="RosavioPlus:Watch"){
      const root=doc.querySelector("main,article") || doc.body;
      if(!root || doc.location.protocol!=="https:" || this.browsingContext.parent ||
         root.isContentEditable || root.querySelector("[contenteditable],textarea")) return null;
      const text=root.innerText?.replace(/\s+/gu," ").trim();
      if(!text || text.length>1000000) return null;
      // Keep both the input and result in the actor realm, away from page Xrays.
      return crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))
        .then(bytes=>Array.from(new Uint8Array(bytes)).join("-"));
    }
    if(name==="RosavioPlus:Cinema")return this.cinema(doc,data?.level);
    if(name==="RosavioPlus:Break"){
      if(!this.pausedForBreak)this.pausedForBreak=[...doc.querySelectorAll("audio,video")].filter(el=>!el.paused&&!el.ended);
      for(const el of this.pausedForBreak)el.pause();
      return;
    }
    if(name==="RosavioPlus:Resume"){
      for(const el of this.pausedForBreak||[])if(el.isConnected&&el.paused&&!el.ended)el.play().catch(()=>{});
      this.pausedForBreak=null;
      return;
    }
    if(name==="RosavioPlus:Idle") {
      return !this.edited && doc.hidden && !doc.hasFocus() && doc.designMode==="off" &&
        !doc.querySelector("form,input,textarea,select,[contenteditable],[role=textbox],iframe,frame,video,audio,canvas,object,embed");
    }
    if(name==="RosavioPlus:Position"){
      const w=doc.defaultView;
      if(doc.hidden||!w.scrollMaxY)return null;
      return Math.min(100,Math.max(0,Math.round(100*w.scrollY/w.scrollMaxY)));
    }
    if(name==="RosavioPlus:Page"){
      if((doc.hidden&&data?.compare!==true)||!doc.body||doc.designMode!=="off"||this.browsingContext.parent)return null;
      const root=doc.querySelector("article,main")||doc.body;
      const walker=doc.createTreeWalker(root,4);
      let value="",n,visited=0;
      while((n=walker.nextNode())&&++visited<16000&&value.length<4000){
        const el=n.parentElement;
        if(!el||el.isContentEditable||el.closest("script,style,noscript,template,form,input,textarea,select,button,[contenteditable],[role=textbox],[hidden],[aria-hidden=true],nav,aside,footer,iframe,canvas,svg")||
           !el.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
        const part=n.data.slice(0,8000).replace(/\s+/gu," ").trim();
        if(part)value+=(value?" ":"")+part.slice(0,4000-value.length);
      }
      return value.slice(0,4000).replace(/[\uD800-\uDBFF]$/u,"");
    }
    if(name!=="RosavioPlus:Find" || typeof data?.term!=="string" || !data.term.trim() ||
       data.term.length>160 || !doc.body) return null;
    const fold=s=>s.normalize("NFKC").toLocaleLowerCase(data.locale).replace(/\s+/gu," ");
    const needle=fold(data.term);
    const walker=doc.createTreeWalker(doc.body,5);
    let text="", node, count=0;
    while((node=walker.nextNode()) && count++<20000 && text.length<500000){
      if(node.nodeType!==3 || !node.parentElement || node.parentElement.isContentEditable ||
         node.parentElement.closest("script,style,noscript,template,form,input,textarea,select,button,[role=textbox],[contenteditable],[hidden],[aria-hidden=true]")) continue;
      if(!node.parentElement.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
      text+=" "+node.data.slice(0,500000-text.length);
    }
    const normalized=fold(text), at=normalized.indexOf(needle);
    const parts=needle.trim().split(" ").filter(Boolean);
    const indexes=parts.length<=12?parts.map(word=>normalized.indexOf(word)):[];
    const hit=at>=0||indexes.length>1&&indexes.every(i=>i>=0);
    const start=at>=0?at:Math.min(...indexes);
    return {match:hit,score:at>=0?3:hit?2:0,excerpt:!hit?"":normalized.slice(Math.max(0,start-45),start+needle.length+55),
      limited:count>=20000 || text.length>=500000};
  }
}
