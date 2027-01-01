// The two shoulders pull back independently at the outdoor cinema and the eastern promenade.
function museumShell(api,design){
 const {T,P,cos,sin,PI,TAU,mesh,box,layer,sign,rod,tube,beam,grid,slab,ellipse,disk,between}=api
 const {ring,heights:floors,lobby,upper,stairCuts,liftCut,voidRing}=design
 const count=ring.length,scaled=(a,b)=>ring.map(([x,z])=>[a*x,b*z])
 const eye=ellipse(-2.3,.38,8.54,4.56,100,-.08)
 const cycle=points=>[...points,points[0]]
 const at=(poly,h)=>cycle(poly).map(([x,z],i)=>[x,typeof h==='function'?h(x,z,i):h,z])
 function band(c,poly,lo,hi){grid(c,[at(poly,lo),at(poly,hi)],true)}
 function overlook(y){
  const row=(h,k=1)=>voidRing.map(([x,z])=>[.6+(x-.6)*k,y+h,-.74+(z+.74)*k])
  const top=row(1.07)
  grid(P.clear,[row(.044),row(1.034)])
  grid(P.oak,[row(-.32,.998),row(.046,.998)])
  grid(P.warm,[row(-.244,.996),row(-.202,.996)])
  for(let i=0;i<top.length-1;i++){
   rod(P.bronze,top[i],top[i+1],.034)
   if(i%4===1||i===0)rod(P.bronze,row(0)[i],top[i],.022)
  }
  for(const [x,z] of [[-8.4,-3.5],[9.6,-3.5]]){
   rod(P.bronze,[x,y,z],[x,y+1.07,z],.022)
  }
 }
 // Solid floor sections have real openings for both switchback stairs, the lift and the overlook.
 floors.forEach((y,i)=>{
  layer('floor'+(i+1))
  const p=i?upper:lobby,foot=i?scaled(.957,.893):p
  const cuts=i?[...stairCuts,liftCut]:[]
  if(i===2){
   const start=foot.findIndex(([x,z])=>x>=-8.4&&z<0),end=foot.findIndex(([x,z])=>x>=9.6&&z<0)
   foot.splice(start,end-start,...voidRing)
   overlook(y)
  }
  slab([P.sand,'#9c765c','#d9c8ab','#d5cbb1'][i],foot,y,i?.29:.13,cuts)
  band(i?P.wood:P.bronze,foot.map(([x,z])=>[x*1.0005,z*1.0005]),y-.119,y+.018)
  layer('wall'+(i+1))
  const y1=floors[i+1]??16.47
  // Omit the glass between the paired sliding doors. Their centre ties back to the former north door.
  for(let j=0;j<p.length;j++){
   const a=p[j],b=p[(j+1)%p.length],mid=between(a,b,.5)
   if(i===0&&design.gap(...mid))continue
   grid(i===1||i===2?P.glass:P.roofGlass,[[[a[0],y,a[1]],[b[0],y,b[1]]],[[a[0],y1,a[1]],[b[0],y1,b[1]]]],true)
   const window=(i===1||i===2)&&a[1]<0&&Math.abs(a[0]-1.2)<10.3
   if(j%(window?7:4)===0){
    const k=Math.atan2(a[1]-b[1],b[0]-a[0])
    box(P.iron,a[0],(y1+y)/2,a[1],window?.038:.063,y1-y,window?.068:.137,k)
    if(!window)box(P.copper,a[0]*1.002,(y1+y)/2,a[1]*1.011,.03,y1-y,.047,k)
   }
  }
  if(i===1||i===3)band(P.iron,p,y+.03,y+.087)
 })
 layer('doors')
 for(const gate of design.gates){
  const {nz:s,width:w}=gate,x=gate.cx-design.cx,z=gate.cz-design.cz
  for(const j of [-1,1]){
   box(P.bronze,x+j*w/2,2.21,z,.133,4.21,.155)
   box(P.clear,x+j*(w/2-.48),1.66,z,.96,3.06,.078)
   box(P.deep,x+j*(w/2-.96),1.66,z,.079,3.06,.1)
   box(P.copper,x+j*(w/2-.87),1.38,z+s*.093,.035,.69,.038)
  }
  box(P.deep,x,3.5,z,w,.68,.18)
  box(P.clear,x,4.16,z,w,.637,.08)
  box(P.light,x,3.125,z,w,.036,.176)
  sign(s<0?'主  入  口      /      ENTRANCE':'海 滨 步 道      /      SEAFRONT',x,3.5,z+s*.103,w*.86,.37,s<0?PI:0)
 }
 // Warm timber under the floating gallery. Slender bronze fins thicken at the end elevations.
 if(!api.playable){
 layer('gallery')
 // Only the inner face is needed in the cutaway perspective, beyond the rear overlook.
 for(let i=0;i<upper.length;i++){
  const [x,z]=upper[i],[u,v]=upper[(i+1)%upper.length]
  if(z<0)continue
  grid(P.deep,[[[x,4.65,z],[u,4.65,v]],[[x,12.76,z],[u,12.76,v]]])
  if(i%2===0)rod(P.iron,[x*.993,4.65,z*.984],[x*.993,12.76,z*.984],.039)
 }
 for(const z of [-4.25,-2.86,-1.47,1.89,3.28]){
  box(P.wood,0,12.711,z,17.84,.089,.101)
  box(P.light,0,12.648,z,17.82,.04,.056)
 }
 }
 layer('skin')
 const exp=(x,m,s)=>Math.exp(-(((x-m)/s)**2))
 const levels=ring.map(([x,z])=>{
  const t=Math.min(1,Math.max(0,(z+2.8)/5.6)),f=t*t*(3-2*t)
  const lerp=(u,v)=>u*(1-f)+v*f
  const low=lerp(3.82-.44*sin((x+15)*.18)-3.32*exp(x,19,4.3)-2.24*exp(x,-21,4.1),3.37+1.03*sin(x*.145)-1.34*exp(x,-16,4))
  const sill=lerp(4.84+4.77*exp(x,-17.8,10.65)+2.9*exp(x,21,6.5),5.3+2.48*exp(x,15,8)+1.68*exp(x,-14,8))
  const lintel=lerp(8.28+4.33*exp(x,2.66,12.3)+1.87*exp(x,-19.7,7.4)-.46*exp(x,21,4),8.94+2.04*cos(.16*x+.16))
  const upperEdge=lerp(13+3.43*exp(x,-17,9.4)+.62*sin(.2*x),13.44+.63*cos(x*.17))
  const roof=17.36+.84*cos((x+7)*.133)+.35*sin(z*.29+.14*x)
  const brow=lerp(14.72+1.65*exp(x,-12,10.5)+.43*sin(.2*x),15.66+.31*cos(x*.18))
  return [Math.max(.27,low),sill,Math.max(sill+.32,lintel),upperEdge,Math.max(upperEdge+.2,brow),Math.max(roof,brow+.65,upperEdge+1.02)]
 })
 const contour=(f,a=1,b=1)=>cycle(ring.map(([x,z],i)=>[x*a,f(levels[i],i),z*b]))
 function shellBand(index,ax,az,n){
  const atHeight=(t,inset=0,shift=0)=>contour(v=>v[index]+(v[index+1]-v[index])*t+shift,ax-inset,az-inset*2.2)
  const inner=t=>contour(v=>v[index]+(v[index+1]-v[index])*t,.944,.871)
  const innerLo=inner(0),innerHi=inner(1)
  grid(P.oak,[innerLo,atHeight(0,.016)])
  grid(P.warm,[atHeight(0,.016),atHeight(0,.007)])
  grid('#f5ce8d',[atHeight(0,.007),atHeight(0,0,.06)],true)
  grid(P.edge,[atHeight(0,0,.06),atHeight(0,0,.081)],true)
  grid(P.sand,[innerHi,atHeight(1,.004)],true)
  grid(P.edge,[atHeight(1,0,-.06),atHeight(1,.004)],true)
  grid('#a97b4d',[innerLo,innerHi])
  for(let j=0;j<n;j++){
   const t0=j/n,t1=(j+1)/n
   const a=atHeight(t0,0,j?.011:.081),b=atHeight(t1,0,j===n-1?-.06:-.011)
   grid([P.stone,'#ede0c9','#f4e8d3','#efe3cf'][j%4],[a,b],true)
   if(j<n-1)grid(P.rim,[b,atHeight(t1,.0015),atHeight(t1,0,.011)],true)
   // Shallow staggered limestone joints.
   for(let k=3+(j%2)*5;k<count;k+=11){
    if(index===0&&a[k][0]>-16.8&&a[k][0]<-5&&a[k][2]<0)continue
    rod('#ceba9d',a[k],b[k],.009,.009,4)
   }
  }
 }
 shellBand(0,.993,.99,6)
 shellBand(2,1,1,6)
 shellBand(4,.996,.996,3)
 // Glazed inner line and close-set sun blades, opening out over the fossil window.
 for(let j=0;j<ring.length;j++){
  const [x,z]=ring[j],next=ring[(j+1)%ring.length],ang=Math.atan2(z-next[1],next[0]-x)
  const [lo,sill,lintel,e,brow]=levels[j]
  if((Math.abs(x)>13.5||z>1&&Math.abs(x)>8)&&lo>.65){
   box(P.wood,lobby[j][0]*1.006,(lo+.03)/2,lobby[j][1]*1.019,.066,lo-.15,.27,ang+.18)
  }
  if((Math.abs(x-1)>11||z>.2&&Math.abs(x)>8)&&lintel>sill+.12)
   box(P.bronze,x*.956,(sill+lintel)/2,z*.909,.068,lintel-sill+.09,.396,ang+.26)
  if((Math.abs(x-1)>11||z>.2&&Math.abs(x)>8)&&lintel>sill+.12)
   for(const y of [sill,lintel])box(P.wood,x*.956,y,z*.909,.085,.048,.404,ang+.26)
  if(brow>e+.18&&(Math.abs(x)>11||j%3===0))box(P.bronze,x*.954,(e+brow)/2,z*.906,.064,brow-e+.24,.267,ang-.29)
 }
 // Flat lettering on the near-straight western return. The shell relief is modelled, not a decal.
 const sx=-11.68,sz=-7.22
 sign('潮 湾 自 然 博 物 馆',sx,5.48,sz,8.68,1.15,PI,null,P.deep)
 sign('T I D E   B A Y     /     N A T U R A L   H I S T O R Y   M U S E U M',sx,4.78,sz,8.17,.328,PI,null,P.deep)
 api.ammonite(P.deep,-6.08,5.18,-7.16,.79)
 // One roof light. A slight twist in the ribs follows the plan of a chambered shell.
 layer('roof')
 const top=contour(v=>v[5],.992,.987)
 const rim=contour(()=>16.55,.944,.87)
 grid(P.sand,[rim,top])
 slab('#d5c4a6',upper,16.56,.186,[eye])
 slab(P.sand,scaled(.925,.835),16.74,.18,[scaled(.835,.637)])
 const oculus=at(eye,16.61),centre=[-2.3,.38],vent=ellipse(-3.65,.44,1.91,1.09,100,-.08)
 const arch=(t,i)=>{
  const a=TAU*(i/100+.093*t),x=8.54*cos(a),z=4.56*sin(a)
  return between([centre[0]+x*cos(.08)-z*sin(.08),16.61,centre[1]+x*sin(.08)+z*cos(.08)],
    [vent[i%100][0],16.61,vent[i%100][1]],t).map((v,k)=>k===1?v+2.39*sin(t*PI/2):v)
 }
 const web=Array.from({length:17},(_,j)=>Array.from({length:101},(_,i)=>arch(j/16,i)))
 grid(P.roofGlass,web,true)
 for(let i=0;i<100;i+=2)tube(P.edge,web.map(row=>row[i]),i%10===0?.082:.047,18)
 for(let i=0;i<100;i++){
  rod(P.bronze,oculus[i],oculus[i+1],.116)
  rod(P.bronze,web[16][i],web[16][i+1],.112)
  for(const j of [4,9])rod(P.iron,web[j][i],web[j][i+1],.027)
 }
 slab(P.clear,vent,19,.06)
 // An accessible-looking planted roof edge is kept separate from the gallery floor.
 for(let j=0;j<ring.length;j+=2){
  const [x,z]=ring[j],size=.42+api.rand()*.38
  if(Math.abs(x)<10&&z<0)continue
  api.gem([P.leaf,P.pine,P.green,P.lime][j/2%4],x*.886,16.82,z*.736,size,.1+size*.28,size*.67,j)
 }
 for(const s of [-1,1]){
  for(let k=0;k<4;k++){
   const x=s*(13.4+k*1.74)
   box(P.bronze,x,16.59,-.87,1.52,.13,3.34)
   box(P.iron,x,16.665,-.87,1.4,.045,3.2)
   for(let l=-4;l<=4;l++)box(P.sand,x,16.706,-.87+l*.345,1.4,.04,.077)
  }
 }
 return {ring,floors,lobby,upper,voidRing,stairCuts,liftCut,eye,levels}
}
if(typeof module!=='undefined')module.exports=museumShell;
