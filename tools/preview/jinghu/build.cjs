// Offline design study. The game generator is read once and is never patched.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path')
const T=require('../../../vendor/three.min.js')
const city=require('../../checks/city.cjs').city()
const lakeStudy=process.argv.includes('--east')
const out=path.resolve(__dirname,'../../../docs/jinghu',lakeStudy?'east':'')
fs.mkdirSync(out,{recursive:true})
const hallX=lakeStudy?647:653
const passage=[[734.882,488.498],[730.5,488.49],[719.5,466.45],[691,464.1],[677,461.1],[666,455],[659,449.8],[hallX,449.8],[hallX,445]]
const bounds=lakeStudy?[[575.81,425.61],[649.59,416.41],[656.81,474.33],[583.02,483.52]]:[585.4,419.55,661.0,458.12],st=city.stationIndex.levels.get('mirror'),blue=city.stationIndex.lineOf(st)
const site={
 bounds,origin:[623,437.5],passage,
 B04:[st.x,st.z,st.y,st.hallHeight],south:[st.x+.065,st.z+13.4],
 lake:city.lagoons[0].points,blue:Array.from({length:213},(_,i)=>{let p=blue.at(st.s-180+i);return [p.x,p.z]}),
 roads:city.roads.filter(r=>['st-m1','st-m2','st-m5','st-m8','art-south-ew','loc-m5','st-m7'].includes(r.id)).map(r=>[r.name,r.width,r.points.map(p=>[p.x,p.z])]),
 buildings:city.allBuildings.filter(b=>b.x1>=550&&b.x0<(lakeStudy?830:770)&&b.y1>=(lakeStudy?365:381)&&b.y0<525).map(b=>[b.name,b.x0,b.y0,b.w,b.d,b.height,b.id]),
 gardens:city.fillers.filter(b=>b.x1>=572&&b.x0<(lakeStudy?826:669)&&b.y1>=(lakeStudy?368:404)&&b.y0<464).map(b=>[b.kind,b.x0,b.y0,b.w,b.h]),
 bus:[[632.985,436.181],[639.63,434.995]]
}
site.length=passage.slice(1).reduce((d,[x,z],i)=>d+Math.hypot(x-passage[i][0],z-passage[i][1]),0)
// Compact, colour-batched glTF. One node per architectural layer.
const gl={asset:{version:'2.0',generator:'Tide Bay / Jinghu'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[]}
const labels=[],chunks=[],materials=new Map(),batches=new Map()
let name='',len=0,shift=0
const layer=k=>{name=k}
const angle=7.1*Math.PI/180
const tilted=()=>lakeStudy&&['bowl','hood'].includes(name)
function mesh(geo,color,x=0,y=0,z=0,yaw=0){
 if(!geo.attributes.normal)geo.computeVertexNormals()
 if(yaw)geo.rotateY(yaw)
 geo.translate(x,y+shift,z)
 if(tilted())geo.rotateY(angle).translate(-13.5,0,5)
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
 if(tilted()){
  const c=Math.cos(angle),s=Math.sin(angle)
  ;[x,z]=[c*x+s*z-13.5,c*z-s*x+5]
  yaw+=angle
 }
 labels.push([name,text,x,y+shift,z,w,h,yaw,bg,fg])
}
function person(x,y,z,yaw=0,c='#e67c43'){
 const a=Math.cos(yaw),b=Math.sin(yaw)
 for(let s of [-1,1])rod('#384d53',[x+s*(a*.12+b*.08),y+.06,z+s*(-b*.12+a*.08)],[x+s*a*.09,y+.83,z-s*b*.09],.085,5)
 cyl(c,x,y+1.08,z,.219,.67,7);cyl('#bb8861',x,y+1.555,z,.147,.306,7);cyl('#34373a',x,y+1.68,z,.159,.108,7)
}
const api={T,lakeStudy,angle,city,path:passage,layer,mesh,box,cyl,rod,sign,person}
require('./ground.cjs')(api)
require('./metro.cjs')(api)
if(lakeStudy){
 require('./b-hall.cjs')(api)
 require('./b-garage.cjs')(api)
 const wing=require('./b-wing.cjs'),musicPassage=require('./b-metro.cjs')
 wing(api)
 musicPassage(api)
 site.wing=wing.outline()
 site.musicRoute=musicPassage.route
 site.musicLength=site.musicRoute.slice(1).reduce((d,[x,z],i)=>d+Math.hypot(x-site.musicRoute[i][0],z-site.musicRoute[i][1]),0)
 require('./b-park.cjs')(api)
 require('./b-lake-bowl.cjs')(api)
 site.bowl={center:[609.5,442.5],angle:7.1,outer:[60,40],pitch:[44,28],seats:null}
 site.parking='bld-civic-park-129'
 require('./b-north.cjs')(api)
 require('./b-music.cjs')(api)
 site.music={id:'bld-civic-park-123',from:[596,466,615,483],to:[758,392,788,412],study:[751,386.8,797,423]}
}else{
 require('./structure.cjs')(api)
 require('./rooms.cjs')(api)
 shift=2.8
 site.bowl=require('./bowl.cjs')(api)
 shift=0
}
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
   const alpha=lakeStudy&&color==='#9bdada'?.38:1
   materials.set(color,gl.materials.push({name:String(color),doubleSided:true,...(alpha<1?{alphaMode:'BLEND'}:{}),pbrMetallicRoughness:{baseColorFactor:[...rgb,alpha],roughnessFactor:.79,metallicFactor:0}})-1)
  }
  primitives.push({attributes:{POSITION:data(b.p,false,true),NORMAL:data(b.n)},indices:data(b.i,true),material:materials.get(color)})
 }
 gl.scenes[0].nodes.push(gl.nodes.push({name:key,mesh:gl.meshes.push({name:key,primitives})-1})-1)
}
gl.buffers=[{byteLength:len}]
let j=Buffer.from(JSON.stringify(gl));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)])
const words=(...a)=>Buffer.from(new Uint32Array(a).buffer)
const file=Buffer.concat([words(0x46546c67,2,28+j.length+len,j.length,0x4e4f534a),j,words(len,0x004e4942),...chunks])
const compressed=zlib.gzipSync(file,{level:7}).toString('base64')
fs.writeFileSync(path.join(out,'jinghu.glb'),file)
fs.writeFileSync(path.join(out,'survey.json'),JSON.stringify(site,(k,v)=>typeof v==='number'?+v.toFixed(4):v))
const mapdata={bounds,bus:site.bus,road:site.roads.find(r=>r[0]==='环湖西路')[2].filter(([x,z])=>z>399&&z<516)}
if(lakeStudy)mapdata.study=require('./b-views.cjs')(site)
const html=fs.readFileSync(path.join(__dirname,'view.html'),'utf8').replace('/*THREE*/',()=>fs.readFileSync(require.resolve('../../../vendor/three.min.js'),'utf8')).replace('/*DATA*/',()=>'const mapdata='+JSON.stringify(mapdata)+',signs='+JSON.stringify(labels)+',seats='+site.bowl.seats+',encoded="'+compressed+'"')
fs.writeFileSync(path.join(out,'index.html'),html)
console.log([...batches.keys()].join(' '),file.length,html.length,site.length,site.bowl)
