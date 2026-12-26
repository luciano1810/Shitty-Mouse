// The clock room sits over the station's service spine. The south return of
// the R lift connects to its own stair, outside both boarding corridors.
module.exports=({T,p,layer,box,cyl,beam,mesh,sign,red})=>{
 const {ivory,porcelain,pine,brass,ink,gold,jade,wood,light}=p
 const x=223.55,z=91.13,y=26.6,pi=Math.PI
 const floor=(x0,x1,z0,z1,Y,c,h=.22)=>box(c,(x0+x1)/2,Y-h/2,(z0+z1)/2,x1-x0,h,z1-z0)
 layer('service')
 const H=red.hallHeight
 floor(227.07,229.76,92.85,94.1,H,ivory)
 floor(227.12,229.67,88.59,89.55,(H+y)/2,ivory)
 for(const k of [-1,1]){
   const u=228.39+k*.615,start=k===-1?H:y,mid=(H+y)/2
   for(let i=0;i<12;i++)box(stone(i),u,start+(mid-start)*(i+.5)/12-.096,92.85-3.3*(i+.5)/12,1.21,.198,.282)
   for(const s of [-1,1]){
     const a=u+.586*s
     beam(gold,[a,start+.91,92.85],[a,mid+.91,89.55],.063)
     for(let i=0;i<=4;i++)box(ink,a,start+(mid-start)*i/4+.4,92.85-3.3*i/4,.051,1,.051)
   }
 }
 function stone(i){return i%2?'c9aa81':'deca9f'}
 sign('钟楼检修梯',228.29,H+2.64,92.95,2.46,.5)
 box(ink,228.3,H+.54,94.06,2.46,1.08,.11)
 layer('room')
 floor(217.12,227.11,86.3,95.94,y,wood)
 floor(227.11,229.98,86.3,88.59,y,wood)
 floor(227.11,229.98,92.85,95.94,y,wood)
 floor(229.68,229.98,88.59,92.85,y,wood)
 for(let i=0;i<=21;i++){
   const v=86.42+i*.45,l=v>88.59&&v<92.85?9.82:12.63
   box('d2a16b',217.26+l/2,y+.002,v,l,.013,.421)
 }
 for(let j=0;j<6;j++)box(ink,227.13,y+.515,88.7+j*.81,.067,1.03,.067)
 box(brass,227.13,y+1.03,90.79,.091,.086,4.23)
 for(const k of [-1,1]){
   box(ivory,x+k*6.26,30.51,z,.31,7.86,9.5)
   for(const v of [87.73,89.96,92.19,94.42]){
     const u=x+k*6.078
     box(jade,u,30.5,v,.12,5.97,1.84)
     for(let i=-1;i<=1;i++)box('95aaa0',u-.09*k,30.48,v+i*.537,.087,5.45,.431)
     for(let j=-2;j<=2;j++)box(ink,u-.15*k,30.5+j,v,.051,.087,1.74)
   }
 }
 box('c88e5a',x,30.51,95.69,12.48,7.87,.28)
 for(let i=-3;i<=3;i++){
   const u=x+1.8*i
   box(wood,u,30.54,95.47,.168,7.86,.189)
   box(jade,u,31.43,95.33,1.46,4.28,.157)
   for(const j of [-1,0,1])box('69928c',u+j*.407,31.42,95.21,.352,3.93,.099)
   for(let j=-1;j<=1;j++)box(brass,u,31.57+j*1.01,95.14,1.32,.048,.058)
 }
 for(const h of [27.08,28.78,33.95])box(pine,x,h,95.26,12.43,.192,.196)
 for(const u of [218.55,222.83,226.93]){
   beam(ink,[u,34.15,95.33],[u,33.59,94.64],.094)
   cyl(pine,u,33.52,94.64,.348,.225,.115)
   cyl(light,u,33.37,94.64,.254,.094)
 }
 layer('tower')
 // Fluted corner piers frame a deep enamel face. No separate tower on the plaza.
 box(ivory,x,30.49,86.34,12.72,7.85,.4)
 for(const k of [-1,1]){
   box(pine,x+k*4.69,30.68,86.07,2.277,6.51,.22)
   for(let j=-2;j<=2;j++){
     const u=x+k*4.69+j*.412
     box('95aaa0',u,30.67,85.928,.32,6.05,.12)
     box(brass,u-.17,30.68,85.798,.084,6.18,.196)
   }
   for(const v of [86.49,95.66]){
     const u=x+k*6.28
     box(ivory,u,30.67,v,.746,8.26,.73)
     for(const s of [-1,1])box(brass,u+s*.22,30.44,v-.392,.071,7.38,.058)
     for(const yy of [27.14,33.96])box(pine,u,yy,v,.909,.61,.971)
   }
   for(let j=0;j<4;j++){
     const v=87.77+j*2.211
     box(pine,x+k*6.45,30.54,v,.116,5.98,1.746)
     for(let i=-1;i<=1;i++)box('86a297',x+k*6.556,30.54,v+i*.499,.107,5.47,.418)
     for(const h of [28.44,30.44,32.44])box(gold,x+k*6.63,h,v,.064,.096,1.722)
   }
 }
 for(const [cy,w,d,c,th] of [[26.59,13.69,10.48,ink,.37],[26.94,13.55,10.36,gold,.136],
   [34.22,13.53,10.37,ivory,.42],[34.54,14.09,10.95,pine,.32],[34.78,14.26,11.12,gold,.148]])
   if(cy<28){
     for(const k of [-1,1]){
       box(c,x,cy,z+k*(d/2-.18),w,th,.36)
       box(c,x+k*(w/2-.18),cy,z,.36,th,d-.72)
     }
   }else box(c,x,cy,z,w,th,d)
 const center=[x,30.62,85.42]
 function disc(c,r,dist,n=64){
   mesh(new T.CylinderGeometry(r,r,.106,n).rotateX(pi/2),c,x,center[1],dist)
 }
 disc('824c2a',3.627,86.079,8);disc(gold,3.487,85.969,8)
 disc(pine,3.18,85.853);disc(brass,3.045,85.747);disc('ffe4a1',2.88,85.64)
 for(let i=0;i<60;i++){
   const a=i*pi/30
   box(i%5?brass:pine,x+Math.sin(a)*2.56,center[1]+Math.cos(a)*2.56,85.54,
     i%5?.036:.141,i%5?.196:.459,.071,0,-a)
 }
 for(const [id,angle,len,thick,v] of [['hour',-1.073,1.65,.194,85.429],['minute',1.035,2.205,.122,85.333]]){
   layer(id)
   const at=r=>[x-r*Math.sin(angle),center[1]+r*Math.cos(angle),v]
   beam(ink,at(-.372),at(len),thick,.109)
   box(pine,...at(len),thick*1.72,thick*1.72,.082,0,pi/4)
   disc(brass,.223,v-.087)
 }
 layer('crown')
 // Hipped green-tile roof with a small daylight lantern. The apron and
 // perimeter seams share their four corners instead of four detached roofs.
 function hip(y0,w,d,h,a,b){
   const corners=(w,d,y)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x+u,y,z+v])
   const lo=corners(w,d,y0),hi=corners(a,b,y0+h)
   for(let i=0;i<4;i++){
     const j=(i+1)%4
     const v=[lo[i],hi[i],hi[j],lo[i],hi[j],lo[j]]
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));g.computeVertexNormals()
     mesh(g,pine,0,0,0)
     beam(gold,lo[i],hi[i],.147)
     const pt=(arr,t)=>arr[i].map((v,k)=>v*(1-t)+arr[j][k]*t)
     for(let k=1;k<24;k++)beam(jade,pt(lo,k/24),pt(hi,k/24),.071)
   }
 }
 hip(34.82,7.18,5.62,2.49,3.61,2.34)
 box(ink,x,37.54,z,7.22,.53,4.69)
 for(let k=-5;k<=5;k++)for(const v of [-1,1])box(light,x+k*.6,37.55,z+2.352*v,.43,.32,.065)
 hip(37.8,3.82,2.63,1.14,2.03,.077)
 box(brass,x,38.96,z,4.3,.145,.19)
 for(const k of [-1,1])cyl(gold,x+2.049*k,39.14,z,.14,.597,.032)
 return center
}
