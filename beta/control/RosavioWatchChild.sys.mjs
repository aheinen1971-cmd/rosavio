// SPDX-License-Identifier: MPL-2.0
// No listeners or timers in content. Only a parent query can request a digest.
export class RosavioWatchChild extends JSWindowActorChild {
  async receiveMessage({ name }) {
    const doc = this.document;
    if (name !== "Watch:Digest" || this.browsingContext.parent ||
        !doc?.documentURI.startsWith("https://") || doc.contentType !== "text/html" ||
        doc.readyState !== "complete" || !doc.body) return null;
    // Bound the walk. Never read field values, editable text, attributes or frames.
    const walker = doc.createTreeWalker(doc.body, 5); // SHOW_ELEMENT | SHOW_TEXT
    let text = "", left = 12000;
    for (let node = walker.nextNode(); left-- > 0 && node && text.length < 65536; node = walker.nextNode()) {
      if (node.nodeType !== 3 || node.parentElement?.isContentEditable ||
          node.parentElement?.closest("script,style,noscript,template,form,input,textarea,select,iframe,[hidden],[contenteditable]")) continue;
      text += node.data.slice(0, 65536 - text.length);
    }
    text = text.replace(/\s+/gu, " ").trim();
    if (!text) return null;
    // Keep the input buffer and digest in the actor's own global.
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, "0")).join("");
  }
}
