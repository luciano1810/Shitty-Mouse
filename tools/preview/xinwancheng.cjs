// Elliptical galleries around an open vertical garden. Local +Z is north.
Object.assign(global,require('../../src/worldgen/buildings/special/newbay/form.js'))
module.exports=({T,layer,mesh,box,cyl,sign,paneAt,tracks,white,metal,red,blue,clear})=>{
 // Local survey: X points west, Z north. World (619.464737-X, 221-Z).
 // B local track geometry is rotated by the exporter, then translated to its stop.
 const coreZ=14.6,directX=-9.685263,directZ=4.5
 // Station-box concept. Approach transitions beyond the model are not simulated.
 const {cos,sin,PI,tau,shell,ink,aqua,copper,lime,wood,fern,pale,band,ring,beam,tree,chair,table,polygon,passageCut,plate,deck,landscape,envelope,galleries,annex}=require('../../src/render/buildings/special/newbay/model.js').parts({T,white,layer,mesh,box,cyl,sign,paneAt,metal,clear,directX,directZ,roof:require('../../src/render/buildings/special/newbay/roof.js')})
 const track=4.96,halfIsland=3.6
 function platforms(isB){
  const y=isB?-16.5:10.7,c=isB?blue:red,h=y+.655
  // Leave the top island and its supporting deck open around the shaft.
  for(let [col,cy,thick,width] of [[shell,h-.32,.64,7.2],[ink,y-.56,.46,12.8]]){
   if(isB)box(col,0,cy,0,37.14,thick,width)
   else{
    const at=-10.185263
    for(let s of [-1,1]){
     let len=18.57-s*at-1.24
     box(col,at+s*(1.24+len/2),cy,0,len,thick,width)
     box(col,at,cy,s*(width/4+.62),2.48,thick,width/2-1.24)
    }
   }
  }
  for(let s of [-1,1]){
   box(ink,0,y-.34,s*track,90,.66,3.15)
   for(let r of [-1,1])box('869799',0,y+.075,s*track+r*.6,90,.11,.085)
   box(wood,0,h+.02,s*3.28,37.14,.04,.22)
   for(let i=-17;i<=17;i+=3){
    box(ink,i,h+2.3,s*7.1,.18,4.6,.18)
    box(white,i,h+3.65,s*2.6,2.8,.1,.14)
   }
   // Stairs rise outwards from the island to openings in the concourse.
   if(s===(isB?-1:1)){
   for(let i=0;i<28;i++)box('91a8ac',s*(4+i*.346),h+(i+1)*4.895/28-.09,0,.36,.18,2.16)
   for(let t of [-1,1])beam(ink,[s*4,h+.95,t*1.08],[s*13.6,h+5.85,t*1.08],.067)
   }
   box(wood,s*2.4,h+.27,0,1.95,.54,1.14)
   for(let j of [-1,0,1]){
    const x=7.24*j,z=s*track
    box(white,x,y+1.69,z,7.1,2.93,2.38)
    box(ink,x,y+2.03,z,7.14,1.08,2.4)
    box(c,x,y+1.3,z,7.13,.24,2.43)
    for(let a of [-2.2,2.2])box(c,x+a,y+1.8,z,1.08,2.28,2.44)
    box('a5b9bb',x,y+3.28,z,4,.22,1.65)
   }
  }
  box('789ea1',0,h+2.44,0,2.22,4.88,2.1)
  for(let s of [-1,1])box(ink,0,h+1.14,s*1.06,1.62,2.28,.05)
 }
 function hall(isB){
  const h=isB?-10.95:16.25
  box(pale,0,h-.16,0,7.72,.32,2.4)
  for(let s of [-1,1]){
   box(pale,0,h-.16,s*4.355,37.14,.32,6.29)
   box(pale,s*16.21,h-.16,0,4.72,.32,2.4)
   if(s===(isB?1:-1)){
    const center=isB?14.927858-directZ:.5-directX
    for(let [a,b] of [[3.86,center-1.2],[center+1.2,13.86]])box(pale,s*(a+b)/2,h-.16,0,b-a,.32,2.4)
   }else for(let t of [-1,1])beam(metal,[s*3.86,h+1,t*1.2],[s*13.85,h+1,t*1.2],.065)
   for(let x of [-15,-11,-7])box(wood,x,h+.32,s*6.56,2.6,.64,.76)
  }
  box('789ea1',0,h+1.38,0,2.22,2.76,2.1)
  for(let s of [-1,1])box(ink,0,h+1.14,s*1.06,1.62,2.28,.05)
  for(let x of [4,14]){
   box(ink,x,h+2.62,3.8,.14,.86,4.6)
   for(let z of [1.9,5.7])box(metal,x,h+3.36,z,.055,.7,.055)
  }
  cyl(wood,-8.5,h+.48,3.65,1.28,.96)
  cyl(ink,-8.5,h+1,3.65,1.35,.11)
  box(shell,-.15,h-.16,8.95,4,.32,2.92)
 }
 layer('B03 · 岛式站台 −15.845 m',-24)
 platforms(true)
 layer('双向换乘扶梯与直梯',0)
 const levels=[-10.95,-5.41,.13,4.16,8.19,12.22,16.25]
 for(let x of [-1.32,1.32])for(let z of [-1.3,1.3])box(ink,x,4,coreZ+z,.15,30,.15)
 box(clear,0,4,coreZ,2.57,30,2.55)
 for(let y of [-10.95,.13,16.25]){
  box(pale,0,y+.02,coreZ,2.8,.12,2.8)
  box(pale,2.46,y-.13,coreZ,2.15,.26,3.12)
 }
 // Independent up/down banks share a landing at each change of direction.
 for(let i=0;i<levels.length-1;i++){
  const y=levels[i],dh=levels[i+1]-y,dir=i%2?-1:1
  const start=dir>0?3.5:13.1,end=dir>0?13.1:3.5
  const count=Math.ceil(dh/.19)
  for(let s of [-1,1]){
   let z=coreZ+s*.76
   for(let j=0;j<count;j++){
    let h=y+(j+1)*dh/count
    box('8b9fa2',start+(end-start)*(j+.5)/count,h-.1,z,9.6/count+.01,.2,1.28)
   }
   const angle=Math.atan(dh/(dir*9.6)),length=Math.hypot(dh,9.6)
   box(ink,8.3,y+dh/2-.24,z,length,.34,1.36,0,angle)
   for(let side of [-1,1]){
    const a=z+side*.68
    box(clear,8.3,y+dh/2+.48,a,length,.94,.065,0,angle)
    beam(metal,[start,y+1,a],[end,y+dh+1,a],.068)
   }
  }
  if(i%2===0)box(pale,14.21,y+dh-.14,coreZ,2.22,.28,3.14)
  else if(i===3)box(pale,2.45,y+dh-.14,coreZ,2.1,.28,3.14)
 }
 layer('城市地景',0)
 // Keep the shaft and stair opening clear through grade.
 for(let [x,z,w,d] of [[0,-8.5,94,43],[0,25.1,94,17.8],[-24.25,14.6,45.5,3.2],[31.2,14.6,31.6,3.2]]){
  if(w===94&&z<0){
   const base=polygon([[-47,-30],[47,-30],[47,13],[-47,13]])
   passageCut(base);plate('b6caca',base,-1.7,1.45);plate('e1e7de',base,-.36,.16)
   continue
  }
  box('b6caca',x,-.97,z,w,1.45,d)
  box('e1e7de',x,-.28,z,w,.16,d)
 }

 for(let i=-45;i<=45;i+=3)box('ccdad6',i,-.19,3,.035,.016,60)
 for(let i=-27;i<=33;i+=3)box('ccdad6',0,-.19,i,92,.016,.035)
 landscape()
 for(let i=0;i<36;i++){
  let x=sin(13*i)*31,z=22+cos(i*4)*4+sin(2*i)*3
  if(Math.abs(x)<5||z<23)continue
  cyl([aqua,copper,ink,wood][i%4],x,.48,z,.21,1.28,.16);cyl('996d55',x,1.3,z,.17,.34)
 }
 // Interior floors have independent geometry and annotations for the cutaway viewer.
 // Floor plates have splayed ends and an inset at the plaza entrance.
 galleries()
 layer('R03 · 岛式站台 +11.355 m',19)
 platforms(false)
 for(let x of [-41,41])for(let s of [-1,1])box('9baeb0',x,5,s*track,1.4,10,1.4)
 envelope()
 layer('B03 · 地下站厅 −10.95 m',-16)
 hall(true)
 for(let x of [4,14])sign('↑ 换乘 R   ·   出口',-5.885,-8.33,15.006-x,4.5,.79,true)
 sign('↑ R 海湾线',-5,-8.5,15,6,1.55)
 sign('问讯',-6.04,-8.3,23.4,4,1.4)
 layer('R03 · 高架站厅 +16.25 m',27)
 hall(false)
 for(let x of [4,14])sign('← 换乘 B   ·   出口',x+.578,18.87,8.3,4.5,.79,true,PI/2)
 sign('↓ B 中央线',0,18.8,10,6,1.55)
 sign('问讯',-8,18.6,8.15,4,1.4)
 annex()
 layer('商业客梯 · B2 至 5F',0)
 for(let x of [-5.6,-2.8]){
  box('44727a',x,5.9,-8.4,2.6,26.2,2.8)
  for(let y of [-7.2,-3.6,.13,3.6,7.2,11.355,16.25])box(ink,x,y+1.3,-6.96,1.9,2.6,.1)
 }

 // A paid vertical link sits exactly where the two islands overlap.
 layer('四站换乘直梯 · B4 / B3 / 4F / 5F',0)
 const low=-15.845,high=16.25,mid=(low+high)/2
 for(let x of [-1.12,1.12])for(let z of [-1.12,1.12])
  box(ink,directX+x,mid+1.46,directZ+z,.14,high-low+2.92,.14)
 box(clear,directX,mid+1.46,directZ,2.18,high-low+2.92,2.18)
 const stops=[[low,'B4  中央线站台'],[-10.95,'B3  中央线站厅'],[11.355,'4F  海湾线站台'],[high,'5F  海湾线站厅']]
 for(let [y,name] of stops){
  for(let s of [-1,1]){
   box(wood,directX+s*1.12,y+.04,directZ,.16,.08,2.4)
   box(wood,directX,y+.04,directZ+s*1.12,2.08,.08,.16)
   box(ink,directX+s*1.13,y+2.83,directZ,.16,.24,2.45)
   box(ink,directX,y+2.83,directZ+s*1.13,2.12,.24,.16)
  }
  const top=y>0,concourse=y===high||y===-10.95
  if(concourse){
   box('d5b28b',directX+(top?2.67:0),y+.018,directZ+(top?0:2.67),top?2.9:2.34,.036,top?2.34:2.9)
   sign('换乘直梯',directX+(top?3.6:0),y+2.12,directZ+(top?0:3.6),4.1,1.25)
  }else for(let s of [-1,1]){
   const x=directX+(top?3.05:s*1.05),z=directZ+(top?s*1.05:3.05)
   box(metal,x,y+.51,z,top?3.58:.085,.98,top?.085:3.58)
   box(wood,x,y+1,z,top?3.58:.14,.09,top?.14:3.58)
  }
  box('c3d9d9',directX+(top?1.1:0),y+1.23,directZ+(top?0:1.1),top?.08:1.8,2.39,top?1.8:.08)
  sign(name,directX+(top?1.15:0),y+2.63,directZ+(top?0:1.15),2.15,.49,true,top?PI/2:0)
 }
}
