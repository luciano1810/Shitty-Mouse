// Shared geometry for the design viewer and the in-game station.
function newBayRoofSections(){
 const {sin,cos,PI}=Math
 function roofPlan([x,y,z]){
  const a=x/26,b=z/15.55,r2=a*a+b*b
  const turn=1.42*Math.exp(-1.65*r2)-.46
  return [26*(a*cos(turn)-b*sin(turn)),y,15.55*(a*sin(turn)+b*cos(turn))]
 }
 // The glass roof interpolates between independent east and west eaves.
 // u traverses a wing from the atrium to its rounded outer tip.
 function shoulder(s,u,v,dy=0){
  const t=sin(u*PI/2),q=v*2-1
  const half=(s<0?14.9:14.45)*Math.sqrt(Math.max(0,1-t**2.75))
  const seam=6.42+1.76*q*q+1.07*s*q+.55*sin(PI*q+.35*s)
  const x=s*(seam*(1-t)+(s<0?25.65:24.8)*t+1.1*q*t*(1-t**6))
  const z=(s<0?-.58:.35)+q*half-1.08*t+.86*s*sin(PI*t)
  // The two crests move across the section with depth. The entrance
  // remains independent of the trough between the planted shoulders.
  const peak=s<0?.46+.09*q*(1-t):.34-.16*q*(1-t)
  const swell=Math.exp(-((t-peak)**2)/.184)
  // Raise the full east wing, with a broader crest away from the atrium.
  const lift=s<0 ? 1.36+.88*swell-.45*t*t : -.12
  const y=20.36+lift+(s<0?2.95:2.26)*swell-1.51*t*t+
    (1-t)*(.65*(1-q*q)-s*1.28*q)+.47*sin(z*.17+s)
  return [x,y+dy,z]
 }
 // A shallow asymmetric glass saddle follows the changing side profiles.
 function skylight(u,v,dy=0){
  const a=shoulder(-1,0,v),b=shoulder(1,0,v)
  const q=2*u-1
  const blend=u*u*(3-2*u)
  const sag=(1-q*q)*(.35+.66*q-.98*sin(PI*v))
  return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*blend-sag+dy,a[2]+(b[2]-a[2])*u]
 }
 return {roofPlan,shoulder,skylight}
}
function newBayRoof({T,mesh,paneAt,shell,porcelain,umber,fern,clear,lod=1}){
 const {sin,cos,PI}=Math
 const {roofPlan,shoulder,skylight}=newBayRoofSections()
 function patch(c,nu,nv,point,reverse=false){
  nu=Math.max(1,Math.ceil(nu/lod));nv=Math.max(1,Math.ceil(nv/lod))
  const p=[],idx=[]
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   p.push(...roofPlan(point(i/nu,j/nv)))
   if(i&&j){
    const d=j*(nu+1)+i,a=d-nu-2,b=a+1,k=d-1
    idx.push(...(reverse?[a,b,k,k,b,d]:[a,k,b,k,d,b]))
   }
  }
  let geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals()
  geo.userData.finished=true
  mesh(geo,c,0,0,0)
 }
 for(const s of [-1,1]){
  const wing=(u,v,h=0)=>shoulder(s,u,v,h)
  patch(shell,72,48,(u,v)=>wing(u,v),s<0)
  patch(shell,72,48,(u,v)=>wing(u,v,-.52),s>0)
  // The sedum and solar arrays follow the same curved roof surface.
  patch('87a98a',72,40,(u,v)=>wing(.038+.758*u,.044+.912*v,.035),s<0)
  for(let col=0;col<3;col++){
   const count=col===1?7:5
   for(let j=0;j<count;j++){
    patch('426373',6,4,(u,v)=>wing(.136+.127*col+.122*u,
     .5+.084*(j-count/2)+.08*v,.105),s<0)
   }
  }
  for(let edge of [0,1]){
   patch(shell,72,1,(u,v)=>wing(u,edge,.52*(v-1)),(s>0)===!!edge)
   // The ceramic wall has a projecting brow
   // over the upper windows. The taller wing gets a recessed terrace.
   const reverse=(s>0)===!!edge
   function face(u,v,offset=0){
    const [x,y,z]=wing(u,edge)
    const h=15.98+(y-16.45)*v
    const depth=-.35+offset
    return [x+depth*x/24,h,z+depth*z/12.5]
   }
   const course=(color,lo,hi,offset)=>patch(color,72,4,(u,v)=>face(u,lo+(hi-lo)*v,offset),reverse)
   const ledge=(color,v,a,b)=>patch(color,72,1,(u,k)=>face(u,v,a+(b-a)*k),reverse)
   const window=(lo,hi)=>{
    course(porcelain,lo,hi,0)
    for(let j=0;j<5;j++)paneAt((u,v)=>roofPlan(face((j+.09+.82*u)/5,lo+(hi-lo)*v)),true)
   }
   course(porcelain,0,.26,0)
   window(.26,s<0?.46:.62)
   if(s<0){
    course(porcelain,.46,.64,0)
    ledge(shell,.53,0,1.18)
    course(shell,.53,.57,1.18)
    ledge(shell,.57,1.18,0)
    course(fern,.57,.61,.93)
    window(.64,.82)
    course(porcelain,.82,1,0)
   }else course(porcelain,.62,1,0)
   ledge(umber,1,0,.85)
  }
 }

 patch(clear,48,40,(u,v)=>skylight(u,v,-.14))
 for(let j=0;j<=14;j++){
  patch(shell,36,1,(u,v)=>skylight(u,(j+.056*v)/14.056,-.04))
 }
 for(let j=0;j<=8;j++){
  patch('78979e',1,36,(u,v)=>skylight((j+.036*u)/8.036,v,-.055))
 }
 for(let e of [0,1]){
  const endWall=(u,v)=>{
   const [x,y,z]=skylight(u,e)
   return [x,15.74+(y-15.74)*v,z]
  }
  patch(porcelain,48,6,endWall,!!e)
  for(let j=0;j<3;j++)paneAt((u,v)=>roofPlan(endWall((j+.08+.84*u)/3,.34+.27*v)),true)
  patch(shell,48,1,(u,v)=>skylight(u,e,-.39+.39*v),!!e)
 }
 }
if(typeof module!=='undefined'&&module.exports)module.exports=newBayRoof;
