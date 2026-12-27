// 设计原点 (718, 556)。实景、地籍、破墙和离线图册共用同一套米制截面。
const HospitalPlan=(()=>{
 const id='bld-civic-park-125',wing='jinghu-hospital-west',cx=718,cz=556,pi=Math.PI
const C={
 porcelain:'#f6f6ee',pearl:'#dbebe9',chalk:'#fff9ec',steel:'#71959b',foam:'#abddd4',
 water:'#5598a2',teal:'#027e7e',deep:'#115259',ink:'#183b45',dark:'#162d36',red:'#eb5340',coral:'#fa7651',
 brass:'#d6a162',wood:'#b4764d',oak:'#edc28b',ash:'#c5bbb0',linen:'#f6ead3',floor:'#e1e6dc',
 green:'#5f9170',leaf:'#94b85c',pine:'#306957',jade:'#52ad86',lemon:'#ffc748',blue:'#487eaa',
 glass:'#448392',litPane:'#468592',window:'#6ea6ac',clear:'#98d1d6',screen:'#91cbc5',light:'#fff3c9',led:'#a3fff0',lamp:'#ffd891',signal:'#ff5641',white:'#ffffff'
}
// Two independent footprints. Only the enclosed bridges and their roof cross the pedestrian lane.
const levels=[.14,5.4,9.6,13.8,18,22,26,30,34,38.2]
const east=[10,0,23.78,25.68,4.6],west=[-13,-3.5,17.74,18.72,4.49]
function outline(i){
 if(i<=3)return east
 if(i===4)return [10,.1,23.7,25.4,5.1]
 const retreat=i===9?.6:i===8?.19:0
 return [10.15,1,21.65-retreat,22.42-retreat,5.4]
}
 function path([x,z,w,d,r],inset=0,n=12,runs=8){
  const p=[]
  for(let k=0;k<4;k++){
   const u=w/2-r,v=d/2-r,a=k*pi/2
   const cx=x+(k===1||k===2?-u:u),cz=z+(k===2||k===3?-v:v)
   for(let j=0;j<n;j++){
    const b=a+j*pi/(n*2)
    p.push([cx+(r-inset)*Math.cos(b),cz+(r-inset)*Math.sin(b)])
   }
   for(let j=0;j<runs;j++){
    const b=a+pi/2
    p.push([cx+(r-inset)*Math.cos(b)+(k%2===0?(x-cx)*2*j/runs:0),
     cz+(r-inset)*Math.sin(b)+(k%2?(z-cz)*2*j/runs:0)])
   }
  }
  return p
 }
 const inset=([x,z,w,d,r],m)=>[x,z,w-2*m,d-2*m,r-m]
 const bridge={x:715,z:552.13,half:1.76}
 const main={x:727,z:546,half:5.16*.235,cx:727.5,cz:546.23,nx:0,nz:-1,id,main:true}
 const emergency={...main,x:720,half:3.46*.235,cx:720.9,main:false}
 const outpatient={...main,x:704,half:4.76*.235,cx:704.5,cz:546.21,id:wing}
 const pillar={x:733.11,z:553.673}
 const doors=[[2.9,3.46,'急诊   24 h',C.red],[9.5,5.16,'中央医院  ·  门诊',C.teal]]
 const westDoor=[[-13.5,4.76,'门诊西区',C.deep]]
 const heights=levels
 const gardenLevel=4
 const linked=i=>i>=1&&i<=gardenLevel
 function span(i){
  const edge=(w,s)=>{
   const [x,,width]=boundary(w,i)
   return x+s*width/2
  }
  const l=edge(true,1),r=edge(false,-1)
  return {x:(l+r)/2,width:r-l}
 }
 function glass(w,i){
  if(w)return i===0?[-13,-2.44,16.4,14.7,3.28]:inset(west,i===gardenLevel?.203:.82)
  return i===0?[10,1.05,21.91,21.64,2.72]:i===4?[10.25,1.4,18.54,17.34,4.11]:inset(outline(i),i===3?1.2:.82)
 }
 function boundary(w,i){
  return !w&&(i===4||i===9)?inset(outline(i),.26):glass(w,i)
 }
 function contour(w,i){
  return path(boundary(w,i),0,12,1).map(([x,z])=>({x:x+cx,z:z+cz}))
 }
 function inside(rect,x,z,pad=0){
  const [u,v,width,d,r]=rect
  const dx=Math.max(0,Math.abs(x-u)-width/2+r),dz=Math.max(0,Math.abs(z-v)-d/2+r)
  return dx*dx+dz*dz<=(r-pad)**2
 }
 function contains(w,i,x,z,pad=0){
  if(linked(i)&&Math.abs(z-bridge.z)<=bridge.half-pad&&(w?x>=712&&x<716:x>=714&&x<=718))return true
  return inside(boundary(w,i),x-cx,z-cz,pad)
 }
 // 先在真实门框和桥栏处截断玻璃，防止整扇玻璃横在通道中，或在框边漏出缝隙。
 function intervals(a,b,w,i){
  const [x,z,width,d]=glass(w,i)
  const cuts=[]
  if(!i&&Math.abs(a[1]-z+d/2)<.001&&Math.abs(b[1]-a[1])<.001)
   for(const [u,s] of w?westDoor:doors)cuts.push([0,u-s/2,u+s/2])
  if(linked(i)&&i<gardenLevel&&Math.abs(a[0]-x-(w?1:-1)*width/2)<.001&&Math.abs(b[0]-a[0])<.001)
   cuts.push([1,bridge.z-cz-bridge.half,bridge.z-cz+bridge.half])
  if(!w&&i===4&&Math.abs(a[0]-b[0])<.001)cuts.push([1,.23,2.57])
  let runs=[[0,1]]
  for(const [axis,u,v] of cuts){
   const s=(u-a[axis])/(b[axis]-a[axis]),t=(v-a[axis])/(b[axis]-a[axis])
   runs=runs.flatMap(([l,r])=>[[l,Math.min(r,s,t)],[Math.max(l,s,t),r]]).filter(([l,r])=>r>l+.0001)
  }
  const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  return runs.map(([l,r])=>[at(l),at(r)])
 }
 const cache=new Map()
 function panels(w,i){
  const key=(w?'W':'E')+i
  if(cache.has(key))return cache.get(key)
  const out=[],rect=glass(w,i),points=path(rect,0,12,1)
  for(let n=0;n<points.length;n++){
   for(const [a,b] of intervals(points[n],points[(n+1)%points.length],w,i)){
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1]))
    const dx=(b[0]-a[0])/count,dz=(b[1]-a[1])/count
    for(let j=0;j<count;j++){
     const u=cx+a[0]+(j+.5)*dx,v=cz+a[1]+(j+.5)*dz
     const nx=Math.abs(dz)>=Math.abs(dx)?Math.sign(dz):0,nz=nx?0:-Math.sign(dx)
     let x=Math.floor(u),z=Math.floor(v)
     if(!contains(w,i,x+.5,z+.5)){x-=nx;z-=nz}
     out.push({id:w?wing:id,x,z,cx:u,cz:v,nx,nz,w:Math.hypot(dx,dz)+.01,yaw:-Math.atan2(dz,dx),lv:i,base:levels[i]})
    }
   }
  }
  cache.set(key,out)
  return out
 }
 function nearest(w,i,x,z){
  let best,d=Infinity
  for(const p of panels(w,i)){
   const delta=(x-p.cx)**2+(z-p.cz)**2
   if(delta<d){d=delta;best=p}
  }
  return {...best}
 }
 // 主楼两井到九楼为止。最后一跑走入停机坪西北侧的屋面机房，停机坪上不加梯塔。
 const shafts={E:{stairs:[15,12,3,4],elevator:[10,13,2,3],service:[5,6,2,3]},
  W:{stairs:[12,12,2,4],elevator:[9,13,3,3]}}
 function core(w){
  const z=w?1.374:1.138
  return {stairs:[w?-9.01:14.1,z,2.74,3.87],lift:[w?-11.62:9.194,z,w?2.38:2.092,2.83]}
 }
 function cuts(w,i){
  if(!i)return []
  const {stairs,lift}=core(w)
  const list=i===9?[[4,-5.5,2,3]]:[stairs,lift]
  return list.map(([u,v,width,d])=>{
   const x=u-width/2,z=v-d/2
   return [[x,z],[x+width,z],[x+width,z+d],[x,z+d]]
  })
 }
 const eastNames=['挂号 · 急诊 · 药房','门诊分诊 · 候诊','检验 · 阅片','日间治疗 · 输液','休息厅 · 环形露台',
  '双人病房 · 护士站','双人病房 · 护士站','双人病房 · 护士站','单人病房 · 陪护','屋顶停机坪']
 const westNames=['西区导诊 · 自助挂号','口腔 · 耳鼻喉 · 皮肤科','影像检查 · CT','手术室 · 术前准备','康复花园']
 function register(b,registerFloors){
  const w=b.id===wing,names=w?westNames:eastNames
  Object.assign(b,{hospital:true,hospitalWest:w,liveInterior:true,landmark:!w,floorCount:names.length,
   height:w?levels[gardenLevel]+4.92:41.533,shafts:shafts[w?'W':'E']})
  if(!w)b.passages=[emergency]
  b.style.signText=b.name
  registerFloors(b,'special',w?'hospitalWest':'hospital')
  b.floors.forEach((f,i)=>{
   const roof=i===names.length-1,program=roof?'roof':i?'medical':'lobby'
   const theme=names[i],hours=[0,1440]
   Object.assign(f,{label:roof?(w?'4F':'RF'):(i+1)+'F',program,theme,tenant:theme,y:levels[i],
    height:roof?3.32:levels[i+1]-levels[i]-.32,hours,liftStop:i!==9,work:null})
   if(linked(i))Object.assign(f,w?{x1:715}:{x0:714})
   const spots=w?[[[-18.3,3.27],[-6.24,-1.27]],[[-6.77,-7.53],[-18.8,1.37]],
    [[-6.31,-1.18],[-17.36,-9.31]],[[-19.64,-1.42],[-6.19,-1.32]],[[-13.25,2.31],[-6.37,-6.12]]][i]:
    !i?[[18.82,-2.67],[.84,2.97],[6.53,8.68]]:i===9?[[7.09,-6.25],[4.72,-3.59]]:
    i<4?[[.86,-2.25],[18.78,1.16],[12.74,-7.17]]:[[8.05,-6.47],[18.57,2.17]]
   f.loose=spots.map(([x,z],j)=>({kind:['carton','bottle','can'][j],x:cx+x,z:cz+z}))
  })
  return b
 }
 function westWing(lot,eastBuilding,registerFloors){
  const [x0,y0,w,d,x,y,dir]=lot
  return register({id:wing,name:'中央医院西翼',kind:'civic',use:'outpatient',district:'civic-park',x0,y0,w,d,
   x1:x0+w-1,y1:y0+d-1,dir,entrance:{x,y,dir},baseY:0,floorHeight:eastBuilding.floorHeight,
   style:{...eastBuilding.style,seed:CityMath.hashStr(wing)>>>0}},registerFloors)
 }
 function thresholdHeight(x,z){
  // 两座首层挑檐下的石材面与门内齐平。地面巷道不抬高。
  if(x<696||x>=740||z<543||z>=569)return null
  const w=x<715
  return inside(w?west:east,x-cx,z-cz,w?.089:.094)?levels[0]:null
 }
 function padRise(x,z){
  // 轮胎外缘、面板和三级踏步来自停机坪的实际断面。按脚掌跨过边缘的距离过渡。
  const r=Math.hypot(x-cx-10.83,z-cz-1.87)
  const ease=v=>Math.max(0,Math.min(1,v))
  const deck=.3665*ease((8.8-r)/.448)+.052*ease((8.39-r)/.128)
  const stair=.42*ease((z-cz+7.395)/.805)*ease((1.31-Math.abs(x-cx-10.55))/.28)
  return z<cz-6.38?Math.max(stair,deck):deck
 }
 return {C,id,wing,cx,cz,levels,heights,east,west,outline,path,inset,glass,boundary,contour,contains,
  intervals,panels,nearest,bridge,linked,gardenLevel,span,main,emergency,outpatient,pillar,doors,westDoor,core,cuts,register,westWing,thresholdHeight,padRise}
})()
if(typeof module!=='undefined')module.exports=HospitalPlan
