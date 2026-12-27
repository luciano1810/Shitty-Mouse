// Compare native build inputs against the approved, unmodified GLB in local metres.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const city=require('./plans.cjs'),T=global.THREE,plan=global.MuseumPlan;
const read=file=>fs.readFileSync(path.resolve(__dirname,'../..',file));
const survey=require('../../docs/museum/survey.json');
const b=city.getBuilding(plan.id);
assert(b.museum&&b.name==='潮湾自然博物馆'&&b.production==='special'&&b.liveInterior);
assert.equal(city.allBuildings.filter(b=>b.use==='museum').length,8);
assert.deepEqual(plan.boundary,survey.boundary);
assert.deepEqual([b.entrance.x+.5,b.entrance.y+.5],survey.entrance);
assert.deepEqual(plan.pedestal,survey.pedestal);
assert.deepEqual([plan.gates[1].cx,plan.gates[1].cz],survey.waterfrontExit);
assert(plan.absorbed.every(id=>!city.getBuilding(id)));
const at=(poly,reference)=>poly.forEach(([x,z],i)=>{
  const [u,v]=reference[i];
  assert(Math.max(Math.abs(u-x-plan.cx),Math.abs(v-z-plan.cz))<.00006);
});
at(plan.ring,survey.proposal.outline);at(plan.lobby,survey.proposal.lobby);
at(plan.upper,survey.proposal.floor);at(plan.voidRing,survey.proposal.void);
plan.stairCuts.forEach((s,i)=>at(s,survey.proposal.stairs[i]));at(plan.liftCut,survey.proposal.lift);
assert.deepEqual(plan.heights,survey.proposal.heights);
let area=0;
for(let x=613;x<666;x++)for(let z=568;z<586;z++)if(plan.inLot(x,z)){
  area++;assert(!city.roadAt(x+.5,z+.5)?.onRoad);
}
assert.equal(area,804);
const floors=b.floors.map((_,i)=>FloorPlans.generate(b,i));
console.log('Production inventory',city.allBuildings.reduce((a,b)=>(a[b.production]=(a[b.production]||0)+1,a),{}));
const errors=[];
for(const [level,p] of floors.entries()){
  const net=RoomLayout.connectivity(p);net.reached();
  for(const q of [p.stairs,p.arrivalStairs,p.elevator,p.sideExit].filter(Boolean)){
    const {gx,gy}=q.approach||q;
    if(!net.seen[net.cell(gx,gy)])errors.push(['unreachable',level,gx,gy,p.grid[gy]?.[gx]]);
  }
  assert(p.museum&&p.floorY===plan.heights[level]&&p.lift.face===-1);
  assert.equal(p.activities.length,level?1:6);
  for(const a of p.activities)assert(p.objs.some(o=>o.fixtureName===a.fixtureName));
  assert.equal(p.flight.axis,1);assert.equal(p.arrivalFlight.axis,-1);
  assert.equal(p.lift.x,628.71);assert.equal(p.lift.z,576.98);
}
const buf=read('docs/museum/museum.glb'),len=buf.readUInt32LE(12);
const gl=JSON.parse(buf.toString('utf8',20,20+len)),start=28+len;
const refs=new Map();
for(const n of gl.nodes){
  if(['site','outline','context','existing','gallery'].includes(n.name))continue;
  for(const p of gl.meshes[n.mesh].primitives){
    const a=gl.accessors[p.attributes.POSITION],v=gl.bufferViews[a.bufferView];
    const data=new Float32Array(buf.buffer,buf.byteOffset+start+(v.byteOffset||0)+(a.byteOffset||0),a.count*3);
    refs.set(n.name+':'+gl.materials[p.material].name,{at:0,data,matched:0});
  }
}
const src='src/render/buildings/special/museum/';
const env={THREE:T,MuseumPlan:plan,SURFACE3:{codes:{}},clamp:(v,a,b)=>Math.max(a,Math.min(v,b))};
const api=vm.runInNewContext(['src/render/buildings/shared/kit.js',...['model','forecourt','shell','interiors','fossils','building']
  .map(k=>src+k+'.js')].map(p=>read(p).toString()).join('\n')+'\n;({TIDE_KIT,museumBuilding,fossilPlinth})',env);
const batches=new Map(),proto=api.TIDE_KIT.Kit.prototype,labels=[];
proto.sign=function(x,y,z,w,h,title,sub,yaw){
  labels.push({title,sub,w,h,yaw,root:this.root,local:new T.Vector3(x,y,z).applyMatrix4(this.matrix)});
};
proto.finish=function(){
  batches.set(this.root,this.groups);
  for(const {list} of this.groups.values()){
    const geo=MeshKit.bake(list,c=>new T.Color(c),0);
    this.root.add(new T.Mesh(geo));
  }
  return this.root;
};
const model=api.museumBuilding();
model.root.updateMatrixWorld(true);
const pedestal=api.fossilPlinth();pedestal.position.set(plan.pedestal[0],.1,plan.pedestal[1]);pedestal.updateMatrixWorld(true);
for(const [i,p] of floors.entries())for(const o of p.objs.filter(o=>o.fixtureName))
  assert(model.furnishings[i].has(o.fixtureName),o.fixtureName);
