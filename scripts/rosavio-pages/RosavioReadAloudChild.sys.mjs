export class RosavioReadAloudChild extends JSWindowActorChild {
  receiveMessage(message) {
    if (message.name !== 'ReadText' || this.browsingContext.parent ||
        !['http:', 'https:'].includes(this.document.location.protocol)) return null;
    const selection = this.contentWindow.getSelection()?.toString().trim();
    const article = this.document.querySelector('article, main') || this.document.body;
    const text = selection || article?.innerText?.trim() || '';
    return {text:text.slice(0,100000), lang:this.document.documentElement.lang};
  }
}
