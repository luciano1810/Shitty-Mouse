// Measure the vertices used in-game, including overhangs on rounded tables,
// branches, intravenous stands and wall equipment. No renderer or city start required.
'use strict';
const T=require('../../vendor/three.min.js');
// Load the game's cached cushion/edge templates without booting the world.
const forms=require('node:vm').runInNewContext(
  require('node:fs').readFileSync(require.resolve('../../src/render/form.js'),'utf8')+'\nFORM3',
  {THREE:T,clamp:(v,a,b)=>Math.max(a,Math.min(b,v))});
const plan=require('../../src/worldgen/buildings/special/hospital/definition.js');
const operations=require('../../src/render/buildings/special/hospital/geometry.js');
const furniture=require('../../src/worldgen/buildings/special/hospital/details.js');
const interiors=require('../../src/worldgen/buildings/special/hospital/rooms.js');

function clearance(){
  let tag,rect,side,fixture,bore;
  const gauges=[];
  const groups=new Map();
  function layer(name){
    tag=name;
    const west=tag.startsWith('W'),i=+tag[1];
    rect=west&&i===plan.gardenLevel?null:plan.glass(west,i);
  }
  function distance(x,z){
    const [u,v,w,d,r]=rect;
    const dx=Math.abs(x-u)-w*.5+r,dz=Math.abs(z-v)-d*.5+r;
    return Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(0,Math.max(dx,dz))-r;
  }
  function start(name,kind,x,z){
    fixture=null;
    bore=null;
    if(name==='scanner'){
      bore={x,z,radius:.646,clearance:Infinity};
      gauges.push(bore);
    }
    if(!name||!rect)return;
    fixture=tag+' '+name+' ('+x.toFixed(2)+', '+z.toFixed(2)+')';
    side=Math.sign(distance(x,z));
    const key=fixture;
    groups.set(key,{gap:Infinity,points:0});
  }
  function mesh(c,g,x=0,y=0,z=0,a=0){
    if(!fixture||!rect)return;
    const sample=groups.get(fixture),p=g.getAttribute('position'),cos=Math.cos(a),sin=Math.sin(a);
    // The extruded deck uses absolute x/z vertices. The padded insert uses a local origin.
    const table=bore&&y>plan.levels[2]+.89&&
      (g.type==='ExtrudeGeometry'||Math.abs(x-bore.x)<.01&&z<bore.z-.6);
    for(let j=0;j<p.count;j++){
      const u=x+p.getX(j)*cos+p.getZ(j)*sin,v=z+p.getZ(j)*cos-p.getX(j)*sin;
      sample.gap=Math.min(sample.gap,side*distance(u,v));
      sample.points++;
      if(table&&Math.abs(v-bore.z)<.464){
        const r=Math.hypot(u-bore.x,y+p.getY(j)-plan.levels[2]-1.49);
        bore.clearance=Math.min(bore.clearance,bore.radius-r);
      }
    }
  }
  const kit={forms,...operations(T,plan,mesh,()=>{}),layer,fixture:start,actor(){},playable:true};
  Object.assign(kit,furniture(kit));
  interiors(kit,null,plan);
  let points=0;
  const overlap=[];
  for(const [name,r] of groups){
    points+=r.points;
    if(!r.points||r.gap<.023)overlap.push([name,+r.gap.toFixed(3)]);
  }
  if(gauges.length!==2||gauges.some(s=>!Number.isFinite(s.clearance)||s.clearance<.01))
    throw new Error('CT opening '+JSON.stringify(gauges));
  return {groups:groups.size,points,overlap,ctClearanceMm:gauges.map(s=>Math.round(1000*s.clearance))};
}
const result=clearance();
console.log('Glazing clearance',JSON.stringify(result));
if(result.overlap.length)process.exitCode=1;
