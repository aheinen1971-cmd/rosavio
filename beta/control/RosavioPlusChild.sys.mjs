// SPDX-License-Identifier: MPL-2.0
export class RosavioPlusChild extends JSWindowActorChild {
  handleEvent(event) {
    if (event.isTrusted && (event.type==="input" || event.type==="change")) this.edited=true;
  }
  receiveMessage({name,data}) {
    const doc=this.document;
    if(!doc || !/^https?:$/.test(doc.location.protocol) || doc.readyState!=="complete") return null;
    if(name==="RosavioPlus:Idle") {
      return !this.edited && doc.hidden && !doc.hasFocus() && doc.designMode==="off" &&
        !doc.querySelector("form,input,textarea,select,[contenteditable],[role=textbox],iframe,frame,video,audio,canvas,object,embed");
    }
    if(name==="RosavioPlus:Page"){
      if(doc.hidden||!doc.body||doc.designMode!=="off"||this.browsingContext.parent)return null;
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
    return {match:at>=0,excerpt:at<0?"":normalized.slice(Math.max(0,at-45),at+needle.length+55),
      limited:count>=20000 || text.length>=500000};
  }
}
