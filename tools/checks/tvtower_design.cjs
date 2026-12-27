// node tools/checks/tvtower_design.cjs [--json]
// Read the approved GLB directly. Do not rebuild it before comparing a change.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
const plan=require('../../src/worldgen/buildings/special/tvtower/definition.js');
const {origin,plot}=require('../../docs/tvtower/survey.json');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p));
const skip=new Set(['site','rail','existing','context','backdrop','outline','heights']);
const modelPath='docs/tvtower/tower.glb';
const source='src/render/buildings/special/tvtower/';

function design(){
  const buf=read(modelPath),word=i=>buf.readUInt32LE(i);
  assert.equal(buf.toString('ascii',0,4),'glTF');
  assert.equal(word(4),2);
  assert.equal(word(8),buf.length);
  const gl=JSON.parse(buf.toString('utf8',20,20+word(12))),start=28+word(12);
  assert.equal(word(start-4),0x004e4942);
  const parts=[];
  // This export has flat, untransformed nodes and packed Float32 VEC3s.
  for(const n of gl.nodes){
    if(skip.has(n.name))continue;
    assert(!n.matrix&&!n.translation&&!n.scale&&!n.rotation&&!n.children,n.name);
    for(const p of gl.meshes[n.mesh].primitives){
      const a=gl.accessors[p.attributes.POSITION],v=gl.bufferViews[a.bufferView];
      assert(a.type==='VEC3'&&a.componentType===5126&&!a.sparse&&(!v.byteStride||v.byteStride===12));
      const offset=buf.byteOffset+start+(v.byteOffset||0)+(a.byteOffset||0);
      parts.push({layer:n.name,color:gl.materials[p.material].name,
        xyz:new Float32Array(buf.buffer,offset,3*a.count)});
    }
  }
  return parts;
}

function playable(){
  // Use the actual Kit transforms, beam facets, slab openings and playable branches.
  // Intercept batches immediately before baking. The GLB also omits text labels.
  const batches=new Map(),env={THREE:T,TVTowerPlan:plan,SURFACE3:{codes:{}},
    tvTowerSkin:require('../../'+source+'skin.js'),tvTowerEnvelope:require('../../'+source+'tower.js'),
    tvTowerStudio:require('../../'+source+'studio.js'),tvTowerGalleries:require('../../'+source+'sky.js')};
  const build=vm.runInNewContext(read('src/render/buildings/shared/kit.js')+'\n'+
    read(source+'building.js')+'\n;({TIDE_KIT,tvTowerBuilding})',env);
  const proto=build.TIDE_KIT.Kit.prototype;
  proto.sign=function(){};
  proto.finish=function(){batches.set(this.root,this.groups);return this.root;};
  const city=require('./city.cjs').city();
  const {parts}=build.tvTowerBuilding(city),out=[];
  const parcel=new T.Matrix4().makeTranslation(-origin[0],0,-origin[1]);
  for(const [layer,root] of Object.entries(parts)){
    const transform=parcel.clone().multiply(root.matrixWorld);
    for(const {list} of batches.get(root).values())for(const {g,m,c} of list){
      const xyz=g.attributes.position.clone().applyMatrix4(transform.clone().multiply(m)).array;
      out.push({layer,color:'#'+c.toString(16).padStart(6,'0'),xyz});
    }
  }
  // The red obstruction light identifies the actual parcel on the 1:1100 relief.
  const lamp=bounds(out,'lookout','#ff3e29'),lot=city.getBuilding(plan.id);
  const coast=city.landforms.flatMap(island=>island.outline||island.points);
  const offset=i=>{
    const coords=coast.map(p=>p[i]);
    return (Math.min(...coords)+Math.max(...coords))*.5;
  };
  const expected=[-7.04+(lot.x0+lot.w/2-offset(0))/1100,plan.levels.deck+1.022+lot.height/1100,
    (lot.y0+lot.d/2-offset(1))/1100];
  const actual=lamp.max.map((v,i)=>i===1?v:(v+lamp.min[i])/2);
  assert(actual.every((v,i)=>Math.abs(v-expected[i])<.00015),'scale and position of tower light on relief');
  if(!process.argv.includes('--json'))console.error('潮湾市沙盘 · 1∶1100 · '+city.allBuildings.length+
    ' 栋 · '+city.bridges.length+' 座桥 · 电视塔位置、标高通过');
  return out;
}
function points(parts,layer,color,visit){
  for(const p of parts){
    if(layer&&layer!==p.layer||color&&color!==p.color)continue;
    const a=p.xyz;
    for(let i=0;i<a.length;i+=3)visit(a[i],a[i+1],a[i+2]);
  }
}
function bounds(parts,layer,color,filter){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let r=0;
  points(parts,layer,color,(x,y,z)=>{
    if(filter&&!filter(x,y,z))return;
    min[0]=Math.min(min[0],x);min[1]=Math.min(min[1],y);min[2]=Math.min(min[2],z);
    max[0]=Math.max(max[0],x);max[1]=Math.max(max[1],y);max[2]=Math.max(max[2],z);
    r=Math.max(r,Math.hypot(x,z));
  });
  assert(Number.isFinite(r+min[1]),'Missing geometry: '+[layer,color]);
  return {min,max,r};
}
const round=x=>Math.round(x*1e5)/1e5;
const slabs=[['lobby','#dfd4bc'],['news','#c7b899'],['edit','#efdec0'],['deck','#dfddd2'],
  ['cafe','#e9d0a5'],['roof','#ead6b4']];
