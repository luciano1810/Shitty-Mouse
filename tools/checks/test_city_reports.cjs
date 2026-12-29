// Exercise the CLI without Godot. Different rates across runs distinguish a
// pooled interval calculation from averaging the individual rates.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {test}=require('node:test');
const compare=path.join(__dirname,'compare_city.cjs');

function capture(root,name,ms){
  const dir=path.join(root,name);
  fs.mkdirSync(dir);
  const scene={place:'city_blast',mode:'play',quality:2,scale:1,render_scale:1,state:{seed:73591},
    distance_m:179,peak_fires:24,peak_debris:176,peak_cards:140,blast_frames:[60,165,208,227,270],
    fields:['frame','submitted_triangles','bodies','awake_rigid','static_parts'],
    samples:Array.from({length:360},(_,t)=>[t===0?10*ms:ms,3000000+t,2,1,4])};
  const data={display:'headless',resolution:'(1360.0, 850.0)',failures:[],summary:{frames:360},profiles:[scene]};
  const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(data));
  save();
  return {dir,scene,save};
}

test('pool full intervals, including startup, and isolate the three blast windows',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tide-timings-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const a=capture(root,'a',20),b=capture(root,'b',40),c=capture(root,'c',10),d=capture(root,'d',20);
  const output=path.join(root,'comparison.json');
  const run=()=>spawnSync(process.execPath,[compare,'--summary-json',output,
    a.dir,b.dir,'--',c.dir,d.dir],{encoding:'utf8'});
  const ok=run();
  assert.equal(ok.status,0,ok.stderr);
  const metrics=JSON.parse(fs.readFileSync(output,'utf8'));
  assert.equal(metrics.rate_unit,'simulation steps/s');
  assert.equal(metrics.runs.before.length,2);
  assert.equal(metrics.all.before.frames,720);
  assert.equal(metrics.all.before.mean,30.75);
  assert.equal(metrics.all.before.max,400);
  assert.equal(metrics.all.before.p99,40);
  assert.equal(metrics.all.before.low1,8000/(400+200+6*40));
  assert.equal(metrics.blast.after.frames,180);
  assert.equal(metrics.blast.after.mean,15);
  assert.deepEqual(metrics.all.speedup,{throughput:2,low1:2,p99:2,std:2,cv:1});

  // A single different awake body at the last blast invalidates the pair.
  fs.unlinkSync(output);
  d.scene.samples[270][3]++;
  d.save();
  const bad=run();
  assert.notEqual(bad.status,0);
  assert.match(bad.stderr,/Different route, events, workload/);
  assert(!fs.existsSync(output));
});
