const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../media/youtube-background.js'), 'utf8');
const makeTimer = vm.runInNewContext(source + '\nmakeTrackTimer', {
  browser:{windows:{onRemoved:{addListener(){}}}}
});
const point = (percent, track='video') => ({phase:'downloading', track, percent, eta:19998, speed:33600});

test('ignore sudden fragment ETA spikes and respond to sustained slowdowns', () => {
  const timer = makeTimer();
  assert.equal(timer(point(38),0),null);
  assert.equal(timer(point(39),1000),null);
  for(let i=2;i<=15;i++) assert.equal(timer(point(38+i),1000*i),62-i);
  assert.equal(timer(point(53),16000),48);
  for(let i=17;i<31;i++) timer(point(53+(i-16)/2),1000*i);
  const slower = timer(point(60.5),31000);
  assert.ok(slower > 48 && slower <= 79);
});
test('moving track dampens rising estimates even at high event rates', () => {
 for(const step of [50,250,1000]){
  const timer=makeTimer();
  for(let t=0;t<=10000;t+=step)timer(point(t/1000),t);
  let value;
  for(let t=step;t<=8000;t+=step)value=timer(point(10+t/5000),10000+t);
  assert.ok(value>90 && value<=93,String(value));
 }
});
test('track changes, progress resets, unknown totals, gaps and completion', () => {
  const timer = makeTimer();
  timer(point(20),0);
  assert.equal(timer(point(25),2500),38);
  assert.equal(timer(point(30,'audio'),3000),null);
  assert.equal(timer(point(40,'audio'),5000),12);
  assert.equal(timer(point(1,'audio'),5500),null);
  assert.equal(timer(point(2,'audio'),25000),null);
  assert.equal(timer(point(null,'audio'),26000),null);
  assert.equal(timer(point(60,'audio'),29000),null);
  assert.equal(timer(point(100,'audio'),31000),null);
  assert.equal(timer(point(3,'audio'),34000),null);
  assert.equal(timer(point(3,'audio'),37000),null);
});
