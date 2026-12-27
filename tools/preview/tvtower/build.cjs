// The model and the game share the building generators, with cutaways for the offline viewer.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path')
const T=require('../../../vendor/three.min.js')
const city=require('../../checks/city.cjs').city()
const out=path.resolve(__dirname,'../../../docs/tvtower')
fs.mkdirSync(out,{recursive:true})
const plot=city.allBuildings.find(b=>b.id==='bld-downtown-010')
const [cx,cz]=[plot.x0+plot.w/2,plot.y0+plot.d/2]
if(cx!==727||cz!==196||plot.dir!=='E')throw Error('Re-survey the tower parcel and door')
let world=true
// Compact, colour-batched glTF. One node per architectural layer.
const gl={asset:{version:'2.0',generator:'Tide Bay / Central Television Tower'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[]}
const labels=[],chunks=[],materials=new Map(),batches=new Map()
let name='',len=0
const layer=k=>{name=k}
function mesh(geo,color,x=0,y=0,z=0,yaw=0){
 if(!geo.attributes.normal)geo.computeVertexNormals()
 if(yaw)geo.rotateY(yaw)
 geo.translate(x,y,z)
 if(world)geo.translate(-cx,0,-cz)
 if(!name)throw Error('Missing layer')
 if(!batches.has(name))batches.set(name,new Map())
 const map=batches.get(name)
 if(!map.has(color))map.set(color,{p:[],n:[],i:[]})
 const {p,n,i}=map.get(color),offset=p.length/3
 for(const v of geo.attributes.position.array)p.push(v)
 for(const v of geo.attributes.normal.array)n.push(v)
 if(geo.index){for(const j of geo.index.array)i.push(j+offset)}
 else for(let j=0;j<geo.attributes.position.count;j++)i.push(offset+j)
}
function box(c,x,y,z,w,h,d,yaw=0){mesh(new T.BoxGeometry(w,h,d),c,x,y,z,yaw)}
function cyl(c,x,y,z,r,h,n=12){mesh(new T.CylinderGeometry(r,r,h,n),c,x,y,z)}
function rod(c,a,b,r,n=6){
 const v=new T.Vector3(...a),u=new T.Vector3(...b),d=u.clone().sub(v)
 if(d.length()<1e-6)return
 const g=new T.CylinderGeometry(r,r,d.length(),n)
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
 mesh(g,c,...v.lerp(u,.5).toArray())
}
function sign(text,x,y,z,w,h,yaw=0,bg='#113b40',fg='#fff5da'){
 if(world){x-=cx;z-=cz}
 labels.push([name,text,x,y,z,w,h,yaw,bg,fg])
}
function person(x,y,z,yaw=0,c='#e67c43'){
 const a=Math.cos(yaw),b=Math.sin(yaw)
 for(let s of [-1,1])rod('#384d53',[x+s*(a*.12+b*.08),y+.06,z+s*(-b*.12+a*.08)],[x+s*a*.09,y+.83,z-s*b*.09],.085,5)
 for(let s of [-1,1]){
  const pt=(u,h,v)=>[x+a*u+b*v,y+h,z-b*u+a*v]
  const arm=pt(s*.263,1.05,-s*.08)
  rod(c,pt(s*.157,1.34,0),arm,.081)
  rod('#bc8a6d',arm,pt(s*.259,.83,.16-s*.09),.06)
  rod('#24343b',pt(s*.12,.08,-s*.08),pt(s*.12,.08,.148-s*.08),.086)
  cyl('#2b383e',...pt(s*.058,1.56,.134),.016,.036,6)
 }
 cyl(c,x,y+1.08,z,.219,.67,7);cyl('#bb8861',x,y+1.555,z,.147,.306,7);cyl('#34373a',x,y+1.68,z,.159,.108,7)
}

const levels=require('./levels.cjs')
const skin=require('../../../src/render/buildings/special/tvtower/skin.js')(levels)
const api={T,city,layer,mesh,box,cyl,rod,sign,person,out,skin,levels}
const site=require('./site.cjs')(api)
world=false
require('../../../src/render/buildings/special/tvtower/tower.js')(api)
const studio=require('../../../src/render/buildings/special/tvtower/studio.js')(api)
const sky=require('../../../src/render/buildings/special/tvtower/sky.js')(api)
site.skyline=require('./heights.cjs')(api)
const views=require('./views.cjs')(studio,sky,site.skyline)
site.proposal={replace:[plot.id],heights:[.13,5.4,11.4,levels.deck,levels.tea,levels.roof],tip:levels.tip}
layer('outline')
for(const s of [-1,1]){
 box('#f95222',0,5.6,s*11,20,.07,.26)
 box('#f95222',s*10,5.6,0,.26,.07,22)
}
// Bound the entire crown, lights and entrance, not just the ground slab.
let extent=[0,0,0]
for(const [key,m] of batches)if(!['site','rail','existing','context','backdrop','outline','heights'].includes(key)){
 for(const {p} of m.values())for(let i=0;i<p.length;i++)extent[i%3]=Math.max(extent[i%3],Math.abs(p[i]))
}
site.proposal.extent=extent
console.log('Maximum offsets / height:',extent)
if(extent[0]>plot.w/2||extent[2]>plot.d/2)throw Error('Outside original tower parcel')
function data(a,idx,extent){
 const buf=Buffer.from((idx?new Uint32Array(a):new Float32Array(a)).buffer)
 const bufferView=gl.bufferViews.push({buffer:0,byteOffset:len,byteLength:buf.length,target:idx?34963:34962})-1
 chunks.push(buf);len+=buf.length
 const acc={bufferView,componentType:idx?5125:5126,count:idx?a.length:a.length/3,type:idx?'SCALAR':'VEC3'}
 if(extent){
  acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity]
  for(let j=0;j<a.length;j++){const k=j%3,q=Math.fround(a[j]);if(!Number.isFinite(q))throw Error(name+' invalid geometry');acc.min[k]=Math.min(acc.min[k],q);acc.max[k]=Math.max(acc.max[k],q)}
 }
 return gl.accessors.push(acc)-1
}
for(const [key,map] of batches){
 const primitives=[]
 for(const [color,b] of map){
  if(!materials.has(color)){
   const rgb=new T.Color(color).convertSRGBToLinear().toArray()
   const alpha=({'#9bdada':.32,'#658c9d':.63,'#728c98':.58,'#9fcfd6':.22})[color]??1
   const finish=color==='#d9dedd'?{roughnessFactor:.34,metallicFactor:.32}:
    alpha<1?{roughnessFactor:.18,metallicFactor:.06}:{roughnessFactor:.79,metallicFactor:0}
   materials.set(color,gl.materials.push({name:String(color),doubleSided:true,...(alpha<1?{alphaMode:'BLEND'}:{}),pbrMetallicRoughness:{baseColorFactor:[...rgb,alpha],...finish}})-1)
  }
  primitives.push({attributes:{POSITION:data(b.p,false,true),NORMAL:data(b.n)},indices:data(b.i,true),material:materials.get(color)})
 }
 const index=gl.nodes.push({name:key,mesh:gl.meshes.push({name:key,primitives})-1})-1
 if(!['paper','pirate','existing','outline','heights'].includes(key))gl.scenes[0].nodes.push(index)
}
gl.buffers=[{byteLength:len}]
let j=Buffer.from(JSON.stringify(gl));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)])
const words=(...a)=>Buffer.from(new Uint32Array(a).buffer)
const file=Buffer.concat([words(0x46546c67,2,28+j.length+len,j.length,0x4e4f534a),j,words(len,0x004e4942),...chunks])
const compressed=zlib.gzipSync(file,{level:7}).toString('base64')
fs.writeFileSync(path.join(out,'tower.glb'),file)
fs.writeFileSync(path.join(out,'survey.json'),JSON.stringify(site,(k,v)=>typeof v==='number'?+v.toFixed(4):v))

const html=fs.readFileSync(path.join(__dirname,'view.html'),'utf8')
 .replace('/*THREE*/',()=>fs.readFileSync(require.resolve('../../../vendor/three.min.js'),'utf8'))
 .replace('/*DATA*/',()=>'const levels='+JSON.stringify(levels)+',views='+JSON.stringify(views)+',signs='+JSON.stringify(labels)+',targets='+JSON.stringify(studio)+',encoded="'+compressed+'"')
fs.writeFileSync(path.join(out,'index.html'),html)
console.log('Layers:',[...batches.keys()].join(' '),'GLB',file.length,'HTML',html.length)
