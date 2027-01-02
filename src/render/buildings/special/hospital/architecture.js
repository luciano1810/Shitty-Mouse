function hospitalShell(k,plan){
 const {levels,west,east,outline}=plan
 const garden=k.playable?plan.gardenLevel:3
 const {C,T,pi,layer,mesh,box,cyl,orb,line,segment,sign,slab,band,path,inset,cross,ring,tree,bush,planter,person,bench}=k
 const {porcelain:white,deep,teal,ink,steel,wood,oak,light,pearl}=C
 function floor(c,rect,y,h){
  const [x,z]=rect[0]<0?[-9.01,1.374]:[14.1,1.138]
  const hole=k.playable?plan.cuts(rect[0]<0,levels.indexOf(y)):y>levels[0]&&y<levels[9]?path([x,z,2.74,3.87,.05],0,2,1):null
  const profile=path(rect,0,14,1),cuts=hole?.length?hole:null
  const soffit=k.playable&&h>.2?.018:0
  k.solid(c,profile,y-(h-soffit)/2,h-soffit,cuts)
  if(soffit)k.solid(pearl,profile,y-h+soffit/2,soffit,cuts)
 }
 // A continuous changing section, deepest near the corners, reveals a warm underside.
 function rim(i,rect,y,isWest){
  const [cx,cz,w,d]=rect,roof=i===9
  const phase=(x,z)=>(x-cx)*4.27/w+1.69*(z-cz)/d+(i<5?i*.58:i*.37)+(isWest?1.7:0)
  const rise=(x,z)=>.5+.5*Math.sin(phase(x,z))
  const hi=(x,z)=>y+(roof?.87:i===5?.6:.46)+rise(x,z)*(i===4||i===2||roof?.93:.51)
  const lo=(x,z)=>y-.41-.38*rise(x,z)
  const opening=i<=garden?(a,b)=>Math.abs(a[0]-b[0])<.001&&Math.abs(a[0]-(cx+(isWest?1:-1)*w/2))<.1
    &&(k.playable?Math.max(a[1],b[1])> -5.63&&Math.min(a[1],b[1])< -2.11:(a[1]+b[1])/2>-5.82&&(a[1]+b[1])/2<-2.03):null
  band(white,rect,lo,hi,0,.23,opening)
  band(pearl,rect,(x,z)=>lo(x,z)-.062,lo,.035,.81)
  band(wood,rect,(x,z)=>lo(x,z)-.115,(x,z)=>lo(x,z)-.058,.15,.63)
  band(i%2===0?C.led:light,rect,(x,z)=>lo(x,z)-.043,(x,z)=>lo(x,z)+.03,-.006,.047)
  band(pearl,rect,hi,(x,z)=>hi(x,z)+.048,-.016,.265,opening)
  band(steel,rect,y-.34,y-.058,.24,.65)
  if(i===4||i===2||roof)band(teal,rect,(x,z)=>hi(x,z)-.097,(x,z)=>hi(x,z)-.045,-.01,.043,opening)
 }
 function facade(rect,y,h,i,isWest,entries=[]){
  const [x,z,w,d,r]=rect
  const front=z-d/2,step=i===4&&!isWest
  const nearDoor=(a,b)=>{
   const u=(a[0]+b[0])/2,v=(a[1]+b[1])/2
   return (Math.abs(v-front)<.12&&entries.some(([p,s])=>Math.abs(u-p)<s/2+.05))
    ||(i>=1&&i<=3&&Math.abs(u-(x+(isWest?1:-1)*w/2))<.05&&v>-5.62&&v<-2.14)
  }
  // Glass is panelled separately so that the ground-floor doors and skybridges stay open.
  const points=path(rect,0,12,1)
  let j=0
  for(let n=0;n<points.length;n++){
   const start=points[n],end=points[(n+1)%points.length]
   const dx=end[0]-start[0],dz=end[1]-start[1],len=Math.hypot(dx,dz),u=dz/len,v=-dx/len
   const count=Math.max(1,Math.ceil(len/1.49))
   for(let t=0;t<count;t++,j++){
    const p=[start[0]+t*dx/count,start[1]+t*dz/count],endPoint=[p[0]+dx/count,p[1]+dz/count]
    for(const [a,b] of k.playable?plan.intervals(p,endPoint,isWest,i):[[p,endPoint]]){
    const q=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    if(!k.playable&&nearDoor(a,b))continue
    const angle=Math.atan2(u,v),l=Math.hypot(b[0]-a[0],b[1]-a[1])
    const glass=i===0||step?C.window:i>4||j%7!==0?C.glass:C.window
    const warm=(j+i*4)%11<4&&i!==4&&!(v>.9&&i>3&&Math.abs(q[0]-10)<3.88)
    if(!i&&k.glazing)k.glazing(glass,q[0],y+h/2,q[1],l,h-.016,angle)
    else segment(k.playable&&warm?C.litPane:glass,a,b,y+h/2,h-.016,.039)
    // Follow the actual cut pane edges, including the radius at the ends.
    // Keep the doors, eye line and the opening across the two wings clear.
    if(k.playable&&i===0){
     const face=(c,t,hh,d,off=0)=>box(c,q[0]+u*off,y+t,q[1]+v*off,l,hh,d,angle)
     const court=isWest?u>.97:u<-.97
     const entry=v<-.96
     face(deep,.216,.412,.118)
     face(steel,.441,.046,.147)
     face(court?teal:ink,3.677,.207,.153)
     face(C.brass,3.546,.035,.136)
     // Silk-screened safety stripe interrupted at each glazing bead.
     box(court?C.foam:teal,q[0]+u*.025,y+1.102,q[1]+v*.025,l*.965,.109,.016,angle)
     if(len>1&&j%2===0){
      const fin=(c,dx,t,w,hh,d)=>box(c,a[0]+u*dx,y+t,a[1]+v*dx,w,hh,d,angle)
      fin(ink,.087,2.24,.174,4.46,.182)
      fin(court?oak:white,.187,2.29,.131,3.62,.057)
      fin(deep,.097,.45,.231,.886,.261)
      fin(C.brass,.112,.904,.219,.048,.232)
      fin(C.light,.222,3.127,.064,.49,.024)
     }
     if(!entry){
      face(court?wood:deep,4.105,.524,.088)
      for(const t of [3.915,4.093,4.271])face(court?oak:steel,t,.052,.121,.064)
     }
    }
    if(len>1||j%2===0){
     box(ink,a[0],y+h/2,a[1],.054,h,.097,angle)
     box(steel,a[0]+u*.052,y+h/2,a[1]+v*.052,.029,h,.042,angle)
     // Retainer at the end of the mullion, kept on the cut panel.
     if(i<2)box(ink,a[0]+u*.028,y+h-.089,a[1]+v*.028,.072,.108,.109,angle)
    }
    // A rhythm of fins on the blind flanks and a finer transom below the sill.
    if(i>0&&i!==4&&len>1&&Math.abs(u)>.6){
     box(i>=5?white:oak,a[0]+u*.183,y+h*.5,a[1]+v*.183,.098,h-.23,.39,angle)
    }
    if(i>0){
     segment(ink,a,b,y+1.054,.047,.089)
     segment(steel,a,b,y+h-.852,.039,.087)
     if((j+i*5)%13<4&&len>1&&!(v>.9&&i>3&&Math.abs(q[0]-10)<3.88)){
      for(const s of [-.32,0,.32])box((j+i)%4?C.linen:oak,q[0]-u*.23+dx/count*s,y+h*.51,q[1]-v*.23+dz/count*s,l*.294,h-.65,.052,angle)
     }
     if((j+3*i)%9<5)box((j+i)%3?C.lamp:C.light,q[0]-u*.13,y+h-.969,q[1]-v*.13,l*.932,.072,.097,angle)
     if(!k.playable&&warm){
      box('#ffbc69',q[0]-u*.312,y+h*.49,q[1]-v*.312,l*.992,h*.673,.024,angle)
     }
    }
    }
   }
  }
  for(const [u,s,label,color] of entries){
   for(const a of [-1,1]){
    box(deep,u+a*s*.5,y+1.74,front,.143,3.48,.234)
    box(C.clear,u+a*s*.36,y+1.69,front,s*.25,3.32,.081)
    box(steel,u+a*s*.244,y+1.69,front-.06,.038,3.33,.04)
    box(color,u+a*s*.36,y+1.16,front-.063,s*.255,.087,.04)
    if(k.playable){
     box(steel,u+a*s*.235,y+1.39,front,.041,2.78,.072)
    }
   }
   box(color,u,y+3.21,front,s+.19,.82,.32)
   sign(color===C.red?'EMERGENCY':color===teal?'OUTPATIENT':k.playable?'WEST CLINIC':'CITY GALLERY',u,y+3.047,front-.172,s*.72,.264,pi,C.white)
   box(C.clear,u,y+(h+3.67)/2,front,s,h-3.67,.05)
   slab(white,u,y+3.783,front-1.12,s+1.36,.242,2.722,.665)
   slab(color,u,y+3.67,front-1.112,s+1.33,.32,2.724,.67)
   sign(label,u,y+3.731,front-2.492,s*.914,.425,pi,C.white,color)
   if(k.playable){
    // The old light was fully inside the canopy. Expose the diffuser below the slats.
    slab(deep,u,y+3.49,front-1.206,s+.864,.056,2.338,.418)
    const count=Math.floor((s+.21)/.152)
    for(let j=0;j<count;j++){
     box(j%3===0?oak:wood,u+(j-(count-1)*.5)*.152,y+3.433,front-1.238,.105,.073,1.682)
    }
    for(const dir of [-1,1]){
     const a=u+dir*s*.5
     box(steel,a,y+1.733,front-.164,.218,3.426,.163)
     box(color,a,y+.422,front-.192,.247,.82,.181)
     box(pearl,a,y+.848,front-.195,.253,.046,.183)
     box(deep,a,y+1.347,front-.264,.148,.389,.065)
     box(C.led,a,y+1.442,front-.302,.083,.04,.016)
     box(ink,a,y+1.294,front-.302,.093,.116,.016)
     for(const v of [.177,2.68])box(steel,u+dir*.365*s,y+v,front-.069,.24*s,.044,.044)
     for(let i=0;i<5;i++)box(white,u+dir*s*(.276+i*.043),y+1.163,front-.09,s*.019,.041,.015)
     box(deep,u,y+3.436,front-1.24+dir*.904,s+.39,.116,.147)
     box(light,u,y+3.369,front-1.24+dir*.904,s+.13,.034,.088)
     cross(u+dir*(s*.5-.234),y+3.046,front-.189,.29,white)
    }
    // Two folded brackets run from the jambs to the outer canopy rail.
    for(const side of [-1,1]){
     const x=u+side*(s*.5+.193)
     box(deep,x,y+1.72,front-.11,.228,3.426,.307)
     box(color,x,y+1.721,front-.28,.18,3.37,.064)
     box(C.light,x,y+2.146,front-.319,.056,1.78,.019)
     line(steel,[x,y+2.49,front-.23],[x,y+3.395,front-1.98],.064,8)
     box(deep,x,y+3.398,front-1.157,.162,.136,2.07)
     box(color,x,y+2.51,front-.322,.187,.237,.161)
    }
    box(color,u,y+4.169,front-.074,s+.714,.809,.197)
    cross(u,y+4.164,front-.188,.608,C.white)
    for(const side of [-1,1])box(C.light,u+side*(s*.25+.218),y+4.16,front-.185,s*.5-.626,.057,.033)
    box(ink,u,y+2.783,front-.139,s,.084,.108)
    box(deep,u,y+2.775,front-.224,.467,.137,.089)
    box(C.led,u,y+2.77,front-.274,.196,.034,.016)
   }else box(light,u,y+3.561,front-2.227,s,.06,.078)
  }
 }
 function plantedDeck(rect,y,first,last,step){
  const p=path(rect,.56,12,8)
  for(let j=first;j<last;j+=step){
   const [x,z]=p[j%p.length]
   if((y===levels[3]||k.playable&&y===levels[4])&&x<0&&z>-6.3&&z<-1.5)continue
   bush(x,y+.89+.21*Math.sin(j*1.84),z,.37+.122*Math.cos(j*2.622))
  }
 }
 for(let i=0;i<levels.length;i++){
  const y=levels[i],h=levels[i+1]-y,rect=outline(i)
  layer('E'+i)
  floor(i===4?C.linen:i===9?steel:C.floor,inset(rect,.094),y,i===0?.14:.32)
  if(i<=garden){
   layer('W'+i)
   floor(i===garden?oak:C.linen,inset(west,.089),y,i===0?.14:.32)
  }
  if(i>0&&i<=garden){
   layer('B'+i)
   const z=-3.87,{x:mid,width:reach}=k.playable?plan.span(i):{x:-3,width:3.94}
   box(white,mid,y-.211,z,Math.max(reach,4.2),.39,3.71)
   box(i===garden?oak:pearl,mid,y-(k.playable?.008:.013),z,reach+.006,.026,3.49)
   if(k.playable&&i===1){
    // Timber soffit within the bridge footprint. All hardware belongs to B1.
    box(ink,mid,y-.457,z,reach,.114,3.68)
    for(let r=-8;r<=8;r++){
     const w=reach/17
     box(r%3===0?oak:wood,mid+r*w,y-.556,z,w*.76,.119,3.47)
    }
    for(const side of [-1,1]){
     const edge=z+side*1.815
     box(deep,mid,y-.626,edge,reach,.47,.16)
     box(C.brass,mid,y-.861,edge,reach,.052,.191)
     box(light,mid,y-.643,z+side*1.33,reach-.18,.072,.103)
     for(const x of [mid-reach*.33,mid+reach*.33])
      box(steel,x,y-1.007,edge,.055,.342,.067)
     box(ink,mid,y-1.397,edge,3.14,.576,.128)
     box(teal,mid,y-1.397,edge+side*.072,3.055,.51,.033)
     sign(side>0?'←  西区    |    门诊  →':'←  门诊    |    西区  →',mid,y-1.397,edge+side*.098,2.78,.316,side<0?pi:0,white)
    }
   }
   for(const s of [-1,1]){
    const a=z+s*1.76
    box(teal,-3,y-.28,a,4.3,.195,.217)
    box(C.led,-3,y-.154,a+s*.085,4.25,.052,.052)
    box(C.clear,mid,y+(i===garden?.54:h/2),a,k.playable?reach:i===3?4.54:3.87,i===garden?1.08:h,.053)
    box(deep,mid,y+1.087,a,k.playable?reach:3.93,.061,.083)
    const posts=k.playable?[-.497,-1/6,1/6,.497].map(t=>mid+t*reach):[-4.85,-3.63,-2.38,-1.16]
    for(const x of posts)box(steel,x,y+(i===garden?.54:h/2),a,.052,i===garden?1.105:h,.086)
   }
   person(-3.2,y,z+.13,i%2?-pi/2:pi/2,i===1?C.coral:white,i!==1)
  }
  layer('skinE'+i)
  if(i)rim(i,rect,y,false)
  if(i<9){
   const window=k.playable?plan.glass(false,i):i===0?[10,1.05,21.91,21.64,2.72]:i===4?[10.25,1.4,18.54,17.34,4.11]:inset(rect,i===3?1.2:.82)
   facade(window,y,h,i,false,i?[]:k.playable?plan.doors:[[2.9,3.46,'急诊   24 h',C.red],[9.5,5.16,'中央医院  ·  门诊',teal]])
   if(i===0){
    for(const x of [1.3,6.02,13.38,17.91]){
     cyl(white,x,2.62,-11.37,.155,5.15,16)
     cyl(steel,x,.36,-11.37,.181,.56,16)
     if(k.playable){
      cyl(deep,x,.209,-11.37,.211,.14,16)
      cyl(teal,x,.692,-11.37,.177,.104,16)
      cyl(C.brass,x,.766,-11.37,.17,.041,16)
      cyl(steel,x,4.978,-11.37,.293,.27,16,.164)
     }
    }
    planter(15.73,y,-11.42,3.77)
    planter(19.1,y,-10.41,1.47)
    person(12.29,y,-11.94,-2.4,C.coral);person(8.22,y,-11.1,.29,ink)
    person(3.74,y,-11.47,-.23,white,true)
    for(const [x,c] of [[2.9,C.red],[9.5,teal]])box(c,x,y+.012,-11.31,1.09,.018,2.93)
   }
   if(i===3||i===4){
    plantedDeck(rect,y,1,17,1);plantedDeck(rect,y,30,45,1);plantedDeck(rect,y,65,76,1)
   }
   if(i===4){
    if(!k.playable){
    for(const x of [3.15,6.65,12.7,16.57])tree(x,y,-9.22,x===12.7?3.52:2.82)
    for(const x of [5,14.3])bench(x,y,-8.19,3,-1,wood)
    for(const x of [6,14])bench(x,y,10.91,4,1,wood)
    for(const x of [1,19.38])for(const z of [-4.24,3.92])tree(x,y,z,3.33)
    }
    const walk=k.playable?(a,b)=>a[0]<-1.48&&b[0]<-1.48&&Math.max(a[1],b[1])>-5.63&&Math.min(a[1],b[1])<-2.11:null
    band(C.clear,rect,y+.42,y+1.32,.26,.03,walk);band(steel,rect,y+1.32,y+1.363,.26,.07,walk)
   }
  }
  if(i<=garden){
   layer('skinW'+i)
   if(i)rim(i===garden?3:i,west,y,true)
   if(i<garden)facade(i===0?[-13,-2.44,16.4,14.7,3.28]:inset(west,.82),y,h,i,true,
    i?[]:k.playable?plan.westDoor:[[-13.5,4.76,'规划展览馆',deep]])
   if(i===0){
    for(const x of [-18.33,-9.42]){
     cyl(white,x,2.58,-11.02,.137,5.16,14)
     cyl(steel,x,.089,-11.02,.152,.178,14)
     cyl(ink,x,.19,-11.02,.144,.024,14)
     cyl(steel,x,5.1,-11.02,.149,.119,14)
    }
    person(-14.7,y,-11.45,.83,C.brass);planter(-17.81,y,-10.8,2.2);planter(-8.49,y,-10.65,2.81)
   }
  }
 }
 layer('skinE1')
 // The original elevated road conceals the shopfront. A second name marks the glass above its parapet.
 slab(deep,9.5,7.185,-12.174,11.44,1.842,.647,.278)
 box(C.light,9.5,6.292,-12.508,10.67,.056,.056)
 sign('中 央 医 院',8.55,7.414,-12.518,8.61,1.285,pi,C.white)
 sign('J I N G H U    C E N T R A L    H O S P I T A L',8.53,6.655,-12.518,7.384,.28,pi,C.led)
 box(C.red,13.866,7.19,-12.525,1.409,1.406,.114)
 cross(13.866,7.19,-12.628,1.071,C.light)
 layer('skinW1')
 box(deep,-13,7.17,-12.217,10.66,1.406,.514)
 sign(k.playable?'门诊西区    /    影像中心':'门诊西区    /    规划展览馆',-13,7.2,-12.491,9.811,.819,pi,C.white)
 // 饰面挂在本层，剖视时可一并隐藏。吊顶和灯槽均沿真实板洞裁开。
 for(let i of [0,2,5,6,7,8]){
  layer(k.playable?'ceiling'+(i===2?'W':'E')+i:'ceiling'+i)
  const x=i===2?-13:10,z=i===2?-3.5:1,w=i===2?16.2:20.2,d=i===2?17.2:21.4,y=levels[i+1]-.34
  if(!k.playable)slab(pearl,x,y,z,w,.12,d,3.7)
  else k.solid(pearl,path([x,z,w,d,3.7],0,14,1),y-.023,.074,plan.cuts(i===2,i+1))
  for(let j=-2;j<=2;j++){
   const u=x+j*3
   let runs=[[z-d/2+1.9,z+d/2-1.9]]
   if(k.playable)for(const [a,,b] of plan.cuts(i===2,i+1)){
    if(u+.355<=a[0]||u-.355>=b[0])continue
    runs=runs.flatMap(([l,r])=>[[l,Math.min(r,a[1]-.08)],[Math.max(l,b[1]+.08),r]]).filter(([l,r])=>r-l>.22)
   }
   for(const [l,r] of runs){
    box(white,u,y-.079,(l+r)/2,.71,.049,r-l)
    box(light,u,y-.108,(l+r)/2,.16,.022,r-l-.2)
   }
  }
 }
 layer('beacon')
 // Night beacon set into the north elevation of the wards.
 slab(white,14.67,29.98,-10.25,3.75,15.93,1.41,.653)
 slab(teal,14.67,30.09,-10.47,3.45,15.58,1.137,.54)
 box(C.signal,14.67,35.9,-11.071,2.916,2.9,.107)
 cross(14.67,35.9,-11.159,2.23,C.light)
 for(let i=0;i<4;i++)sign('中央医院'[i],14.67,32.875-i*2.59,-11.075,2.43,2.348,pi,C.white)
 box(C.led,14.67,23.355,-11.055,2.27,.106,.066)
 if(k.playable){
  for(const dir of [-1,1]){
   const u=14.67+dir*1.468
   box(steel,u,29.99,-10.954,.125,15.37,.241)
   box(C.led,u,29.87,-11.083,.046,14.64,.023)
   for(const a of [-1,1])box(C.brass,u,29.98+a*7.152,-11.087,.177,.315,.049)
  }
  for(let i=0;i<4;i++)box(deep,14.67,34.216-i*2.59,-11.051,2.67,.064,.073)
 }
 layer('E9')
 const roof=levels[9],X=10.83,Z=1.87,R=8.326
 cyl(ink,X,roof+.185,Z,R+.25,.363,84)
 cyl(deep,X,roof+.386,Z,R,.065,84)
 for(const [r,t,c]of [[R-.4,.15,white],[R+.242,.081,C.led],[5.97,.285,C.lemon]])ring(c,X,roof+.439,Z,r,t,.029,96)
 // The H is paint on the deck. Do not leave a cast shadow underneath.
 for(const s of [-1,1])box(white,X+s*1.723,roof+.423,Z,1.143,.008,6.31)
 box(white,X,roof+.423,Z,2.304,.008,1.11)
 if(k.playable){
  // Quartered nonslip panels, flush joint strips and four recessed tie-down plates.
  for(let i=0;i<24;i++){
   const a=i*pi/12
   box(ink,X+Math.sin(a)*6.975,roof+.423,Z+Math.cos(a)*6.975,.031,.007,1.58,a)
   for(const r of [6.274,7.637])cyl(steel,X+Math.sin(a+.075)*r,roof+.425,Z+Math.cos(a+.075)*r,.044,.01,7)
  }
  for(const s of [-1,1])for(const t of [-1,1]){
   const u=X+s*3.243,v=Z+t*3.1
   cyl(ink,u,roof+.425,v,.214,.012,12)
   ring(steel,u,roof+.436,v,.182,.056,.014,12)
   box(steel,u,roof+.437,v,.23,.016,.049,s*t*.65)
   for(let j=0;j<3;j++)box(C.lemon,X+s*(4.23+.362*j),roof+.426,Z+t*.17,.135,.009,.496,s*t*.64)
  }
  for(const u of [-2.74,0,2.74])for(const s of [-1,1]){
   box('#0e484e',X+u,roof+.421,Z+s*2.422,.022,.005,3.424)
  }
 }
 for(let i=0;i<36;i++){
  const a=pi*i/18,x=X+Math.sin(a)*(R+.062),z=Z+Math.cos(a)*(R+.062)
  if(k.playable){
   // One lathed socket with no internal end caps.
   const socket=new T.LatheGeometry([[.108,.367],[.108,.431],[.087,.431],[.087,.50],[.066,.50]].map(q=>new T.Vector2(...q)),16)
   mesh(steel,socket,x,roof,z)
   cyl(i%3===0?C.signal:C.led,x,roof+.564,z,.066,.143,16,.078)
   cyl(pearl,x,roof+.642,z,.062,.015,12)
  }else cyl(i%3===0?C.signal:C.led,x,roof+.542,z,.08,.214,8)
  if(i%3===0)box(white,X+Math.sin(a)*6.699,roof+.427,Z+Math.cos(a)*6.699,.18,.009,.687,a)
 }
 for(let j=0;j<3;j++)box(pearl,10.55,roof+.07*(j+1),-7.25+j*.267,2.34,.14*(j+1),.277)
 if(k.playable){
  // 保留原屋面用房的外轮廓，南侧留真实梯口。
  const hull=[4.167,-5.91,4.674,3.621,.703]
  band(pearl,hull,roof,roof+2.54,0,.13,(a,b)=>Math.min(a[1],b[1])>-4.101)
  for(const [x,w] of [[2.763,.474],[5.52,1.04]])box(pearl,x,roof+1.27,-4.163,w,2.54,.13)
  // 风口分到门的两边，保留朝南的楼梯出口和门内净空。
  for(const [u,w] of [[2.745,.368],[5.433,.68]]){
   box(deep,u,roof+1.171,-4.094,w,1.887,.044)
   for(let n=0;n<8;n++)mesh(steel,k.forms.bevel(w-.025,.078,.119).clone().rotateX(.25),
      u,roof+.365+.234*n,-4.042)
  }
  for(const u of [2.977,5.023])box(steel,u,roof+1.263,-4.084,.062,2.526,.108)
  box(teal,4,roof+2.352,-4.099,2.055,.407,.166)
  sign('↓  9F',4,roof+2.352,-4.011,1.5,.324,0,white)
  box(light,4,roof+2.15,-4.051,1.939,.032,.044)
 }else slab(pearl,4.167,roof+1.27,-5.91,4.674,2.54,3.621,.703)
 slab(white,4.167,roof+2.62,-5.91,4.784,.175,3.795,.774)
 box(ink,6.513,roof+1.103,-5.99,.05,2.2,1.61)
 if(k.playable){
  for(const s of [-1,1])box(deep,6.539,roof+1.098,-5.99+s*.385,.023,2.115,.741)
  box(steel,6.577,roof+1.113,-5.68,.105,.041,.224)
  for(let j=0;j<6;j++)box(steel,6.559,roof+.266+j*.068,-5.99,.033,.023,1.096)
 }
 cross(4.22,roof+1.403,-7.777,1.166,C.red)
 if(!k.playable)for(let i=0;i<8;i++)box(steel,3.992,roof+.365+.234*i,-4.074,2.53,.072,.079)
 cyl(steel,17.262,roof+1.577,-5.893,.053,3.153)
 if(k.playable){
  const x=17.262,z=-5.893
  cyl(steel,x,roof+.072,z,.185,.144,20,.218)
  cyl(deep,x,roof+3.044,z,.082,.102,16)
  const at=(i,a,r=.203-.019*i)=>[x-.208-.246*i,roof+3.01-.025*i-.008*i*i+r*Math.cos(a),z+r*Math.sin(a)]
  for(let i=0;i<5;i++){
   const v=[],ids=[]
   for(let j=0;j<=24;j++){
    const a=j*pi/12,p=2*j
    v.push(...at(i,a),...at(i+1,a))
    if(j<24)ids.push(p,p+2,p+1,p+1,p+2,p+3)
    if(!i&&j<24){
     line(steel,at(0,a),at(0,a+pi/12),.011,7)
     if(j%6===0)line(steel,[x,roof+3.044,z],at(0,a),.007,6)
    }
   }
   k.surface(i%2?white:C.signal,v,ids)
  }
 }else for(let i=0;i<5;i++){
  const p=j=>[17.262-.267*j,roof+3.014-j*.067,-5.893]
  line(i%2?white:C.signal,p(i),p(i+1),.198-.019*i,12)
 }
 cyl(C.signal,17.262,roof+3.25,-5.893,.099,.166,10)
}
if(typeof module!=='undefined')module.exports=hospitalShell
