// Batched glTF, local metres in Three's Y-up convention. The street is on the -Z side.
const T=require('../../../vendor/three.min.js')
const kit=()=>require('../../../src/render/buildings/special/museum/model.js')(T)
const {P}=kit()

function pack(groups,hidden){
 const gl={asset:{version:'2.0',generator:'Tide Bay / Jinghu Natural History Museum'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[]}
 const chunks=[],mats=new Map()
 let offset=0
 function write(a,index=false){
  const array=index?new Uint32Array(a):new Float32Array(a)
  const bufferView=gl.bufferViews.push({buffer:0,byteOffset:offset,byteLength:array.byteLength,target:index?34963:34962})-1
  chunks.push(Buffer.from(array.buffer));offset+=array.byteLength
  const acc={bufferView,count:index?a.length:a.length/3,componentType:index?5125:5126,type:index?'SCALAR':'VEC3'}
  if(!index){
   acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity]
   for(let j=0;j<a.length;j++){
    const i=j%3,q=array[j];if(!Number.isFinite(q))throw Error('Invalid geometry')
    acc.min[i]=Math.min(acc.min[i],q);acc.max[i]=Math.max(acc.max[i],q)
   }
  }
  return gl.accessors.push(acc)-1
 }
 for(const [name,map] of groups){
  const primitives=[]
  for(const [color,{p,n,idx}] of map){
   if(!mats.has(color)){
    const alpha=({[P.glass]:.51,[P.clear]:.22,[P.roofGlass]:.49})[color]??1
    const rgb=new T.Color(color).convertSRGBToLinear().toArray()
    const finish={baseColorFactor:[...rgb,alpha],metallicFactor:color===P.bronze?.38:0,roughnessFactor:alpha===1?.79:.22}
    mats.set(color,gl.materials.push({name:color,doubleSided:true,...(alpha<1?{alphaMode:'BLEND'}:{}),pbrMetallicRoughness:finish})-1)
   }
   primitives.push({attributes:{POSITION:write(p),NORMAL:write(n)},indices:write(idx,true),material:mats.get(color)})
  }
  const id=gl.nodes.push({name,mesh:gl.meshes.push({name,primitives})-1})-1
  if(!hidden.has(name))gl.scenes[0].nodes.push(id)
 }
 gl.buffers=[{byteLength:offset}]
 let json=Buffer.from(JSON.stringify(gl))
 json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
 const words=(...a)=>Buffer.from(new Uint32Array(a).buffer)
 return Buffer.concat([words(0x46546c67,2,28+json.length+offset,json.length,0x4e4f534a),json,words(offset,0x004e4942),...chunks])
}
module.exports={kit,pack}
