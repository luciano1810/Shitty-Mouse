// Compare real frame intervals, or the synchronized visual checks. Never mix the two.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const json=(dir,name)=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));

function metrics(rows) {
  const ms=rows.slice().sort((a,b)=>a-b);
  assert(ms.length && ms.every(x=>Number.isFinite(x)&&x>0),'Invalid frame times');
  const fps=values=>1000*values.length/values.reduce((a,b)=>a+b,0);
  const percentile=p=>ms[Math.floor(ms.length*p)];
  return {frames:ms.length,fps:fps(ms),low1:fps(ms.slice(-Math.ceil(ms.length/100))),
    p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:ms.at(-1),
    over33:ms.filter(x=>x>1000/30).length,over50:ms.filter(x=>x>50).length};
}

function timings(before,after) {
  const a=json(before,'report.json'),b=json(after,'report.json');
  function signature(report) {
    assert.deepEqual(report.failures,[]);
    return [report.engine,report.display,report.resolution,report.profiles.map(r=>
      [r.place,r.quality,r.scale,r.render_scale,r.scaling_mode,r.ssr,r.ssil,r.mode,r.samples.length])];
  }
  assert.deepEqual(signature(a),signature(b),'Different route, engine, display or graphics settings');
  function rows(report) {
    const result=report.profiles.flatMap(r=>{
      const col=r.fields.indexOf('frame');
      assert(col>=0);
      return r.samples.map(row=>row[col]);
    });
    assert.equal(result.length,report.summary.frames);
    return result;
  }
  const A=metrics(rows(a)),B=metrics(rows(b));
  console.table({before:A,after:B});
  if(a.display==='headless')console.log('Headless CPU diagnostic only. No displayed FPS.');
  console.log('Mean throughput x'+(B.fps/A.fps).toFixed(3)+', 1% low x'+(B.low1/A.low1).toFixed(3)+
    ', P99 frame time reduction '+((1-B.p99/A.p99)*100).toFixed(2)+'%');
}

function visuals(before,after) {
  const {PNG}=require('pngjs');
  const images=dir=>fs.readdirSync(dir).filter(f=>f.endsWith('.png')).sort();
  const files=images(before);
  assert(files.length,'Missing reference frames');
  assert.deepEqual(files,images(after),'Different frame sets');
  let changed=0,total=0;
  for(const file of files){
    const read=dir=>PNG.sync.read(fs.readFileSync(path.join(dir,file)));
    const a=read(before),b=read(after);
    assert.equal(a.width,b.width);assert.equal(a.height,b.height);
    total+=a.width*a.height;
    if(a.data.equals(b.data))continue;
    let count=0,max=0;
    for(let i=0;i<a.data.length;i+=4){
      let delta=0;
      for(let j=i;j<i+4;j++)delta=Math.max(delta,Math.abs(a.data[j]-b.data[j]));
      if(delta)count++;
      max=Math.max(max,delta);
    }
    changed+=count;
    console.error(file,count,'changed pixels, max channel delta',max);
  }
  console.log(files.length,'frames,',changed,'of',total,'pixels changed');
  assert.deepEqual(json(before,'visual.json'),json(after,'visual.json'),'Different route state');
  assert.equal(changed,0,'Pixel mismatch');
}

if(require.main===module){
  const [before,after]=process.argv.slice(2);
  assert(before&&after,'Usage: node tools/checks/compare_city.cjs BEFORE_DIR AFTER_DIR');
  const visual=dir=>fs.existsSync(path.join(dir,'visual.json'));
  assert.equal(visual(before),visual(after),'Cannot compare visual checks with timings');
  if(visual(before))visuals(before,after);
  else timings(before,after);
}
