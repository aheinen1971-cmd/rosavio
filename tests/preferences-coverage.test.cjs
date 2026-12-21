const test = require('node:test');
const assert = require('node:assert/strict');
const check = require('../scripts/check-preferences-package.cjs');
const pages = ['home','sync','search','privacy','passwordsAutofill','appearance','downloads',
  'tabsBrowsing','accessibility','languages','ai','permissionsData','experimental','about','moreFromMozilla'];
function verify(names) {
  return check({
    async command() {},
    async script(code) {
      if(code.includes('shouldShowPromo')) return false;
      if(code.includes('NavigableManager')) return 'test-tab';
      return {locale:'de',dir:'ltr',checked:names.map(name=>({hash:'#'+name,folds:1}))};
    }
  },'de');
}
test('Accept all required settings and allow new categories', async()=>{
  assert.equal((await verify([...pages,'future'])).passed,true);
});
for (const missing of pages) {
  test('Reject a missing settings category even if another replaces '+missing, async()=>{
    await assert.rejects(verify([...pages.filter(p=>p!==missing),'future']),/Packaged preferences failed/);
  });
}
