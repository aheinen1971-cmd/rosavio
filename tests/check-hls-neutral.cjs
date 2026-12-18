// Optional fixture check. Pass a directory with 1080/2160 MPEG-TS and fMP4 playlists.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const core=vm.createContext({URL,Blob,Uint8Array,DataView,mediaError:key=>new Error(key)});
for(const name of ['time','hls','parts','periods']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../media',name+'.js'),'utf8'),core);
}
const base='https://example.invalid/';
const read=name=>fs.readFileSync(path.join(process.argv[2],path.basename(name)));
(async()=>{
  for(const height of [1080,2160])for(const suffix of ['','a']){
    const lines=read(height+suffix+'.m3u8').toString().split(/\r?\n/).filter(Boolean);
    const plan=core.mediaPlan({base,lines});
    const files=await core.assembleSections(plan.sections,()=>{},async url=>new Response(read(url)));
    assert.equal(files.length,1);
    const source=Buffer.concat([...(suffix?[read(height+'init.mp4')]:[]),...lines.filter(l=>!l.startsWith('#')).map(read)]);
    const data=Buffer.from(await files[0].blob.arrayBuffer());
    assert.ok(source.equals(data));
    const run=spawnSync('wsl.exe',['-e','ffmpeg','-v','error','-xerror','-i','pipe:0','-map','0:v:0','-map','0:a:0','-f','null','-'],{input:data,timeout:45000});
    assert.equal(run.status,0,run.stderr.toString());
    console.log(height,files[0].ext,data.length,'bytes verified, audio and video decoded');
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
