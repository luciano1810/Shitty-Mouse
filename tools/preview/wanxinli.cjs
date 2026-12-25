// Concept massing in metres. +Z faces the plaza. Run with node tools/preview/wanxinli.cjs
global.CityMath=require('../../src/core/math.js')
Object.assign(global,require('../../src/worldgen/buildings/special/newbay/form.js'))
const T=require('../../vendor/three.min.js'), fs=require('fs'),path=require('path')
for(const central of (process.argv.includes('--central')?[true]:[false,true])){
const slug=central?'xinwancheng':'wanxinli'
const dir=path.resolve(__dirname,'../../docs',slug)
fs.mkdirSync(dir,{recursive:true})
const groups=[],batches=new Map(),labels=[]
let g
function layer(name,offset){g=groups.push({name,offset})-1}
const cream='f9eed8',white='fffdf1',metal='213e49',glass='50858b',gold='d58c49',red='e64e37',blue='3184db',clear='90ced6',stone='dbcdb8'
const {paneAt,shape,label}=require('../../src/render/buildings/special/newbay/model.js').geometry(T,mesh)
function mesh(geo,c,x,y,z,r=0,rz=0){
 let key=g+c
 if(!batches.has(key))batches.set(key,{g,c,p:[],n:[],i:[]})
 let {p,n,i}=batches.get(key)
 geo.rotateZ(rz).rotateY(r).translate(x,y,z)
 if(!central&&g===0)geo.rotateY(Math.PI/2).translate(36,0,0)
 if(central)geo=shape(geo,g,x,y,z)
 if(!central&&g===6)geo.translate(0,6.1,0)
 let base=p.length/3
 for(let a of geo.index?.array ?? Array.from({length:geo.attributes.position.count},(_,j)=>j))i.push(a+base)
 for(const v of geo.attributes.position.array)p.push(v)
 for(const v of geo.attributes.normal.array)n.push(v)
}
function box(c,x,y,z,w,h,d,r=0,rz=0){mesh(new T.BoxGeometry(w,h,d),c,x,y,z,r,rz)}
function cyl(c,x,y,z,r,h,t=r){mesh(new T.CylinderGeometry(t,r,h,24),c,x,y,z)}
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
layer('G02 • 南北线',-6)
tracks(4.8,2.8,'259961')
box(cream,0,5.12,-1,48,.6,5)
box(metal,0,9.6,.7,49,.42,9)
for(let x=-23;x<=23;x+=5){
 box(metal,x,7.35,-3,.2,4.5,.2)
 if(Math.abs(x)>10)box(stone,x,2.2,2.8,1.2,4.4,1.2)
}
box(cream,-6,5.12,-5,5,.6,4)
layer('换乘直梯',0)
for(let x of [-4,4]){
 box(glass,x,9,2,3.3,18,3.5)
 for(let a of [-1.6,1.6])box(metal,x+a,9,3.8,.16,18,.18)
 for(let y=0;y<=18;y+=3)box(gold,x,y,3.8,3.3,.15,.14)
}
layer('北广场',0)
box('b5aaa0',0,-.72,4,86,1.2,55)
box('ede4d4',0,-.1,4,85,.22,54)
for(let x=-42;x<=42;x+=3)box(stone,x,.02,21,.035,.02,19)
for(let z=12;z<31;z+=3)box(stone,0,.02,z,84,.02,.04)
for(let s of [-1,1]){
 for(let x of [13,25,37]){
 box('c19773',x*s,.28,24,7,.55,2.7)
 box('73915f',x*s,.63,24,6.6,.3,2.35)
 for(let a of [-2,2]){
 cyl('886247',x*s+a,1.8,24,.17,3)
 mesh(new T.SphereGeometry(1.75,9,6).scale(1,1.35,1),'558464',x*s+a,4,24)
 }}
 for(let x of [8,20,32]){
 cyl(metal,x*s,1.9,19,.085,3.8)
 cyl(white,x*s,3.9,19,.35,.38)
 }}
for(let i=0;i<27;i++){
 let x=Math.sin(i*47)*30,z=15+i*7%15,h=1.22+i%3*.09
 cyl([red,metal,gold,glass][i%4],x,h/2,z,.22,h,.17)
 cyl('ae7556',x,h+.19,z,.19,.37)
}
for(let l=0;l<3;l++){
 layer(['首层 • 站钟中庭','二层 • 直播与零售','三层 • 餐饮回廊'][l],l*6)
 let y=l*3.5
 for(let s of [-1,1]){
 let x=s*20
 box(cream,x,y+.16,2,24,.32,24)
 box(glass,x,y+1.86,2,22,3.15,22)
 for(let a=-11;a<=11;a+=2){
 box(metal,x+a,y+1.8,13.1,.13,3.2,.21)
 box(gold,s*31.2,y+1.8,a+2,.26,3.2,.14)
 }
 for(let a=-10;a<=10;a+=4){
 box(l===0?'ffca77':'8db2ae',x+a,y+1.8,13.08,3.55,2.24,.1)
 box(gold,x+a,y+1.8,13.24,.14,3,.25)
 }
 box(cream,x,y+3.34,2,24,.32,24)
 box(gold,x,y+3.1,14,24,.18,.1)
 for(let z=-8;z<=12;z+=4)cyl(white,s*7.8,y+1.75,z,.24,3.5)
 }
 box(cream,0,y+.16,-6,16,.32,8)
 box(clear,0,y+1.8,12.9,15.5,3.3,.06)
 for(let x=-7;x<=7;x+=2)box(metal,x,y+1.75,13,.11,3.5,.14)
 if(l<2)for(let s of [-1,1])for(let k=0;k<18;k++)box(stone,s*6,y+.29+k*.194,10-k*.46,2,.23,.5)
 if(l===0){
 box(metal,0,3.68,14.4,19,.5,5)
 for(let s of [-1,1])cyl(gold,s*8,1.8,16,.14,3.6)
 sign('西 关 站    XIGUAN',0,3.08,16.94,12,1.04)
 for(let s of [-1,1])sign(s===1?'湾 心 书 店':'BAY   COFFEE',20*s,2.84,13.52,8,.82)
 }
 if(l===1){
 box(metal,-20,6.74,14.24,12.6,5.94,.5)
 box('b94332',-20,6.74,14.55,12,5.45,.12)
 sign('●  LIVE    西 关 印 象',-20,6.75,14.65,11,2)
 }
}
layer('R02 • 高架海湾线',18)
tracks(10.7,-6,red)
for(let x of [-39,-25,-12,12,25,44])box('afa99e',x,2,-6,1.35,16,2)
box(cream,0,10.7,-1,66,.55,5)
for(let s of [-1,1]){
 box(clear,0,13.4,-5+s*6,65,5.1,.1)
 for(let x=-32;x<=32;x+=4)box(metal,x,13.4,-5+s*6,.16,5.1,.18)
}
box(cream,0,16,-5,66,.4,13)
box(red,0,15.7,1.6,66,.35,.16)
box(cream,0,10.7,3,16,.55,4)
layer('双翼办公与采光顶',26)
for(let s of [-1,1]){
 let x=s*21
 box('719464',x,10.62,7.7,21,.23,11)
 box('375f69',x,14.2,6.8,18,7.2,8.5)
 for(let y of [10.9,14.2,17.8])box(cream,x,y,6.8,19,.34,9.5)
 for(let a=-9;a<=9;a+=1.5)box('c9a476',x+a,14.3,11.22,.16,6.9,.48)
 for(let a=3;a<=11;a+=2)box(gold,s*30.12,14.3,a,.26,7,.15)
 box(white,x,18.44,6,10,1,4)
 for(let a=-9;a<10;a+=2)cyl('487452',x+a,11.13,12.6,.75,.88)
}
for(let i=-6;i<=6;i++){
 const a=i*.12,x=15*Math.sin(a),y=5.6+15*Math.cos(a)
 box(clear,x,y,7.5,1.83,.12,12,0,-a)
 box(cream,x,y+.12,7.5,.14,.24,12,0,-a)
 for(let z of [1.5,7.5,13.5])box(white,x,y,z,1.88,.29,.18,0,-a)
}
box(clear,0,13.55,13,16,6.2,.1)
for(let x=-8;x<=8;x+=2)box(metal,x,13.55,13.1,.12,6.2,.14)
box(metal,0,10.6,13.6,16,2.32,.52)
sign('湾 心 里    WANXINLI',0,10.6,13.91,14,1.95)
function clock(r,d,z,c){mesh(new T.CylinderGeometry(r,r,d,48).rotateX(Math.PI/2),c,0,15, z)}
clock(2.18,.28,13.46,gold);clock(1.98,.3,13.55,cream)
box(metal,.51,15.4,13.75,.13,1.4,.09,0,-.91)
box(metal,-.4,15.23,13.75,.15,1,.09,0,1.05)
for(let i=0;i<12;i++)box(metal,1.7*Math.sin(i*Math.PI/6),15+1.7*Math.cos(i*Math.PI/6),13.76,.1,.25,.08,0,-i*Math.PI/6)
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
 let color=new T.Color('#'+c).toArray()
 let material=doc.materials.push({name:c,pbrMetallicRoughness:{baseColorFactor:[...color,c===clear?.26:1],metallicFactor:0,roughnessFactor:.7},alphaMode:c===clear?'BLEND':'OPAQUE'})-1
 doc.meshes[g].primitives.push({attributes:{POSITION:data(p),NORMAL:data(n)},indices:data(i,true),material})
}
doc.buffers=[{byteLength:length}]
let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
function words(...a){return Buffer.from(new Uint32Array(a).buffer)}
let glb=Buffer.concat([words(0x46546c67,2,28+json.length+length,json.length,0x4e4f534a),json,words(length,0x004e4942),...chunks])
fs.writeFileSync(path.join(dir,slug+'.glb'),glb)
const html=fs.readFileSync(path.join(__dirname,'wanxinli.html'),'utf8').replaceAll('湾心里',central?'新湾城':'湾心里').replaceAll('海湾中央站',central?'海湾中央站':'西关站').replace('R03　/　B03',central?'R03　/　B03':'R02　/　G02')
fs.writeFileSync(path.join(dir,'index.html'),html.replace('/*LIB*/',()=>fs.readFileSync(require.resolve('../../vendor/three.min.js'),'utf8')).replace('/*MODEL*/',()=> 'const central='+central+',groups='+JSON.stringify(groups)+',labels='+JSON.stringify(labels)+',encoded="'+glb.toString('base64')+'"'))
}
