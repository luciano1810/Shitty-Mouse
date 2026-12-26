// The shared station car opens north on the street, south on both concourses.
// In the proposal the two lowest stair intervals turn north, clear of 中街.
module.exports=({T,hub,green,red,layer,box,cyl,mesh,sign,beam,person,tree,p,StationEntry})=>{
 const {x,z}=hub.shaft,L=hub.accessLevels,H=red.hallHeight,G=green.hallHeight
 const {bottom,turn,outer,steps,street}=StationEntry
 const {pine,ivory,porcelain,clay,wood,gold,brass,jade,ink,deep,light,stone,glass}=p
 const pi=Math.PI
 layer('core')
 const deck=(x1,x2,z1,z2,y,c=ivory)=>box(c,(x1+x2)/2,y-.1,(z1+z2)/2,x2-x1,.2,z2-z1)
 function fence(a,b,y){
   const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.8)
   for(let i=0;i<=n;i++)box(pine,a[0]+(b[0]-a[0])*i/n,y+.49,a[1]+(b[1]-a[1])*i/n,.066,.98,.066)
   for(const h of [.34,.98])beam(h<.5?jade:gold,[a[0],y+h,a[1]],[b[0],y+h,b[1]],.074)
 }
 deck(219.26,226.98,79.1,92.5,street,'eadbc1')
 for(let i=0;i<6;i++)box(stone,223.12,street+.004,79.55+i*1.33,7.65,.007,.026)
 for(const u of [x,x-2.23])box(gold,u,street+.015,84.36,.15,.025,10.23)
 for(const u of [220.15,226.64]){
   box(wood,u,.39,81.45,.68,.52,3.25)
   box(jade,u,.67,81.45,.61,.18,3.18)
 }
 tree(220.13,.72,80.4,2.91)
 for(const [u,v] of [[224,81.9],[225.4,85.3],[222.36,83.55]])person(u,.14,v,u>224?pine:clay,.4)
 // Shaft posts, laminated glass panels and openings only at the three actual stops.
 for(const a of [-1,1])for(const b of [-1,1])
   box(ink,x+a*1.34,(H+3.1)/2,z+b*1.36,.13,H+3.1,.13)
 for(const [i,{id,y}] of L.entries()){
   const above=L[i+1]?.y??H+3.08,dh=above-y
   for(const k of [-1,1]){
     box(glass,x+k*1.34,y+dh/2,z,.06,dh,2.62)
     const side=id==='street'?-1:1
     if(id&&k===side){
       for(const s of [-1,1]){
         box(deep,x+s*.48,y+1.12,z+k*1.37,.93,2.24,.084)
         box(brass,x+s*.98,y+1.14,z+k*1.37,.09,2.32,.13)
         box(pine,x+s*1.17,y+1.16,z+k*1.36,.29,2.33,.11)
       }
       box(ivory,x,y+(dh+2.32)*.5,z+k*1.36,2.61,dh-2.32,.15)
       sign(i?(id===red.id?'R   海湾线':'G   南北线'):'直梯  ↑',x,y+2.58,z+k*1.45,1.95,.44,i?0:pi)
     }else box(glass,x,y+dh/2,z+k*1.36,2.62,dh,.085)
   }
   for(const k of [-1,1]){
     box(jade,x+k*1.32,y,z,.076,.15,2.7)
     box(jade,x,y,z+k*1.32,2.7,.15,.076)
   }
   if(!i)box(jade,x,y+1.17,z,2.24,2.34,2.23)
   if(i<=2){
     deck(219.43,x-1.36,z-3.12,z-1.56,y)
     if(i){
       fence([219.45,z-3.1],[219.45,z-1.58],y)
       fence([x-bottom,z-3.1],[x-1.36,z-3.1],y)
     }
   }
   if(i>2&&id!==green.id&&id!==red.id)fence([x-bottom,z-1.54],[x-1.36,z-1.54],y)
   if(!id)fence([i===1?219.43:x-bottom,z+1.54],[x-1.36,z+1.54],y)
   deck(x-bottom,x-1.35,z-1.56,z+1.56,y)
   if(!i||i===1)deck(219.36,x-bottom,z-1.56,z+1.56,y)
   if(id===green.id||id===red.id){
     deck(x-bottom,x-1.36,z+1.56,z+3.19,y)
     deck(x-1.36,x+1.37,z+1.38,z+3.19,y)
     if(id===green.id){
       fence([x-bottom,z+3.18],[x+1.35,z+3.18],y)
       // The west branch leaves the stair landing to the north. Leave the G/R turn open.
       box('248968',x+.91,y+.014,z+2.31,.87,.028,.17)
     }
     if(id===red.id){
       fence([x-bottom,z+3.18],[x-1.25,z+3.18],y)
       fence([x+1.35,z+1.42],[x+1.35,z+1.94],y)
     }
     fence([x-bottom,z+1.57],[x-bottom,z+3.16],y)
   }
   if(!L[i+1])break
   const mid=(above+y)/2,lower=i<2,n=steps(dh),run=(turn-bottom)/n
   // Rotate the lower pair of flights around their landing, retaining the measured rise and run.
   function at(b,side,h){return lower?[220.99+side,h,z-3.12-(b-bottom)]:[x-b,h,z-side]}
   if(lower)deck(219.43,222.55,z-3.12-outer+bottom,z-3.12-turn+bottom,mid)
   else deck(x-outer,x-turn,z-1.56,z+1.56,mid)
   const A=at(outer,-1.51,mid),B=at(outer,1.51,mid)
   fence([A[0],A[2]],[B[0],B[2]],mid)
   for(const dir of [-1,1]){
     const from=dir>0?y:above
     for(let j=0;j<n;j++){
       const a=at(bottom+(j+.5)*run,dir*.77,from+(mid-from)*(j+.5)/n-.106)
       box(j%2?'d5b992':ivory,...a,lower?1.49:run+.01,.21,lower?run+.01:1.49)
     }
     for(const side of [dir*1.46,dir*.046]){
       beam(gold,at(bottom,side,from+.96),at(turn,side,mid+.96),.074)
       for(let j=0;j<=4;j++)box(pine,...at(bottom+(turn-bottom)*j/4,side,from+(mid-from)*j/4+.41),.052,1.1,.052)
     }
   }
 }
 // The lift and stair columns sit behind the upper facade.
 layer('screen')
 for(const u of [219.46,222.61,224.37,226.91]){
   for(const v of [z-1.62,z+1.62]){
     if(v>z&&u>222.65)continue
     box(ivory,u,12.89,v,.16,25.78,.21)
     box(brass,u,13.6,v-.123,.065,23.9,.054)
   }
 }
 // Fins on the landing facade protect the open stairs without walling them in.
 for(let i=2;i<L.length;i++){
   const {y}=L[i]
   for(const s of [-1,1]){
     const v=z+s*1.65
     if(i===2&&s<0)continue
     box(jade,220.1,y+.05,v,5.26,.24,.23)
     box(gold,220.1,y+.183,v,5.26,.053,.26)
     for(let k=0;k<=10;k++)box(k%3===0?porcelain:'cb8a54',217.64+k*.49,y+1.7,v,.105,3.3,.27,.26)
   }
 }
 for(const k of [-1,1]){
   box(pine,217.6,16.1,z+k*1.53,.18,18.53,.18)
   box(wood,220.99+k*1.51,3.49,85.35,.162,6.98,5.18)
   for(let j=0;j<6;j++)box(ivory,220.99+k*1.61,3.49,82.90+j*.97,.21,6.98,.16)
 }
 box(ivory,220.99,3.55,82.66,3.1,6.87,.18)
 for(let i=0;i<2;i++){
   box(deep,221,1.87+i*3.32,82.51,2.76,2.02,.17)
   for(let k=-3;k<=3;k++)box(gold,221+k*.374,1.87+i*3.32,82.38,.044,2.02,.066)
 }
 // Street-side portico and the two original thresholds.
 box(pine,224.78,3.51,87.96,4.55,.26,3.13)
 for(const a of [222.63,226.88]){
   cyl(ink,a,1.78,86.67,.104,3.41)
   cyl(brass,a,.34,86.67,.182,.49)
 }
 for(const s of [-1,1])box(s===1?clay:'198260',224.78+s*1.12,2.6,86.387,2.24,.083,.064)
 sign('楼 梯　·　直 梯',224.78,3.04,86.37,4.47,.76,pi)
 box(pine,224.78,3.04,86.44,4.47,.78,.12)
}
