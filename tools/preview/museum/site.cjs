// Coordinates are translated once. Shoreline, street centre lines and surviving plots follow the game.
module.exports=function site(api,city){
 const {T,P,PI,TAU,cos,sin,layer,box,cyl,rod,beam,slab,ball,disk,ellipse,grid,gem,plant,tree,figure,sign,rand}=api
 const origin=[639,575.5],local=([x,z])=>[x-origin[0],z-origin[1]]
 const lot=b=>({id:b.id,name:b.name,district:city.districts.find(d=>d.id===b.district).name,
  bounds:[b.x0,b.y0,b.x1+1,b.y1+1],use:b.use,height:b.height,storeys:b.floorCount,
  door:[b.entrance.x+.5,b.entrance.y+.5],programs:b.floors.map(f=>f.tenant),landmark:b.landmark,infill:b.infill})
 const original=require('../../../docs/museum/survey.json')
 const inventory=original.inventory
 const ids=['bld-civic-park-120','infill-0344','infill-0554']
 const plots=original.plots
 if(plots.some((p,i)=>i&&(p.landmark||!p.infill||p.use!=='shopfront')))throw Error('Review neighbouring uses before combining parcels')
 const boundary=[[613,568],[666,568],[666,580],[649,580],[649,586],[629,586],[629,583],[613,583]]
 const footprint=boundary.map(local)
 const area=boundary.reduce((s,[x,z],i)=>{const [a,b]=boundary[(i+1)%boundary.length];return s+x*b-z*a},0)*.5
 const gardens=original.gardens
 const context=city.allBuildings.filter(b=>b.x1>=588&&b.x0<=693&&b.y1>=536&&b.y0<628&&!ids.includes(b.id)).map(lot)
 const coast=city.landforms.find(f=>f.name==='主城').points.filter(([x,z])=>x>=567&&x<=762&&z>560&&z<664).reverse()
 const roads=city.roads.filter(r=>['st-m5','st-m7','st-i5','st-m8'].includes(r.id)).map(r=>({
  name:r.name,id:r.id,width:r.width,walk:r.sidewalk,points:r.points.map(p=>[p.x,p.z])}))
 const art=gardens.filter(g=>g.kind==='art'&&(g.bounds[2]<=629&&g.bounds[3]<=583||g.bounds[0]===649&&g.bounds[3]<=580))
 const relocatedArt=[[-24.5,-5.76],[-24.79,5.91],[25.46,-5.92],[25.48,2.99]]
 const report={origin,art:art.map((g,i)=>({from:g.bounds,to:relocatedArt[i].map((a,j)=>a+origin[j])})),count:original.count,inventory,plots,context,gardens,coast,roads,boundary,area,
  oldPedestal:[638,564.2],pedestal:[632.7,569.32],entrance:plots[0].door,waterfrontExit:[639,583.28]}
 layer('site')
 const shore=coast.map(local)
 const s=shore.filter(([x])=>x>-68&&x<88)
 slab('#bfc8ac',[[s[0][0],-198],[s.at(-1)[0],-198],...s.slice().reverse()],0,.88)
 box('#63a3ac',0,-.894,105,465,.2,465)
 for(let i=0;i<1400;i++){
  const x=-75+rand()*172,z=4+rand()*86
  if(z<20-.36*x)continue
  box(['#81b7b5','#92c6c0','#67adb5','#589aa8'][i%4],x,-.792,z,.14+rand()*1.93,.004,.018+rand()*.035,rand()*.22)
 }
 // Offset the curved seafront path to the landward side of the coastline.
 const shifted=(d,h)=>s.map(([x,z],i)=>{
  const [u,v]=s[Math.max(i-1,0)],[a,b]=s[Math.min(i+1,s.length-1)],q=Math.hypot(a-u,b-v)
  return [x+(b-v)*d/q,h,z-(a-u)*d/q]
 })
 const wall=shifted(.04,.14),lane=shifted(2.55,.077)
 grid('#d8cdb6',[wall,lane]);grid('#a69d88',[shifted(.04,-.82),wall])
 grid('#87b9b4',[shifted(-.02,-.785),shifted(-1.5,-.785)])
 for(let i=0;i<s.length-1;i++){
  for(const [d,h,c,r] of [[.2,.19,P.edge,.13],[.22,1.08,P.iron,.04],[.22,.64,P.iron,.02],[2.49,.115,P.stone,.058]]){
   const points=shifted(d,h);rod(c,points[i],points[i+1],r)
  }
  const [x,,z]=shifted(.22,0)[i]
  cyl(P.iron,x,.64,z,.049,1)
  if(i%4===0){
   cyl(P.ink,x,1.68,z,.061,3.07)
   cyl(P.light,x,3.37,z,.128,.59)
   cyl(P.ink,x,3.71,z,.153,.105)
   const p=shifted(1.38,.16)[i];figure(...p,PI*.65,[P.rust,P.chalk,P.sea][i%3])
  }
 }
 for(const {width,walk,points} of roads){
  let d=0
  for(let i=1;i<points.length;i++){
   const [x,z]=local(points[i-1]),[a,b]=local(points[i]),dx=a-x,dz=b-z,L=Math.hypot(dx,dz)
   if(Math.min(x,a)>69||Math.max(a,x)<-61||Math.max(z,b)<-59||Math.min(z,b)>30||L<.001)continue
   const ang=Math.atan2(-dz,dx),w=width/2
   const strip=(col,y,off,r,l=L,t=L/2)=>box(col,x+(t*dx-off*dz)/L,y,z+(t*dz+off*dx)/L,l,.01,r,ang)
   strip('#e5dece',.016,0,width+walk*2,L+.2)
   strip('#84918b',.033,0,width,L+.203)
   for(const side of [-1,1]){
    strip('#f6eedd',.044,side*(w-.12),.078,L+.05)
    strip('#b4b09c',.036,side*(w+.14),.19,L+.055)
   }
   for(let k=-d%3.85;k<L;k+=3.85)if(k+1.54>0){
    const from=Math.max(0,k),to=Math.min(k+1.54,L)
    strip('#f9eec9',.048,0,.064,to-from,(to+from)/2)
   }
   d+=L
  }
 }
 // Preserve the footprints under the removable context so a street view never suggests a new park.
 for(const b of context.filter(b=>b.bounds[1]===542)){
  const [w,n,e,s]=b.bounds
  box('#c3c0ac',(w+e)/2-639,.014,(n+s)/2-575.5,e-w,.025,s-n)
  for(let i=1;i<e-w;i+=2)box('#aaa991',w+i-639,.03,(n+s)/2-575.5,.026,.006,s-n)
  for(let j=1;j<s-n;j+=2)box('#aaa991',(w+e)/2-639,.03,n+j-575.5,e-w,.006,.033)
 }
 for(let j=-3;j<=3;j++)box(P.chalk,-23.76,.056,-11.87+j*.592,2.25,.009,.322)
 // The adjacent cinema, the fountain and the public space behind the building stay independent.
 box('#9ba677',-17.95,.039,12.9,13.95,.064,10.63)
 for(const z of [9.26,15.87]){
  box(P.wood,-12,.97,z,.24,1.92,4.54)
  box(P.chalk,-12.137,1.12,z,.028,1.47,4.24)
  for(let j=0;j<4;j++){
   const x=-14.66-2.37*j
   box(P.oak,x,.48,z,.59,.13,3.63);box(P.dark,x-.25,.71,z,.082,.41,3.64)
   for(const k of [-1,1])box(P.iron,x,.233,z+k*1.37,.36,.445,.12)
  }
 }
 for(let j=0;j<4;j++)box(P.pine,-25,.42,8.99+j*2.48,.52,.74,2.01)
 disk(P.stone,36.5,.43,-8.05,3.32,4.76,.4)
 disk(P.pool,36.5,.45,-8.05,3,4.48,.09)
 for(let j=0;j<12;j++){
  const u=TAU*j/12
  api.tube(P.clear,[[36.5,.55,-8.05],[36.5+cos(u)*.87,2,-8.05+sin(u)*.87],[36.5+cos(u)*2.44,.5,-8.05+sin(u)*2.44]],.049)
 }
 // A few low paths follow the existing art plots on the south side.
 box('#e1d4b9',-1.62,.039,12.76,13.22,.068,4.47)
 for(const [x,z] of [[-7,13.4],[-4.87,13],[3.11,12.3],[18.95,6.36]]){
  disk(P.stone,x,.37,z,.78,.78,.32)
  gem(P.bronze,x,.85,z,.58,.81,.53,rand()*3)
 }
 box('#e4d6bd',0,.057,15.23,3.39,.094,10.14)
 for(const [i,[x,z]] of [[-28.55,3.58],[-32.97,11.93],[-26.37,18.6],[-22,23],[-16,21.84],[-11,19.7],[-8.6,17.26],[-5.8,16.29],[5.85,13.4],[8.88,12.31],[12,10.68],[14.66,9.48],[21.44,6.4],[25.23,5.94],[29.55,-3.3],[31.23,-5.74],[36.95,1.14],[-26,-20],[-22.12,-16.86],[14.42,-16.8],[20,-18],[26.44,-17.25],[-36,-23]].entries()){
  tree(x,.082,z,3.19+rand()*1.93,i);plant(x,.055,z,1.3)
 }
 for(const [x,z,a] of [[-10,-8.57,1.55],[5.5,-8.5,1.24],[13.65,-8.5,4],[22,-8.78,-2.1],[-22,-8.77,2.8],[1,13.05,2.3],[-4.9,10.89,1.5]])figure(x,.07,z,a,[P.rust,P.ink,P.chalk,P.sea][Math.floor(rand()*4)])
 require('../../../src/render/buildings/special/museum/forecourt.js')(api,MuseumPlan)
 function block(b,old){
  const [x0,z0,x1,z1]=b.bounds,w=x1-x0,d=z1-z0,x=(x0+x1)/2-origin[0],z=(z0+z1)/2-origin[1],h=b.height
  layer(old?'existing':'context')
  const facade=old?'#929a94':'#dedbcf',trim=old?'#dad5bf':'#eee8db',window=old?'#526c70':'#b7c2ba'
  box(facade,x,h/2,z,w-.04,h,d-.04)
  box(trim,x,h,z,w,.18,d)
  box(facade,x+.19*w,h+.89,z-.3*d,w*.31,1.68,d*.24)
  for(let j=0;j<5;j++)box(window,x-4+j*1.54,h+.48,z-2,1.04,.86,1.29)
  for(const a of [0,PI/2,PI,-PI/2]){
   const wide=Math.abs(cos(a))>.5,u=wide?w:d,v=wide?d:w,n=Math.round(u/3.5)
   for(let k=0;k<b.storeys;k++){
    box(trim,x+sin(a)*v*.5,3.2*k+.23,z+cos(a)*v*.5,u,.21,.104,a)
    for(let j=0;j<n;j++){
     const off=(j+.5-n*.5)*u/n
     box(window,x+cos(a)*off+sin(a)*v*.5,3.2*k+1.69,z+cos(a)*v*.5-sin(a)*off,u/n*.55,1.83,.059,a)
    }
   }
  }
  if(!old)return
  const entry=b.door[0]-origin[0]
  box(P.deep,entry,1.49,-7.56,3.17,2.87,.17)
  box(P.wood,entry,1.16,-7.66,2.26,2.32,.05)
  box(P.ink,entry,2.84,-7.68,3.61,.63,.15)
  sign(b.name,entry,2.84,-7.763,3.48,.56)
  box(trim,entry,2.46,-8.08,3.99,.117,1.24)
 }
 for(const b of plots)block(b,true)
 for(const b of context)block(b,false)
 layer('outline')
 for(let j=0;j<footprint.length;j++){
  const [x,z]=footprint[j],[u,v]=footprint[(j+1)%footprint.length]
  beam(P.rust,[x,.26,z],[u,.26,v],.28,.105)
 }
 return report
}
