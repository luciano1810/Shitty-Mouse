// 从工程原有参数化外墙生成印刷立面用三角形。只读取几何数据，不启动仿真。
const fs=require('fs'), path=require('path'), load=k=>require(path.resolve(k));
global.CityMath=load('src/core/math.js')
Object.assign(global,load('src/worldgen/buildings/special/newbay/form.js'))
const T=load('vendor/three.min.js')
global.leafyCrown=(i)=>new T.IcosahedronGeometry(1,1)
const m=load('src/render/buildings/special/newbay/model.js')
const f=fs.openSync(path.join(__dirname,'skin.bin'),'w')
const bs=[],planes=[],edges=[]
let group=0,total=0,topcoat=false
const {shape,paneAt,label}=m.geometry(T,mesh)
function layer(n,p,h,g){group=g}
function mesh(geo,c,x=0,y=0,z=0,r=0,rz=0){
 geo.rotateZ(rz).rotateY(r).translate(x,y,z)
 geo=shape(geo,group,x,y,z)
 const ps=geo.attributes.position.array,i=geo.index?.array
 let n=i?i.length:ps.length/3
 const dat=new Float32Array(n/3*11)
 let a=0
 for(let j=0;j<n;j+=3){
  dat[a++]=typeof c=='number'?c:parseInt(c,16)
  dat[a++]=topcoat?28:group
  for(let k=0;k<3;k++){
   let p=(i?i[j+k]:j+k)*3
   dat[a++]=ps[p];dat[a++]=ps[p+1];dat[a++]=ps[p+2]
  }
 }
 fs.writeSync(f,dat);total+=n/3
}
function box(c,x,y,z,w,h,d,r,rz){mesh(new T.BoxGeometry(w,h,d),c,x,y,z,r,rz)}
function cyl(c,x,y,z,r,h,t=r){mesh(new T.CylinderGeometry(t,r,h,r<.14?9:r<.56?14:24),c,x,y,z)}
function sign(s,x,y,z,w,h){console.log(s,label(group,x,y,z,0),w,h)}
const parts=m.parts({T,white:'fffdf1',metal:'213e49',clear:'90ced6',layer,mesh,box,cyl,sign,paneAt,directX:-9.685263,directZ:4.5,indoor:true,roof:(o)=>{topcoat=true;load('src/render/buildings/special/newbay/roof.js')(o);topcoat=false}})
parts.envelope()
group=21
for(const z of [4.5-4.96,4.5+4.96]){
 box('244858',0,10.36,z,82,.66,3.15)
 for(const e of [-.6,.6])box('819691',0,10.775,z+e,82,.11,.085)
}
fs.closeSync(f);console.log(total)
