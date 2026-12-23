/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. https://mozilla.org/MPL/2.0/ */
export class RosavioActionsChild extends JSWindowActorChild {
  async handleEvent(event) {
    const doc = this.document, win = this.contentWindow;
    if (event.target !== doc || this.browsingContext.parent ||
        !["about:rosavio-actions", "about:rosavio-control"].includes(doc.documentURI)) return;
    const op = event.type.slice("RosavioActions".length);
    if (!["Read","Save","Keyboard","Keys","Preview"].includes(op)) return;
    try {
      if ((op === "Save" || op === "Keyboard") && !win.navigator.userActivation.isActive) {
        throw Error("Gesture required");
      }
      const result = await this.sendQuery("Actions:" + op, ["Save","Preview"].includes(op) ? event.detail : null);
      doc.dispatchEvent(new win.CustomEvent("RosavioActionsResult", {
        detail:Cu.cloneInto({op, result}, win)
      }));
    } catch {
      doc.dispatchEvent(new win.CustomEvent("RosavioActionsError", {detail:op}));
    }
  }
}
