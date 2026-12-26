// One podium spans the streets. The green portal faces north, the upper red
// portals face east and west. None of the facade piers land between rail pairs.
function wanxinliHall({T,layer,mesh,box,cyl,beam,sign,tree,person,p,green,red,city,live=false}){
 const {ivory,porcelain,pine,jade,ink,brass,gold,glass,wood,stone,light}=p
 const pi=Math.PI,gh=green.hallHeight,rh=red.hallHeight
 const plate=(c,x0,x1,z0,z1,y,h=.28)=>box(c,(x0+x1)/2,y-h/2,(z0+z1)/2,x1-x0,h,z1-z0)
 // Punched arch spandrel, with a recessed fanlight and a separate ceramic reveal.
 function arch(x,y,z,w,h,angle=0,fill=false){
   const s=new T.Shape(),r=w/2-.23
   s.moveTo(-w/2,0);s.lineTo(-r,0)
   s.bezierCurveTo(-r,h*1.25,r,h*1.25,r,0)
   s.lineTo(w/2,0);s.lineTo(w/2,h+.28);s.lineTo(-w/2,h+.28);s.closePath()
   mesh(new T.ExtrudeGeometry(s,{bevelEnabled:false,depth:.36,curveSegments:18}).translate(0,0,-.18),ivory,x,y,z,angle)
   if(fill)box('86a297',x+.27*Math.sin(angle),y+h*.43,z+.27*Math.cos(angle),w-.34,h*1.03,.072,angle)
   box(gold,x,y+h,z,.33,.53,.46,angle)
 }
 function lintel(x,z,y,w,angle=0){
   for(const [gap,c,thick,d] of [[-.29,ivory,.49,.64],[.027,pine,.17,.89],[.147,gold,.075,.92]])
     box(c,x,y+gap,z,w,thick,d,angle)
 }
 function front(x0,x1,z,y,top,count,glazed=true){
   const span=(x1-x0)/count,high=top-y
   for(let k=0;k<=count;k++){
     const x=x0+span*k
     box(ivory,x,y+high/2,z,.423,high,.52)
     box(pine,x,y+.34,z,.53,.67,.6)
     box(gold,x,y+.7,z,.574,.097,.64)
     box(porcelain,x,top-1.54,z,.624,.198,.65)
     if(k===count)break
     const mid=x+span/2
     arch(mid,top-1.56,z,span,1.06)
     if(glazed){
       box(p.deep,mid,y+high/2,z+.46,span-.32,high,.11)
       for(let j=-2;j<=2;j++){
         const u=mid+j*(span-.52)/5
         box(k%3?'86a297':'95aaa0',u,y+high*.53,z+.375,(span-.52)/5-.078,high-.95,.098)
       }
       for(const h of [.48,high-.91,high-1.57,...(high>5?[high*.46,high*.5]:[])])
         box(brass,mid,y+h,z+.303,span-.27,.081,.134)
     }
   }
   lintel((x0+x1)/2,z,top,x1-x0+.53)
 }
 function planter(x0,x1,z,y){
   box(brass,(x0+x1)/2,y+.225,z,x1-x0,.45,.87)
   box('6d8846',(x0+x1)/2,y+.52,z,x1-x0-.08,.33,.81)
   for(let u=x0+.25;u<x1;u+=.6)
     mesh(new T.DodecahedronGeometry(.413),Math.sin(u)>.01?'87a34d':'577952',u,y+.686,z,3*u)
 }
 layer('facade')
 // Vehicle tunnel under the dining floor. Its columns stay on the two verges.
 for(const x of [211.3,213.57,219.41,222.45,226.84]){
   for(const z of [80.38,88.42,91.63]){
     if(z>81&&x>219.5||live&&z>89&&x>219)continue
     box(ivory,x,3.28,z,.383,6.56,.537)
     box(pine,x,.47,z,.485,.92,.615)
     box(gold,x,.986,z,.53,.137,.661)
   }
 }
 for(const [a,b] of [[211.3,213.57],[213.57,219.41],[219.41,222.45],[222.45,226.84]]){
   const veh=a===213.57
   arch((a+b)/2,veh?4.71:4.41,80.38,b-a,veh?1.54:1.84)
 }
 lintel(219.03,80.38,6.48,16.12)
 front(live?219.26:211.07,226.96,80.36,6.53,gh,live?2:5)
 front(196.18,226.96,80.18,gh,14.72,10,false)
 for(const x of [211.3,213.57,219.41])box(stone,x,3.1,live?84.57:85.85,.29,6.12,live?8.3:10.86)
 // A shop sign over the pedestrian bay, a much smaller operator sign at the sill.
 for(const [w,h,c,z] of [[10.3,2.37,gold,79.58],[10.09,2.16,pine,79.49]])box(c,221.9,12.46,z,w,h,.164)
 sign('湾  心  里',221.9,12.47,79.395,9.6,1.93,pi,pine,light)
 box(pine,224.65,4.92,79.94,4.55,1.12,.31)
 sign('R02   西 关 站   G02',224.65,4.92,79.77,4.44,.927,pi)
 for(const x of [222.65,226.65])box(brass,x,5.83,79.97,.06,.8,.062)
 // The central green opening clears both 2.08 m car bodies and their roofs.
 for(const k of [-1,1]){
   const x=green.x+k*5.41
   front(x-2.5,x+2.5,80.44,.13,4.43,2)
   front(x-2.5,x+2.5,80.44,4.63,gh,2)
   for(const a of [-1,1])box(ink,x+2.44*a,2.27,80.44,.39,4.54,.55)
 }
 arch(green.x,8.43,80.42,5.93,1.6)
 box(pine,green.x,9.94,80.18,6.29,.54,.48)
 front(226.96,242.92,80.18,gh,14.72,5)
 plate(ivory,live?226.9:226.96,243.12,80.12,live?StationEntry.wanxinli.greenNorth.z:88.62,gh,.33)
 // Clear of the envelope of the side platforms, glass bays extend to 南门街.
 for(let j=0;j<5;j++){
   const z=81.95+j*3.39
   box(ivory,243.06,7.46,z-1.68,.53,14.92,.42)
   for(const [low,high] of [[0,4.54],[4.54,gh],[gh,14.76]]){
     box(glass,243.08,(low+high)/2,z,.131,high-low,3.1)
     for(const dz of [-1,0,1])box(pine,243.18,(low+high)/2,z+dz,.163,high-low,.079)
     box(ivory,243.04,high-.29,z,.6,.582,3.41)
   }
 }
 for(let j=0;j<4;j++){
   box(ivory,196.18,12.58,81.53+3*j,.31,4.33,.32)
   arch(196.16,13.41,81.53+3*j,3,.96,pi/2)
 }
 for(const x of [196.18,201.12,205.96,210.89,...(live?[]:[215.3]),217.2])
   box(ivory,x,12.5,91.82,.235,4.3,.28)
 // Vertical distribution core is left open through the podium plate.
 layer('podium')
 if(live){
   const court=city.getBuilding(city.stationIndex.hubs.get('west').buildingId).court
   const [a,b,c,d]=court
   slabPanels3(195.64,79.55,243.62,88.72,[court],(x,z,r,s)=>plate(pine,x,r,z,s,14.98,.35))
   plate(glass,a,c,b,d,14.94,.046)
   for(let i=0;i<=4;i++)box(brass,a+(c-a)*i/4,14.83,(b+d)/2,.06,.19,d-b)
   for(const z of [b,d])box(light,(a+c)/2,14.64,z,c-a+.18,.09,.13)
 }else plate(pine,195.64,243.62,79.55,88.72,14.98,.35)
 plate(pine,195.64,217.21,88.72,92.4,14.98,.35)
 plate(pine,227.24,243.62,88.72,94.54,14.98,.35)
 plate(pine,204.69,217.21,92.4,94.54,14.98,.35)
 plate(pine,204.69,243.62,94.54,117.67,14.98,.35)
 // Setback gardens and the glazed tea gallery. A single long eave continues over the G track.
 for(const [y,z,w,d,c] of [[14.47,79.72,48.26,.5,ivory],[14.77,79.53,48.52,.6,pine],[14.99,79.44,48.59,.14,gold]])
   box(c,219.64,y,z,w,.191,d)
 for(let i=0;i<4;i++)planter(196.18+i*11.85,207.28+i*11.85,80.78,14.99)
 for(const x of [197.6,200.9,204,215.3,231.4,235.2,241.4])tree(x,15,live&&x===204?81.38:82,1.98)
 for(const [l,r] of [[197.54,214.93],[231.53,242.25]]){
   for(const k of [-1,1]){
     box('67928a',(l+r)/2,15.28,83.78+k*.63,r-l,.091,1.336,0,0,k*.299)
     for(let u=l;u<=r;u+=.91)box(pine,u,15.35,83.78+k*.63,.087,.104,1.336,0,0,k*.299)
     box(brass,(l+r)/2,15.091,83.78+k*1.26,r-l,.115,.115)
   }
 }
 // Upper volume starts behind the low street eave. A glazed gallery encloses
 // the existing R passage; neither the arcade nor the bell room occupies the tracks.
 layer('upper')
 const frontZ=80.18+1.5,wingZ=85.6,rearZ=101.16
 function sideBays(x,k,z0,z1,low,high,count){
   const bay=(z1-z0)/count,mid=(low+high)/2,h=high-low
   box(ivory,x,mid,(z0+z1)/2,.38,h,z1-z0)
   for(let j=0;j<count;j++){
     const z=z0+(j+.5)*bay
     box(pine,x+.23*k,mid,z,.102,h-.92,bay-.39)
     for(let t=-1;t<=1;t++)box(j%2?'86a297':'95aaa0',x+.3*k,mid,z+t*(bay-.53)/3,.079,h-1.19,(bay-.53)/3-.089)
     for(const dy of h>5?[-.42,-.15,1.77]:[.72])box(brass,x+.36*k,mid+dy,z,.072,.067,bay-.51)
   }
 }
 for(const [l,r] of [[205.2,216.98],[230.12,243.27]]){
   front(l,r,wingZ,15,rh-.2,4)
   plate(ink,l-.22,r+.22,wingZ-.5,rearZ,rh,.313)
   planter(live&&l>230?232.24:l+.3,r-.3,wingZ+.34,rh)
   for(let j=0;j<3;j++)tree(l+(live&&l>230?2.96:1.55)+j*3.91,rh,wingZ+1.58,1.71)
   for(const k of [-1,1]){
     const x=k===-1?l:r
     if(x===205.2||x===243.27){
       sideBays(x,k,wingZ,rearZ,15,rh,5)
       lintel(x,(wingZ+rearZ)/2,rh-.2,rearZ-wingZ+.53,pi/2)
       planter(l+.4,r-.4,rearZ-1.32,rh)
       for(let i=0;i<=10;i++)box(brass,x,rh+.47,wingZ+i*1.54,.062,.94,.062)
       box(pine,x,rh+.94,(wingZ+rearZ)/2,.093,.11,rearZ-wingZ)
     }
   }
 }
 // Project the full two-storey clock base 6.38 m north. The clock itself
 // stays on the original centreline and has a shallow ledge below its dial.
 front(217.06,230.12,frontZ,15,rh-.2,4)
 front(217.06,230.12,frontZ,rh,26.41,4)
 plate(pine,216.64,230.57,frontZ-.51,86.3,26.6,.28)
 for(const k of [-1,1]){
   const x=k<0?217.06:230.12
   sideBays(x,k,frontZ,wingZ,15,rh,2)
   if(live&&k>0){
     // Two open bays lead to the eastern roof walk. The R lift keeps its own enclosure.
     for(const [a,b,n] of [[frontZ,85,2],[87,92.98,3],[94.43,rearZ,3]])sideBays(x,k,a,b,rh,26.48,n)
     for(const v of [86,93.71])box(ivory,x,25.96,v,.4,1.045,2)
   }else sideBays(x,k,frontZ,rearZ,rh,26.48,7)
   box(ivory,x,18.65,(wingZ+rearZ)/2,.32,7.3,rearZ-wingZ)
   lintel(x,(frontZ+rearZ)/2,26.41,rearZ-frontZ+.4,pi/2)
   lintel(x,(frontZ+wingZ)/2,rh-.2,wingZ-frontZ+.4,pi/2)
 }
 if(!live){
 layer('workshop')
 // The north opening of the R stair landing leads to a real floor. Leave
 // the return of the service stair and the existing lift completely clear.
 plate('d9b990',217.2,229.97,frontZ,88.59,rh,.24)
 plate('d9b990',217.2,227.1,88.59,89.34,rh,.24)
 box(pine,228.54,rh+.53,88.56,2.88,1.06,.1)
 for(const [l,r] of [[217.28,222.66],[224.47,227.1]]){
   box(jade,(l+r)/2,rh+.54,89.26,r-l,1.08,.13)
   box(gold,(l+r)/2,rh+1.08,89.26,r-l,.064,.18)
 }
 for(let i=0;i<=4;i++){
   const x=217.25+i*3.17
   box(pine,x,rh+.5,frontZ+.62,.124,1,.146)
 }
 box(pine,223.59,rh+.984,frontZ+.62,12.82,.074,.16)
 for(const x of [220.28,226.57]){
   box(wood,x,rh+.46,85.12,4.32,.92,.96)
   box(pine,x,rh+.965,85.12,4.53,.09,1.11)
   for(const t of [-1,0,1]){
     const u=x+t*1.35
     box(brass,u,rh+.49,85.62,1.19,.09,.086)
   }
   cyl(wood,x,rh+.34,86.31,.34,.68)
   cyl(jade,x,rh+.71,86.31,.395,.07)
 }
 wanxinliWorktops({T,p,box,cyl,mesh,beam},rh)
 person(220.37,rh,84.03,pine)
 for(const x of [218.12,221.68])box(brass,x,rh+1.61,89.21,.05,2.47,.06)
 box(pine,219.9,rh+2.04,89.2,4.16,.786,.1)
 sign('西 关　钟 表 修 配',219.9,rh+2.04,89.13,4.1,.73,pi,pine,light)
 }
 layer('vault')
 // Both R sides have a tall colonnade. Its window strip follows the actual
 // platform edge, including the outbound easterly bend.
 const line=city.stationIndex.lineOf(red)
 for(const k of [-1,1]){
   for(let i=0;i<12;i++){
     const dx=38/12,u=-19+dx*(i+.5)
     const q=line.at(red.s+u,8.21*k),rot=-Math.atan2(q.dz,q.dx)
     const col=line.at(red.s+u-dx/2,8.21*k)
     const retail=live&&k===-1&&q.x>217.4&&q.x<224.5
     const opening=retail||k===-1&&Math.abs(q.x-red.shaft.x)<1.66
     const head=opening?21.47:26.35,low=15
     const postTop=live&&k===-1&&col.x>218.5&&col.x<227?21.47:head
     box(ivory,col.x,(postTop+low)/2,col.z,.396,postTop-low,.398,rot)
     box(ivory,q.x,15.98,q.z,dx+.035,2,.39,rot)
     if(!opening)arch(q.x,24.52,q.z,dx+.017,1.63,rot)
     box(glass,q.x,(17+head)/2,q.z,dx-.35,head-17,.076,rot)
     for(const h of [17.44,21.36])box(pine,q.x,h,q.z,dx+.018,.21,.47,rot)
     for(const v of [-.78,.78])box(brass,q.x+v*Math.cos(rot),(17+head)/2,q.z-v*Math.sin(rot),.068,head-17,.096,rot)
   }
 }
 // Train portals in the two end walls. Central void is open from rail to catenary.
 for(const k of [-1,1]){
   const at=v=>line.at(red.s+19.36*k,v),center=at(0),rot=-Math.atan2(center.dz,center.dx)
   for(const t of [-1,1]){
     const q=at(t*5.53)
     box(ivory,q.x,20.64,q.z,.45,11.28,5.28,rot)
     for(let j=-1;j<=1;j++){
       const p=at(t*5.53+j*1.54)
       box(j%2?'86a297':'95aaa0',p.x+.249*k,21.46,p.z,.149,6.79,1.28,rot)
       for(let n=-1;n<=1;n++)box(pine,p.x+.329*k,21.51+n*1.81,p.z,.09,.109,1.4,rot)
     }
   }
   arch(center.x,20.86,center.z,6.09,1.87,rot+pi/2)
   box(ivory,center.x,24.76,center.z,.419,3.18,6.09,rot)
   box(pine,center.x+k*.3,23.36,center.z,.25,1.36,6.33,rot)
   sign('R02　 西关站',center.x+k*.46,23.36,center.z,6,1.12,rot+k*pi/2,'b04b31')
 }
 // Long, shallow vaults run along the red alignment. Ribbed copper edges
 // and a continuous lantern replace the detached platform awnings.
 const roofY=rh+4.25
 plate(ink,216.64,230.57,95.94,102,roofY,.31)
 const ribCount=18
 for(let j=0;j<ribCount;j++){
   const t=(j+.5)/ribCount*2-1,tilt=t*.37,z=109.05+t*8.87,y=roofY+1.64*(1-t*t)
   box(Math.abs(t)<.24?'79a79d':pine,224.25,y,z,39.94,.19,1.08,0,0,tilt)
   for(let i=-9;i<=9;i++)box(Math.abs(t)<.24?pine:jade,224.25+i*2.16,y+.131,z,.116,.095,1.08,0,0,tilt)
   for(const k of [-1,1])box(gold,224.25+k*19.97,y,z,.129,.276,1.094,0,0,tilt)
 }
 for(const k of [-1,1]){
   box(ink,224.25,26.48,109.05+k*8.81,40.05,.52,.48)
   box(gold,224.25,26.56,109.05+k*9.08,40.06,.128,.16)
   const wall=new T.Shape()
   wall.moveTo(-8.86,0);wall.quadraticCurveTo(0,3.48,8.86,0);wall.closePath()
   mesh(new T.ExtrudeGeometry(wall,{depth:.26,bevelEnabled:false}),jade,224.25+k*19.38,26.56,109.05,pi/2)
 }
}

