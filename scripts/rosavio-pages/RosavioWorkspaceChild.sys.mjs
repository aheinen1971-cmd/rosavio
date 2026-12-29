export class RosavioWorkspaceChild extends JSWindowActorChild {
  async handleEvent(event) {
    if (event.type === "RosavioPolar") {
      const doc = this.document;
      if (event.target !== doc || this.browsingContext.parent || doc.documentURI !== "about:rosavio-home") return;
      const read = event.detail == null;
      let state = null;
      try {
        state = await this.sendQuery("RosavioWorkspace:Polar", read ? null : event.detail);
      } catch { /* No persistent settings in private windows. */ }
      if (read && doc === this.document) doc.dispatchEvent(new this.contentWindow.CustomEvent("RosavioPolarReady", {
        detail: Cu.cloneInto(state, this.contentWindow)
      }));
      return;
    }
    if (event.target !== this.document || this.browsingContext.parent ||
        !['about:rosavio-notes','about:rosavio-home'].includes(this.document.documentURI) ||
        !['RosavioWorkspaceRead','RosavioWorkspaceSave'].includes(event.type)) return;
    try {
      const data = await this.sendQuery(event.type === 'RosavioWorkspaceRead'
        ? 'RosavioWorkspace:Read' : 'RosavioWorkspace:Save', {workspace:event.detail, includeHistory:true});
      this.document.dispatchEvent(new this.contentWindow.CustomEvent('RosavioWorkspaceResult', {
        detail:Cu.cloneInto(data,this.contentWindow)
      }));
    } catch {
      this.document.dispatchEvent(new this.contentWindow.CustomEvent('RosavioWorkspaceError'));
    }
  }
}
