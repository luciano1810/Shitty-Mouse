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

test('only an explicit LOD comparison accepts different per-build triangle counts',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tide-lod-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const a=capture(root,'a',20),b=capture(root,'b',10);
  const run=(...args)=>spawnSync(process.execPath,[compare,...args],{encoding:'utf8'});
  b.scene.samples[42][1]-=360000;
  b.save();
  assert.match(run(a.dir,b.dir).stderr,/Different triangle workload/);
  const output=path.join(root,'summary.json');
  const ok=run('--summary-json',output,'--compare-lod',a.dir,b.dir);
  assert.equal(ok.status,0,ok.stderr);
  const totals=JSON.parse(fs.readFileSync(output,'utf8')).submitted_triangles;
  assert.equal(totals.before-totals.after,1000);
  assert.equal(totals.lod_comparison,true);
  assert.match(run('--compare-lod',a.dir,a.dir,'--',b.dir,a.dir).stderr,/Different triangle workload/);
  b.scene.samples[165][3]++;
  b.save();
  assert.match(run('--compare-lod',a.dir,b.dir).stderr,/Different route, events, workload/);
});

test('measure RGB error and count every changed pixel including alpha',t=>{
  const {PNG}=require('pngjs');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tide-pixels-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const left=path.join(root,'left'),right=path.join(root,'right');
  const p=new PNG({width:1360,height:850});
  p.data.fill(0);p.data[0]=255;
  for(const dir of [left,right]){
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir,'visual.json'),JSON.stringify([{place:'sample'}]));
    fs.writeFileSync(path.join(dir,'sample.png'),PNG.sync.write(p));
    p.data[4]=8;p.data[9]=32;p.data[15]=255;
  }
  const strict=spawnSync(process.execPath,[compare,left,right],{encoding:'utf8'});
  assert.match(strict.stderr,/Pixel mismatch/);
  const out=path.join(root,'error.json');
  const measured=spawnSync(process.execPath,[compare,'--compare-lod','--summary-json',out,left,right],{encoding:'utf8'});
  assert.equal(measured.status,0,measured.stderr);
  const [run]=JSON.parse(fs.readFileSync(out,'utf8')).runs;
  assert.deepEqual([run.changed,run.over8,run.over32,run.max],[3,2,1,255]);
  p.data.fill(0);
  fs.writeFileSync(path.join(right,'sample.png'),PNG.sync.write(p));
  const blank=spawnSync(process.execPath,[compare,'--compare-lod',left,right],{encoding:'utf8'});
  assert.match(blank.stderr,/Blank candidate frame/);
  assert.equal(run.mae_rgb,40/(3*1360*850));
});

test('LOD trace comparisons keep every state and pass',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tide-states-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const dirs=['a','b'].map(x=>path.join(root,x));
  dirs.forEach(dir=>fs.mkdirSync(dir));
  const rows=Array.from({length:360},(_,tick)=>({tick,state:'state'+tick,draws:[{count:12}]}));
  const save=dir=>fs.writeFileSync(path.join(dir,'city_trace.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n'));
  const run=(...args)=>spawnSync(process.execPath,[compare,...args,...dirs],{encoding:'utf8'});
  save(dirs[0]);
  rows[121].draws[0].count=3;
  save(dirs[1]);
  assert.match(run().stderr,/Different state or submission/);
  assert.equal(run('--compare-lod').status,0);
  rows[270].state='different';
  save(dirs[1]);
  assert.match(run('--compare-lod').stderr,/Different game state at tick 270/);
});