function measure(parts){
  const box=(...args)=>bounds(parts,...args);
  const {min,max}=box(),floors=slabs.map(pair=>box(...pair));
  const heights=floors.map(b=>b.max[1]);
  const band=(layer,c,low=-Infinity,high=Infinity)=>{
    const b=box(layer,c,(x,y)=>x<0&&y>=low-.0001&&y<high-.0001);
    return [b.min[1],b.max[1]];
  };
  const rail=box('roof','#263e4a'),beacon=box('mast','#ff3e29'),walk=box('deck','#9bdada');
  const margin=[origin[0]+min[0]-plot.x,plot.x+plot.w-origin[0]-max[0],
    origin[1]+min[2]-plot.z,plot.z+plot.d-origin[1]-max[2]];
  const levels=new Map();
  points(parts,'shaft',null,(x,y,z)=>{
    if(!levels.has(y))levels.set(y,[]);
    levels.get(y).push([x,z]);
  });
  const rings=[...levels].sort((a,b)=>a[0]-b[0]);
  // Support distances in 192 horizontal directions capture faceting between
  // cardinal axes too. Each straight span interpolates the two adjacent rings.
  const profile=rings.map(([y,vertices])=>({y,d:Array.from({length:192},(_,i)=>{
    const a=i*Math.PI/96,c=Math.cos(a),s=Math.sin(a);
    return vertices.reduce((d,[x,z])=>Math.max(d,x*c+z*s),-Infinity);
  })}));
  const waist=profile.reduce((a,b)=>b.d[0]+b.d[48]<a.d[0]+a.d[48]?b:a);
  return {profile,metrics:{
    height:max[1]-min[1],extentXZ:[min[0],max[0],min[2],max[2]],marginWENS:margin,
    heights,slabRadiiXZ:floors.flatMap(b=>[b.max[0],b.max[2]]),
    baseGlass:[0,1,2].flatMap(i=>band('base','#658c9d',heights[i],heights[i+1])),
    shaft:[profile[0].y,profile.at(-1).y],waistYXZ:[waist.y,waist.d[0],waist.d[48]],
    crownGlass:[3,4].flatMap(i=>band('pod','#728c98',heights[i],heights[i+1])),
    crownDiameter:2*box('pod','#d7d9d5').r,glassWalk:[walk.min[1],walk.max[1]],
    railTop:rail.max[1],railHeight:rail.max[1]-heights[5],
    eyeElevation:heights[5]+1.54,eyeAboveRail:heights[5]+1.54-rail.max[1],
    antennaBase:band('mast','#ecece6'),antennaBaseDiameter:2*box('mast','#ecece6').r,
    antenna:band('mast','#d7d9d5'),beacon:[beacon.min[1],beacon.max[1],2*beacon.r]
  }};
}
function section(rows,y){
  const i=rows.findIndex(r=>r.y>=y);
  if(i<0)return rows.at(-1).d;
  if(!i)return rows[0].d;
  const a=rows[i-1],b=rows[i],t=(y-a.y)/(b.y-a.y);
  return a.d.map((v,j)=>v+t*(b.d[j]-v));
}

