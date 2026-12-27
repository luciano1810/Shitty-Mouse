// 展馆和离线图册共用雕塑、壳体、陈设的几何。游戏将构件交给城市的材质批次和破坏系统。
function museumTools(T,runtime){
const {PI,cos,sin}=Math,TAU=2*PI
const vec=a=>new T.Vector3(...a)
const between=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f)
const palette={
 stone:'#f1e5cf',sand:'#d8c4a4',edge:'#fff2d8',chalk:'#faf1dc',rim:'#b99c77',
 bronze:'#956137',oak:'#bc8650',wood:'#885331',dark:'#553d32',copper:'#d69d57',
 sea:'#236862',deep:'#143d40',ink:'#1e3032',iron:'#52615c',pale:'#b1cbc2',
 rust:'#d75e36',gold:'#fabb53',warm:'#ffdb8d',light:'#fff2af',ivory:'#ffedc9',
 glass:'#55919a',clear:'#a4d5ce',roofGlass:'#71b5b7',pool:'#6aaeb0',
 leaf:'#619457',pine:'#2e6251',lime:'#a1b460',green:'#427957',reed:'#c7ba67'
}
const P=palette
 const groups=new Map(),labels=[]
 // 离线稿生成完街景后、开始前庭时的序列位置。
 let name,seed=runtime?1393170394:28031
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function layer(id){name=id;if(runtime)return runtime.layer(id);if(!groups.has(id))groups.set(id,new Map())}
 function mesh(g,col,x=0,y=0,z=0,yaw=0){
  if(!g.attributes.normal)g.computeVertexNormals()
  if(runtime)return runtime.mesh(g,col,x,y,z,yaw)
  if(!g.attributes.position.array.every(Number.isFinite)||![x,y,z,yaw].every(Number.isFinite))throw Error(name+" / "+col+" / "+[x,y,z,yaw])
  if(yaw)g.rotateY(yaw)
  if(x||y||z)g.translate(x,y,z)
  const group=groups.get(name)
  if(!group.has(col))group.set(col,{p:[],n:[],idx:[]})
  const {p,n,idx}=group.get(col),base=p.length/3
  for(const v of g.attributes.position.array)p.push(v)
  for(const v of g.attributes.normal.array)n.push(v)
  if(g.index){for(const j of g.index.array)idx.push(base+j)}
  else for(let j=0;j<g.attributes.position.count;j++)idx.push(base+j)
 }
 function box(c,x,y,z,w,h,d,ang=0){mesh(new T.BoxGeometry(w,h,d),c,x,y,z,ang)}
 function cyl(c,x,y,z,r,h,n=24,top=r){mesh(new T.CylinderGeometry(top,r,h,n),c,x,y,z)}
 function ball(c,x,y,z,a,b=a,d=a,ang=0,n=12){mesh(new T.SphereGeometry(1,n,Math.max(6,n/2|0)).scale(a,b,d),c,x,y,z,ang)}
 function gem(c,x,y,z,a,b,d,angle=0,detail=0){mesh(new T.DodecahedronGeometry(1,detail).scale(a,b,d),c,x,y,z,angle)}
 function rod(c,a,b,r,s=r,n=8){
  const va=vec(a),vb=vec(b),d=vb.clone().sub(va),h=d.length()
  if(h<1e-6)return
  const g=new T.CylinderGeometry(s,r,h,n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
  mesh(g,c,...va.lerp(vb,.5).toArray())
 }
 function beam(c,a,b,w,h){
  const d=vec(b).sub(vec(a))
  const g=new T.BoxGeometry(w,h,d.length())
  g.rotateX(-Math.asin(d.y/d.length()));g.rotateY(Math.atan2(d.x,d.z))
  mesh(g,c,...between(a,b,.5))
 }
 function tube(c,pts,r,steps=20,sides=6){
  const path=new T.CatmullRomCurve3(pts.map(vec))
  mesh(new T.TubeGeometry(path,steps,r,sides,false),c)
 }
 function grid(c,rows,flip=false){
  const g=new T.BufferGeometry(),w=rows[0].length,idx=[]
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<w-1;i++){
   const k=i+j*w
   if(flip)idx.push(k,k+w,k+1,k+1,k+w,k+w+1)
   else idx.push(k,k+1,k+w,k+1,k+w+1,k+w)
  }
  g.setIndex(idx);mesh(g,c)
 }
 function slab(c,outline,y,h,holes=[]){
  const loop=arr=>arr.map(([x,z])=>new T.Vector2(x,-z))
  const shape=new T.Shape(loop(outline))
  for(const cut of holes)shape.holes.push(new T.Path(loop(cut)))
  const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:24})
  geo.rotateX(-PI/2);mesh(geo,c,0,y-h,0)
 }
 function ellipse(x,z,a,b,n=64,angle=0){
  return Array.from({length:n},(_,i)=>{
   const t=TAU*i/n,u=a*cos(t),v=b*sin(t)
   return [x+u*cos(angle)+v*sin(angle),z+v*cos(angle)-u*sin(angle)]
  })
 }
 function disk(c,x,y,z,a,b,h,angle=0,n=56){
  mesh(new T.CylinderGeometry(1,1,h,n).scale(a,1,b),c,x,y-h/2,z,angle)
 }
 function sign(text,x,y,z,w,h,ang=PI,bg=P.deep,fg=P.chalk,sub=''){
  if(runtime)return runtime.sign(text,x,y,z,w,h,ang,bg,fg,sub)
  labels.push([name,text,x,y,z,w,h,ang,bg,fg])
 }
 function ammonite(color,x,y,z,r){
  const spiral=t=>{const a=1.32+t*PI*4.34,d=r*Math.exp((t-1)*2.32);return [x-d*cos(a),y+d*sin(a),z]}
  const p=Array.from({length:73},(_,j)=>spiral(j/72))
  tube(color,p,r*.049,90)
  for(let j=33;j<=72;j+=2)rod(color,spiral(j/72),spiral((j-32)/72),r*.022)
 }
 function figure(x,y,z,yaw=0,shirt=P.rust,size=1){
  if(runtime){rand();rand();rand();rand();return}
  const mat=[P.ink,'#49535d','#586060','#876b52'][Math.floor(rand()*4)],skin=['#e7b187','#bb805a','#d79c74'][Math.floor(rand()*3)]
  const a=cos(yaw),b=sin(yaw),p=(u,h,v)=>[x+size*(a*u+b*v),y+h*size,z+size*(a*v-b*u)]
  const step=rand()*.23
  for(const s of [-1,1]){
   const ankle=p(s*.115,.116,s*step),knee=p(s*.112,.48,.035+s*step*.57),elbow=p(s*.275,1.04,-s*step*.75)
   rod(mat,ankle,knee,.069*size,.086*size);rod(mat,knee,p(s*.093,.854,0),.083*size,.11*size)
   ball(P.ink,...p(s*.115,.072,s*step+.049),.089*size,.071*size,.159*size,yaw,8)
   rod(shirt,p(s*.167,1.329,0),elbow,.091*size,.07*size)
   rod(skin,elbow,p(s*.252,.84,.075-s*step),.067*size,.048*size)
  }
  cyl(shirt,...p(0,1.09,0),.207*size,.552*size,9,.231*size)
  ball(shirt,...p(0,1.34,0),.24*size,.109*size,.194*size,yaw,9)
  cyl(skin,...p(0,1.452,0),.089*size,.134*size,8)
  ball(skin,...p(0,1.59,.02),.15*size,.182*size,.153*size,yaw,9)
  ball(P.dark,...p(0,1.694,-.018),.164*size,.11*size,.171*size,yaw,9)
  for(const s of [-1,1]){
   ball(P.ink,...p(s*.062,1.606,.157),.012*size,.018*size,.009*size,yaw,6)
   ball(skin,...p(s*.148,1.565,.001),.025*size,.049*size,.04*size,yaw,7)
  }
  ball(skin,...p(0,1.569,.168),.024*size,.032*size,.024*size,yaw,7)
  if(rand()>.67)ball(P.dark,...p(0,1.694,-.15),.089*size,.087*size,.093*size)
 }
 function plant(x,y,z,h=1,n=11){
  for(let i=0;i<n;i++){
   const a=i*2.4,L=h*(.55+.47*rand()),r=L*(.25+.67*rand()),w=L*(.062+.049*rand())
   const pt=(t,s)=>[x+cos(a)*r*t-sin(a)*s,y+L*t*(1.68-1.03*t),z+sin(a)*r*t+cos(a)*s]
   grid([P.leaf,P.pine,P.lime,P.green][i%4],Array.from({length:7},(_,j)=>{
    const t=j/6,d=w*sin(PI*t)**.71,m=pt(t,0);m[1]+=d*.37
    return [pt(t,-d),m,pt(t,d)]
   }))
  }
 }
 function tree(x,y,z,h=4,salt=0){
  const a=rand()*TAU
  rod('#785943',[x,y,z],[x+.13,y+h*.67,z],h*.031,h*.013)
  for(let j=0;j<7;j++){
   const u=a+j*2.4,r=h*(j?(.15+.13*rand()):.021),t=h*(j?.61+.2*rand():.89),d=h*(.195+rand()*.082)
   const q=[x+r*cos(u),y+t,z+r*sin(u)]
   rod('#785943',[x+.07,y+h*.38,z],q,h*.017,.022)
   const pal=salt%3===0?['#78934c','#99ae58','#adba66']:salt%3===1?['#547b4e','#719454','#95a95a']:['#426e52','#608852','#7c9e59']
   gem(pal[j%3],...q,d,d*(.76+rand()*.27),d*.91,u)
   gem(pal[(j+1)%3],q[0]+.26*d,q[1]+.52*d,q[2],.73*d,.62*d,.71*d,u)
  }
 }
 return {playable:!!runtime,fixture:runtime?.fixture||(()=>{}),T,PI,TAU,cos,sin,P,mesh,layer,box,cyl,ball,gem,rod,tube,beam,grid,slab,ellipse,disk,sign,ammonite,figure,plant,tree,rand,between,groups,labels}
}
if(typeof module!=='undefined')module.exports=museumTools;
