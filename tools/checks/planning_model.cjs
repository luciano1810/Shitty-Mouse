// Compare the design recipe to the compressed GLB originally embedded in the user's design sheet.
// The city relief is live. A later construction project must not move the plinth or the gallery.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../..')
const dest=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'planning-compare-'))
function decode(file){
  const html=fs.readFileSync(file,'utf8')
  const [,data,source]=html.match(/const data=(\{"survey":.*?\}), source="([a-zA-Z0-9+/=]+)"/)
  const raw=zlib.gunzipSync(Buffer.from(source,'base64')),size=raw.readUInt32LE(12)
  const doc=JSON.parse(raw.toString('utf8',20,20+size)),body=raw.subarray(28+size)
  const bytes=index=>{
    const a=doc.accessors[index],b=doc.bufferViews[a.bufferView],start=b.byteOffset||0
    return body.subarray(start,start+b.byteLength)
  }
  const layers={}
  for(const m of doc.meshes){
    const layer=layers[m.name]={}
    for(const p of m.primitives){
      const mat=doc.materials[p.material]
      layer[mat.name]=Buffer.concat([Buffer.from(JSON.stringify(mat)),bytes(p.attributes.POSITION),bytes(p.attributes.NORMAL),bytes(p.indices)])
    }
  }
  const {labels,survey}=JSON.parse(data)
  return {layers,labels,survey}
}
try{
  execFileSync(process.execPath,[path.join(root,'tools/preview/planning/build.cjs'),dest],{stdio:'inherit'})
  const expected=decode(path.join(root,'docs/planning/index.html')),live=decode(path.join(dest,'index.html'))
  assert.deepEqual(live.survey.hall,expected.survey.hall)
  assert.deepEqual(live.survey.floors,expected.survey.floors)
  assert.deepEqual(live.labels,expected.labels)
  assert.deepEqual(Object.keys(live.layers),Object.keys(expected.layers))
  for(const [layer,materials] of Object.entries(expected.layers)){
    const current=live.layers[layer]
    const changed=Object.keys({...materials,...current}).filter(k=>!materials[k]||!current[k]||!materials[k].equals(current[k]))
    console.log('PLANNING',layer,changed.length?'changed buffers '+changed.join(' '):'identical')
    if(layer!=='floor1')assert.equal(changed.length,0,layer)
    else for(const fixed of ['#163847','#b67448','#ffdd95','#183944','#ebe3d1','#eee7d5'])
      assert(!changed.includes(fixed),'altered permanent part of 2F '+fixed)
  }
  console.log('PLANNING matched',live.labels.length,'labels, floor list and gallery parcel')
}finally{
  fs.rmSync(dest,{recursive:true,force:true})
}
