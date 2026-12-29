'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const out=path.resolve(__dirname,'../../../output/stations'),idx=require(path.join(out,'models/sites.json'));
const {sites,entries,network}=require(path.join(out,'map.json'));
assert.deepEqual(idx.map(s=>s.id).sort(),sites.map(s=>s.id).sort());
assert.equal(idx.filter(s=>s.track?.atGrade).length,1);
const ids=new Set(network.flatMap(l=>l.stops.map(t=>t.id)));
assert.equal(network.length,4);assert.equal(ids.size,17);assert.equal(entries.length,19);
assert.deepEqual(ids,new Set(entries.map(e=>e.hub)));
assert.equal(new Set(entries.filter(h=>h.id===h.hub).map(h=>fs.readFileSync(path.join(out,'线路图',h.name+'.png'),'base64'))).size,ids.size);
let tris=0;
const selected=idx.filter(q=>!process.argv[2]||q.id===process.argv[2]);
assert(selected.length,'Unknown station');
for(const s of selected){
  const data=fs.readFileSync(path.join(out,'models',s.file));
  assert.equal(data.readUInt32LE(0),0x46546c67);assert.equal(data.readUInt32LE(8),data.length);
  const length=data.readUInt32LE(12),bin=28+length;
  const gl=JSON.parse(data.subarray(20,20+length).toString());
  assert.deepEqual(gl.nodes[0].extras.centre,[s.x,0,s.z]);
  assert.equal(gl.buffers[0].byteLength+bin,data.length);
  function attr(i){
    const a=gl.accessors[i],v=gl.bufferViews[a.bufferView],Ctor=a.componentType===5126?Float32Array:Uint32Array;
    const vals=new Ctor(data.buffer,data.byteOffset+bin+v.byteOffset,v.byteLength/4);
    assert(vals.every(Number.isFinite));return vals;
  }
  for(const primitive of gl.meshes[0].primitives){
    const {POSITION,NORMAL,COLOR_0}=primitive.attributes;
    const p=attr(POSITION),ids=attr(primitive.indices);
    assert.equal(p.length,attr(NORMAL).length);assert.equal(p.length,attr(COLOR_0).length);
    assert(ids.every(i=>i<p.length/3));assert.equal(ids.length%3,0);tris+=ids.length/3;
  }
  const view=gl.bufferViews[gl.images[0].bufferView];
  assert.deepEqual(data.subarray(bin+view.byteOffset,bin+view.byteOffset+view.byteLength),
    fs.readFileSync(path.join(out,'线路图',s.name+'.png')));
  const map=gl.meshes[0].primitives.at(-1);
  assert.equal(gl.materials[map.material].pbrMetallicRoughness.baseColorTexture.index,0);
  assert.deepEqual([...attr(map.attributes.TEXCOORD_0)],[0,1,1,1,0,0,1,0]);
  const normal=attr(map.attributes.NORMAL);
  assert(normal[0]*s.facing.x+normal[2]*s.facing.z>.999);
  const board=s.boards.at(-1),f=s.facing,t=s.stairSide;
  const x=s.shaft.x+4.469*f.x-.79*t*f.z,z=s.shaft.z+4.469*f.z+.79*t*f.x;
  assert(Math.hypot(s.x+board.p[0]-x,s.z+board.p[2]-z)<.002);
  if(s.track){
    const r=s.track;
    assert(Math.abs(s.levels.at(-1)-r.hallHeight)<.0001);
    assert.equal(r.samples.length,4*r.half+1);
    assert(r.lo<r.exitOffset&&r.hi>r.exitOffset);
    assert(Math.abs(r.samples[2*r.half][4]-r.y)<.0001);
  }
}
console.log('Validated',selected.length,'GLBs,',tris,'triangles and entry transforms.');
