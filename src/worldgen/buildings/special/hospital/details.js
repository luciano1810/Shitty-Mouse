// Furniture and low-poly figures, built at the game's world scale.
function hospitalDetails(k){
 const {T,C,pi,box,cyl,orb,line,mesh,slab,sign,cross,ring}=k
 const {porcelain:white,ink,deep,teal,steel,leaf,jade,pine,wood,oak,pearl,foam}=C
 // 只有原生渲染器需要细部。平面碰撞与破坏仍归属于同一件家具。
 const live=k.playable&&T
 const edge=(c,x,y,z,w,h,d,a=0,r)=>mesh(c,k.forms.bevel(w,h,d,r),x,y,z,a)
 function cushion(c,x,y,z,w,h,d,tilt=0){
  let g=k.forms.cushion(w,h,d)
  if(tilt)g=g.clone().rotateX(tilt)
  g.userData.hospitalFabric=true
  mesh(c,g,x,y,z)
 }
 function wheel(x,y,z,r){
  line(ink,[x-r*.38,y,z],[x+r*.38,y,z],r,14)
  line(steel,[x-r*.43,y,z],[x+r*.43,y,z],r*.59,12)
  line(pearl,[x-r*.49,y,z],[x+r*.49,y,z],r*.28,8)
 }
 function chairRow(x,y,z,count,dir,c){
  const timber=c===wood
  box(steel,x,y+.34,z,count*.62-.08,.07,.14)
  for(const s of [-1,1]){
   const u=x+s*(count===1?.192:count*.31-.29)
   edge(ink,u,y+.181,z,.069,.342,.092)
   edge(steel,u,y+.046,z,.116,.064,.562)
   for(const a of [-1,1])edge(ink,u,y+.012,z+a*.219,.102,.024,.093)
  }
  for(let j=0;j<count;j++){
   const u=x+.62*(j-(count-1)/2),v=z-.232*dir
   if(timber){
    for(const a of [-1,0,1])edge(c,u,y+.454,z+.167*a,.566,.124,.158)
    mesh(c,k.forms.bevel(.566,.514,.097).clone().rotateX(-dir*.092),u,y+.736,v)
   }else{
    edge(deep,u,y+.396,z,.507,.067,.462)
    cushion(c,u,y+.46,z,.568,.122,.51)
    cushion(c,u,y+.736,v,.568,.527,.108,-dir*.092)
   }
   for(const s of [-1,1]){
    line(steel,[u+.19*s,y+.373,z],[u+.19*s,y+.402,v],.019)
    line(steel,[u+.19*s,y+.402,v],[u+.19*s,y+.675,v-dir*.048],.019)
   }
  }
  for(let j=0;j<=count;j++){
   const u=x+.62*(j-count/2)
   line(steel,[u,y+.34,z],[u,y+.58,z-.114*dir],.018)
   edge(steel,u,y+.593,z,.054,.047,.37)
   edge(timber?wood:deep,u,y+.62,z,.069,.033,.366)
  }
 }
 function display(x,y,z,a){
  const p=(u,h,d)=>[x+u*Math.cos(a)+d*Math.sin(a),y+h,z-u*Math.sin(a)+d*Math.cos(a)]
  const b=(c,u,h,d,w,v,t)=>box(c,...p(u,h,d),w,v,t,a)
  edge(ink,...p(0,.023,0),.305,.046,.217,a)
  b(steel,0,.166,-.039,.066,.287,.055)
  edge(ink,...p(0,.411,0),.625,.392,.062,a)
  b(deep,0,.414,.032,.57,.321,.007)
  b(teal,0,.535,.037,.566,.075,.005)
  for(const [w,h] of [[.043,.012],[.012,.043]])b(C.led,-.235,.536,.041,w,h,.004)
  b(pearl,-.071,.534,.041,.212,.014,.004)
  for(let j=0;j<4;j++){
   const h=.456-.054*j
   b(j?foam:C.lemon,-.236,h,.039,.023,.023,.005)
   b(pearl,-.111,h,.039,.134+j%2*.056,.013,.005)
   b(C.led,.132,h,.039,.165-j%2*.074,.013,.005)
   b(steel,0,.492-j*.025,-.032,.167,.009,.006)
  }
  b(foam,.243,.233,.032,.025,.007,.005)
  edge(ink,...p(0,.015,.231),.445,.026,.161,a)
  for(let row=0;row<3;row++)b(steel,0,.03,.181+row*.046,.395,.005,.022)
 }
 function drip(x,y,z){
  for(let j=0;j<3;j++){
   const a=j*2.094,u=x+.256*Math.sin(a),v=z+.256*Math.cos(a)
   line(steel,[x,y+.119,z],[u,y+.074,v],.021)
   wheel(u,y+.041,v,.041)
  }
  cyl(steel,x,y+.594,z,.025,1.074,12)
  cyl(steel,x,y+1.536,z,.016,.834,10)
  for(const h of [.122,1.117])cyl(deep,x,y+h,z,.041,.067,12)
  line(steel,[x-.188,y+1.95,z],[x+.188,y+1.95,z],.015,10)
  for(const s of [-1,1]){
   const u=x+s*.188
   line(steel,[u,y+1.95,z],[u,y+1.906,z],.01)
   line(steel,[u,y+1.906,z],[u-s*.043,y+1.906,z],.01)
   line(steel,[u-s*.043,y+1.906,z],[u-s*.043,y+1.935,z],.01)
  }
  const u=x+.145
  line(foam,[u,y+1.926,z],[u,y+1.848,z],.017)
  mesh(foam,k.forms.loft('y',[[-.155,.046,.018],[-.119,.081,.044],[.097,.082,.046],
    [.123,.075,.043],[.155,.034,.018]],12,.61),u,y+1.75,z)
  edge(white,u,y+1.783,z,.169,.103,.097)
  for(const s of [-1,1])for(let j=0;j<3;j++)
   box(j?steel:teal,u,y+1.809-.024*j,z+s*.05,j?.074:.108,.009,.003)
  cyl(deep,u,y+1.594,z,.025,.035,10)
  cyl(pearl,u,y+1.529,z,.017,.098,10)
  const hose=[[.145,1.486],[.147,1.29],[.129,1.096],[.068,.942],[.031,.881]]
  for(let j=1;j<hose.length;j++){
   const p=i=>[x+hose[i][0],y+hose[i][1],z+.016]
   line(C.water,p(j-1),p(j),.007,6)
  }
  edge(white,x+.032,y+.854,z,.071,.077,.069)
  box(teal,x+.032,y+.854,z-.036,.049,.043,.006)
 }
 function wardBed(x,y,z,trolley){
  for(const s of [-1,1])for(const t of [-1,1]){
   const a=x+s*.404,b=z+t*.755
   wheel(a,y+.096,b,.095)
   cyl(steel,a,y+.196,b,.042,.147,10)
   edge(steel,a,y+.159,b,.126,.067,.109)
   if(t<0)edge(C.red,a,y+.183,b-.073,.081,.031,.079)
  }
  slab(steel,x,y+.295,z,.967,.109,1.834)
  for(const s of [-1,1]){
   for(const t of [-1,1])line(steel,[x+t*.286,y+.313,z+s*.66],[x+t*.286,y+.584,z-s*.66],.04)
   const b=z+s*1.045,a=x+s*.543
   edge(white,x,y+.784,b,1.1,.556,.091)
   edge(teal,x,y+1.039,b,1.116,.067,.119)
   for(let i=-1;i<=1;i++){
    cyl(steel,a,y+.808,z+i*.52,.018,.387,10)
    cyl(deep,a,y+.687,z+i*.52,.03,.082,10)
   }
   line(steel,[a,y+.989,z-.59],[a,y+.989,z+.59],.025,10)
   edge(steel,a,y+.803,z,.031,.039,1.045)
   for(const t of [-1,1]){
    edge(teal,a,y+.989,z+t*.564,.056,.055,.086)
    edge(steel,x+t*.376,y+.95,b+s*.046,.209,.047,.016)
   }
  }
  slab(white,x,y+.613,z,1.098,.121,2.133,.08)
  cushion(foam,x,y+.748,z,1.018,.168,1.986)
  cushion(white,x,y+.892,z+.702,.78,.158,.456,-.097)
  if(!trolley){
   cushion('#90c4cd',x,y+.884,z-.354,1.029,.145,1.256)
   cushion('#c3e4e3',x,y+.932,z+.17,1.024,.084,.172)
   edge(C.water,x,y+.971,z+.127,.946,.007,.015)
  }
  // 十字是一块连续的嵌件，正面没有共面重叠。
  const p=[[-1,-.323],[-.323,-.323],[-.323,-1],[.323,-1],[.323,-.323],[1,-.323],
   [1,.323],[.323,.323],[.323,1],[-.323,1],[-.323,.323],[-1,.323]]
  const mark=new T.Shape(p.map(([u,v])=>new T.Vector2(u*.15,v*.15)))
  mesh(C.signal,new T.ExtrudeGeometry(mark,{depth:.029,bevelSegments:2,bevelThickness:.005,bevelSize:.005}),x,y+.78,z-1.122)
 }
 function ctUnit(x,y,z){
  const h=y+1.49
  slab(pearl,x,y+.155,z,2.66,.31,1.368,.29)
  // 多段回转截面把外壳、凹槽、发光内衬和检查孔接在一起。
  function hoop(c,profile){
   const points=[...profile,profile[0]].map(p=>new T.Vector2(...p))
   mesh(c,new T.LatheGeometry(points,72).rotateX(pi/2),x,h,z)
  }
  hoop(white,[[.79,-.386],[1.384,-.407],[1.45,-.373],[1.491,-.287],[1.491,.287],
    [1.45,.373],[1.384,.407],[.79,.386],[.736,.341],[.736,-.341]])
  for(const s of [-1,1]){
   const band=(c,r,t,d)=>hoop(c,[[r-t/2,s*(d-.049)],[r-t/2,s*d],[r+t/2,s*d],[r+t/2,s*(d-.049)]])
   band(teal,1.132,.122,.421)
   band(steel,1.045,.012,.406)
   band(steel,1.218,.013,.411)
  }
  hoop(steel,[[.673,-.436],[.73,-.449],[.792,-.422],[.834,-.384],[.834,.384],[.792,.422],[.73,.449],[.673,.436]])
  hoop(C.led,[[.656,-.456],[.685,-.447],[.685,.447],[.656,.456]])
  hoop(pearl,[[.646,-.402],[.666,-.451],[.666,.451],[.646,.402]])
  for(const a of [-1,1]){
   edge(steel,x+a*.913,h,z-.404,.012,.153,.015)
   edge(C.led,x+a*.915,h,z-.417,.012,.085,.012)
  }
  slab(steel,x,y+.09,z-1.472,.586,.18,1.322,.095)
  slab(steel,x,y+.455,z-1.42,.45,.74,1.22,.1)
  edge(deep,x,y+.737,z-1.42,.472,.085,1.177)
  edge(pearl,x,y+.815,z-1.42,.526,.09,1.103)
  // 滑台在孔底上方通过，板角按内圈半径让开。
  edge(pearl,x,y+.91,z-1.42,.469,.129,1.023)
  slab(white,x,y+1.016,z-1.15,.716,.091,2.925,.159)
  cushion(foam,x,y+1.102,z-1.15,.634,.084,2.84)
  for(const s of [-1,1]){
   edge(steel,x+s*.272,y+.957,z-1.58,.026,.028,1.654)
   edge(deep,x+s*.21,y+.824,z-2.03,.022,.092,.016)
  }
  const u=x+1.122
  edge(deep,u,h+.02,z-.434,.47,.337,.077)
  box(C.water,u,h+.032,z-.475,.402,.252,.011)
  for(let j=0;j<4;j++)box(j?foam:C.led,u-.046,h+.113-j*.053,z-.483,.223-j%2*.085,.019,.006)
  for(const j of [-1,0,1])box(j===0?C.lemon:C.led,u+.131,h+.032+j*.065,z-.483,.051,.04,.006)
  box(C.led,u+.166,h-.124,z-.472,.051,.011,.006)
 }
 let seed=125
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 function bush(x,y,z,r,c){
  orb(c||[C.green,jade,leaf,pine][Math.floor(rand()*4)],x,y,z,r,r*(.68+rand()*.34),r*.85,0,rand()*3)
 }
 function tree(x,y,z,h=3.2,pot=true){
  if(pot)cyl(white,x,y+.24,z,.59,.48,live?24:12,.47)
  if(live&&pot){
   ring(pearl,x,y+.473,z,.573,.047,.051,24)
   cyl('#685244',x,y+.486,z,.547,.019,24)
   ring(steel,x,y+.043,z,.478,.026,.043,24)
   for(let i=0;i<8;i++){
    const a=i*2.4
    orb(i%3?C.green:jade,x+.297*Math.sin(a),y+.513,z+.297*Math.cos(a),.126,.066,.075,0,a)
   }
  }
  const top=y+h*.73
  cyl(wood,x,(top+y)/2,z,.066*h/3,top-y,8,.12*h/3)
  for(let i=0;i<5;i++){
   const a=i*2.4,u=Math.sin(a)*h*.18,v=Math.cos(a)*h*.17
   const yy=top-i*.051*h
   line(wood,[x,y+.27*h,z],[x+u,yy,z+v],.05)
   bush(x+u,yy+.09*h,z+v,h*.22,[leaf,jade,C.green,pine,leaf][i])
  }
  bush(x,top+h*.162,z,h*.231,C.green)
 }
 function planter(x,y,z,w,d=.95){
  slab(white,x,y+.235,z,w,.47,d,d/2)
  slab(pine,x,y+.47,z,w-.12,.08,d-.12,d/2)
  if(k.border){
   // Keep the original five random draws per bush for later roof plantings.
   for(let i=-w/2+.34;i<w/2-.1;i+=.44)for(let j=0;j<5;j++)rand()
   slab(deep,x,y+.066,z,w+.014,.097,d+.012,d/2)
   slab(steel,x,y+.43,z,w+.034,.061,d+.034,d/2)
   slab(oak,x,y+.478,z,w+.047,.043,d+.047,d/2)
   k.border(x,y+.505,z,w-.26,d-.1,.53)
   return
  }
  for(let i=-w/2+.34;i<w/2-.1;i+=.44)bush(x+i,y+.6,z+(rand()-.5)*.19,.3+.24*rand())
 }
 function person(x,y,z,a=0,c=C.coral,doc=false){
  if(k.playable)return k.actor(x,y,z,a,c,doc)
  const ca=Math.cos(a),sa=Math.sin(a),skin=rand()>.4?'#e4b18d':'#b98563'
  const p=(u,h,v)=>[x+ca*u+sa*v,y+h,z-sa*u+ca*v]
  for(const s of [-1,1]){
   line(ink,p(.11*s,.11,s*.08),p(.09*s,.84,0),.085)
   box(ink,...p(.11*s,.06,s*.08+.049),.157,.12,.286,a)
   line(c,p(.17*s,1.29,0),p(s*.25,1.012,.067),.084)
   line(skin,p(s*.25,1.012,.067),p(s*.21,.816,.11),.062)
  }
  cyl(c,x,y+1.059,z,.205,.661,8,doc?.256:.184)
  cyl(skin,x,y+1.521,z,.144,.315,10)
  cyl(doc?white:ink,x,y+1.659,z,.158,.119,10)
  for(const s of [-1,1])orb(ink,...p(.064*s,1.566,.134),.014,.022,.015)
  if(!doc)box(ink,...p(0,1.58,-.104),.197,.15,.087,a)
  else box(teal,...p(0,1.666,.158),.159,.033,.019,a)
  if(doc){
   box(teal,...p(0,1.24,.207),.049,.271,.018,a);box(C.led,...p(.112,1.193,.173),.092,.072,.02,a)
   box(foam,...p(0,1.49,.145),.21,.12,.04,a)
  }
 }
 function bench(x,y,z,count=3,dir=1,c=teal){
  if(live)return chairRow(x,y,z,count,dir,c)
  box(steel,x,y+.34,z,count*.62-.08,.07,.14)
  for(const s of [-1,1]){
   const q=x+s*(count*.31-.29)
   box(ink,q,y+.18,z,.065,.354,.09);box(steel,q,y+.047,z,.12,.07,.57)
  }
  for(let j=0;j<count;j++){
   const u=x+.62*(j-(count-1)/2)
   slab(c,u,y+.455,z,.568,.13,.51,.07,3)
   if(T)mesh(c,new T.BoxGeometry(.568,.52,.097).rotateX(-dir*.092),u,y+.736,z-.232*dir)
   box(steel,u+.29,y+.495,z-.115*dir,.035,.229,.047)
   box(steel,u+.29,y+.617,z,.043,.046,.37)
  }
 }
 function monitor(x,y,z,a=0){
  if(live)return display(x,y,z,a)
  box(ink,x,y+.035,z,.305,.052,.217,a)
  box(steel,x,y+.192,z,.062,.34,.071,a)
  box(ink,x,y+.411,z,.625,.392,.054,a)
  box(C.water,x+.031*Math.sin(a),y+.411,z+.031*Math.cos(a),.562,.319,.012,a)
  for(let i=0;i<3;i++)box(i?foam:C.led,x+.04*Math.sin(a),y+.51-i*.084,z+.04*Math.cos(a),i?.344:.48,.025,.015,a)
 }
 function iv(x,y,z){
  if(live)return drip(x,y,z)
  for(let j=0;j<3;j++){const a=j*2.094;line(steel,[x,y+.12,z],[x+.29*Math.sin(a),y+.06,z+.29*Math.cos(a)],.024)}
  cyl(steel,x,y+1,z,.023,1.9,8)
  box(steel,x,y+1.952,z,.411,.028,.039)
  box(foam,x+.145,y+1.754,z,.17,.334,.105)
  box(white,x+.145,y+1.784,z,.173,.102,.113)
  line(C.water,[x+.145,y+1.59,z],[x+.095,y+.68,z+.012],.009)
 }
 function bed(x,y,z,trolley=false){
  if(live)return wardBed(x,y,z,trolley)
  for(const u of [-.404,.404])for(const v of [-.755,.755]){
   const a=x+u,b=z+v
   line(ink,[a-.04,y+.114,b],[a+.04,y+.114,b],.095,10)
   line(steel,[a-.042,y+.114,b],[a+.042,y+.114,b],.048,10)
   cyl(steel,a,y+.217,b,.042,.176,6)
  }
  slab(steel,x,y+.295,z,.967,.109,1.834)
  for(const s of [-1,1]){
   line(steel,[x-.286,y+.3,z+s*.66],[x-.286,y+.6,z-s*.66],.041)
   line(steel,[x+.286,y+.3,z+s*.66],[x+.286,y+.6,z-s*.66],.041)
   box(white,x,y+.784,z+s*1.045,1.1,.556,.091)
   box(teal,x,y+1.039,z+s*1.045,1.116,.067,.119)
   for(let i=-1;i<=1;i++)cyl(steel,x+s*.543,y+.8,z+.52*i,.022,.4,7)
   box(steel,x+s*.543,y+1,z,.043,.047,1.204)
  }
  slab(white,x,y+.613,z,1.098,.121,2.133,.08)
  slab(foam,x,y+.747,z,1.018,.173,2,.088)
  slab(white,x,y+.859,z+.718,.782,.133,.451,.142)
  if(!trolley)slab('#90c4cd',x,y+.873,z-.368,1.032,.135,1.265,.063)
  cross(x,y+.78,z-1.115,.3,C.signal)
 }
 function station(x,y,z,label,w=4.2,contents){
  slab(wood,x,y+.54,z,w,1.06,1.55,.61)
  slab(white,x,y+.824,z,w+.03,.53,1.59,.62)
  slab(C.led,x,y+.2,z,w+.03,.038,1.56,.63)
  slab(pearl,x,y+1.12,z,w+.12,.085,1.68,.66)
  sign(label,x,y+.829,z-.812,w*.57,.435,pi,deep)
  for(const s of [-1,1])monitor(x+s*w*.272,y+(live?1.163:1.17),z,.1*s)
  if(k.playable)contents?.(x,y+1.164,z)
  person(x+.45,y,z+1.187,pi,white,true)
 }
 function scanner(x,y,z){
  if(live)return ctUnit(x,y,z)
  slab(pearl,x,y+.155,z,2.66,.31,1.368,.29)
  for(const [r,s,d,t,c] of [[1.231,.52,.814,0,white],[1.132,.122,.84,0,teal],[.747,.142,.881,0,steel],[.653,.048,.914,0,C.led]]){
   if(T)mesh(c,new T.LatheGeometry([[r-s/2,-d/2],[r-s/2,d/2],[r+s/2,d/2],[r+s/2,-d/2],[r-s/2,-d/2]].map(p=>new T.Vector2(...p)),48).rotateX(pi/2),x,y+1.49,z+t)
  }
  slab(steel,x,y+.45,z-1.42,.45,.9,1.22)
  slab(white,x,y+.91,z-1.15,.72,.13,2.925)
  slab(foam,x,y+1,z-1.15,.64,.08,2.84)
  box(deep,x+1.122,y+1.51,z-.434,.471,.336,.071)
  box(C.led,x+1.122,y+1.51,z-.477,.352,.21,.018)
 }
 function car(x,y,z,a=0,ambulance=false,c=C.coral){
  const q=(u,h,v)=>[x+u*Math.cos(a)+v*Math.sin(a),y+h,z-u*Math.sin(a)+v*Math.cos(a)]
  const b=(c,u,h,v,w,d,l)=>box(c,...q(u,h,v),w,d,l,a)
  if(ambulance)c=white
  b(c,0,.595,0,1.704,.646,3.99)
  b(ink,0,1.068,-.05,1.535,.722,2.69)
  b(c,0,1.439,-.164,1.596,.122,2.403)
  for(const s of [-1,1]){
   b(c,s*.751,1.052,-.322,.078,.682,.143)
   b(C.light,s*.548,.624,2.008,.38,.195,.057)
   b(C.red,s*.548,.688,-2.014,.352,.151,.042)
   for(const v of [-1.261,1.261]){
    line(ink,q(s*.68,.348,v),q(s*.907,.348,v),.334,14)
    line(steel,q(s*.906,.348,v),q(s*.928,.348,v),.182,12)
   }
  }
  if(ambulance){
   b(white,0,1.251,-.795,1.775,1.702,2.562)
   b(C.red,0,.94,-.795,1.789,.178,2.574)
   b('#197abb',0,1.688,.773,.909,.205,.347)
   for(const s of [-1,1])cross(...q(.895*s,1.569,-.814),.634,C.red,a+s*pi/2)
  }
 }
 const api={edge,bush,tree,planter,person,bench,monitor,iv,bed,station,scanner,car}
 // 一个座排、一张病床和一座检查仪各自拥有一个可损坏的库存槽。
 if(k.playable)for(const [name,kind] of Object.entries({tree:'planter',planter:'planter',bench:'bench',
  iv:'rack',bed:'bed',station:'counter',scanner:'workstation'})){
  const draw=api[name]
  api[name]=(...args)=>{
   const [x,y,z]=args
   k.fixture(name,kind,x,z,args)
   draw(...args)
   k.fixture()
  }
 }
 return api
}
if(typeof module!=='undefined')module.exports=hospitalDetails
