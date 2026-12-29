// Timing, synchronized pixel checks and scene traces use independent captures.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const json=(dir,name)=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));

function metrics(rows) {
  const ms=rows.slice().sort((a,b)=>a-b);
  assert(ms.length && ms.every(x=>Number.isFinite(x)&&x>0),'Invalid frame times');
  const average=values=>values.reduce((a,b)=>a+b,0)/values.length;
  const fps=values=>1000/average(values);
  const percentile=p=>ms[Math.floor(ms.length*p)];
  const mean=average(ms);
  const std=Math.sqrt(ms.reduce((s,t)=>s+(t-mean)**2,0)/ms.length);
  return {frames:ms.length,mean,fps:fps(ms),low1:fps(ms.slice(-Math.ceil(ms.length/100))),std,cv:std/mean,
    p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:ms.at(-1),
    over33:ms.filter(x=>x>1000/30).length,over50:ms.filter(x=>x>50).length};
}

function timings(before,after) {
  const a=before.map(d=>json(d,'report.json')),b=after.map(d=>json(d,'report.json'));
  function workload(r) {
    if(r.place!=='city_blast')return null;
    assert.equal(r.samples.length,360,'Incomplete blast route');
    assert(r.distance_m>=170&&r.peak_fires>0&&r.peak_debris>0&&[60,165,270].every(t=>r.blast_frames.includes(t)),
      'Missing traversal, scripted blasts, fire or debris');
    const columns=['submitted_triangles','bodies','awake_rigid','static_parts'].map(field=>{
      const i=r.fields.indexOf(field);
      assert(i>=0,'Missing workload counter '+field);
      return i;
    });
    return [r.peak_fires,r.peak_debris,r.peak_cards,r.state.seed,r.state.loss,
      r.samples.map(row=>columns.map(i=>row[i]))];
  }
  function signature(report) {
    assert.deepEqual(report.failures,[]);
    return [report.engine,report.display,report.device,report.resolution,report.profiles.map(r=>
      [r.place,r.quality,r.scale,r.render_scale,r.scaling_mode,r.ssr,r.ssil,r.mode,r.samples.length,
        r.msaa,r.screen_aa,r.ssao,r.glow,r.graphics,r.distance_m,r.blast_frames,
        workload(r)])];
  }
  const expected=signature(a[0]);
  for(const report of [...a,...b]){
    assert.deepEqual(signature(report),expected,'Different route, events, workload, engine, device or graphics settings');
  }
  function rows(report) {
    const result=report.profiles.flatMap(r=>{
      const col=r.fields.indexOf('frame');
      assert(col>=0);
      return r.samples.map(row=>row[col]);
    });
    assert.equal(result.length,report.summary.frames);
    return result;
  }
  const headless=a[0].display==='headless';
  if(headless)console.log('Headless CPU diagnostic only. Rates are simulation steps/s, no displayed FPS.');
  function compare(A,B){
    const format=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+v.toFixed(3)]));
    console.table({before:format(A),after:format(B)});
    console.log('Mean throughput x'+(B.fps/A.fps).toFixed(3)+', 1% low x'+(B.low1/A.low1).toFixed(3)+
      ', P99 frame time reduction '+((1-B.p99/A.p99)*100).toFixed(2)+'%'+
      (A.std?', frame time deviation reduction '+((1-B.std/A.std)*100).toFixed(2)+'%':''));
    // For rates higher is better, while for frame times lower is better.
    // No finite speedup can be inferred from a zero spread.
    return {before:A,after:B,speedup:{throughput:B.fps/A.fps,low1:B.low1/A.low1,p99:A.p99/B.p99,
      std:A.std&&B.std?A.std/B.std:null,cv:A.cv&&B.cv?A.cv/B.cv:null}};
  }
  console.log('All frame intervals (times in ms)');
  const summary={engine:a[0].engine,device:a[0].device,resolution:a[0].resolution,
    rate_unit:headless?'simulation steps/s':'frames/s',time_unit:'ms',
    all:compare(metrics(a.flatMap(rows)),metrics(b.flatMap(rows)))};
  const perRun=r=>({...metrics(rows(r)),ready_ms:r.profiles[0].ready_ms});
  summary.runs={before:a.map(perRun),after:b.map(perRun)};
  if(a[0].profiles.length===1&&a[0].profiles[0].place==='city_blast'){
    const loading=runs=>runs.map(r=>r.profiles[0].ready_ms).join(', ');
    console.log('Loading times in ms, excluded from frame times. Before ['+loading(a)+'], after ['+loading(b)+']');
    const blast=r=>rows(r).filter((_,i)=>[60,165,270].some(t=>i>=t&&i<t+30));
    console.log('First 30 frames from each scripted explosion');
    summary.blast=compare(metrics(a.flatMap(blast)),metrics(b.flatMap(blast)));
  }
  return summary;
}