const ref=measure(design()),game=measure(playable());
const delta=(x,y)=>Array.isArray(x)?x.map((v,i)=>round(y[i]-v)):round(y-x);
const differences=Object.fromEntries(Object.keys(ref.metrics).map(k=>[k,delta(ref.metrics[k],game.metrics[k])]));
const stations=[15.8,30,50,69,88,108,119,129,136.4];
const samples=new Set([...stations,...ref.profile.map(r=>r.y),...game.profile.map(r=>r.y)]);
let worst={metres:0};
for(const y of samples){
  const a=section(ref.profile,y),b=section(game.profile,y);
  for(let i=0;i<a.length;i++){
    const metres=Math.abs(a[i]-b[i]);
    if(metres>worst.metres)worst={metres,y,azimuthDeg:i*360/a.length};
  }
}
const axes=(model,y)=>{const d=section(model.profile,y);return [d[0],d[48]];};
const sections=stations.map(y=>{
  const design=axes(ref,y),playable=axes(game,y);
  return {y,design,playable,delta:delta(design,playable)};
});
const failures=[];
for(const k of ['height','extentXZ','heights','baseGlass','shaft','crownGlass','crownDiameter',
  'glassWalk','antennaBase','antennaBaseDiameter','antenna','beacon']){
  if([differences[k]].flat().some(d=>Math.abs(d)>.001))failures.push(k);
}
if(Math.abs(game.metrics.height-199)>.001)failures.push('199m');
if(game.metrics.marginWENS.some(d=>d<0)||plot.id!==plan.id)failures.push('parcel');
if(plan.heights.some((h,i)=>Math.abs(h-game.metrics.heights[i])>.001))failures.push('gameFloorY');
if(worst.metres>.025)failures.push('shaftProfile');
const report={baseline:modelPath,unit:'m',parcel:{id:plot.id,origin,width:plot.w,depth:plot.d},
  design:ref.metrics,playable:game.metrics,delta:differences,
  shaft:{directions:192,heights:samples.size,worst,sections},
  notes:['楼板半径为正向 X、Z 投影，游戏版补齐幕墙内缘并开交通井。','栏杆单列，净空取露台上方 1.54 m 视线减扶手顶高。'],
  tolerance:{dimensions:.001,shaftProfile:.025},failures};
if(!process.argv.includes('--json')){
  const g=game.metrics;
  console.error('中央电视塔 · '+round(g.height)+' m · 楼面 '+g.heights.map(round).join(' / ')+
    ' m · 地界最小余量 '+round(Math.min(...g.marginWENS))+' m');
  console.error('塔身最大轮廓偏差 '+round(1000*worst.metres)+' mm · 塔冠直径 '+round(g.crownDiameter)+
    ' m · 栏杆 '+round(ref.metrics.railHeight)+' → '+round(g.railHeight)+' m · '+(failures.join(', ')||'主要尺寸通过'));
}
console.log(JSON.stringify(report,(_,v)=>typeof v==='number'?round(v):v));
if(failures.length)process.exitCode=1;
