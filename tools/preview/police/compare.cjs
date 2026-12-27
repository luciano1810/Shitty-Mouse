// Compare two GLBs by material and layer. Roadside work may extend the yard,
// but never changes the approved positions, normals and triangles of the building.
'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
function layers(file){
  const data=fs.readFileSync(file),n=data.readUInt32LE(12)
  const gl=JSON.parse(data.subarray(20,20+n)),out=new Map()
  function bytes(i){
    const view=gl.bufferViews[gl.accessors[i].bufferView],start=28+n+view.byteOffset
    return data.subarray(start,start+view.byteLength)
  }
  for(const node of gl.scenes[0].nodes){
    const {name,mesh}=gl.nodes[node]
    for(const p of gl.meshes[mesh].primitives){
      const color=gl.materials[p.material].name
      for(const [key,i] of Object.entries({...p.attributes,indices:p.indices}))out.set(name+'/'+color+'/'+key,bytes(i))
    }
  }
  return out
}
const before=layers(process.argv[2]),after=layers(path.resolve(__dirname,'../../../docs/police/police.glb'))
assert.equal(before.size,after.size)
let total=0,added=0
for(const [id,buf] of before){
  const now=after.get(id)
  assert(now&&buf.equals(now.subarray(0,buf.length)),'design mismatch in '+id)
  if(!id.startsWith('yard/#899596/'))assert.equal(now.length,buf.length,id)
  if(id.endsWith('POSITION')){
    total+=buf.length/12
    for(let i=buf.length;i<now.length;i+=12){
      const x=now.readFloatLE(i),y=now.readFloatLE(i+4),z=now.readFloatLE(i+8)
      assert(x>=-21.281&&x<=-10.251&&y>=.062&&y<=.137&&z>=18.965&&z<=23.26,'outside driveway')
      added++
    }
  }
}
console.log('Matched',total,'vertices + normals and indices across eleven layers. Driveway adds',added,'vertices.')
