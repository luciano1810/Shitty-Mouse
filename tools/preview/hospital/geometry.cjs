// All model coordinates are metres. Batch by layer and finish for the offline viewer and GLB.
const T=require('../../../vendor/three.min.js')
const plan=require('../../../src/worldgen/buildings/special/hospital/definition.js'),{C}=plan
const geometry=require('../../../src/render/buildings/special/hospital/geometry.js')
const alpha={'#ffbc69':0,[C.glass]:.66,[C.window]:.48,[C.clear]:.25,[C.screen]:.52}
const emit={[C.light]:1.22,[C.lamp]:1.28,[C.led]:1.24,[C.signal]:1.48}
const pi=Math.PI
function kit(){
 const batches=new Map(),signs=[]
 let key
 const layer=k=>{key=k;if(!batches.has(k))batches.set(k,new Map())}
 function mesh(c,g,x=0,y=0,z=0,yaw=0){
  if(!g.attributes.normal)g.computeVertexNormals()
  if(yaw)g.rotateY(yaw)
  if(x||y||z)g.translate(x,y,z)
  const m=batches.get(key)
  if(!m.has(c))m.set(c,{p:[],n:[],i:[]})
  const {p,n,i}=m.get(c),offset=p.length/3
  for(const v of g.attributes.position.array)p.push(v)
  for(const v of g.attributes.normal.array)n.push(v)
  if(g.index){for(const j of g.index.array)i.push(j+offset)}
  else for(let j=0;j<g.attributes.position.count;j++)i.push(offset+j)
 }
 const api=geometry(T,plan,mesh,(...args)=>signs.push([key,...args]))
 function encode(defaults){
  const doc={asset:{version:'2.0',generator:'Tide Bay | Jinghu Central Hospital'},scene:0,scenes:[{name:'潮湾市 · 中央医院',nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[]}
  const chunks=[],materials=new Map()
  let len=0
  function data(a,idx,extent){
   const buf=Buffer.from((idx?new Uint32Array(a):new Float32Array(a)).buffer)
   const bufferView=doc.bufferViews.push({buffer:0,byteOffset:len,byteLength:buf.length,target:idx?34963:34962})-1
   chunks.push(buf);len+=buf.length
   const acc={bufferView,componentType:idx?5125:5126,count:idx?a.length:a.length/3,type:idx?'SCALAR':'VEC3'}
   if(extent){
    acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity]
    for(let j=0;j<a.length;j++){const k=j%3,q=Math.fround(a[j]);acc.min[k]=Math.min(acc.min[k],q);acc.max[k]=Math.max(acc.max[k],q)}
   }
   return doc.accessors.push(acc)-1
  }
  for(const [name,map] of batches){
   const primitives=[]
   for(const [c,b] of map){
    if(!b.i.length)continue
    if(!materials.has(c)){
     const rgb=new T.Color(c).convertSRGBToLinear().toArray(),a=alpha[c]??1
     const mat={name:c,doubleSided:true,...(a<1?{alphaMode:'BLEND'}:{}),
      pbrMetallicRoughness:{baseColorFactor:[...rgb,a],roughnessFactor:a<1?.19:.72,metallicFactor:c===C.steel?.26:0}}
     if(emit[c])mat.emissiveFactor=rgb.map(x=>x*.28)
     materials.set(c,doc.materials.push(mat)-1)
    }
    primitives.push({attributes:{POSITION:data(b.p,false,true),NORMAL:data(b.n)},indices:data(b.i,true),material:materials.get(c)})
   }
   if(!primitives.length)continue
   const i=doc.nodes.push({name,mesh:doc.meshes.push({name,primitives})-1})-1
   if(defaults(name))doc.scenes[0].nodes.push(i)
  }
  doc.buffers=[{byteLength:len}]
  let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)])
  const words=(...a)=>Buffer.from(new Uint32Array(a).buffer)
  return Buffer.concat([words(0x46546c67,2,28+j.length+len,j.length,0x4e4f534a),j,words(len,0x004e4942),...chunks])
 }
 return {...api,layer,encode,batches,signs,alpha,emit}
}
module.exports=kit
