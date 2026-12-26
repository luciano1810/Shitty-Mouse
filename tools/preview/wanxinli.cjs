// Build both previews, or select --west (西关站) / --central (海湾中央站).
// Each site has its own survey, model and viewer. Share only mesh batching and packaging.
global.CityMath=require('../../src/core/math.js')
Object.assign(global,require('../../src/worldgen/buildings/special/newbay/form.js'))
const T=require('../../vendor/three.min.js'), fs=require('fs'),path=require('path')
for(const central of (process.argv.includes('--central')?[true]:process.argv.includes('--west')?[false]:[false,true])){
const slug=central?'xinwancheng':'wanxinli'
const dir=path.resolve(__dirname,'../../docs',slug)
fs.mkdirSync(dir,{recursive:true})
const groups=[],batches=new Map(),labels=[]
let g,survey
function layer(name,offset){g=groups.push({name,offset})-1}
const cream='f9eed8',white='fffdf1',metal='213e49',glass='50858b',gold='d58c49',red='e64e37',blue='3184db',clear='90ced6',stone='dbcdb8'
const {paneAt,shape,label}=require('../../src/render/buildings/special/newbay/model.js').geometry(T,mesh)
function mesh(geo,c,x,y,z,r=0,rz=0,rx=0){
 if(!central){x-=225;z-=99}
 const key=g+':'+c
 if(!batches.has(key))batches.set(key,{g,c,p:[],n:[],i:[]})
 let {p,n,i}=batches.get(key)
 if(rz)geo.rotateZ(rz)
 if(rx)geo.rotateX(rx)
 if(r)geo.rotateY(r)
 geo.translate(x,y,z)
 if(central)geo=shape(geo,g,x,y,z)
 let base=p.length/3
 for(let a of geo.index?.array ?? Array.from({length:geo.attributes.position.count},(_,j)=>j))i.push(a+base)
 for(const v of geo.attributes.position.array)p.push(v)
 for(const v of geo.attributes.normal.array)n.push(v)
}
function box(c,x,y,z,w,h,d,r=0,rz=0,rx=0){mesh(new T.BoxGeometry(w,h,d),c,x,y,z,r,rz,rx)}
function cyl(c,x,y,z,r,h,t=r,sides=central?24:16){mesh(new T.CylinderGeometry(t,r,h,sides),c,x,y,z)}
function sign(s,x,y,z,w,h,hanging=false,angle=0){
 if(central)[x,z,angle]=label(g,x,y,z,angle)
 labels.push({g,s,x,y,z,w,h,angle,hanging})
}
function train(y,z,c){
 for(let x of [-12,0,12]){
 box(white,x,y+1.55,z,11.8,2.8,2.85)
 box(metal,x,y+.14,z,11.4,.3,2.4)
 box(c,x,y+1,z,11.85,.32,2.9)
 box(metal,x,y+2,z,11.86,1.18,2.92)
 box('a1afb2',x,y+3.12,z,7,.32,2)
 for(let a=-5;a<=5;a+=2.5)box(white,x+a,y+2,z,.16,1.2,2.96)
 for(let a of [-3.75,3.75])box(c,x+a,y+1.38,z,1.35,2.43,2.96)
 }
}
function tracks(y,z,c){
 box(metal,0,y-.44,z,92,.86,5)
 for(let s of [-1,1])box('889494',0,y+.04,z+s*.82,92,.13,.13)
 for(let x=-44;x<=44;x+=8)box(c,x,y-.4,z+2.51,7.98,.22,.08)
 train(y+.1,z,c)
}
if(central){
 require('./xinwancheng.cjs')({T,layer,mesh,box,cyl,sign,paneAt,tracks,cream,white,metal,glass,gold,red,blue,clear,stone})
}else{
 const {makeWest}=require('./xiguan/model.cjs')
 survey=makeWest({T,mesh,box,cyl,groups,labels,begin:layer})
}
// Pack material batches into a GLB with one independently selectable node per layer.
const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:groups.map((_,i)=>i)}],nodes:groups.map(({name},mesh)=>({name,mesh})),meshes:groups.map(()=>({primitives:[]})),materials:[],bufferViews:[],accessors:[]}
let chunks=[],length=0
function data(a,index=false){
 const b=Buffer.from((index?new Uint32Array(a):new Float32Array(a)).buffer)
 let bufferView=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:b.length})-1
 length+=b.length;chunks.push(b)
 let acc={bufferView,componentType:index?5125:5126,type:index?'SCALAR':'VEC3',count:a.length/(index?1:3)}
 if(!index){
 acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<a.length;i++){let k=i%3,v=Math.fround(a[i]);acc.min[k]=Math.min(v,acc.min[k]);acc.max[k]=Math.max(v,acc.max[k])}
 }
 return doc.accessors.push(acc)-1
}
for(let {g,c,p,n,i} of batches.values()){
 const albedo=new T.Color('#'+c)
 // Vendored Three r149 uses legacy colour management. glTF factors are linear.
 if(!central)albedo.convertSRGBToLinear()
 const color=albedo.toArray(),transparent=c===(central?clear:'9edade')
 let material=doc.materials.push({name:c,pbrMetallicRoughness:{baseColorFactor:[...color,transparent?.26:1],metallicFactor:0,roughnessFactor:.7},alphaMode:transparent?'BLEND':'OPAQUE'})-1
 doc.meshes[g].primitives.push({attributes:{POSITION:data(p),NORMAL:data(n)},indices:data(i,true),material})
}
doc.buffers=[{byteLength:length}]
if(!central){
 // The viewer animates the wrench about its point of contact. Export it at rest.
 const pivot=new T.Vector3(...survey.machine.jam)
 pivot.x-=survey.base[0];pivot.z-=survey.base[1]
 const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
 const offset=pivot.clone().sub(pivot.clone().applyQuaternion(rotation)).add(new T.Vector3(.2,-3.54,-2.93))
 Object.assign(doc.nodes[groups.findIndex(o=>o.id==='jam')],{rotation:rotation.toArray(),translation:offset.toArray()})
}
let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
function words(...a){return Buffer.from(new Uint32Array(a).buffer)}
let glb=Buffer.concat([words(0x46546c67,2,28+json.length+length,json.length,0x4e4f534a),json,words(length,0x004e4942),...chunks])
fs.writeFileSync(path.join(dir,slug+'.glb'),glb)
const template=central?'wanxinli.html':'xiguan/view.html'
const html=fs.readFileSync(path.join(__dirname,template),'utf8')
const dataBlock='const central='+central+',groups='+JSON.stringify(groups)+',labels='+JSON.stringify(labels)+
 ',survey='+JSON.stringify(survey??null)+',encoded="'+glb.toString('base64')+'"'
fs.writeFileSync(path.join(dir,'index.html'),(central?html.replaceAll('湾心里','新湾城'):html)
 .replace('/*LIB*/',()=>fs.readFileSync(require.resolve('../../vendor/three.min.js'),'utf8'))
 .replace('/*MODEL*/',()=>dataBlock)
 .replace('/*ACTIVITY*/',()=>fs.readFileSync(path.join(__dirname,'xiguan/incident.js'),'utf8')))
}
