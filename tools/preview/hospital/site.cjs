// Read the live plan. The plate is horizontal, but road gradients, the quay and the exit ramp follow the city.
const fs=require('node:fs'),path=require('node:path')
module.exports=(k,city)=>{
 const {C,T,pi,layer,box,cyl,orb,mesh,line,segment,solid,sign,slab,ring,person,car,tree,planter,bench,bed}=k
 const {porcelain:white,deep,ink,teal,pearl,steel}=C
 const origin=[718,556],[X,Z]=origin,bounds=[657,500,841,617],[W,N,E,S]=bounds
 const inside=(x,z)=>x>=W&&x<=E&&z>=N&&z<=S
 const local=([x,z])=>[x-X,z-Z]
 const name=id=>city.districts.find(d=>d.id===id)?.name
 const row=b=>({id:b.id,name:b.name,kind:b.kind,use:b.use,district:name(b.district),x:b.x0,z:b.y0,w:b.w,d:b.d,
  height:b.height,dir:b.dir,entrance:[b.entrance.x+.5,b.entrance.y+.5],floors:b.floors.map(f=>f.publicKit||f.tenant)})
 const blocks=city.allBuildings.filter(b=>!b.hospitalWest&&inside(b.x0+b.w/2,b.y0+b.d/2)).map(row)
 const care=city.allBuildings.filter(b=>b.kind==='hospital'||['hospital','emergency','health','clinic'].includes(b.use)).map(row)
 // 院区用迁建前的西侧地契。新馆已在路北，仍需作为周边建筑显示。
 const hospital=city.getBuilding('bld-civic-park-125')
 const west=hospital.expansion
 // 旧址对照沿用改建前的五层门牌信息，不把已落地的十层新楼当作旧楼。
 if(hospital.hospital){
  const prior={height:5*city.FLOOR_H,floors:['挂号大厅','门诊部','检验科','住院部','护理站']}
  for(const list of [blocks,care])Object.assign(list.find(p=>p.id===hospital.id),prior)
 }
 const plots=[blocks.find(b=>b.id==='bld-civic-park-124'),blocks.find(b=>b.id===hospital.id)]
 if(west){
  const [x,z,w,d,ex,ez,dir]=require('../../../src/content/data/lots.js')[west.source]
  plots[0]={...plots[0],x,z,w,d,dir,entrance:[ex+.5,ez+.5],height:2*city.FLOOR_H,floors:plots[0].floors.slice(0,2)}
 }
 const spaces=city.fillers.filter(f=>inside(f.x0,f.y0)).map(f=>({x:f.x0,z:f.y0,w:f.x1-f.x0+1,d:f.y1-f.y0+1,kind:f.kind}))
 const bus=fs.readFileSync(path.resolve(__dirname,'../../../docs/transport/bus-stops.csv'),'utf8').trim().split(/\r?\n/).slice(1)
  .map(s=>s.split(',')).filter(a=>inside(+a[19],+a[20])&&a[0]==='12 路')
  .map(a=>({line:a[0],name:a[4],id:a[5],street:a[7],x:+a[19],z:+a[20],drive:[+a[17],+a[18]]}))
 const shore=city.landforms[0].points.filter(([x,z])=>x>W-12&&x<E+12&&z>560&&z<630).sort((a,b)=>a[0]-b[0])
 function at(x){
  const i=shore.findIndex(p=>p[0]>x),a=shore[i-1],b=shore[i]
  return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
 }
 const coast=[[W,at(W)],...shore.filter(([x])=>x>W&&x<E),[E,at(E)]]
 layer('water')
 box('#80b2b7',0,-.53,134,432,.447,256)
 layer('ground')
 box('#80b2b7',(W+E)/2-X,-.897,(S+N)/2-Z,E-W,1.293,S-N)
 solid('#e4e3d6',[[W,N],[E,N],...coast.slice().reverse()].map(local),-.55,1.1)
 for(let i=1;i<coast.length;i++){
  const a=local(coast[i-1]),b=local(coast[i])
  segment('#c7bfae',[a[0],a[1]-.99],[b[0],b[1]-.99],.029,.061,2.3)
  segment('#fbf9eb',a,b,.111,.223,.262)
  segment(steel,a,b,.921,.062,.042)
  segment(steel,a,b,.451,.054,.035)
  box(steel,a[0],.496,a[1],.062,.921,.059)
 }
 for(let i=0;i<2;i++){
  const p=coast.map(([x,z])=>[x-X,z-Z+1.12+i*.321])
  for(let j=1;j<p.length;j++)if(p[j][1]<S-Z-.4)segment(i?'#dbece0':'#c0dad2',p[j-1],p[j],-.241,.024,.113)
 }
 for(let j=0;j<92;j++){
  const x=W+3+((j*91.57+j*j*.731)%(E-W-6)),z=at(x)+1.84+((j*7.71)%19)
  if(z<S)box('#d1e8dd',x-X,-.236,z-Z,.63+(j%7)*.309,.019,.055,-.08)
 }
 // Context for the shore path, cinema, ball courts and the two preserved entrances.
 const ball=(x,z,w,d)=>{
  box('#72b1a9',x,.051,z,w,.067,d)
  const stripe=(x,z,w,d)=>box(white,x,.092,z,w,.012,d)
  stripe(x,z,w-.84,.074);ring(white,x,.093,z,1.396,.062,.016,44)
  for(let s of [-1,1]){
   stripe(x+s*(w/2-.42),z,.081,d-.81)
   stripe(x,z+s*(d/2-.42),w-.81,.076)
   const u=z+s*(d/2-1.411)
   stripe(x,u-s*1.589,3.8,.069)
   for(const a of [-1,1])stripe(x+a*1.887,u-s*.309,.071,2.566)
   box(steel,x,.984,u+s*.995,.114,1.94,.114)
   box(pearl,x,2.585,u+s*.843,1.753,1.226,.103)
   ring(C.red,x,2.318,u+s*.469,.249,.049,.052,19)
  }
 }
 for(const f of spaces){
  const w=f.w,d=f.d,x=f.x+w/2-X,z=f.z+d/2-Z
  if(f.kind==='basketball')ball(x,z,w,d)
  if(['plaza','steps','opencinema','playground','pocketpark'].includes(f.kind)){
   box(f.kind==='pocketpark'?'#afbf91':f.kind==='playground'?'#e3c8a1':'#d2d0bc',x,.018,z,w-.133,.045,d-.157)
   if(f.kind==='opencinema'&&w>12){
    for(let i=-1;i<=1;i++)bench(x+4*i,.049,z,5,-1,'#a88b68')
   }
   if(f.kind==='steps')for(let j=0;j<5;j++)box('#ece6d5',x-1.946+j*.716,.05+j*.069,z,.713,.1+.138*j,d-1.441)
  }
  if(f.kind==='fountain'&&w>=4){
   const r=Math.min(w,d)*.413
   cyl(pearl,x,.211,z,r,.411,24);cyl(C.water,x,.429,z,r-.187,.052,24)
   for(let j=0;j<7;j++)cyl(C.clear,x+.415*Math.sin(.897*j),.917,z+.415*Math.cos(.897*j),.047,1.076,8)
  }
 }
 for(const [x,z,h] of [[689,544,3.9],[692,545,3.3],[688,552,3.6],[695,569,4.7],[689,572,3.7],[700,573,4],[705,574,3.6],[711,573,4.91],[718,573,4.23],[722,573,3.8],[730,573,3.9],[738,573,4.2],[744,574,3.4],[751,574,3.7],[745,569,3.11],[757,575,4],[761,575,3.3],[743.8,556.3,3.1],[740.9,564.1,3.4],[745.4,545.6,3.1],[690,529,3.2],[721,524,3.96],[719,527,3.4],[739,527,3.6],[743,524,4.4],[749,521,4.9]]){
  tree(x-X,.06,z-Z,h)
 }
 for(let i=0;i<11;i++){
  const x=683+7.261*i,z=at(x)-1.389
  if(i%2===0)bench(x-X,.065,z-Z,3,1,C.wood)
  if(i!==4)person(x-X+1.8,.079,z-Z-.946,i*1.7,[C.teal,C.water,C.coral,ink][i%4])
 }
 // Roads sampled on their true centrelines (including the two ramp branches).
 const roads=[]
 function road(r,deck){
  const pts=r.points,sections=[]
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z
   if(Math.max(a.x,b.x)<W||Math.min(a.x,b.x)>E||Math.max(a.z,b.z)<N||Math.min(a.z,b.z)>S)continue
   const len=Math.hypot(dx,dz),n=Math.ceil(len/(deck?1.73:2.85))
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,x=a.x+dx*t,z=a.z+dz*t
    if(!inside(x,z))continue
    const y=deck?a.y+(b.y-a.y)*t:.072,w=deck?(a.w||r.width):r.width
    sections.push([x,z,y,w])
    const normal=[dz/len,-dx/len],yaw=Math.atan2(dx,dz),grade=deck?Math.atan2(a.y-b.y,len):0
    const strip=(c,u,v,width,h,pad=.02)=>{
     const g=new T.BoxGeometry(width,h,len/n+pad).rotateX(grade)
     mesh(c,g,x-X+u*normal[0],y+v,z-Z+u*normal[1],yaw)
    }
    if(deck)strip('#b7c0b9',0,-.425,w,.785,.078)
    else strip('#f6f2e4',0,-.045,w+2*r.sidewalk,.061,.06)
    strip(deck?'#778589':'#a1abaa',0,-.025,w,.051,.051)
    if(w>4.2)strip(deck?'#f6df9d':'#faf1ce',0,.016,.056,.024)
    for(const s of [-1,1]){
     strip('#efecdb',s*(w/2-.2),.014,.061,.024)
     if(deck&&!(r.id==='hw-east'&&x<744)){
      strip(pearl,s*(w/2-.054),.156,.123,.34,.039)
      strip(steel,s*(w/2-.062),.568,.065,.072)
      if(j%2===0)box(steel,x-X+normal[0]*s*(w/2-.054),y+.409,z-Z+normal[1]*s*(w/2-.054),.065,.402,.067)
     }
    }
   }
  }
  if(sections.length)roads.push({id:r.id,name:r.name,sections})
  if(deck)for(const p of r.piers||[]){
   if(!inside(p.x,p.z))continue
   for(const foot of p.feet||[])cyl('#a0adae',foot.x-X,(p.y-.911)/2,foot.z-Z,.316,p.y-.88,10)
   box('#b1bab4',p.x-X,p.y-.966,p.z-Z,.766,.484,p.span,-p.angle)
  }
 }
 layer('streets')
 for(const r of city.roads)if(!r.elevated&&['art-port','art-north','st-m6','st-m7','loc-m5'].includes(r.id))road(r,false)
 for(const b of bus){
  const x=b.x-X,z=b.z-Z
  box(ink,x,1.296,z,.088,2.557,.088)
  box(deep,x,2.437,z,2.377,.595,.097)
  sign('12  '+b.name,x,2.45,z+.06,2.167,.43,0)
  if(b.id==='P183'){
   slab(white,x+1.915,2.841,z,3.818,.164,1.348,.301)
   for(const u of [.31,3.551])box(steel,x+u,1.408,z-.471,.062,2.793,.061)
   box(C.clear,x+1.9,1.433,z-.479,3.283,2.581,.051)
   bench(x+1.879,.091,z,3,1,C.wood)
   person(x-.801,.059,z,.454,teal);person(x+.584,.059,z+.413,-.352,C.brass)
  }
 }
 for(const [x,z,a,c] of [[714,538,pi/2,C.teal],[751,535.269,pi/2+.102,C.red],[703.77,534.5,-pi/2,white],[732,533.73,-1.463,C.teal]])car(x-X,.071,z-Z,a,false,c)
 for(const [x,z]of [[719,541.6],[734,541.1],[704,541.6],[697,542],[710.4,542.02],[745.5,542.2],[740.7,550.7],[707,571.2],[735.8,571],[724,542.4]])person(x-X,.061,z-Z,1.1*x,[C.coral,C.brass,teal,ink][Math.floor(x)%4])
 layer('deck')
 for(const r of city.highways)if(['hw-east','hw-south','mirror-exit-1','mirror-exit-3'].includes(r.id))road(r,true)
 for(const [x,y,z,a,c] of [[690,4.66,534.2,-pi/2,white],[705,4.66,538.02,pi/2,C.teal],[720.6,4.66,534.6,-pi/2,C.red],[739,4.77,537.813,pi/2+.073,white],[755,5.12,532.85,-1.47,ink],[757.76,3.91,548.276,1.202,C.brass]])car(x-X,y,z-Z,a,false,c)
 car(10.35,4.7,-18.068,pi/2,true)
 // At the merge, keep the central barrier continuous between the two ramp noses.
 for(const s of [-1,1]){
  box(pearl,16.45,4.824,-19.914+s*4.238,18,.29,.114,.034)
  box(steel,16.45,5.183,-19.914+s*4.238,18,.06,.071,.034)
 }
 layer('water')
 // A small boat off the quay gives the south elevation a sense of scale.
 for(const [u,v,a] of [[-30.7,38,.15],[44.8,47.3,-.36],[-61,53.3,-.38]]){
  const p=(x,y,z)=>[u+x*Math.cos(a)+z*Math.sin(a),y,v-x*Math.sin(a)+z*Math.cos(a)]
  mesh(white,new T.CylinderGeometry(1,.803,.896,14).scale(4,1,1.408),u,.077,v,a)
  mesh(steel,new T.CylinderGeometry(1,.916,.116,14).scale(3.97,1,1.383),u,.251,v,a)
  box(C.oak,...p(0,.53,0),5.1,.1,1.754,a)
  box(deep,...p(-.9,1.075,0),2.322,.981,1.64,a)
  box(white,...p(-.9,1.622,0),2.53,.12,1.86,a)
  cyl(steel,...p(.5,3.415,0),.044,5.662,7)
  k.surface(white,[...p(.59,5.978,0),...p(3.15,.952,0),...p(.59,.946,0)],[0,1,2])
  k.surface(C.linen,[...p(.393,5.717,0),...p(-2.03,1.851,0),...p(.393,1.851,0)],[0,1,2])
 }
 // Existing hospital and exhibition building share the same footprint anchors with the proposal.
 function existing(b,old){
  const x=b.x-X+b.w/2,z=b.z-Z+b.d/2,h=b.height,w=b.w,d=b.d
  const base=old?'#94a3a5':'#d7d8cf',frame=old?'#dddfd7':'#e7e4db'
  box(base,x,h/2,z,w-.12,h,d-.12)
  box(frame,x,h-.174,z,w,.33,d)
  for(const s of [-1,1])for(const side of [false,true]){
   const len=side?d:w,rx=side?s*(w/2-.054):0,rz=side?0:s*(d/2-.054)
   const panel=(c,u,y,l,height,depth)=>box(c,x+rx+(side?0:u),y,z+rz+(side?u:0),side?depth:l,height,side?l:depth)
   for(let y=1.66;y<h-1;y+=3.2)panel(old?'#435969':'#b7c6c5',0,y,len-.735,1.842,.046)
   const n=Math.ceil(len/(old?1.934:3.406))
   for(let j=1;j<n;j++)panel(frame,len*(j/n-.5),h/2,.158,h-.126,.19)
  }
  if(b.kind==='hospital'){
   ring(white,x,h+.072,z,7.58,.821,.052)
   box(white,x,h+.077,z,5.55,.056,1.112)
   for(const s of [-1,1])box(white,x+s*2.234,h+.075,z,1.169,.057,7.414)
  }else if(old){
   for(const s of [-1,1])for(const t of [-1,1]){slab('#aec38d',x+s*4,h+.107,z+t*4,7.41,.205,7.28,2.979);tree(x+s*4,h+.21,z+t*4,1.61,false)}
  }else box(frame,x,h+.255,z,w*.395,.568,d*.443)
 }
 for(const b of west?[...blocks,plots[0]]:blocks){
  const old=plots.includes(b)
  layer(old?'old':b.z<542?'foreground':'neighbors')
  existing(b,old)
 }
 layer('parcel')
 for(const b of plots){
  const x=b.x-X+b.w/2,z=b.z-Z+b.d/2
  for(const s of [-1,1]){
   box(C.coral,x,.215,z+s*b.d/2,b.w,.076,.146)
   box(C.coral,x+s*b.w/2,.215,z,.146,.076,b.d)
  }
 }
 layer('gurney')
 // The existing encounter uses a point 2.4 m in front of the north entrance.
 bed(9.5,.084,-15.9,true)
 return {origin,bounds,plots,care,blocks,spaces,coast,bus,roads,total:city.allBuildings.filter(b=>!b.hospitalWest).length}
}
