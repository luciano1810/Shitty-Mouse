// Metres, local +X west and +Z north. Both the model viewer and city use these surfaces.
function newBayGeometry(T,mesh){
// Sweep the street envelope around fixed transit clearances. X points west.
function sweep(x,y,z){
 const {sin,cos,abs,max,min}=Math
 const ease=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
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
// Tessellate long edges before bending a panel so its trim and glass stay aligned.
function curvedPanel(geo,vertical=false){
 const pos=geo.attributes.position,idx=geo.index?.array,out=[],faces=[]
 for(let j=0;j<pos.count;j++)out.push(pos.getX(j),pos.getY(j),pos.getZ(j))
 const midpoints=new Map()
 function edge(a,b){
  return (vertical?(out[3*a+1]-out[3*b+1])**2:0)+(out[3*a]-out[3*b])**2+(out[3*a+2]-out[3*b+2])**2
 }
 function tri(a,b,c){
  const ab=edge(a,b),bc=edge(b,c),ca=edge(c,a)
  if(Math.max(ab,bc,ca)<=3.24){faces.push(a,b,c);return}
  if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a]
  else if(ca>ab&&ca>bc)[a,b,c]=[c,a,b]
  const key=Math.min(a,b)*1000000+Math.max(a,b)
  let m=midpoints.get(key)
  if(m===undefined){
   m=out.length/3;midpoints.set(key,m)
   for(let k=0;k<3;k++)out.push((out[3*a+k]+out[3*b+k])/2)
  }
  tri(a,m,c);tri(m,b,c)
 }
 for(let j=0;j<(idx?.length??pos.count);j+=3)tri(idx?.[j]??j,idx?.[j+1]??j+1,idx?.[j+2]??j+2)
 for(let j=0;j<out.length;j+=3){
  if(!vertical&&Math.abs(out[j])<11&&Math.abs(out[j+2])<9.1)continue
  let p=sweep(out[j],out[j+1],out[j+2])
  for(let k=0;k<3;k++)out[j+k]=p[k]
 }
 const result=new T.BufferGeometry()
 result.setAttribute('position',new T.Float32BufferAttribute(out,3));result.setIndex(faces);result.computeVertexNormals()
 return result
}
// The two plaza elevations lean along X only. Fade to zero before the rail portals.
function plazaOffset(x,y,z){
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
 const weight=smooth((Math.abs(z)-7)/7)*smooth((30-Math.abs(x))/7)
 const shift=y<10.5?.16*y:y<16.2?1.68-.34*(y-10.5):-.258+.17*(y-16.2)
 return Math.sign(z)*weight*shift
}
// Panes are built in world space after facade shaping, so each of the four
// edges remains straight even on a curved or inclined part of the envelope.
function paneAt(sample,upper=false){
 const pt=(u,v)=>{
  let [x,y,z]=sample(u,v)
  if(!upper)[x,y,z]=sweep(x,y,z)
  return new T.Vector3(x+plazaOffset(x,y,z),y,z)
 }
 const origin=pt(.5,.5),axis=pt(1,.5).sub(pt(0,.5))
 axis.y=0
 const length=axis.length()
 if(length<.45)return
 axis.normalize()
 const normal=new T.Vector3(-axis.z,0,axis.x)
 if(normal.dot(origin)<0)normal.negate()
 const up=pt(.5,1).sub(pt(.5,0))
 const h=up.y
 const slope=normal.dot(up)
 up.copy(normal).multiplyScalar(slope).add(new T.Vector3(0,h,0))
 const shear=Math.min(length*.21,h*.42)
 up.addScaledVector(axis,shear)
 const width=length-shear
 let depth=0
 for(let j=0;j<=8;j++)for(let k=0;k<=2;k++)
  depth=Math.max(depth,pt(j/8,k/2).sub(origin).dot(normal)-slope*(k/2-.5))
 function panel(c,inset,front,back){
  const geo=new T.BoxGeometry(1,1,1),a=geo.attributes.position
  const flip=axis.clone().cross(up).dot(normal)>0?1:-1
  for(let i=0;i<a.count;i++){
   const p=origin.clone().addScaledVector(axis,a.getX(i)*(width-2*inset))
    .addScaledVector(up,a.getY(i)*(1-2*inset/h))
    .addScaledVector(normal,a.getZ(i)*flip>0?front:back)
   a.setXYZ(i,p.x,p.y,p.z)
  }
  geo.userData.pane=true;geo.computeVertexNormals()
  mesh(geo,c,0,0,0)
 }
 panel('987451',0,depth+.042,-.055)
 panel('26434a',.068,depth+.066,depth+.043)
}
function shape(geo,g,x,y,z){
 if(!geo.userData.pane&&!geo.userData.interlock){
  // Rotate the terrace and its furniture as one assembly above the portals.
  if((g===8&&geo.type==='ExtrudeGeometry')||(g===9&&(y>15||y===0))){
   geo.rotateY(.122)
  }else if((g>=7&&g<=9&&!geo.userData.finished)||(g>=3&&g<=5&&geo.type==='ExtrudeGeometry'))geo=curvedPanel(geo,g===7)
  if(g>=7&&g<=9&&Math.abs(z)<22){
   const pos=geo.attributes.position
   for(let j=0;j<pos.count;j++){
    const X=pos.getX(j),Y=pos.getY(j),Z=pos.getZ(j)
    if(g===7&&Math.abs(x)>=37)continue
    const level=g===9?(y>15||y===0?16.2:10.5):Y
    pos.setX(j,X+plazaOffset(X,level,Z))
   }
   geo.computeVertexNormals()
  }
  if(g===0||g===10)geo.rotateY(Math.PI/2).translate(-9.685263,0,14.927858)
  if(g===6||g===11)geo.translate(.5,0,4.5)
 }
 return geo
}
function label(g,x,y,z,angle){
 if(g===7){
  const p=sweep(x,y,z),q=sweep(x+.1,y,z)
  angle=-Math.atan2(q[2]-p[2],q[0]-p[0])
  z=p[2]+.22;x=p[0]+plazaOffset(...p)
 }
 return [x,z,angle]
}
return {paneAt,shape,label,sweep}
}
// The east row tapers before the neighbouring building at X = 658.
// Shared world-space openings and finished boundaries. The blue concourse is
// one storey below the market. The red concourse shares the office floor.
const newBayCore=[[622,228,625,230],[627,226,630,230]]
const newBayMarketSteps={x:634.5,half:1.56,top:228.1,run:7,steps:22}
const newBayOffice=[
 [[597,224.2],[597,235.8],[606,236.45],[631,236.45],[642,235.8],[642,224.2]],
 [[597,224.2],[597,226.4],[601,230.9],[606,233.8],[611,234.75],[625,234.75],[639,233.7],[642,233],[642,224.2]]
]
const newBayTree={x:619.464737,z:221,seat:5.16,seatTop:.53,soil:3.1,soilTop:.7}
const newBayAtrium={
 rx:9.3,rz:5.35,top:1.0,
 contains(x,z){return ((x-newBayTree.x)/this.rx)**2+((z-newBayTree.z)/this.rz)**2<1}
}
const newBayGallery={offset:12.18,half:1.25,toe:217,top:225,steps:20,rail:1.16}
// Shared seam for the floor, ceiling and curved wall contacts.
const newBayShell=(()=>{
 const {sweep}=newBayGeometry(),points=[]
 function add(x,z){
  const [a,,b]=sweep(x,0,z)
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
  return {x:newBayTree.x-(a+x)/2,z:221-(b+z)/2,w:Math.hypot(a-x,b-z)+.09,yaw:Math.atan2(z-b,a-x)}
 })
 function inside(x,z){
  const u=newBayTree.x-x,v=221-z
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
 const hub=CITY3D.stations.find(h=>h.id==='central')
 const q=CITY3D.entryPoint(hub,0,(BAYENTRY.outer-1.46)/2)
 return {hub,x:q.x,z:q.z,w:BAYENTRY.outer+1.46,d:3.26}
}
function newBayPlanter(s,i){
 const east=s<0
 return {x:s*(13+i*(east?7.05:8)),z:27.5-i*i*.46,r:east?3.38:3.7}
}
// Model and gameplay share the two open porches and their actual pier widths.
// The metro access in the north porch is set back from the threshold.
const newBayArcades=[-1,1].map(nz=>{
 const w=nz<0?18:14,cx=619.464737,cz=221+nz*18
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
function newBayParts({T,white,layer,mesh,box,cyl,sign,paneAt,metal,clear,directX,directZ,roof,indoor=false,stockShelf,shop,counter}){
 const {cos,sin,PI}=Math,tau=2*PI
 const shell='f5f5ed',ink='133340',aqua='158c95',copper='cd663f',lime='badd56',wood='d89e67',fern='347e60',pale='c9e4df'
 // A continuous ribbon with variable depth, radius and elevation.
 function band(color,point,start=0,end=tau,n=100){
  const p=[],idx=[]
  for(let j=0;j<=n;j++){
   let a=start+(end-start)*j/n
   for(let [u,v] of [[0,0],[0,1],[1,1],[1,0]])p.push(...point(a,u,v))
   if(j)for(let k=0;k<4;k++){
    let l=4*j+k,r=4*j+(k+1)%4
    idx.push(l-4,l,r-4,l,r,r-4)
   }
  }
  let geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals()
  mesh(geo,color,0,0,0)
 }
 function ring(c,y,h,rx,rz,w,d,x=0,z=0,start=0,end=tau){
  band(c,(a,u,v)=>[x+(rx+u*w)*cos(a),y+h*v,z+(rz+u*d)*sin(a)],start,end)
 }
 function beam(c,p,q,r){
  let a=new T.Vector3(...p),b=new T.Vector3(...q),delta=b.clone().sub(a)
  let shape=new T.CylinderGeometry(r,r,delta.length(),8)
  shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))
  mesh(shape,c,...a.lerp(b,.5).toArray())
 }
 function tree(x,y,z,r=1){
  cyl(wood,x,y+1.25*r,z,.13*r,2.5*r)
  for(let i=0;i<3;i++)mesh(new T.SphereGeometry(.85*r,10,7).scale(1,1.35,1),[fern,'65a664','91bb5e'][i],x+.52*r*cos(i*2.1),y+(2.3+i*.35)*r,z+.5*r*sin(i*2.1))
 }
 function chair(x,y,z,c){cyl(ink,x,y+.23,z,.075,.46);cyl(c,x,y+.49,z,.37,.12)}
 function table(x,y,z){
  cyl(metal,x,y+.44,z,.09,.88);cyl(wood,x,y+.91,z,.84,.12)
  for(let a=0;a<4;a++)chair(x+1.28*cos(a*PI/2),y,z+1.28*sin(a*PI/2),a%2?copper:aqua)
 }
 function polygon(points){
  const shape=new T.Shape()
  points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z))
  shape.closePath();return shape
 }
 function coreCuts(slab,angle=0){
  for(const [l,t,r,b] of newBayCore){
   const hole=new T.Path()
   for(const [x,z] of [[l,t],[r,t],[r,b],[l,b]]){
    const a=newBayTree.x-x,d=newBayTree.z-z
    hole[x===l&&z===t?'moveTo':'lineTo'](a*cos(angle)-d*sin(angle),-a*sin(angle)-d*cos(angle))
   }
   hole.closePath();slab.holes.push(hole)
  }
 }
 function passageCut(slab){
  const p=new T.Path()
  p.moveTo(directX-1.24,-5.74);p.lineTo(directX+1.24,-5.74)
  p.lineTo(directX+1.24,-3.26);p.lineTo(directX-1.24,-3.26);p.closePath()
  slab.holes.push(p)
 }
 function plate(c,shape,y,h,x=0,z=0){
  const geo=new T.ExtrudeGeometry(shape,{depth:h,curveSegments:32,bevelEnabled:false})
  mesh(geo.rotateX(-PI/2),c,x,y,z)
 }
 function deck(c,x,z,y,w,d,h,r){
  const a=w/2,b=d/2,k=Math.min(r,a*.57,b*.57)
  const outline=[[-a,-b+k],[-a+k,-b],[a*.53,-b],[a,-b+.72*k],[a,b-k],[a-k,b],[a*.05,b-.35*k],[-a+.72*k,b],[-a,b-.77*k]]
  plate(c,polygon(outline),y-h/2,h,x,z)
 }
 function landscape(){
 for(let s of [-1,1]){
  for(let i=0;i<4;i++){
   const {x,z,r}=newBayPlanter(s,i)
   cyl(indoor?'afab96':shell,x,.01,z,r,.42);cyl(fern,x,.24,z,r-(indoor?.19:.36),.09)
   tree(x,.28,z,1.36);tree(x+2,.28,z-1,.72)
  }
  if(!indoor)for(let i=-20;i<=10;i+=6)tree(42*s,0,i,1.12)
  for(let i=0;i<4;i++)box(wood,8*s,.15,22+2.6*i,1.5,.66,.68)
 }
 }
 function envelope(){
 layer('陶板外墙与北门廊',35)
 const light='65f9ed',warm='ffd28c',bronze='bc754d',pane='245462',sand='e4d3bc'
 const porcelain='ede6d9',umber='985535',recess='26434a'
 // Solid spandrels flank recessed windows. Return piers form deep reveals.
 function wall(x,z,w,h,y,angle=0){
  box(porcelain,x,y+h/2,z,w,h,.64,angle)
  if(w<3)return
  const n=Math.ceil(w/6.5),off=angle?Math.sign(x):Math.sign(z)
  for(let j=0;j<n;j++)paneAt((u,v)=>{
   const t=((j+.085+.83*u)/n-.5)*w
   return [x+t*cos(angle)+.32*off*sin(angle),y+h*(.31+.41*v),z-t*sin(angle)+.32*off*cos(angle)]
  })
 }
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
 for(let s of [-1,1]){
  function skinAt(t,d,y){let [x,z]=perimeter(s,t,d);return [x,y,z]}
  // Stone plinth, continuous ivory cladding and recessed shop bays.
  const strip=(c,bottom,top,depth)=>band(c,(q,u,v)=>{
   const t=s<0?q:run-q
   return skinAt(t,-.42+u*(depth+.42),bottom+(top-bottom)*v)
  },0,run,144)
  strip('b5a694',0,.82,.26)
  strip(porcelain,.82,10.38,.23)
  for(const [lo,hi] of [[.86,2.66],[4.55,6.72],[7.87,9.54]]){
   // Omit the tightest turns, leaving ceramic piers between flat window groups.
   for(const [start,end,count] of [[0,19,3],[19,28.42,3],[28.42,52.42,4],[52.42,61.85,3],[61.85,run,3]]){
    for(let i=0;i<count;i++)paneAt((u,v)=>skinAt(start+(end-start)*(i+.09+.82*u)/count,.235,lo+v*(hi-lo)))
   }
  }
  band(shell,(q,u,v)=>{
   const t=s<0?q:run-q
   return skinAt(t,-.1+u*1.64,3.57+.4*sin(t*.115)+.4*v+.12*u)
  },0,run,176)
  for(let j=0;j<3;j++){
   let x=s*(12.55+j*5.91)
   box(warm,x,2.52,17.92,3.92,.1,.1)
  }
  // Garden seating along the south frontage and station portals at both ends.
  for(let x of [12,20,28]){
   deck(sand,s*x,-23,.26,6.4,3.25,.52,1.52)
   deck(fern,s*x,-23,.56,5.7,2.55,.14,1.22)
   tree(s*x,-.1,-23,1.2)
   box(wood,s*x,.43,-20.86,4.8,.42,.72)
  }
  if(!indoor)for(let z of [-9,-3,10]){
   deck(wood,s*39,z,.32,2.4,4.4,.56,1.16)
   deck(fern,s*39,z,.71,1.82,3.75,.24,.89)
  }
  deck(shell,s*23.1,0,10.25,23.8,37.8,.43,6.8)
  for(let z of [-3.4,4.5,12.4])box(ink,s*32.15,13.18,z,1,5.66,.42)
  box(bronze,s*32.15,15.52,4.5,1.15,.38,16.4)
  box(light,s*32.76,15.38,4.5,.09,.1,15.7)
  wall(s*9,17.4,1.2,10.4,0,PI/2)
 }
 // In play this centre infill is cut around the two vertical cores,
 // independently of the deformation applied to the outer fascia.
 if(!indoor)box(shell,0,10.32,-9,18,.44,18)
 // Deep entry porches, open below the lintel on both streets.
 for(const {nz,w,piers} of newBayArcades){
  const s=-nz
  // Keep the projecting canopy and door fascia outside the upper gallery.
  const trim=indoor?2.16:0
  wall(0,s*(indoor?17.85:17),w,6.4,4.02)
  for(const [x,z,width,h,d] of piers){
   if(!indoor||d<1){box(d<1?sand:umber,x,h/2,s*z,width,h,d);continue}
   // The deep pier ends in the first slab. Only the exterior part
   // continues to the canopy, beyond the finished second-storey wall.
   box(umber,x,1.74,s*z,width,3.48,d)
   const outer=z+d/2,inner=17.85
   box(umber,x,(3.48+h)/2,s*(outer+inner)/2,width,h-3.48,outer-inner)
  }
  if(indoor){
   box(shell,0,3.47,s*17.92,w+.4,.21,2.82)
   box(umber,0,3.68,s*18.63,w+.4,.46,1.56)
  }
  deck(umber,0,s*(18.66+trim/2),4.06,w+2.6,5.8-trim,.52,2.65)
  deck(shell,0,s*(18.66+trim/2),4.36,w+3,6.1-trim,.38,2.75)
  box(warm,0,3.77,s*21.43,w,.1,.11)
 }
 box(ink,0,5.3,indoor?18.35:17.42,14.9,1.93,.45)
 sign('新 湾 城    NEW BAY CITY',0,5.3,indoor?18.61:17.68,14.1,1.68)
 layer('斜墙与双翼绿化屋面',35)
 wall(0,15.36,18,5.36,10.35)
 // The line passes through two unobstructed end portals at Z=4.5.
 wall(0,-16,55,5.35,10.35)
 function corner(s,x,z,r,front,y,h){
  for(let i=0;i<12;i++){
   let a=i*PI/24,b=a+PI/24
   let p=[s*(x+r*cos(a)),y,z+front*r*sin(a)],q=[s*(x+r*cos(b)),y,z+front*r*sin(b)]
   box(porcelain,(p[0]+q[0])/2,y+h/2,(p[2]+q[2])/2,r*PI/24+.01,h,.14,-Math.atan2(q[2]-p[2],q[0]-p[0]))

  }
 }
 for(let s of [-1,1]){
  corner(s,27.5,-11.5,4.5,-1,10.35,5.35)
  corner(s,31,12.34,1,1,10.35,5.35)
  wall(s*32,-7.45,8.1,5.35,10.35,PI/2)

  wall(s*20,13.34,22,5.05,10.65,0)
  wall(s*9,15.09,3.5,5.05,10.65,PI/2)
 }
 // One continuous deck winds around the glass saddle. Reuse this perimeter
 // for the fascia, guard rail and planted pockets.
 const rim=new T.CatmullRomCurve3([
  [-36,-1],[-33,-11],[-25,-16.2],[-12,-14.6],[1,-17.2],[14,-21],
  [26,-18.4],[32,-11],[36.5,1.5],[34,9],[26,13.3],[14,12.7],
  [4,15.9],[-10,19.8],[-23,18.1],[-31,12.5]
 ].map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal')
 rim.arcLengthDivisions=900
 function edge(t,d,y){
  const a=rim.getPointAt(t),b=rim.getTangentAt(t)
  return [a.x-d*b.z,y,a.z+d*b.x]
 }
 const garden=polygon(Array.from({length:220},(_,i)=>{
  const [x,,z]=edge(i/220,0,0);return [x,z]
 }))
 // Clearance through the rotated finish slab for both lifts and the stairs.
 function opening(x,z,w,d){
  const hole=new T.Path(),c=cos(.122),s=sin(.122)
  let first=true
  for(let [i,j] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
   const a=x+i*w/2,b=z+j*d/2
   hole[first?"moveTo":"lineTo"](a*c-b*s,-a*s-b*c);first=false
  }
  hole.closePath();garden.holes.push(hole)
 }
 opening(directX,directZ,2.58,2.58)
 opening(.5,4.5,2.4,2.3)
 opening(9.4,4.5,10.2,2.54)
 if(indoor)coreCuts(garden,.122)
 plate(shell,garden,15.64,.58)
 // Keep the outer setback on a consistent bearing while curling the two
 // inner eaves around the skylight. The entire assembly shares one mapping.
 roof({T,mesh,paneAt,shell,porcelain,umber,fern,clear})
 layer('曲线花园与户外露台',35)
 function planter(x,y,z,w,d){
  box(sand,x,y+.21,z,w,.42,d)
  box(fern,x,y+.49,z,w-.14,.26,d-.14)
  let n=Math.floor(Math.max(w,d)/1.1)
  for(let j=0;j<n;j++){
   let t=(j+.5)/n-.5
   mesh(new T.SphereGeometry(.57,8,5).scale(1,.68,1),j%3?'7ba368':'a5bb63',x+(w>d?t*w:0),y+.7,z+(d>w?t*d:0))
  }
 }
 for(let s of [-1,1]){
  planter(s*18.85,10.47,17.69,18.6,1.24)
  for(let j=0;j<4;j++)tree(s*(11+5.3*j),10.91,17.6,.63)
  box(sand,s*18.8,11.04,18.72,18.8,1.16,.1)
 }
 for(let j=0;j<168;j++){
  const t=j/168,n=(j+1)/168
  beam(ink,edge(t,.19,17.3),edge(n,.19,17.3),.054)
  if(j%2===0)beam(ink,edge(t,.19,16.2),edge(t,.19,17.3),.043)
 }
 for(let [a,b] of [[.002,.112],[.235,.353],[.43,.567],[.605,.66],[.755,.88],[.916,.998]]){
  const n=Math.ceil((b-a)*140)
  for(let j=0;j<n;j++){
   const t=a+(b-a)*j/n,p=edge(t,1,16.44),q=edge(a+(b-a)*(j+1)/n,1,16.44)
   const x=(p[0]+q[0])/2,z=(p[2]+q[2])/2
   box(sand,x,16.44,z,Math.hypot(q[0]-p[0],q[2]-p[2])+.03,.46,1.16,-Math.atan2(q[2]-p[2],q[0]-p[0]))
   cyl(j%3?'729e68':fern,x,16.82,z,.61,.38,.48)
   if(j%6===2)tree(x,16.96,z,.64)
  }
 }
 }
 function galleries(){
 const shops=[['鲜花','咖啡','书报','烘焙','便利','药房'],['直播间','影音','数码','设计店','快闪','展廊'],['甜品','茶室','西餐','面馆','小厨','果汁']]
 for(let l=0;l<3;l++){
  layer(['01 到达花园','02 创意环廊','03 空中食集'][l],l*9)
  let y=l*3.6
  const slab=polygon(indoor?newBayShell.points:[[-34,-10+l],[-28,-18],[-10,-18],[0,-15.4-l*.6],[14,-18],[26+l,-18],[34,-11],[34,8+l],[29,17],[17,18.5],[8,16.85],[-9,16.85],[-18-l,18.5],[-28,17],[-34,11-l]])
  passageCut(slab)
  const galleryVoids=[]
  if(l){
   const hole=new T.Path()
   hole.absellipse(0,0,newBayAtrium.rx,newBayAtrium.rz,0,tau,true)
   slab.holes.push(hole);galleryVoids.push(hole)
   for(let s of [-1,1]){
    const {offset,half,toe,top}=newBayGallery,x=offset*s,stair=new T.Path()
    stair.moveTo(x-half,toe-221);stair.lineTo(x+half,toe-221)
    stair.lineTo(x+half,top-221);stair.lineTo(x-half,top-221);stair.closePath()
    slab.holes.push(stair);galleryVoids.push(stair)
   }
  }
  if(indoor){
   const {x,z,w,d}=newBayEntry()
   const a=newBayTree.x-x,b=z-221,cut=new T.Path()
   cut.moveTo(a-w/2,b-d/2);cut.lineTo(a+w/2,b-d/2)
   cut.lineTo(a+w/2,b+d/2);cut.lineTo(a-w/2,b+d/2);cut.closePath()
   slab.holes.push(cut)
  }else{
   const cut=new T.Path()
  cut.moveTo(-1.45,-13);cut.lineTo(15.4,-13);cut.lineTo(15.4,-16.13);cut.lineTo(-1.45,-16.13);cut.closePath()
  slab.holes.push(cut)
  }
  if(indoor)coreCuts(slab)
  const floor=new T.ExtrudeGeometry(slab,{depth:.3,bevelEnabled:false,curveSegments:64})
  if(l===2&&indoor){
   const lid=polygon(newBayShell.points)
   lid.holes=slab.holes.filter(path=>!galleryVoids.includes(path))
   const cap=new T.ExtrudeGeometry(lid,{depth:.125,bevelEnabled:false})
   cap.userData.interlock=true
   mesh(cap.rotateX(-PI/2),shell,0,9.917,0)
  }
  floor.userData.interlock=indoor
  floor.setIndex(Array.from({length:floor.attributes.position.count},(_,i)=>i))
  mesh(floor.rotateX(-PI/2),shell,0,y-.3+(l?0:.038),0)
  if(indoor&&l){
   const {x,z,w,d}=newBayEntry()
   // Line only the actual station stairwell. Keep the concourse open beside it.
   const u=newBayTree.x-x,v=221-z,h=l===1?3.6:2.84
   for(const side of [-1,1]){
    box(shell,u+side*w/2,y+h/2,v,.14,h,d+.14)
    box(shell,u,y+h/2,v+side*d/2,w,h,.14)
   }
  }
  if(!l)sign('站内换乘',5,y+3,14.6,6.8,1.6)
  else if(!indoor)box(clear,6.95,y+1.68,14.6,16.9,3.35,3.3)
  ring(aqua,y+.045,.025,9.7,5.6,.24,.24)
  if(l){
   const {rx,rz,top}=newBayAtrium
   ring(clear,y+.05,top-.12,rx,rz,.09,.09)
   ring(ink,y+top-.097,.061,rx-.02,rz-.02,.14,.14)
   ring(wood,y+top-.036,.036,rx-.02,rz-.02,.14,.14)
   ring(ink,y,.115,rx-.02,rz-.02,.14,.14)
   for(let i=0;i<36;i++){
    const a=tau*i/36
    cyl(ink,(rx+.05)*cos(a),y+top/2,(rz+.05)*sin(a),.038,top-.06)
   }
  }else{
   const {seat,seatTop,soil,soilTop}=newBayTree
   cyl(aqua,0,.14,0,4.6,.28)
   cyl(wood,0,seatTop-.09,0,seat,.18)
   cyl(fern,0,soilTop-.3,0,soil,.6)
   tree(0,.6,0,2.25)
  }
  for(let j=0;j<28;j++){
   let a=j*tau/28
   if(Math.abs(cos(a))>.18)cyl(ink,31*cos(a),y+1.8,16.8*sin(a),.17,3.6)
  }
  // Two arcs of three tenancies, each with a back wall, side walls, open entrance and counter.
  for(let s of [-1,1])for(let j=0;j<3;j++){
   let x=s*[19,25,19][j],z=[-8,0,8][j],k=j+(s>0?3:0)
   if(shop){shop(l,k);continue}
   let color=[copper,aqua,'9972a1','bc8b40','4f8b65','407398'][k]
   box(color,x,y+.006,z,9,.012,6.6)
   box(ink,x+4.45*s,y+1.46,z,.18,2.9,6.6)
   for(let t of [-1,1]){
    box(pale,x,y+1.4,z+t*3.23,9,2.8,.14)
    box(wood,x-4.45*s,y+1.4,z+t*2.28,.22,2.8,1.76)
   }
   box(color,x-4.45*s,y+2.96,z,.35,.4,6.6)
   box(wood,x+2.6*s,y+.65,z,1.3,1.15,5)
   box(white,x+2.6*s,y+1.26,z,1.4,.1,5.1)
   if(l===2)table(x-.75*s,y+.12,z)
   else if(l===1&&k===0){
    box(ink,x,y+1.5,z-2,4,2.4,.2);chair(x,y+.12,z,copper)
    cyl(metal,x,y+.82,z+2,.07,1.6);box(ink,x,y+1.7,z+2,.55,.44,.64)
   }else for(let t of [-1,1]){
    box(wood,x-s,y+.62,z+t*1.48,3.3,1,.9)
    for(let a=-1;a<=1;a++)box(a?white:lime,x-s+a,y+1.33,z+t*1.48,.6,.41,.6)
   }
   sign(shops[l][k],x,y+3.24,z,5.4,1.94)
  }
  // Paired stairs flank the atrium. Each run lands on the next gallery.
  for(let s of [-1,1]){
   const {offset,rail,half,toe,top,steps}=newBayGallery
   const x=offset*s,a=221-toe,b=221-top,run=top-toe
   const base=y+(l?0:.038),rise=y+3.6-base
   sign(l===2?'下楼':'步梯',x,y+3.8,0,3.6,1.4)
   for(const t of [-1,1]){
    // Balustrades along the opening and the inclined handrail are separate.
    const u=x+t*half
    if(l){
     box(ink,u,y+.06,0,.1,.12,run)
     box(clear,u,y+.545,0,.042,.92,run)
     box(wood,u,y+1.052,0,.11,.078,run+.08)
     for(let i=0;i<=5;i++)box(ink,u,y+.55,a-run*i/5,.063,1.04,.063)
    }
    if(l===2)continue
    const v=x+t*rail
    beam(ink,[v,base+.84,a],[v,base+rise+.84,b],.041)
    beam(wood,[v,base+.89,a],[v,base+rise+.89,b],.037)
    beam(ink,[v,base-.045,a],[v,base+rise-.045,b],.09)
    for(let i=0;i<=5;i++){
     const f=i/5
     beam(ink,[v,base+rise*f-.05,a-run*f],[v,base+rise*f+.84,a-run*f],.032)
    }
   }
   if(l===2){
    box(ink,x,y+.06,a,half*2,.12,.1)
    box(clear,x,y+.545,a,half*2,.92,.045)
    box(wood,x,y+1.052,a,half*2,.078,.11)
    continue
   }
   for(let i=0;i<steps;i++){
    const h=rise/steps,d=run/steps
    box(wood,x,base+(i+.5)*h-.006,a-(i+.5)*d,2.4,h+.012,d+.002)
   }
  }

  if(l===1)for(let x of [-6,0,6]){cyl(aqua,x,y+.4,11,.94,.8);mesh(new T.OctahedronGeometry(1.06),copper,x,y+1.86,11)}

  if(l===2)for(let x of [-9,-4.5,0,4.5,9])table(x,y,10.3)
  sign(['北门 · 大屏广场','艺术展台','共享餐桌'][l],-6,y+2.9,14,7,1.5)
  sign('客梯',-4.5,y+3.72,-8.4,4,1.45)
 }
 }
 function annex(){
 // An independent public gallery on the south side of the elevated tracks.
 for(let i=0;i<2;i++){
  layer(i?'5F · 高架站厅外廊':'4F · 观车咖啡',i?27:19)
  let y=i?16.25:11.355
  if(indoor){
   const outline=newBayOffice[i],local=outline.map(([x,z])=>[newBayTree.x-x,221-z])
   const slab=polygon(local)
   coreCuts(slab)
   plate(shell,slab,y-.3,.3)
   // A continuous lining meets the soffit even where the roof terrace
   // retreats inside the lower facade. Jambs and skirting share its edges.
   const h=i?3.05:4.13
   const ceiling=polygon(local)
   if(!i)coreCuts(ceiling)
   plate(shell,ceiling,y+h,.12)
   for(let n=1;n<local.length;n++){
    const [a,b]=local[n-1],[c,d]=local[n],w=Math.hypot(c-a,d-b)+.13
    const yaw=Math.atan2(b-d,c-a),cx=(a+c)/2,cz=(b+d)/2
    box(shell,cx,y+h*.5,cz,w,h+.02,.16,yaw)
    for(const [color,dy,thick] of [[ink,.09,.18],[wood,h-.22,.29],[pale,h-.39,.045]]){
     box(color,cx,y+dy,cz,w,thick,.205,yaw)
    }
    const count=Math.max(1,Math.ceil(w/3))
    for(let j=1;j<count;j++)box(pale,a+(c-a)*j/count,y+h*.5,b+(d-b)*j/count,.033,h-.49,.19,yaw)
   }
  }else plate(shell,polygon([[-22.5,-3.15],[22.5,-3.15],[22.5,-10.7],[18,-13.95],[-1,-13+i],[-17,-14.2],[-22.5,-11.5]]),y-.3,.3)
  for(let s of [-1,1]){
   const door=i?(indoor?1.8:3):0,w=(indoor?22.54:23.5)-door
   if(indoor)box(shell,s*(door+w/2),y+(i?1.525:2.065),-3.23,w,i?3.05:4.13,.14)
   else box(clear,s*(door+w/2),y+1.66,-3.23,w,3.32,.11)
   if(indoor){
    box(ink,s*(door+w/2),y+.125,-3.23,w,.25,.16)

   }
  }
  if(!indoor)for(let x=-22;x<=22;x+=4)if(!i||Math.abs(x)>4)box(ink,x,y+1.7,-3.26,.14,3.4,.15)
  for(let x of [-19,-13,8,14,20])table(x,y,indoor?-5.2:-8)
  if(i&&!indoor){
   box(shell,0,y-.15,-3.07,6,.3,.7)
   for(let x of [-2,0,2])box(aqua,x,y+.53,-4.2,.33,1.06,1.68)
  }
  if(!indoor)sign('商业客梯',-4.2,y+3,-8.4,7,1.8)
  if(!indoor)sign(i?'5F  商业侧入口':'4F  观车咖啡',10,y+3,-11,11,2)
 }
 for(let i=0;i<2;i++){
  layer(i?'B2 · 食集与超市':'B1 · 地下商业街',i?-10:-5)
  let y=i?-7.2:-3.6
  const basement=polygon([[-26,6],[-22,9],[0,9],[19+i*2,9],[26,4],[26,-9],[18,-13-i],[-4,-11.5],[-21,-13],[-26,-7]])
  if(!indoor){passageCut(basement);plate(pale,basement,y-.32,.32)}
  for(let s of [-1,1]){
   for(let j=0;j<4;j++){
    let x=s*(5+j*5.8)
    if(indoor&&s<0&&j===1)continue // transfer lift shaft
    if(indoor&&i&&s<0&&j===2)continue // open stair and top landing
    if(indoor&&j===3)x=s<0?-21.64:22.3
    if(s<0&&j===1){
     box(wood,x,y+.52,7.15,4.5,1.04,1.5)
     sign(i?'茶饮':'洗护',x,y+3,7.2,4.5,1.6)
     continue
    }
    box(ink,x,y+1.36,7,5.6,2.72,.22)
    const label=(i?['面档','茶饮','饭团','生鲜','熟食','杂货','果蔬','冷柜']:['花店','洗护','鞋包','文创','快印','眼镜','药妆','面包'])[j+(s>0?4:0)]
    if(counter)counter(x,y,label,i,j)
    else{
     box(j%2?wood:aqua,x,y+.52,3.4,4.5,1.04,1)
     box(shell,x,y+2.7,5.1,5.55,.18,4)
     sign(label,x,y+3.1,5,4.5,1.6)
    }
    if(i&&s<0)table(x,y,indoor?-2:-3)
    else for(let z of [-4,-1]){
     if(stockShelf)stockShelf(x,y,z,!!i)
     else box(wood,x,y+.63,z,3.5,1.26,1.12)
    }
   }
  }
  if(!indoor)sign('商业客梯',-4.2,y+3,-8.4,7,1.8)
 }
 }
 return {galleries,annex,cos,sin,PI,tau,shell,ink,aqua,copper,lime,wood,fern,pale,band,ring,beam,tree,chair,table,polygon,passageCut,plate,deck,landscape,envelope}
}
if(typeof module!=='undefined'&&module.exports)module.exports={geometry:newBayGeometry,parts:newBayParts}
