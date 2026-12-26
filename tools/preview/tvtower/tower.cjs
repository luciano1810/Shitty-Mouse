// Metres relative to the surveyed parcel centre. Positive X faces the bus stop.
module.exports = api => {
 const {T,layer,box,cyl,rod,mesh,sign,person}=api
 const tau=Math.PI*2, ivory='#fff4d9',pearl='#dfddd2',bronze='#ce7444',gold='#ffbe62',
  light='#fff1ad',ink='#103848',steel='#416679',teal='#136174',verm='#ee4b2c',glass='#9bdada'
 const at=(r,a,y)=>[r*Math.cos(a),y,r*Math.sin(a)]
 function hoop(c,r,y,d=.05){mesh(new T.TorusGeometry(r,d,8,96).rotateX(Math.PI/2),c,0,y,0)}
 function wedge(c,y,r,R,a,b,h){
  const p=new T.Shape()
  p.absarc(0,0,R,a,b,false);p.absarc(0,0,r,b,a,true);p.closePath()
  mesh(new T.ExtrudeGeometry(p,{depth:h,bevelEnabled:false,curveSegments:32}).rotateX(Math.PI/2),c,0,y,0)
 }
 const silver='#d9dedd',charcoal='#263e4a'
 const skin=require('./skin.cjs')
 // Slab edges sit immediately behind the continuous curtain wall.
 function plate(c,y,d,inset=.145){
  const [x,z]=skin.axes(y)
  const g=new T.CylinderGeometry(1,1,d,192).scale(x-inset,1,z-inset)
  mesh(g,c,0,y-d/2,0)
 }
 // The same core is visible at each stop. The stair landing opens east.
 function core(y,h,label){
  box(ink,0,y+h/2,0,5.96,h,5.96)
  for(const s of [-1,1]){
   box('#b38355',s*1.4,y+1.35,2.99,2.1,2.7,.09)
   for(const q of [-1,1])box('#8fa6a8',s*1.4+q*.435,y+1.17,3.05,.85,2.34,.05)
   sign(label,s*1.4,y+2.51,3.05,.55,.245,0,ink,light)
   box(gold,s*.22,y+1.1,3.04,.1,.21,.04)
   for(let i=-9;i<=9;i++){
    box(teal,s*3,y+h/2,i*.3,.08,h,.1)
    if(s===1)box(teal,i*.3,y+h/2,-3,.1,h,.08)
   }
  }
  box(ivory,3.06,y+1.22,0,.1,2.44,1.95)
  box('#557a7b',3.13,y+1.15,0,.06,2.3,1.72)
  box(gold,3.18,y+1.03,.62,.05,.08,.24)
  sign('楼梯  ↗',3.18,y+2.59,0,1.22,.32,Math.PI/2,ink)
  for(let i=0;i<3;i++)box(ivory,3.6+i*.26,y+.01,0,.09,.012,1.5)
 }
 layer('lobby')
 plate('#dfd4bc',.13,.13,0.001)
 for(let i=0;i<4;i++)hoop('#ad8963',5.65+i*.17,.132,.013)
 core(.13,4.91,'01')
 // Reception and ticket counter. Keep the lobby's east-west aisle and south lift lobby clear.
 wedge('#b45735',1.14,4.35,5.28,-1.72,-.59,1.01)
 wedge(ivory,1.2,4.28,5.35,-1.75,-.56,.065)
 for(let i=0;i<26;i++){let a=-1.7+i*.043;cyl(bronze,...at(5.29,a,.64),.035,.99)}
 for(const a of [-1.45,-1.05]){
  box(ink,...at(4.89,a,1.43),.1,.36,.55,-a)
  person(...at(4.04,a,.135),-a,teal)
  person(...at(6.01,a,.135),a,bronze)
 }
 // Two curved benches follow the glazing. Leave the east and south approaches open.
 for(const a of [2.34,3.94]){
  wedge(ink,.45,6.76,7.43,a-.27,a+.27,.32)
  wedge('#497270',.59,6.72,7.49,a-.28,a+.28,.14)
  wedge('#89644e',.94,7.44,7.53,a-.28,a+.28,.42)
 }
 for(const a of [.79,1.95,4.35,5.36]){
  const [x,,z]=at(8.16,a,0)
  cyl('#b89e7c',x,.55,z,.56,.84,20)
  for(let i=0;i<10;i++){
   const t=i*tau/10
   rod('#406856',[x,.93,z],[x+.55*Math.cos(t),1.52+.58*Math.sin(i*16)**2,z+.55*Math.sin(t)],.146)
  }
 }
 for(const [x,z] of [[6,-.5],[3.8,4.6],[.8,5],[-5,-1],[-4.4,3.6],[-1.5,8],[6.1,-4.7]])person(x,.14,z,x,x>3?verm:steel)
 // Public archive: lenses, tape reels and a camera on a tripod.
 box(ink,-8.68,1.81,0,.16,3.36,6)
 sign('潮湾影像档案',-8.58,2.97,0,3.4,.48,Math.PI/2,ink)
 for(const z of [-1.85,0,1.85]){
  cyl('#fff1d0',-7.52,.27,z,.82,.27,24)
  for(let j=0;j<3;j++)rod(steel,[-7.52,1.63,z],[-7.52+.57*Math.cos(j*tau/3),.4,z+.57*Math.sin(j*tau/3)],.044)
  box(teal,-7.52,1.87,z,.88,.52,.47)
  rod(ink,[-7.09,1.88,z],[-6.8,1.88,z],.17,20)
  for(let i of [-1,1])rod(ink,[-7.52+i*.24,2.27,z-.132],[-7.52+i*.24,2.27,z+.132],.227,18)
 }
 layer('news')
 plate('#c7b899',5.4,.36)
 core(5.4,5.65,'02')
 layer('edit')
 plate('#efdec0',11.4,.35)
 core(11.4,4.05,'03')
 // Rotate each edit bay tangentially. The four circulation gaps align with the lift and stair.
 for(const a of [.58,2.56,3.72,5.7]){
  const pos=(r,y,u)=>[Math.cos(a)*r-Math.sin(a)*u,11.4+y,Math.sin(a)*r+Math.cos(a)*u]
  const part=(c,r,y,u,d,h,w)=>box(c,...pos(r,y,u),d,h,w,-a)
  part(ink,7.65,.39,0,.77,.78,4.2)
  part('#b5764c',7.38,.82,0,1.38,.1,4.65)
  for(const u of [-1.34,0,1.34]){
   part(ink,7.67,1.21,u,.08,.71,1.14)
   part('#89b6b7',7.621,1.23,u,.026,.53,1.04)
   part(charcoal,7.02,.89,u,.24,.04,.73)
   cyl(steel,...pos(6.23,.23,u),.22,.46)
   part(teal,5.98,.68,u,.1,.74,.53)
   if(u===0||a>3&&u<0)person(...pos(6.28,.035,u),Math.PI/2-a,.5<a&&a<3?bronze:steel)
  }
 }
 for(const side of [-1,1]){
  box(steel,0,12.61,side*9.24,5.64,2.4,.59)
  for(let j=0;j<23;j++)for(let k=0;k<3;k++)box([ivory,teal,bronze,ink][(j*7+k)%4],j*.235-2.585,11.9+k*.66,side*8.94,.21,.59,.12)
 }
 person(-5.8,11.4,1.5,0,steel);person(5,11.4,-1.8,0,verm)
 layer('base')
 for(const h of [4.91,10.95,15.34])for(let i=0;i<18;i++){
  const a=i*tau/18
  cyl(light,...at(7.5,a,h),.236,.062)
 }
 plate('#c5c8c4',15.72,.27)
 // The three eastern panes return into a sheltered entrance at the old street address.
 for(const [z,reach] of [[-2.735,.45],[1.394,.71]]){
  box(silver,9.02+reach/2,2.59,z,reach,4.91,.165)
 }
 box('#658c9d',9.10,4.54,-.67,.06,1,4.14)
 box(charcoal,9.10,3.6,-.645,.29,.9,4.14)
 sign('中 央 电 视 塔',9.26,3.62,-.645,4.03,.73,Math.PI/2,charcoal,ivory)
 box(silver,9.38,3.09,-.645,.81,.13,4.14)
 for(const z of [-2.12,.83]){
  box(glass,9.14,1.58,z,.055,2.9,.92)
  box(steel,9.2,1.58,z+(z<0?.45:-.45),.067,2.9,.068)
 }
 skin.build(api)
 // Sky galleries. The first deck has a clear wedge with a real opening in the soffit.
 // The furniture and structural model share one set of local gallery levels.
 layer('deck')
 const aa=.15*Math.PI,bb=.4*Math.PI,outer=9.36
 wedge(pearl,154,.1,outer,bb,aa+tau,.58)
 wedge(pearl,154,.1,6,aa,bb,.58)
 wedge(pearl,154,8.45,outer,aa,bb,.58)
 wedge(glass,154,6,8.45,aa,bb,.1)
 for(let j=0;j<=5;j++)rod(steel,at(6,aa+(bb-aa)*j/5,153.93),at(8.45,aa+(bb-aa)*j/5,153.93),.065)
 core(154,4.06,'04')
 layer('cafe')
 cyl('#e9d0a5',0,158.28,0,outer,.44,96)
 core(158.5,4.13,'05')
 layer('pod')
 for(const h of [154,158.5]){
  for(let i=0;i<24;i++){
   const a=i*tau/24
   cyl('#a4aaa8',...at(7.25,a,h+3.85),.22,.36)
   cyl(light,...at(7.25,a,h+3.65),.212,.064)
  }
  for(const r of [4.98,8.42])hoop(light,r,h+3.94,.052)
 }
 // Two cylindrical glass bands, each capped with a thin silver rim.
 for(let i=0;i<48;i++){
  const a=i*tau/48,b=(i+1)*tau/48
  const panel=(color,y,h,w)=>{
   const m=(a+b)/2,r=9.15*Math.cos((b-a)/2)
   box(color,...at(r,m,y+h/2),2*9.15*Math.sin((b-a)/2)+.006,h,w,Math.PI/2-m)
  }
  for(const y of [154,158.5]){
   panel('#728c98',y,4.14,.08)
   panel(ink,y,.31,.13)
   panel(ink,y+3.46,.66,.17)
   rod(i%3?ink:steel,at(9.16,a,y),at(9.16,a,y+4.16),i%3?.054:.114)
  }
 }
 const trim='#d7d9d5'
 for(const y of [154,158.5,163]){
  hoop(ink,9.22,y-.52,.205)
  hoop(steel,9.29,y-.43,.095)
  hoop(trim,9.18,y-.175,.21)
  hoop(trim,9.39,y-.11,.065)
 }
 layer('roof')
 cyl('#ead6b4',0,162.815,0,outer,.37,96)
 wedge(trim,163.35,7.81,9.31,0,tau,.35)
 for(let i=0;i<60;i++)rod(steel,at(7.8,i*tau/60,163),at(7.8,i*tau/60,164.53),.042)
 for(let i=0;i<5;i++)hoop(i===4?charcoal:steel,7.8,163.42+i*.275,i===4?.08:.026)
 core(163,3.34,'06')
}
