'use strict'
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {batches,T,colors,signs}=require('./kit.cjs')
const {survey}=require('./site-data.cjs')
const out=path.resolve(__dirname,'../../../docs/police')
// Keep the original parcel survey for the three-house comparison after construction.
const snapshot=path.join(out,'survey.json')
const site=fs.existsSync(snapshot)&&!process.argv.includes('--survey')?JSON.parse(fs.readFileSync(snapshot,'utf8')):survey()
fs.mkdirSync(out,{recursive:true})
require('./site.cjs')(site)
require('./building.cjs')(site)
require('./rooms.cjs')(site)
// glTF binary, batched by colour within each architectural layer.
const gl={asset:{version:'2.0',generator:'Tide Bay / Qingjia Police'},scene:0,scenes:[{name:'清岬警察局',nodes:[]},{name:'鹭湾街区',nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[]}
const binary=[],ids=new Map()
let bytes=0
function data(v,index=false,extents=false){
  const a=index?new Uint32Array(v):new Float32Array(v)
  const bufferView=gl.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:a.byteLength,target:index?34963:34962})-1
  binary.push(Buffer.from(a.buffer));bytes+=a.byteLength
  const acc={bufferView,count:index?a.length:a.length/3,componentType:index?5125:5126,type:index?'SCALAR':'VEC3'}
  if(extents){
    acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity]
    for(let j=0;j<a.length;j++){
      const k=j%3;acc.min[k]=Math.min(acc.min[k],a[j]);acc.max[k]=Math.max(acc.max[k],a[j])
    }
  }
  return gl.accessors.push(acc)-1
}
const translucent={[colors.glass]:.693,[colors.clear]:.288}
for(const [name,palette] of batches){
  const primitives=[]
  for(const [color,{p,n,i}] of palette){
    if(!ids.has(color)){
      const rgb=new T.Color(color).convertSRGBToLinear().toArray(),alpha=translucent[color]??1
      const material={name:color,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...rgb,alpha],roughnessFactor:alpha<1?.21:.772,metallicFactor:color===colors.silver?.35:.022}}
      if(alpha<1)material.alphaMode='BLEND'
      if([colors.azure,colors.glow].includes(color))material.emissiveFactor=rgb.map(x=>x*.65)
      ids.set(color,gl.materials.push(material)-1)
    }
    primitives.push({attributes:{POSITION:data(p,false,true),NORMAL:data(n)},indices:data(i,true),material:ids.get(color)})
  }
  const node=gl.nodes.push({name,mesh:gl.meshes.push({name,primitives})-1})-1
  if(/^(yard|floor[0-3]|skin[0-3]|front|roof)$/.test(name))gl.scenes[0].nodes.push(node)
  if(!['original','border'].includes(name))gl.scenes[1].nodes.push(node)
}
gl.buffers=[{byteLength:bytes}]
let json=Buffer.from(JSON.stringify(gl))
json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
const words=(...v)=>Buffer.from(new Uint32Array(v).buffer)
const file=Buffer.concat([words(0x46546c67,2,28+json.length+bytes,json.length,0x4e4f534a),json,words(bytes,0x004e4942),...binary])
const encoded=zlib.gzipSync(file,{level:7}).toString('base64')
const raw=JSON.stringify(site,(k,v)=>typeof v==='number'?+v.toFixed(5):v)
const html=fs.readFileSync(path.join(__dirname,'view.html'),'utf8')
 .replace('/*LIB*/',()=>fs.readFileSync(require.resolve('../../../vendor/three.min.js'),'utf8'))
 .replace('/*DATA*/',()=>'const site='+raw+',signs='+JSON.stringify(signs)+',encoded="'+encoded+'"')
fs.writeFileSync(path.join(out,'index.html'),html)
fs.writeFileSync(path.join(out,'police.glb'),file)
fs.writeFileSync(path.join(out,'survey.json'),raw)
console.log('Built',gl.nodes.length,'layers,',file.length,'bytes / offline HTML',html.length)
