// Scope: independent models, parcel bounds, section geometry, routes, required story furniture and GLB structure.
const fs=require('node:fs'),path=require('node:path');
const T=require('../../../vendor/three.min.js');
const out=path.resolve(__dirname,'../../../output/skyline');
const city=require('../../checks/plans.cjs');
const architecture=require('./model.cjs'),layout=require('./layout.cjs');
const sites=JSON.parse(fs.readFileSync(path.join(out,'models/sites.json')));
const failures=[],observations=[];
const schedule=JSON.parse(fs.readFileSync(path.join(out,'models/floor-plans.json')));
let count=0,paths=0,rooms=0,interiorRooms=0;
const check=(ok,message)=>{if(!ok)failures.push(message);};
function glb(bytes,label){
  const b=Buffer.from(bytes);
  check(b.toString('ascii',0,4)==='glTF'&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length,label+' glTF header');
  const length=b.readUInt32LE(12),doc=JSON.parse(b.toString('utf8',20,20+length));
  check(doc.buffers[0].byteLength===b.length-28-length&&doc.meshes[0].primitives.length>0,label+' glTF buffers');
}
function mesh(s,batches,label){
  let maxX=0,maxZ=0;
  for(const b of Object.values(batches)){
    check(b.p.length===b.n.length&&b.n.length===b.rgb.length&&b.i.length%3===0&&b.i.every(i=>i>=0&&i*3<b.p.length),label+' indices');
    check(b.p.every(Number.isFinite)&&b.n.every(Number.isFinite)&&b.rgb.every(Number.isFinite),label+' non-finite');
    for(let i=0;i<b.p.length;i+=3){
      maxX=Math.max(maxX,Math.abs(b.p[i]));maxZ=Math.max(maxZ,Math.abs(b.p[i+2]));
    }
  }
  check(maxX<=s.w/2+.0001&&maxZ<=s.d/2+.0001,label+' parcel '+[maxX,maxZ]);
}
function contains(loop,x,z){
  let hit=false;
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [a,b]=loop[i],[c,d]=loop[j];
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))hit=!hit;
  }
  return hit;
}
for(const s of sites){
  const b=city.getBuilding(s.id);
  check(b.name===s.name&&b.w===s.w&&b.d===s.d&&b.floorCount===s.floors&&b.x0+s.w/2===s.x&&b.y0+s.d/2===s.z&&
    s.dir===b.entrance.dir&&s.approach[0]===b.entrance.x+.5&&s.approach[1]===b.entrance.y+.5&&Math.abs(b.height-s.roof)<1e-5,s.name+' map');
  check(s.neighbours.some(([x,z,w,d,h,rank])=>rank===2&&x===0&&z===0&&Math.abs(h-s.roof)<1e-5),s.name+' relief centre');
  if(s.key==='marine')check(s.chart.plots.some(o=>o[5])&&s.chart.streets.length>0,'maritime chart lots and roads');
  const k=architecture(T,s);
  require('./'+s.key+'.cjs')(k,s);
  require('./street.cjs')(k,s,layout);
  mesh(s,k.batches,s.name);
  glb(fs.readFileSync(path.join(out,s.file)),s.name);
  if(s.key==='exchange')check(s.top===146.96&&s.roof===126,'环贸中心 tower and crown heights');
  if(s.key==='bay')check(s.floors===34&&s.roof===106.8,'南湾酒店 height and floor count');
  let last=null;
  for(const [index,section] of k.plans.entries()){
    const tag=s.name+' F'+(index+1);
    const p=layout(s,index,section);
    const live=FloorPlans.generate(b,index);
    // Compare the independently exported model with the game adapter, including every opening.
    const describe=plan=>JSON.stringify([plan.parts,plan.decks,plan.items,plan.entry,plan.portals],
      (key,value)=>typeof value==='number'?Math.round(value*1e5):value);
    check(describe(live.design)===describe(p),tag+' live outline, rooms, furniture and openings');
    check(live.site.x===s.x&&live.site.z===s.z&&live.skyPanels.length>0&&live.skyElevators.length===p.cores.length,
      tag+' live placement and cores');
    check(live.fittings.every(f=>Number.isFinite(f.x+f.z+f.w+f.d+f.low+f.h+f.yaw)&&f.w>0&&f.d>0&&f.h>f.low&&
      (f.slot==null||live.objs[f.slot]?.fixtureName)),tag+' live fixture bounds');
    const r=require('./routes.cjs')(p);
    const interior=require('./fittings.cjs')(architecture(T,s),s,p);
    mesh(s,interior,tag);
    glb(require('./glb.cjs')(s,interior,p.floor),tag);
    const listed=schedule[s.name][index];
    check(listed.level===index+1&&listed.rooms.length===p.zones.length,tag+' floor index');
    const enclosed=p.items.filter(o=>o.enclosed);
    interiorRooms+=enclosed.length;
    for(const room of enclosed){
      const u=room.door,v=room.d/2;
      const x=room.x+u*room.c-v*room.s,z=room.z+u*room.s+v*room.c;
      check(room.opening>=1&&Math.abs(u)+room.opening/2<room.w/2,tag+' door width '+room.name);
      check(r.lines.some(t=>t.label===room.name&&Math.hypot(t.path.at(-1)[0]-x,t.path.at(-1)[1]-z)<1.01),tag+' unreachable door '+room.name);
    }
    if(s.key==='exchange'&&index===6){
      for(const type of ['review','studio','chief','booth','vault','wash','kitchen','credenza'])
        check(p.items.some(t=>t.type===type),tag+' furnishing '+type);
      check(enclosed.length===8,tag+' client and team rooms');
    }
    if(p.floor.program==='data'||p.floor.program==='mechanical')
      check(p.items.some(t=>t.type===(p.floor.program==='data'?'server':'hvac')),tag+' technical equipment');
    if(p.floor.program==='office'&&!p.story&&s.key!=='marine')
      check(enclosed.length>=3,tag+' internal plan');
    if(p.floor.program==='gym')check(p.items.some(t=>t.type==='shower'),tag+' showers');
    if(index===1&&['bay','gate'].includes(s.key))check(enclosed.length>=2,tag+' catering');

    check(p.floor.program===b.floors[index].program&&Math.abs(p.floor.y-b.floors[index].y)<.0001&&p.zones.length>0,tag+' programme');
    for(const core of p.cores){
      if(last)check(last.cores.some(o=>o.x===core.x&&o.z===core.z&&o.a===core.a),tag+' vertical connection');
      for(const u of [-core.w/2,core.w/2])for(const v of [-core.d/2,core.d/2]){
        const x=core.x+u*core.c-v*core.s,z=core.z+v*core.c+u*core.s;
        check(p.parts.some(o=>contains(o.loop,x,z)&&contains(o.head,x,z)),tag+' core outside');
      }
    }
    if(s.key==='marine'){
      if([1,7,13].includes(index)){
        check(p.items.filter(o=>o.type==='bridgeDesk').length===3&&p.items.some(o=>o.type==='chart'),tag+' ship control');
      }
      if([4,10,16].includes(index))check(p.items.filter(o=>o.type==='lounge').length===2&&p.decks.length===1,tag+' garden seating');
      if(index===19)check(p.items.filter(o=>o.type==='scope').length===3,tag+' harbour views');
    }
    const n=p.items.filter(o=>o.type==='suite').length;
    if(p.floor.program==='hotel'){
      const expected=s.key==='bay'?6:s.key==='gate'?index===23?2:4:index<6?4:index<9?3:2;
      check(n===expected,tag+' expected '+expected+' rooms, found '+n);
      check(r.lines.filter(v=>v.label.startsWith('客房 ')).length===n,tag+' suite access');
    }
    if(p.floor.program==='lobby'){
      check(p.items.some(m=>m.type==='counter')&&r.lines.some(v=>v.how==='正门'),tag+' entrance');
    }
    if(index===1){
      for(const type of ({gate:['seal','board','bar'],iron:['stage','copier'],bay:['cake','glasses','bar']})[s.key]||[]){
        const target=p.items.find(o=>o.type===type);
        check(target&&r.lines.some(v=>v.label===target.name),tag+' story '+type);
      }
    }
    if(p.decks.length&&['civic','iron','galaxy','marine'].includes(s.key))check(p.portals.length&&r.lines.some(t=>t.label==='花园入口'),tag+' terrace');
    if(s.key==='gate'&&[18,19].includes(index))check(r.lines.some(t=>t.label==='南翼电梯'),tag+' skybridge');
    check(!r.lifts.includes(-1)&&!r.stairs.includes(-1)&&r.lines.filter(t=>t.label.endsWith('楼梯')).length===p.cores.length,tag+' lift/stair route');
    if(r.misses.length)observations.push(tag+' '+r.misses.join('/'));
    last=p;count++;paths+=r.lines.length;rooms+=n;
  }
}
check(sites.length===9&&count===240,'site/floor count');
console.log({sites:sites.length,floors:count,paths,rooms,interiorRooms,failures,observations});
if(failures.length||observations.length)process.exitCode=1;
