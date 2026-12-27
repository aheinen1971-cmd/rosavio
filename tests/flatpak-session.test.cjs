const test=require('node:test'), assert=require('node:assert/strict');
const {identifyFlatpak}=require('../scripts/native-session.cjs');
const old=['10','77'],current=['11','78'],wait=async()=>{};
test('ignore stale instance and wait for desktop registration',async()=>{
  let n=0;
  assert.equal(await identifyFlatpak([old],()=>++n===3?[old,current]:[old],wait),78);
  assert.equal(n,3);
});
for(const rows of [[],[old],[current,['12','79']],[['11','0']],[['11','?']]]){
  test('fail closed '+JSON.stringify(rows),async()=>{
    let n=0;
    await assert.rejects(identifyFlatpak([old],()=>rows,async()=>n++),/Cannot identify/);
    assert.equal(n,30);
  });
}