function traces(before,after) {
  const load=dir=>fs.readFileSync(path.join(dir,'city_trace.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
  const a=load(before),b=load(after);
  assert.equal(a.length,b.length,'Different tick counts');
  assert(a.filter(row=>row.draws.length).length>=360,'Incomplete trace');
  let draws=0;
  for(let i=0;i<a.length;i++){
    assert.equal(a[i].tick,i);
    assert.deepEqual(a[i],b[i],'Different state or submission at tick '+i);
    for(const batch of a[i].draws)draws+=batch.count;
  }
  assert(draws>0,'Missing draws');
  console.log(a.length,'matching ticks,',draws,'submitted objects');
}

function visuals(before,after) {
  const {PNG}=require('pngjs');
  const images=dir=>fs.readdirSync(dir).filter(f=>f.endsWith('.png')).sort();
  const scenes=json(before,'visual.json');
  const expected=scenes.flatMap(scene=>{
    if(scene.place!=='city_blast')return [scene.place+'.png'];
    const frames=scene.all_frames?Array.from({length:360},(_,i)=>i):[40,60,66,85,165,171,190,270,276,295,359];
    return frames.map(i=>'city_blast_'+String(i).padStart(3,'0')+'.png');
  }).sort();
  const files=images(before);
  assert(files.length,'Missing reference frames');
  assert.deepEqual(files,expected,'Incomplete reference frames');
  assert.deepEqual(files,images(after),'Different frame sets');
  let changed=0,total=0;
  for(const file of files){
    const read=dir=>PNG.sync.read(fs.readFileSync(path.join(dir,file)));
    const a=read(before),b=read(after);
    assert.equal(a.width,b.width);assert.equal(a.height,b.height);
    assert.equal(a.width,1360);assert.equal(a.height,850);
    assert(a.data.some((v,i)=>v!==a.data[i%4]),'Blank reference frame '+file);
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
  assert.deepEqual(scenes,json(after,'visual.json'),'Different route state');
  assert.equal(changed,0,'Pixel mismatch');
}

if(require.main===module){
  const args=process.argv.slice(2);
  const output=args[0]==='--summary-json'?args.splice(0,2)[1]:null;
  const split=args.indexOf('--');
  const a=split<0?args.slice(0,1):args.slice(0,split),b=split<0?args.slice(1):args.slice(split+1);
  assert(a.length&&a.length===b.length,'Usage: node tools/checks/compare_city.cjs BEFORE_DIR [BEFORE_DIR ... --] AFTER_DIR [AFTER_DIR ...]');
  const modes=['report.json','visual.json','city_trace.jsonl'];
  const files=dir=>modes.filter(name=>fs.existsSync(path.join(dir,name)));
  const mode=files(a[0]);
  assert.equal(mode.length,1,'Expected a single capture type');
  for(const dir of [...a,...b])assert.deepEqual(files(dir),mode,'Cannot mix timing, visual or trace captures');
  if(mode[0]==='report.json'){
    const summary=timings(a,b);
    if(output)fs.writeFileSync(output,JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
  }else{
    assert(!output,'--summary-json requires timing captures');
    for(let i=0;i<a.length;i++)(mode[0]==='visual.json'?visuals:traces)(a[i],b[i]);
  }
}
