// Sweep the street envelope around fixed transit clearances. X points west.
function newBaySweep(x,y,z){
 const {sin,cos,abs}=Math
 const {smooth01:ease}=CityMath
 const side=ease((abs(x)-8)/24)
 const upper=ease((y-9)/11)
 const reach=ease((abs(z)-8)/10)
 const wing=ease((abs(x)-8)/9)
 const arc=sin((abs(x)-8)*.151)
 const bend=wing*(3.25*arc-1.45*side)
 const dz=z>0?bend+(x<0?.7:-.6)*wing:-(bend*.76+wing*.6)
 const dx=side*(2.95*sin(z*.147-.32)+Math.sign(x)*(1.7*cos(z*.147)-.85))
 const roof=ease((y-16.25)/4)
 const rise=roof*(1.28*sin(x*.139+.48+z*.054)+.73*cos(z*.165-.43))
 return [x+dx+upper*1.35*sin(z*.117)*wing,y+rise,z+reach*dz]
}
// Shared world-space openings and finished boundaries. The blue concourse is
// one storey below the market. The red concourse shares the office floor.
const newBayCore=[[622,228,625,230],[627,226,630,230]]
const newBayMarketSteps={x:634.5,half:1.56,top:228.1,run:7,steps:22}
const newBayOffice=[
 [[597,224.2],[597,235.8],[606,236.45],[631,236.45],[642,235.8],[642,224.2]],
 [[597,224.2],[597,226.4],[601,230.9],[606,233.8],[611,234.75],[625,234.75],[639,233.7],[642,233],[642,224.2]]
]
const newBayFrame={
 x:619.464737,z:221,heights:[-7.2,-3.6,0,3.6,7.2,11.355,16.25],
 office(level,x,z,margin=0){
   if(x<597||x>=642||z<224.2)return false
   const edge=newBayOffice[level-5]
   const i=edge.findIndex(pt=>pt[0]>x),[u,v]=edge[i-1],[r,t]=edge[i]
   return z<=v+(t-v)*(x-u)/(r-u)+margin
 },
 // 局部 +X 向西、+Z 向北，旋转 180°。正反变换相同。
 point(x,z){return [this.x-x,this.z-z]}
}
// 临街墙脚和室内衬墙之间是橱窗。街面碰撞、地块占用和陶板共用外沿采样，
// 门廊之间只闭合地块多边形，不在开口两端之间生成墙。
const newBayFrontage=(()=>{
 const {PI,cos,sin}=Math,segments=144,plinth=.26
 // Sweep from the north door around each side to the south lobby.
 // t is the distance along the storefront, in metres.
 function perimeter(s,t,off=0){
  let a=3*PI
  if(t<19)return [s*(9+t),18+off,0,1]
  if(t<19+a){
   let v=(t-19)/6
   return [s*(28+(6+off)*sin(v)),12+(6+off)*cos(v),s*sin(v),cos(v)]
  }
  if(t<43+a)return [s*(34+off),12-(t-19-a),s,0]
  if(t<43+2*a){
   let v=(t-43-a)/6
   return [s*(28+(6+off)*cos(v)),-12-(6+off)*sin(v),s*cos(v),-sin(v)]
  }
  return [s*(28-(t-43-2*a)),-18-off,0,-1]
 }
 const run=64+6*PI
 const points=[],panels=[]
 for(const s of [1,-1]){
  const wing=[]
  for(let i=0;i<=segments;i++){
   const [u,v]=perimeter(s,run*i/segments,plinth)
   const [a,,b]=newBaySweep(u,0,v)
   const [x,z]=newBayFrame.point(a,b)
   if(i){
    const prev=wing[i-1],dx=x-prev.x,dz=z-prev.z,len=Math.hypot(dx,dz)
    // The outer face lies on the chord. Put all the thickness behind it.
    const d=.42
    panels.push({x:x-dx/2+s*dz/len*d/2,z:z-dz/2-s*dx/len*d/2,
     w:len+.024,d,yaw:Math.atan2(-dz,dx)})
   }
   wing.push({x,z})
  }
  points.push(...(s>0?wing:wing.reverse()))
 }
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
 const bounds={left:Math.floor(Math.min(...xs)),right:Math.ceil(Math.max(...xs)),
  north:Math.floor(Math.min(...zs)),south:Math.ceil(Math.max(...zs))}
 function inside(x,z){
  if(x<bounds.left||x>=bounds.right||z<bounds.north||z>=bounds.south)return false
  let odd=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const a=points[i],b=points[j]
   if((a.z>z)!==(b.z>z)&&x<a.x+(z-a.z)*(b.x-a.x)/(b.z-a.z))odd=!odd
  }
  return odd
 }
 return {perimeter,run,segments,plinth,points,panels,bounds,inside}
})()
const newBayTree={x:newBayFrame.x,z:newBayFrame.z,seat:5.16,seatTop:.53,soil:3.1,soilTop:.7}
const newBayAtrium={
 rx:9.3,rz:5.35,top:1.0,
 contains(x,z){return ((x-newBayTree.x)/this.rx)**2+((z-newBayTree.z)/this.rz)**2<1}
}
const newBayGallery={offset:12.18,half:1.25,toe:217,top:225,steps:20,rail:1.16}
// Shared seam for the floor, ceiling and curved wall contacts.
const newBayShell=(()=>{
 const points=[]
 function add(x,z){
  const [a,,b]=newBaySweep(x,0,z)
  points.push([Math.max(-33.7,Math.min(33.7,a)),z>15&&x>=-8&&x<=17?17.38:Math.max(-17.7,Math.min(17.7,b))])
 }
 for(const side of [1,-1]){
  for(let i=-28;i<=28;i++)add(side*i,side*16.68)
  for(let j=1;j<9;j++){
   const t=j*Math.PI/18
   add(side*(28+4.65*Math.sin(t)),side*(12+4.68*Math.cos(t)))
  }
  for(let j=12;j>=-12;j--)add(side*32.65,side*j)
  for(let j=1;j<9;j++){
   const t=j*Math.PI/18
   add(side*(28+4.65*Math.cos(t)),-side*(12+4.68*Math.sin(t)))
  }
 }
 const edges=points.map(([x,z],i)=>{
  const [a,b]=points[(i+1)%points.length]
  const [cx,cz]=newBayFrame.point((a+x)/2,(b+z)/2)
  return {x:cx,z:cz,w:Math.hypot(a-x,b-z)+.09,yaw:Math.atan2(z-b,a-x)}
 })
 function inside(x,z){
  const [u,v]=newBayFrame.point(x,z)
  let odd=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [a,b]=points[i],[c,d]=points[j]
   if((b>v)!==(d>v)&&u<a+(v-b)*(c-a)/(d-b))odd=!odd
  }
  return odd
 }
 return {points,edges,inside}
})()
function newBayEntry(){
 const hub=CITY3D.stationIndex.hubs.get('central')
 const q=CITY3D.entryPoint(hub,0,(StationEntry.outer-1.46)/2)
 return {hub,x:q.x,z:q.z,w:StationEntry.outer+1.46,d:3.26}
}
// 北庭树池分组，给光华路两侧、中央站出口和大屏前的活动区让出通道。
// 南庭和侧巷的窄花池用长轴朝向控制沿街净宽。
const newBayGardens={
 north:[
  [584,195.4,2.12],[592.2,194.1,2.48],[599.6,193.6,1.9],[608.2,194.4,2.54],
  [632.6,193.7,2.36],[639.5,193.25,1.87],[647.6,194.1,2.47],[653,195.4,1.65]
 ],
 beds:[
  [584.4,241.7,4.75,-.17],[592.8,242.7,5.35,-.18],[606.8,244.15,4.65,.065],
  [632.2,244.15,4.65,-.065],[646.2,242.7,5.35,.18],[653.2,241.55,3.65,.15],
  [581.6,205.9,4.1,-Math.PI/2],[581.05,215,3.6,-Math.PI/2],
  [581.9,226,4.35,-Math.PI/2],[583.8,234.3,4.6,1.28-Math.PI],
  [652.9,205.6,3.25,Math.PI/2]
 ]
}
// Model and gameplay share the two open porches and their actual pier widths.
// The metro access in the north porch is set back from the threshold.
const newBayArcades=[-1,1].map(nz=>{
 const w=nz<0?18:14,cx=newBayFrame.x,cz=newBayFrame.z+nz*18
 const piers=[]
 for(const side of [-1,1]){
  const u=side*(w/2-.85)
  piers.push([u,17.9,1.62,4.32,3.3],[u,19.6,1.64,4.3,.28])
 }
 const openings=[]
 for(let x=Math.floor(cx-w/2+1.67);x<cx+w/2-1.67;x++){
  openings.push({x,z:cz-(nz>0?1:0),cx:x+.5,cz,nx:0,nz})
 }
 return {w,cx,cz,nz,piers,openings}
})
if(typeof module!=='undefined')module.exports={newBayFrame,newBayFrontage,newBaySweep,newBayCore,newBayMarketSteps,newBayOffice,newBayTree,
 newBayAtrium,newBayGallery,newBayShell,newBayEntry,newBayGardens,newBayArcades}
