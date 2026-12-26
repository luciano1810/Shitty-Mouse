// The oval ground floors and the smooth shaft share a profile up to the gallery sill.
// Levels in metres, with horizontal radii and their derivatives measured per metre of rise.
const profile=[
 //      y      X      Z       dX       dZ
 [     0,  9.80, 10.80,  -.010,  -.010],
 [   5.4,  9.74, 10.74,  -.013,  -.013],
 [  11.4,  9.56, 10.56,  -.059,  -.059],
 [  15.8,  9.20, 10.19,  -.116,  -.125],
 [    30,  7.06,  7.71,  -.142,  -.170],
 [    50,  5.30,  5.51,  -.046,  -.061],
 [    78,  4.61,  4.64,  -.011,  -.013],
 [   105,  4.42,  4.42,   .000,   .000],
 [   125,  4.82,  4.82,   .062,   .062],
 [   136,  6.00,  6.00,   .176,   .176],
 [   146,  8.33,  8.33,   .232,   .232],
 [ 153.4,  9.21,  9.21,   .028,   .028],
 [153.82,  9.22,  9.22,   .014,   .014]
]
function axes(y){
 const i=profile.findIndex(p=>p[0]>=y)
 if(i===0)return profile[0].slice(1)
 if(i<0)return profile.at(-1).slice(1)
 const a=profile[i-1],b=profile[i],dy=b[0]-a[0],t=(y-a[0])/dy
 const out=[]
 for(const k of [1,2]){
  const delta=(b[k]-a[k])/dy,m=a[k+2]
  const c=3*delta-2*m-b[k+2],d=m+b[k+2]-2*delta
  out[k-1]=a[k]+dy*t*(m+t*(c+t*d))
  out[k+1]=m+t*(2*c+3*t*d)
 }
 return out
}

function build({T,mesh,layer,cyl}){
 const tau=Math.PI*2,step=tau/48
 const baseTop=15.8,windowSill=153.4
 const silver='#d9dedd',frame='#243f4c',glass='#658c9d'
 // All panels share an analytic normal along their boundary, including the seam at 2π.
 function strip(color,rows,cols,sample){
  const xyz=[],normal=[],idx=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const [y,a,inset=0]=sample(i/rows,j/cols)
   const [x,z,dx,dz]=axes(y),c=Math.cos(a),s=Math.sin(a)
   xyz.push((x-inset)*c,y,(z-inset)*s)
   const nx=c/(x-inset),nz=s/(z-inset),ny=-nx*dx*c-nz*dz*s
   const l=Math.hypot(nx,ny,nz)
   normal.push(nx/l,ny/l,nz/l)
   if(i&&j){
    const k=i*(cols+1)+j
    idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setIndex(idx)
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  mesh(geo,color)
 }
 const samples=(lo,hi)=>Math.max(2,Math.ceil((hi-lo)*1.8))
 function band(color,lo,hi,inset=0,a=0,b=tau,cols=192){
  strip(color,samples(lo,hi),cols,(t,u)=>[lo+(hi-lo)*t,a+(b-a)*u,inset])
 }
 // Keep the silver edge, its shadow line and the glass flush with each other.
 // In the lobby three panels give way to the original east entrance.
 function windows(lo,hi,door=false){
  const a=door?step:0, b=door?tau-2*step:tau, cols=door?180:192
  band(frame,lo,lo+.115,0,a,b,cols)
  band(glass,lo+.115,hi-.16,0,a,b,cols)
  band(frame,hi-.16,hi,0,a,b,cols)
  for(let i=0;i<48;i++){
   if(door&&(i===0||i===47))continue
   const angle=i*step
   const post=i%4===2
   strip(post?'#5d7279':frame,14,1,(t,u)=>[
    lo+(hi-lo)*t,angle+(u-.5)*(post ? .013 : .0055),door ? -.001 : -.008
   ])
  }
 }
 function sill(lo,hi){
  const mid=(lo+hi)/2
  band(frame,lo,mid-.092)
  band(silver,mid-.092,mid+.092)
  band(frame,mid+.092,hi)
 }
 layer('base')
 windows(.13,5.04,true)
 sill(5.04,5.4)
 windows(5.4,11.05)
 sill(11.05,11.4)
 windows(11.4,15.45)
 band(silver,15.45,baseTop)

 layer('shaft')
 band(silver,baseTop,windowSill)

 layer('pod')
 band(silver,windowSill,153.82)

 // The aerial occupies only the centre of the open observation terrace.
 layer('mast')
 const joint='#8e9b9f',slate='#324553',radius=y=>.65+3.67*Math.max(0,1-(y-166.27)/20)**2
 const meridian=Array.from({length:45},(_,i)=>{
  const y=166.27+20*i/44
  return new T.Vector2(radius(y),y)
 })
 mesh(new T.LatheGeometry(meridian,96),'#ecece6')
 for(const y of [166.36,166.66,169,172,175,178,181,184,186.24])
  cyl(y<167?slate:joint,0,y,0,radius(y)+.035,.11,64)
 for(const [base,top,r] of [[186.27,194,.65],[194,203,.48],[203,210,.33],[210,215.7,.17]]){
  cyl('#d7d9d5',0,(base+top)/2,0,r,top-base,24)
  cyl(slate,0,base+.11,0,r+.064,.22,24)
  for(let j=1;j<=3;j++)cyl(joint,0,base+(top-base)*j/4,0,r+.018,.066,24)
 }
 cyl('#ff3e29',0,215.85,0,.19,.3,16)
}
module.exports={build,axes}