const offset=new T.Matrix4().makeTranslation(-plan.cx,0,-plan.cz);
const sums={},extra={},missed=new Set();
let worst=0,matched=0,reverse=0;
function compare(key,root){
  if(key.startsWith('slide'))return;
  if(key==='seal'){
    const badge=new T.Box3().setFromObject(root);
    assert(root.parent===model.parts.lectern&&badge.min.z>plan.cz-3.28&&badge.max.z<plan.cz-3.22);
    assert(Math.abs(badge.getCenter(new T.Vector3()).x-plan.cx-1.04)<.001);
    return;
  }
  if(key==='mouse'){
    // Added by request after approval. Test every piece against the original cabinet and shelf.
    const owner=model.furnishings[2].get('case14.3'),bounds=new T.Box3();
    for(const {list} of batches.get(root).values())for(const {g,m,owner:target} of list){
      assert(target===owner);
      const xyz=g.attributes.position.clone().applyMatrix4(root.matrixWorld.clone().multiply(m));
      bounds.union(new T.Box3().setFromBufferAttribute(xyz));
    }
    const x=plan.cx+14.3,y=plan.heights[2],z=plan.cz-3.93;
    assert(new T.Box3(new T.Vector3(x-1.85,y+.978,z-.53),new T.Vector3(x+1.85,y+1.995,z+.53)).containsBox(bounds));
    assert(bounds.getSize(new T.Vector3()).x>3);
    return;
  }
  const layer=key==='lectern'||key==='button'?'fossil':key.startsWith('landing')?'fit'+(+key.slice(7)+1):key;
  const transform=offset.clone().multiply(root.matrixWorld);
  for(const {list} of batches.get(root).values())for(const {g,m,c} of list){
    const color='#'+c.toString(16).padStart(6,'0');
    const xyz=g.attributes.position.clone().applyMatrix4(transform.clone().multiply(m)).array;
    const id=layer+':'+color,r=refs.get(id);
    if(/^fit[1-4]$/.test(layer)&&color==='#143d40'&&g.type==='BoxGeometry'&&
       Math.abs(xyz[0]+10.29)<1.15&&xyz[2]>.31&&xyz[2]<2.65){extra[layer]=(extra[layer]||0)+1;continue;}
    if(!r){errors.push(['unexpected colour',id]);continue;}
    if(g.type==='TubeGeometry'&&color==='#956137'&&(layer==='fit2'||layer==='fit3')){
      const z=layer==='fit2'?-3.56:-3.93;
      if(Math.abs(xyz[2]-z-.113)<.03){
        // Each added reverse relief must match the entire original spiral on the other face.
        assert(r.at>=xyz.length);
        for(let k=0;k<xyz.length;k++)
          assert(Math.abs(xyz[k]-r.data[r.at-xyz.length+k]-(k%3===2?.226:0))<.00012);
        reverse++;
        continue;
      }
    }
    // Groups may be rebucketed by surface finish. Match a whole primitive, including duplicates.
    const fits=j=>{
      if(j+xyz.length>r.data.length)return false;
      for(let k=0;k<xyz.length;k++)if(!(Math.abs(r.data[j+k]-xyz[k])<.00012))return false;
      return true;
    };
    if(!r.used)r.used=new Uint8Array(r.data.length/3);
    let j=r.at;
    if(r.used[j/3]||!fits(j)){
      for(j=0;j<r.data.length;j+=3)if(!r.used[j/3]&&fits(j))break;
      if(j===r.data.length){
        if(!missed.has(id))errors.push(['GLB mismatch',id,g.type,...xyz.slice(0,3)]);
        missed.add(id);continue;
      }
    }
    for(let k=0;k<xyz.length;k++)worst=Math.max(worst,Math.abs(r.data[j+k]-xyz[k]));
    r.used.fill(1,j/3,(j+xyz.length)/3);
    r.at=j+xyz.length;r.matched+=xyz.length/3;matched+=xyz.length/3;
    sums[layer]=(sums[layer]||0)+xyz.length/3;
  }
}
for(const [k,r] of Object.entries(model.parts))compare(k,r);
compare('forecourt',pedestal);
for(const [key,r] of refs){
  const layer=key.split(':')[0];
  if(!/^(fit\d|fossil|forecourt)$/.test(layer)&&r.matched!==r.data.length/3)
    errors.push(['incomplete',key,r.matched,r.data.length/3]);
}
for(let i=1;i<=4;i++)assert.equal(extra['fit'+i],6);
const baseline=JSON.parse(read('docs/museum/index.html').toString().split('const design=').at(-1).split(',encoded="')[0]);
// Two mineral displays and the street prop have corrected captions. Check the sign positions regardless.
const revised={'古生物化石':'矿物晶簇','白垩纪 · 巨鼠化石':'脊椎动物 · 骨架复原模型'};
const slots=new Set();
for(const [layer,title,x,y,z,w,h,yaw] of baseline.labels){
  if(layer==='existing'||title==='国际鼠害专家团'||title==='化石鉴定会')continue;
  const hit=labels.find(l=>{
    if(l.title!==(revised[title]||title)||l.w!==w||l.h!==h||l.yaw!==yaw)return false;
    const p=l.local.clone().applyMatrix4(l.root.matrixWorld).applyMatrix4(offset);
    return Math.hypot(p.x-x,p.y-y,p.z-z)<.00012;
  });
  if(hit)slots.add(hit);
  else errors.push(['missing label',title]);
}
assert.equal(slots.size,47);
assert.equal(labels.length,58);
assert(!labels.some(l=>/鼠害专家|化石鉴定会/.test(l.title)));
assert(labels.some(l=>l.title==='小家鼠骨架'));
assert(labels.some(l=>l.sub?.includes('尾椎')));
assert.equal(matched,314281);
assert.equal(reverse,9);
model.fall(.36);
assert(model.parts.skull.rotation.x>0&&model.parts.legs.rotation.x===0);
model.fall(1);
for(const {group} of model.bones){
  group.updateMatrixWorld(true);
  assert(new T.Box3().setFromObject(group).min.y>=plan.heights[1]+.51);
}
console.log('Matched vertices',sums,'total',matched,'largest error (metres)',worst,'signs',labels.length);
assert.deepEqual(errors,[]);
console.log('[PASS] museum geometry and landings');
