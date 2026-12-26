// SPDX-License-Identifier: MPL-2.0
export class BetaStatusChild extends JSWindowActorChild {
 async handleEvent(e){
  const doc=this.document;
  if(doc?.documentURI!=="about:rosavio-status"||this.browsingContext.parent)return;
  if(e.type==="click"){
   if(e.isTrusted&&e.button===0&&e.target.id==="filters")this.sendAsyncMessage("Filters");
   return;
  }
  if(e.type!=="BetaStatusRead"&&e.type!=="DOMContentLoaded")return;
  const target=doc.getElementById("local");
  if(!target||this.pending)return;
  this.pending=true;
  try{
   const data=await this.sendQuery("State");
   if(!data||doc!==this.document)return;
   target.dataset.info=JSON.stringify(data);
   doc.dispatchEvent(new this.contentWindow.Event("BetaStatusReady"));
  }finally{this.pending=false}
 }
}
