// Design coordinates are metres relative to the centre of the pitch.
module.exports=({T,city,layer,box,cyl,rod,mesh,person,sign})=>{
 const pine='#103f43',teal='#236a6b',copper='#d88945',orange='#f78039',steel='#507072',cream='#f2ebd6',salt='#fffaeb',ash='#b9bdb2',light='#ffe6a0',oak='#c69c69'
 const V=(x,y,z)=>[x,y,z]
 const S=[-1,1],pi=Math.PI
 function slab(y,h,w,d,r,color,holes=[]){
  const s=new T.Shape(),a=w/2,b=d/2
  s.moveTo(a-r,b);s.lineTo(-a+r,b);s.absarc(-a+r,b-r,r,pi/2,pi)
  s.lineTo(-a,-b+r);s.absarc(-a+r,-b+r,r,pi,pi*1.5)
  s.lineTo(a-r,-b);s.absarc(a-r,-b+r,r,pi*1.5,2*pi)
  s.lineTo(a,b-r);s.absarc(a-r,b-r,r,0,pi/2)
  for(const [x,z,dx,dz] of holes){
   const p=new T.Path();p.moveTo(x-dx/2,-z-dz/2);p.lineTo(x-dx/2,-z+dz/2);p.lineTo(x+dx/2,-z+dz/2);p.lineTo(x+dx/2,-z-dz/2);p.closePath();s.holes.push(p)
  }
  const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:12});g.rotateX(-pi/2);mesh(g,color,0,y-h,0)
 }
 function rail(a,b,h=.98,c=pine){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/1.6)
  const at=(t,k)=>a.map((q,j)=>q+(b[j]-q)*t+(j===1?k:0))
  for(let i=0;i<=n;i++)rod(c,at(i/n,0),at(i/n,h),.035)
  for(let k of [h,h*.55,.12])rod(k===h?copper:c,at(0,k),at(1,k),.037)
 }
 function steps(a,b,w,n,c=cream,rails=true){
  const dx=b[0]-a[0],dz=b[2]-a[2],dh=b[1]-a[1],along=Math.abs(dx)>0
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,y=a[1]+dh*(i+1)/n
   box(c,a[0]+dx*t,y-.105,a[2]+dz*t,along?Math.abs(dx/n)+.012:w,.21,along?w:Math.abs(dz/n)+.012)
  }
  for(let k of S){
   const edge=p=>[p[0]+(along?0:k*(w/2-.05)),p[1],p[2]+(along?k*(w/2-.05):0)]
   const under=p=>[p[0],p[1]-.19,p[2]]
   rod(steel,under(edge(a)),under(edge(b)),.11,5)
   if(rails)rail(edge(a),edge(b),.95)
  }
 }
 function lift(x,z,y0,y1,levels,w=2.28,south=false){
  box('#35666c',x,(y0+y1)/2,z,w-.14,y1-y0,w-.14)
  for(let i of S)for(let j of S)box(ash,x+i*w/2,(y0+y1)/2,z+j*w/2,.14,y1-y0,.14)
  for(let y=y0+.5;y<y1;y+=.97)box(pine,x,y,z,w,.068,w)
  for(const y of levels){
   if(south){
    box(cream,x,y+1.165,z+w/2,1.91,2.33,.18)
    for(const i of S)box(steel,x+i*.396,y+1.05,z+w/2+.1,.769,2.1,.1)
    box(orange,x,y+2.21,z+w/2+.17,.79,.11,.075)
    continue
   }
   box(cream,x-w/2,y+1.165,z,.18,2.33,1.91)
   for(const i of S)box(steel,x-w/2-.1,y+1.05,z+i*.396,.1,2.1,.769)
   box(orange,x-w/2-.17,y+2.21,z,.075,.11,.79)
  }
  box(cream,x,y1,z,w+.25,.18,w+.25)
 }
 function flightPair(x,z,low,hi,count){
  // Entrance and exit on the south landing, facing the public plaza.
  const dz=4.95
  for(let k=0;k<count;k++){
   const a=low+(hi-low)*k/count,b=low+(hi-low)*(k+1)/count,m=(a+b)/2,n=Math.ceil((m-a)/.172)
   steps([x-1.14,a,z],[x-1.14,m,z-dz],2.11,n)
   box(cream,x,m-.13,z-dz-.83,4.7,.26,1.74);rail([x-2.32,m,z-dz-1.63],[x+2.32,m,z-dz-1.63])
   steps([x+1.14,m,z-dz],[x+1.14,b,z],2.11,n)
   box(cream,x,b-.13,z+.9,4.7,.26,1.86)
   if(k<count-1)rail([x-2.33,b,z+1.8],[x+2.33,b,z+1.8])
  }
  for(let i of S)for(let j of [-6.6,1.8])box(teal,x+i*2.38,(low+hi)/2,z+j,.2,hi-low,.2)
  for(let i of S)for(let k=0;k<=17;k++)box(k%5?oak:pine,x+i*2.39,(low+hi)/2,z-6.48+k*.47,.085,hi-low,.11)
 }
 layer('exit')
 box('#c6c0af',30,-11.13,3.52,5.14,.36,8.04)
 box(orange,30,-10.925,6.84,4.4,.04,1.3)
 flightPair(30,5.7,-10.95,.13,3)
 // Public elevator to street only. A separate, controlled lift serves spectators.
 lift(33.73,6.14,-10.95,3.16,[-10.95,.13],2.28,true)
 box(ash,33.53,-11.08,7.43,3.3,.25,5.26)
 sign('B04   镜湖站    /    球场口',30,2.93,7.8,5.77,.89,0,'#18517b',salt)
 box('#275473',30,3.4,7.52,6.4,.17,1.04)
 layer('core')
 // Upper stairs have their own landings. They do not discharge into the station stairwell.
 flightPair(24,-1.81,.13,6.4,2)
 flightPair(-20.63,-3.7,.13,6.4,2)
 lift(27.75,11.85,.13,6.29,[.13])
 layer('bridge');lift(27.75,11.85,6.29,11.03,[6.4]);layer('core')
 layer('liftTop');lift(27.75,11.85,11.07,13.83,[11.2]);layer('core')
 lift(-18.45,-13.85,.13,6.29,[.13],1.96)
 layer('bridge');lift(-18.45,-13.85,6.29,9.11,[6.40],1.96);layer('core')
 for(const k of S){
  const x=k<0?-20.63:24,z=k<0?-3.7:-1.81
  sign(k<0?'西  /  主场看台':'东  /  湖畔看台',x,3.17,z+1.96,4.56,.68,0,pine,salt)
  for(const dx of S)box(teal,x+dx*2.28,1.52,z+1.93,.11,3.04,.15)
 }
 // East forecourt, facing the bus. Ticket windows and a tree court stay outside the entry line.
 for(let k=0;k<3;k++){
  box(teal,29.4+k*1.4,.76,-11,.98,1.46,.73)
  box('#95bdba',29.4+k*1.4,1.28,-10.62,.74,.37,.06)
 }
 box(pine,22.63,1.49,4.71,2.53,2.75,3.78);box(oak,21.26,1.08,4.71,.44,.12,3.64)
 box('#a1bbba',21.323,1.71,4.71,.08,1.07,3.42);box(cream,22.63,2.9,4.71,3.55,.23,4.2)
 sign('票务   /   TICKETS',20.82,2.6,4.71,3.46,.49,-pi/2,pine,salt)
 for(let i=0;i<17;i++){const x=23.82+(i*23%11)*.79,z=8.52+(i*19%7)*.73; if(Math.abs(x-27.75)>1.6)person(x,.14,z,i*.6,[teal,copper,cream,'#5f8072'][i%4])}
 for(let i=0;i<7;i++)person(21.9+i*.57,.13,1.07+i*.21,2+i, i%2?teal:orange)
 layer('supports')
 // Inner long-span bearings stay on either side of both the railway and the bus road.
 const bays=[-14.6,-6.5,3.65,14.86]
 for(const x of [-1.55,20.25])for(const z of bays){
  const foot=x<0&&Math.abs(z)<12?-16.36:x
  box('#a5aa9e',foot,3.2,z,.78,6.4,.78)
  box(cream,foot,.79,z,.92,1.46,.92);box(copper,foot,1.54,z,.94,.10,.94)
  if(foot!==x){layer('bridge');box(pine,(foot+x)/2,5.78,z,x-foot+.65,.58,.57);layer('supports')}
 }
 layer('bridge')
 for(const x of [-16.36,-1.55,20.25])for(const z of bays){
  box('#d5d6c8',x,8,z,.58,3.18,.58)
  for(let i of S)rod(steel,[x,7.37,z],[x+i*2.6,9.69,z],.142,8)
 }
 // A north-south transfer truss carries the inner two bents over the practice hall.
 for(let y of [5.07,6.12])box(pine,-1.55,y,.13,.72,.22,30.12)
 for(let i=0;i<18;i++){
  const z=-14.6+i*29.46/18
  rod(steel,[-1.55,i%2?6.12:5.07,z],[-1.55,i%2?5.07:6.12,z+29.46/18],.133)
 }
 const holes=[[24,-4.23,4.9,8.54],[-20.63,-6.12,4.9,8.54],[27.75,11.85,2.55,2.55],[-18.45,-13.85,2.22,2.22]]
 for(const [x,z,w,d] of holes.slice(0,2)){
  for(const k of S){
   box(steel,x+k*2.6,5.89,z,.3,.55,d+.9)
   rail([x+k*2.48,6.4,z-d/2],[x+k*2.48,6.4,z+d/2])
  }
  rail([x-2.48,6.4,z-d/2],[x+2.48,6.4,z-d/2])
 }
 // The concourse is a single continuous surface across both sides of the road.
 slab(6.4,.29,71.6,33.6,6.55,'#cfc5a9',holes)
 for(const z of bays){
  if(z===-6.5){
   for(const [a,b] of [[-32.5,-23.23],[-18.03,21.4],[26.6,32.5]])box(steel,(a+b)/2,5.89,z,b-a,.55,.47)
  }else if(z===-14.6){
   for(const [a,b] of [[-32.5,-19.64],[-17.26,32.5]])box(steel,(a+b)/2,5.89,z,b-a,.55,.47)
  }else box(steel,.02,5.89,z,65,.55,.47)
  for(let k of [-1,1])box(pine,9.35,5.9+k*.34,z,22.4,.17,.78)
 }
 for(let s of S){
  box(oak,0,6.12,16.74*s,58.58,.63,.205)
  box(cream,0,6.37,16.84*s,58.56,.15,.16)
  rail([-29,6.4,16.68*s],[29,6.4,16.68*s])
  rail([35.58*s,6.4,-10.05],[35.58*s,6.4,10.05])
 }
 // Ticketed stairs to the lower cross-aisle. The centre portals align to the goals.
 layer('links')
 for(let k of S)for(let z of [-8,0,8]){
  const dz=z+(z>0||k>0&&z<0?-2.15:2.15)
  steps([k*26.95,6.4,dz],[k*30.99,8.8,dz],1.83,14,ash)
  box(cream,k*31.76,8.68,(z+dz)/2,1.6,.24,4.07)
  steps([k*31.0,8.8,z],[k*26.95,11.2,z],1.81,14,salt)
 }
 layer('upper')
 // Concessions, club returns, and the relocated film screen under the pitch.
 for(let s of S)for(let i=0;i<3;i++){
  const x=-11+i*8.4
  box(teal,x,7.62,s*5.4,6.1,2.43,3.32)
  box(oak,x,7.44,s*7.2,5.7,.12,.59)
  box('#87aca4',x,8.0,s*7.06,5.54,.96,.09)
  sign((s>0?['主队商店','热饮与简餐','球迷服务']:['更衣室','医疗室','客队更衣'])[i],x,8.71,s*7.14,5.8,.5,s>0?0:pi,pine,salt)
  for(let j=0;j<4;j++)box(copper,x+(j-1.5)*1.67,7.67,s*7.14,.11,2.53,.12)
 }
 for(let i=0;i<6;i++){
  const x=12.55+(i%2)*3.42,z=8.85+Math.floor(i/2)*1.52
  box(oak,x,6.8,z,2.61,.22,.53);for(let k of S)box(steel,x+k*.85,6.59,z,.12,.4,.44)
 }
 box(pine,14.1,7.91,10.27,7.6,2.62,.18)
 box('#e9dabb',14.1,7.98,13.34,7.12,2.19,.08)
 sign('周末放映   /   湖边看台',14.1,8.02,13.28,6.51,.97,pi,cream,pine)
 for(const x of [-10.3,10.1]){
  box(cream,x,7.66,-13.12,7.2,2.52,3.77)
  box(pine,x,8.94,-13.12,7.46,.12,3.97)
  for(const k of [-1,0,1])box(teal,x+k*2.35,7.46,-11.21,1.04,2.1,.11)
  sign('洗手间     /     WC',x,8.69,-11.13,6.79,.43,0,pine,cream)
 }
 for(let i=0;i<35;i++){
  const x=-23.4+(i*13%46),z=i%2?-(8.28+(i*7%6)*.38):8.2+(i*7%12)*.44
  if(x>10&&x<18&&z>8)continue
  person(x,6.4,z,i*.27,[orange,cream,teal,'#69846e'][i%4])
 }
 for(const s of S)for(let z of [-8,0,8]){
  const nx=s*26.66,dz=z+(z>0||s>0&&z<0?-2.15:2.15)
  for(let k of S)box(teal,nx,6.95,dz+k*.85,.27,1.1,.23)
  box(orange,nx,8.61,dz,.18,.34,1.96)
  sign((s>0?'东  E':'西  W')+(z/8+2),nx-s*.1,8.6,dz,1.86,.31,-s*pi/2,pine,cream)
 }
 for(let s of S)for(let x of [-25.32,-14,4,17.3,24]){
  box(pine,x,6.64,s*15.75,4,.48,1.42)
  for(let j=0;j<6;j++){const g=new T.DodecahedronGeometry(.56);g.scale(1.18,.91,.95);mesh(g,j%2?'#658660':'#4d7861',x-1.52+j*.61,7.02,s*15.75)}
 }
 layer('table')
 const portals=[]
 for(const k of S)for(let z of [-8,0,8])portals.push([29.72*k,z,5.5,2.02])
 slab(11.2,.34,72,34,6,cream,[...portals,[27.75,11.85,2.5,2.5]])
 for(const z of bays){
  box(steel,0,10.75,z,53,.22,.36)
  for(const s of S)box(pine,9.35,10.27+.58*s,z,22.6,.16,.83)
  for(let i=0;i<14;i++){
   const x=-1.65+i*1.57
   rod(teal,[x,10.27+(i%2?.55:-.55),z],[x+1.57,10.27+(i%2?-.55:.55),z],.134,6)
  }
 }
 for(let i=-25;i<=25;i+=3.55)box('#7c918b',i,10.7,0,.25,.37,33.15)


 // Continuous folded canopy. The end roofs rise over nine rows, the touchline eaves dip over four.
 const N=208,outline=[]
 function arc(i){
  const s=((i%N)+N)%N,q=Math.floor(s/104),k=s%104,a=q===0?1:-1
  return (w,b,r)=>{
   if(k<56)return [a*(w-r)*(1-k/28),a*b]
   if(k<70){const t=(k-56)*pi/28;return [a*(-w+r-r*Math.sin(t)),a*(b-r+r*Math.cos(t))]}
   if(k<90)return [-a*w,a*(b-r)*(1-(k-70)/10)]
   const t=(k-90)*pi/28;return [a*(-w+r-r*Math.cos(t)),a*(-b+r-r*Math.sin(t))]
  }
 }
 for(let j=0;j<N;j++){
  const fn=arc(j),[x,z]=fn(36.75,17.45,7.45),[u,v]=fn(25.48,12.36,3.57)
  const height=17.05+3.5*Math.pow(Math.abs(x/36.75),2)+.55*(1-z*z/305)
  const P=(t,h=0)=>[x+(u-x)*t,height+1.06*Math.sin(t*pi)-.25*t+h,z+(v-z)*t]
  const side=(d,y)=>{const [X,Z]=fn(36+d,17+d,6+d);return [X,y,Z]}
  outline.push({x,z,height,P,side})
 }
 function patch(c,...p){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();mesh(geo,c)
 }
 require('./frontage.cjs')({city,layer,box,cyl,rod,patch,sign,outline,person})
 layer('skin')
 for(let j=0;j<N;j++){
  const A=outline[j],B=outline[(j+1)%N],a=A.side,b=B.side
  const h=A.height-2.02,k=B.height-2.02
  const band=(y1,y2,c,d=0)=>patch(c,a(d,y1),b(d,y1),b(d,y2),a(d,y2))
  band(9.61,9.92,pine,-.16);band(9.92,10.09,orange);band(10.09,11.23,teal)
  patch('#194851',a(.01,11.2),b(.01,11.2),b(.01,k-.46),a(.01,h-.46))
  patch(pine,a(.01,h-.46),b(.01,k-.46),b(.01,k),a(.01,h))
  for(const t of [0,.5]){
   const mix=(s,w,l)=>s.map((x,i)=>x+(w[i]-x)*l)
   const d=.25+.19*Math.cos((j+t)*pi/13),base=10.11,top=h+(k-h)*t-.41
   const foot=mix(a(.21,base),b(.21,base),t),tip=mix(a(d,top),b(d,top),t+.34)
   const f=mix(a(.05,base),b(.05,base),t+.21),g=mix(a(.01,top),b(.01,top),t+.54)
   patch(j%13===0?copper:cream,foot,f,g,tip)
   rod(j%13===0?orange:salt,foot,tip,.048,5)
  }
  rod(orange,a(.1,h-.41),b(.1,k-.41),.062)
  rod(cream,a(.1,h),b(.1,k),.109)
  if(j%4===0){
   rod(pine,a(-.22,9.85),a(-.23,A.height-.31),.127,8)
   rod(pine,a(-.23,h-.02),A.P(.23,-.42),.108)
  }
 }
 for(let t of S){
  box(pine,0,12.52,t*17.45,18.8,2.1,.32)
  sign('镜 湖 足 球 场    /    J I N G H U',0,12.56,t*17.64,18.24,1.84,t===1?0:pi,pine,salt)
  box(copper,0,11.43,t*17.48,19,.105,.4)
 }
 // West-end match clock faces the field, with the city name on the outer wall.
 box(pine,-34.87,16.84,0,.4,3.79,10.33)
 sign('镜湖   2  –  1   南港',-34.64,17.37,0,9.83,1.84,pi/2,'#112f36',salt)
 sign('下半场      37 : 20',-34.64,15.91,0,9.83,.92,pi/2,'#112f36','#ffbd61')
 layer('roof')
 for(let j=0;j<N;j++){
  const {P:a,height}=outline[j],{P:b}=outline[(j+1)%N]
  for(let k=0;k<6;k++){
   const t=k/6,u=(k+1)/6,c=k===4?'#acc9c9':k===5?'#f8f4e8':['#e9eee7','#f2f1e5','#f4f4eb','#efede0'][j%4]
   patch(c,a(t),b(t),b(u),a(u))
   patch('#b88951',a(t,-.27),b(t,-.27),b(u,-.27),a(u,-.27))
   rod('#b4c2b8',a(t,.024),a(u,.024),.032,5)
   if(j%2===0)rod(cream,a(t,-.39),a(u,-.39),.103,6)
  }
  for(const t of [0,1]){
   patch(teal,a(t,-.64),b(t,-.64),b(t),a(t))
   rod(salt,a(t),b(t),.105,8);rod(copper,a(t,-.58),b(t,-.58),.091,6)
   rod(light,a(t,-.46),b(t,-.46),.049,5)
  }
  if(j%4===0){
   rod(steel,a(.13,-.75),a(.92,-.74),.074)
   rod(steel,a(.4,-.79),a(.7,-.27),.063)
   rod(steel,a(.72,-.79),a(.91,-.27),.062)
  }
  if(j%8===0){
   const [x,y,z]=a(1,-.95)
   rod(pine,a(1,-.2),[x,y,z],.08)
   const ang=Math.atan2(x*.41,z),c=Math.cos(ang),s=Math.sin(ang)
   box(pine,x,y,z,1.99,.43,.32,ang)
   for(let n=-2;n<=2;n++)box(light,x+n*.375*c-.18*s,y-.02,z-n*.375*s-.18*c,.339,.27,.05,ang)
  }
 }
}