if(typeof module!=='undefined')module.exports=wanxinliHall;

// 站厅北侧两张柜台，西边拆修、东边收件。概念模型只取静态摆放，
// 实机的座钟单独绕底座翻倒，台面上的工具仍归原工位。
function wanxinliWorktops({T,p,box,cyl,beam,mesh,part},h){
  const {brass,gold,wood,pine,ink,ivory,porcelain,clay,glass}=p
  const y=h+1.01,steel='9daea9',paper='f4dfb7',pi=Math.PI
  const axle=(c,x,v,z,r,len,n=24)=>mesh(new T.CylinderGeometry(r,r,len,n).rotateX(pi/2),c,x,v,z)
  // 检修垫、拆开的机芯和装回壳前分格存放的螺丝。
  box('467663',220.29,y+.009,85.15,1.787,.018,.844)
  cyl(brass,220.33,y+.058,85.12,.223,.08,.232,24)
  cyl(ink,220.33,y+.102,85.12,.195,.013,.195,24)
  for(const [u,z,r] of [[220.25,85.07,.083],[220.385,85.141,.064],[220.437,85.035,.046]]){
    cyl(gold,u,y+.123,z,r,.032,r,12)
    cyl(steel,u,y+.15,z,.022,.028,.022,8)
  }
  for(let k=0;k<2;k++)box(steel,220.764+k*.038,y+.032,85.177,.014,.019,.361,.21+k*.19)
  box(wood,219.024,y+.073,85.185,.69,.145,.545)
  for(const k of [-1,0,1])for(const j of [-1,1]){
    const x=219.024+k*.209,z=85.185+j*.116
    box(ink,x,y+.149,z,.185,.016,.202)
    if(k!==j)for(let b=-1;b<=1;b++)cyl(k?steel:gold,x+b*.051,y+.177,z,.019,.044,.024,6)
  }
  // 放大镜的折臂锚在台后，镜片向下照着拆件。
  cyl(ink,219.57,y+.053,84.838,.146,.106)
  beam(brass,[219.57,y+.067,84.838],[219.436,y+.68,84.838],.057)
  beam(brass,[219.436,y+.68,84.838],[220.018,y+.56,85.058],.051)
  axle(steel,219.436,y+.68,84.838,.072,.12,12)
  mesh(new T.TorusGeometry(.208,.027,6,24),ink,220.188,y+.532,85.094,0,-.13,1.31)
  mesh(new T.CylinderGeometry(.194,.194,.02,24),glass,220.188,y+.532,85.094,0,-.13,-.261)
  for(const k of [0,1,2]){
    const u=219.946+k*.121
    cyl(k===1?clay:brass,u,y+.077,85.462,.048,.116,.042,10)
    cyl(ink,u,y+.156,85.462,.029,.045)
  }
  // 收件台上留有装好的纸包、褪色的复写联和两枚印章。
  for(const [x,z,t,w,d] of [[224.961,85.153,0,.657,.548],[225.04,85.139,.223,.514,.42],[225.646,84.973,0,.52,.383]]){
    box('bc905f',x,y+t+.109,z,w,.22,d)
    box(paper,x,y+t+.111,z,.024,.226,d+.006)
    box(paper,x,y+t+.111,z,w+.006,.226,.024)
    box(ivory,x+.105,y+t+.227,z+.068,.137,.009,.08)
    box(clay,x+.133,y+t+.233,z+.068,.033,.005,.032)
  }
  box(wood,226.646,y+.033,85.148,1.112,.063,.715)
  for(const k of [-1,1]){
    const x=226.646+k*.252
    box(k<0?paper:'c2ceb5',x,y+.081,85.148,.48,.039,.656)
    for(let j=0;j<7;j++)box(j?pine:clay,x,y+.103,84.911+j*.073,j?.376:.195,.006,.012)
  }
  for(const k of [-1,1]){
    const x=227.532+k*.105
    box(wood,x,y+.044,85.045,.16,.088,.135)
    cyl(k<0?clay:pine,x,y+.154,85.045,.041,.14,.059,10)
  }
  const clock=()=>{
    const x=221.6,z=85.365,v=y+.273
    box(wood,x,y+.039,z,.574,.078,.284)
    box(brass,x,y+.086,z,.522,.021,.248)
    axle('995b35',x,v,z,.227,.198,32)
    axle(gold,x,v,z+.106,.21,.034,32)
    axle(porcelain,x,v,z+.127,.188,.015,32)
    for(let i=0;i<12;i++){
      const a=i*pi/6
      box(ink,x+Math.sin(a)*.163,v+Math.cos(a)*.163,z+.139,.013,i%3?.021:.039,.012,0,-a)
    }
    for(const [a,len] of [[-.95,.109],[1.17,.149]])
      beam(pine,[x,v,z+.152],[x+Math.sin(a)*len,v+Math.cos(a)*len,z+.152],.015)
    axle(brass,x,v,z+.164,.022,.02,10)
  }
  if(part)part('watches',[221.6,y,85.41],clock)
  else clock()
}
