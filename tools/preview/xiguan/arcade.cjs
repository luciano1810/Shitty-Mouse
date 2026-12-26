// Reuse the lot and the north address of 骑楼街市街屋 638.
// Leave the station forecourt public. Only the roof terrace reaches the G concourse.
const frontage=require('../../../src/render/buildings/special/wanxinli/frontage.js')
module.exports=kit=>{
 const {T,west,green,hub,p,layer,box,mesh,beam,cyl,sign,tree,person,StationEntry}=kit
 const {ivory,porcelain,pine,jade,ink,brass,clay,gold,wood,glass,stone,light,deep}=p
 const {x0:l,y0:n,w,d}=west,r=l+w,s=n+d,m=(l+r)/2,N=Math.PI
 const h0=StationEntry.street,gh=green.hallHeight,heights=[h0,h0+3.2,h0+6.4,gh]
 const color=['216358','b14f35','956537'],a=hub.shaft.x-2.23,b=hub.shaft.z-4.72
 const plank=(c,x0,z0,x1,z1,y,h=.22)=>box(c,(x0+x1)/2,y-h/2,(z0+z1)/2,x1-x0,h,z1-z0)
 // Five equal arches with a recessed timber face. The central bay keeps the old address.
 function arch(x,y,z,width,rise,t,angle=0){
   const arc=new T.Shape(),rad=(width-.29)/2
   arc.moveTo(-width/2,rise+.18);arc.lineTo(-width/2,0);arc.lineTo(-rad,0)
   arc.bezierCurveTo(-rad,1.26*rise,rad,1.26*rise,rad,0)
   arc.lineTo(width/2,0);arc.lineTo(width/2,rise+.18);arc.closePath()
   mesh(new T.ExtrudeGeometry(arc,{depth:t,curveSegments:16,bevelEnabled:false}).translate(0,0,-t/2),
     ivory,x,y,z,angle)
 }
 function pot(x,y,z,size){
   cyl(clay,x,y+size*.24,z,size*.31,size*.48,size*.42,10)
   cyl('709355',x,y+size*.63,z,size*.42,size*.41,size*.34,10)
   for(const k of [-1,1])mesh(new T.DodecahedronGeometry(size*.255),k<0?'6d9756':'96ae62',
     x+k*size*.19,y+size*.84,z,k*.62)
 }
 function railing(x,y,z,len,angle=0){
   const at=(u,h)=>[x+u*Math.cos(angle),y+h,z-u*Math.sin(angle)]
   for(const [h,c] of [[.18,pine],[.87,pine],[.98,brass]])box(c,...at(0,h),len,.071,.092,angle)
   const steps=Math.ceil(len/.34)
   for(let i=0;i<=steps;i++)box(pine,...at(len*(i/steps-.5),.48),.053,.96,.054,angle)
 }
 function lantern(x,y,z){
   cyl(pine,x,y+.43,z,.022,.46)
   mesh(new T.SphereGeometry(.208,10,7).scale(1,1.36,1),clay,x,y,z)
   for(const side of [-1,1])cyl(gold,x,y+side*.265,z,.108,.059)
   cyl(gold,x,y-.41,z,.022,.23)
 }
 function counter(x,y,z,len,c){
   box(c,x,y+.43,z,len,.86,.89)
   box('e6ae73',x,y+.9,z,len+.085,.1,.99)
   for(let i=0;i<len-.22;i+=.24)box(brass,x-len/2+.13+i,y+.426,z-.445,.043,.75,.036)
 }
 function teapot(x,y,z){
   cyl(porcelain,x,y+.117,z,.163,.22,.12)
   cyl(pine,x,y+.239,z,.117,.043)
   cyl(gold,x,y+.286,z,.04,.055)
   beam(porcelain,[x-.075,y+.085,z],[x-.24,y+.206,z],.07)
 }
 function tea(x,y,z){
   cyl(pine,x,y+.35,z,.104,.7)
   cyl(wood,x,y+.735,z,.813,.092,undefined,24)
   cyl('f3cf94',x,y+.8,z,.67,.046,undefined,24)
   teapot(x,y+.831,z)
   for(let i=0;i<4;i++){
     const a=i*N/2+.38,cs=Math.cos(a),sn=Math.sin(a)
     cyl(porcelain,x+cs*.47,y+.881,z+sn*.47,.063,.109,.09)
     cyl('875032',x+cs*.47,y+.941,z+sn*.47,.076,.012)
     cyl(wood,x+cs*1.18,y+.25,z+sn*1.18,.175,.5,.21,8)
     cyl(jade,x+cs*1.18,y+.523,z+sn*1.18,.298,.08)
   }
 }
 for(let j=0;j<4;j++){
   const y=heights[j],high=heights[j+1]??y+2.89,dh=high-y
   layer('f'+(j+1))
   // Two successive flights and the retail lift have real slab openings.
   const c=j===3?'d5b489':j===1?'ddb78c':'ead6b4'
   if(!j)plank(c,l,n,r,s,y)
   else{
     plank(c,l,n,r,s-3.19,y)
     plank(c,l,s-3.19,l+.41,s,y)
     plank(c,l+.41,s-.56,l+5.76,s,y)
     plank(c,l+5.76,s-3.19,r-2.71,s,y)
     plank(c,r-2.71,s-.56,r-.36,s,y)
     plank(c,r-.36,s-3.19,r,s,y)
   }
   for(let i=1;i<10;i++)box(stone,l+i*1.5,y+.006,n+4.4,.018,.012,8.8)
   for(let i=1;i<6;i++)box(stone,m,y+.006,n+i*1.46,w,.012,.018)
   // The stair landing opens east. The shop car faces north into the rear aisle.
   box(pine,r-1.535,y+dh/2,s-1.875,2.342,dh,2.63)
   for(const k of [-1,1])box('8a9b8d',r-1.535+.429*k,y+1.06,s-3.203,.83,2.12,.06)
   sign('客 梯   '+(j+1)+'F',r-1.535,y+2.42,s-3.235,1.97,.43,N)
   const mid=y+dh/2
   if(j<3){
     plank(stone,l+.41,s-3.19,l+1.59,s-.56,mid)
     for(const k of [-1,1]){
       const z=s-1.875+k*.651,from=k===1?high:y
       for(let i=0;i<11;i++)box(ivory,l+5.76-4.17*(i+.5)/11,from+(mid-from)*(i+.5)/11-.103,z,.385,.208,1.29)
       for(const t of [-1,1]){
         const v=z+t*.605
         beam(brass,[l+5.76,from+.9,v],[l+1.59,mid+.9,v],.064)
         for(let i=0;i<=4;i++)box(pine,l+5.76-4.17*i/4,from+(mid-from)*i/4+.4,v,.05,1,.05)
       }
     }
   }
   if(j)railing(l+3.07,y,s-3.25,5.34)
   if(j===3)break
   if(j===2){
     // The new tea room above the carriageway stops short of the stair opening.
     plank('ead6b4',r,n,219.26,s-3.18,y,.34)
     plank('ead6b4',r,s-3.18,217.23,s,y,.34)
     for(const x of [213.3,216.9])tea(x,y,n+3.34)
     counter(214.34,y,n+7.46,3.5,wood)
     for(const k of [-1,0,1])teapot(214.34+k,y+.95,n+7.46)
     railing(215.02,y,s-.16,4.22)
     railing(217.13,y,s-1.69,3,N/2)
     railing(218.12,y,s-3.26,2.1)
     railing(219.16,y,n+4.4,8.6,N/2)
   }
   box(cream(j),m,y+dh*.5,s-.18,w,dh,.34)
   for(const k of [-1,1]){
     const u=m+k*(w/2-.155)
     if(j===2&&k===1){
       box(ivory,u,y+dh/2,n+2.58,.31,dh,5.14)
       box(ivory,u,y+dh/2,n+9.75,.31,dh,4.45)
       continue
     }
     box(ivory,u,y+dh/2,n+6,.31,dh,11.91)
     for(const side of [-1,1]){
       for(let i=0;i<4;i++){
         const v=n+1.5+i*3,ex=u+side*.195
         box(deep,ex,y+1.49,v,.095,1.76,1.97)
         box('729287',ex+side*.053,y+1.63,v,.036,1.36,1.72)
         for(let h=-2;h<=2;h++)box(pine,ex+side*.078,y+1.57,v+h*.415,.052,1.66,.058)
         for(const h of [1,1.89,2.27])box(brass,ex+side*.099,y+h,v,.046,.058,1.83)
         if(side===k&&j===0)arch(ex+side*.137,y+2.23,v,2.98,.672,.18,k*N/2)
       }
     }
     box(pine,u,y+dh-.22,n+6,.48,.16,12.2)
   }
   frontage(kit,west,j,y,high,(i,x,u,span)=>{
     const accent=i===2?clay:color[j]
     // Folding screens flank the door bays. The street entrance is set back behind the arcade.
     if(i!==2){
       box(deep,u,y+1.266,n+1.92,span-.053,2.51,.134)
       for(let a=-2;a<=2;a++){
         box(jade,u+a*.544,y+.463,n+1.837,.48,.76,.051)
         box(i%2?'86a297':'95aaa0',u+a*.544,y+1.51,n+1.843,.424,1.21,.068)
         box(gold,u+a*.544,y+2.215,n+1.842,.467,.092,.07)
       }
       const text=[['茶票局','早点铺','','竹器铺','街坊报档'],['刻版','套印','','晾纸','装订'],['早茶','点心','','雅座','茶寮']][j][i]
       sign(text,u,y+2.55,n+1.795,span-.16,.51,N,accent)
     }
     box(wood,u,high-.338,n+1.92,span,.64,.23)
     if(!j&&i!==2){
       for(let t=-3;t<=3;t++)box(t%2?ivory:accent,u+t*.38,high-.67,n+1.35,.379,.064,1.2,0,0,-.31)
     }
     lantern(x+.36,high-1.336,n+.77)
     if(i!==2&&j!==1)pot(x+.63,y,n+.63,.67)
   })
   if(j===0){
     counter(l+3.62,y,n+5,4.77,pine)
     for(let i=0;i<4;i++){
       const x=l+1.84+1.13*i
       box('f8dea4',x,y+.992,n+5,.883,.082,.74)
       for(let k=0;k<3;k++)box(i%2?clay:pine,x+.055*k,y+1.073+k*.037,n+5,.437,.037,.286,.19*k)
     }
     counter(r-3.73,y,n+5,4.74,wood)
     for(let i=-2;i<3;i++)for(let a=0;a<=(i+2)%3;a++){
       cyl('cb8a42',r-3.73+i*.85,y+1.1+a*.26,n+5,.365,.242)
       cyl('efc477',r-3.73+i*.85,y+1.206+a*.26,n+5,.38,.053)
     }
     for(const k of [-1,1])person(m+k*3,y,n+6.16,k===1?clay:pine)
     person(m+.56,y,n+2.66,'d39a4f')
   }else if(j===1){
     // Paired block-print presses and suspended sheets of the old street.
     for(const x of [l+3.6,r-3.6]){
       counter(x,y,n+5,3.78,wood)
       box(pine,x,y+.984,n+5,1.85,.095,.83)
       for(const k of [-1,1])box(ink,x+k*.93,y+1.44,n+5,.108,.94,.11)
       box(pine,x,y+1.831,n+5,2.12,.14,.14)
       cyl(gold,x,y+1.59,n+5,.071,1.04)
       box(clay,x,y+1.152,n+5,1.57,.13,.68)
       box(ink,x,y+2.11,n+5,1.24,.068,.068)
     }
     beam(wood,[r-5.26,y+2.4,n+7.56],[r-.51,y+2.4,n+7.56],.04)
     for(let k=0;k<5;k++){
       box(porcelain,r-4.86+k*.92,y+1.836,n+7.56,.79,1.11,.027)
       for(let t=0;t<3;t++)box(t===1?clay:jade,r-5.09+k*.92+t*.23,y+1.87,n+7.54,.145,.529-.08*t,.029)
     }
     person(l+3.55,y,n+3.98,clay)
   }else{
     for(const x of [l+2.44,r-2.44])for(const z of [n+3.78,n+7.06])tea(x,y,z)
     counter(m+1.35,y,s-1.23,2.82,jade)
     teapot(m+1.35,y+.95,s-1.23)
     person(l+5.3,y,n+4.82,pine)
     person(r-4.39,y,n+5.68,clay)
   }
 }
 function cream(j){return j===1?'ecd6aa':ivory}
 // The 4F floor wraps the north stair landing but never crosses its flights.
 plank('d5b489',r,n,226.9,89.28,gh,.32)
 plank('d5b489',r,89.28,217.31,s,gh,.32)
 plank('d5b489',a-.804,89.28,a+.804,89.36,gh,.32)
 for(const x of [l+2.61,l+6.29])tea(x,gh,n+4.32)
 for(const x of [213.08,216.39,219.73])tea(x,gh,n+2.47)
 for(const x of [199,203,207,211,215,219,223,225.9]){
   pot(x,gh,n+.6,1)
   if(x!==219)tree(x,gh+.37,n+.67,1.74)
 }
 counter(224.02,gh,82.94,3.84,jade)
 for(let k=-2;k<=2;k++)teapot(224.02+k*.64,gh+.95,82.94)
 for(const [x,z] of [[213.15,b+.65],[218.5,b-.6],[a+.44,88.17],[215,82.8]])person(x,gh,z,x>215?clay:pine,1.57)
 for(const [u,v,len,rot] of [[211.4,n+.16,30.6,0],[206.7,s-.14,21.1,0],[l+.12,n+6,12,N/2],
   [217.21,90.6,2.66,N/2],[220,89.19,5.6,0],[225.7,89.19,2.42,0],[226.79,84.66,8.98,N/2]])
   railing(u,gh,v,len,rot)
 for(const x of [l+.57,l+4.47,l+8.36,210.82,214.16,217.7,221.76,226.67]){
   for(const z of [n+1.32,n+8.44]){
     cyl(wood,x,gh+1.98,z,.115,3.96)
     cyl(gold,x,gh+.2,z,.16,.4)
   }
 }

 // Porcelain on the serving hatch is its own node for the bell shock.
 layer('plates')
 for(let k=0;k<6;k++){
   cyl(porcelain,205.74,7.54+k*.073,90.77,.203,.063,.329,24)
   cyl(jade,205.74,7.576+k*.073,90.77,.271,.013,.283,24)
 }
}
