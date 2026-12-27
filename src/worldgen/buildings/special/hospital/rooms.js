// 米制家具脚本。图纸和游戏同源；引擎在摆放时记录各件家具的接触面和库存地址。
function hospitalRooms(k,city,plan){
 const {levels,west}=plan
 const {C,T,pi,layer,box,mesh,cyl,orb,slab,band,line,ring,sign,cross,person,station,monitor,scanner,iv,bed,tree,planter,bench}=k
 const {porcelain:white,ink,teal,oak,wood,steel,foam,pearl,deep,light}=C
 const live=k.playable&&T,edge=k.edge
 // 屏幕、票口和台面器材随所属家具一起烘焙和损毁。房间脚本重放时，
 // 把原本独立的机器互动绑定到相同物件、相同坐标。
 function device(kind,x,y,z,yaw=pi){
  if(!k.playable)return
  if(!T){
   k.interaction(kind,x,z,yaw)
   const bounds={stamp:[.335,.191,.18],scope:[.342,.565,.298],tray:[.457,.278,.32],
    pulse:[.456,.312,.201],gauze:[.482,.257,.378],sample:[.482,.257,.263],report:[.431,.262,.362]}[kind]
   if(bounds&&!(kind==='report'&&yaw!==pi)){
    const [w,h,d]=bounds
    box(steel,x,y+h/2,z,w,h,d)
   }
   return
  }
  if(kind==='ticket'||kind==='checkin'||kind==='report'&&yaw!==pi)return
  if(kind==='report'){
   edge(white,x,y+.129,z,.43,.257,.309)
   edge(deep,x,y+.154,z-.148,.379,.102,.056)
   box(ink,x,y+.151,z-.178,.285,.038,.011)
   box(white,x,y+.14,z-.208,.223,.011,.066)
   edge(steel,x,y+.249,z+.007,.358,.028,.196)
   box(C.led,x+.154,y+.217,z-.155,.042,.019,.009)
  }else if(kind==='stamp'){
   edge(C.red,x+.087,y+.023,z,.164,.046,.138)
   cyl(ink,x-.091,y+.019,z,.063,.038,12)
   cyl(wood,x-.091,y+.083,z,.031,.102,10,.042)
   orb(wood,x-.091,y+.136,z,.052,.043,.052,1)
  }else if(kind==='tray'){
   for(let j=0;j<4;j++){
    slab(j%2?pearl:steel,x,y+.017+j*.032,z,.456,.032,.321,.048,4)
   }
   slab(white,x,y+.147,z,.45,.031,.31,.044,4)
   cyl(pearl,x+.097,y+.214,z,.061,.123,14,.052)
  }else if(kind==='pulse'){
   edge(deep,x,y+.159,z,.431,.312,.146)
   box(ink,x,y+.166,z-.074,.387,.236,.009)
   waveform(x-.038,y+.169,z-.082,.243,.127)
   for(let j=0;j<3;j++)box(j?foam:C.lemon,x+.144,y+.217-j*.056,z-.081,.055,.016,.009)
   edge(steel,x,y+.022,z,.456,.044,.201)
  }else if(kind==='scope'){
   edge(pearl,x,y+.037,z,.342,.076,.288)
   line(white,[x,y+.051,z+.079],[x,y+.405,z+.126],.048)
   line(white,[x,y+.398,z+.126],[x,y+.418,z-.069],.061)
   line(ink,[x,y+.427,z-.029],[x,y+.548,z-.133],.038)
   line(steel,[x-.092,y+.324,z+.094],[x+.092,y+.324,z+.094],.051)
   edge(ink,x,y+.205,z-.022,.24,.029,.194)
   cyl(steel,x,y+.331,z-.046,.037,.11)
   box(foam,x,y+.223,z-.034,.143,.008,.063)
  }else{
   edge(steel,x,y+.026,z,.482,.053,.263)
   for(const j of [-1,0,1]){
    const u=x+.136*j,c=kind==='sample'?(j===1?C.blue:C.coral):teal
    cyl(j||kind==='sample'?foam:white,u,y+.137,z,.054,.168,12)
    cyl(white,u,y+.149,z,.055,.067,12)
    cyl(c,u,y+.235,z,.056,.034,12)
    box(c,u,y+.15,z-.055,.047,.017,.004)
   }
   if(kind==='gauze')for(const j of [-1,1])line(white,[x+j*.107-.074,y+.111,z+.13],[x+j*.107+.074,y+.111,z+.13],.058,10)
  }
 }
 function waveform(x,y,z,w,h){
  const path=[[0,0],[.11,.01],[.166,.146],[.216,0],[.312,0],[.374,-.23],[.417,.66],
   [.463,-.33],[.517,.032],[.622,0],[.693,.25],[.775,0],[.904,.015],[1,0]]
  const p=([u,v])=>[x+(u-.5)*w,y+v*h,z]
  for(let j=1;j<path.length;j++)line(C.led,p(path[j-1]),p(path[j]),w*.017,6)
 }
 function divider(x,y,end){
  // 轨道嵌入床头墙，吊杆接至吊顶。收起的布帘从柜门外开始，柜面留空。
  const rear=end-1.288,front=end-1.969-1.522
  const h=levels[levels.indexOf(y)+1]-y-.4
  box(steel,x,y+2.556,end-1.969,.063,.066,3.044)
  if(live)for(const z of [end-.613,front+.053])cyl(steel,x,y+(h+2.58)/2,z,.013,h-2.58,8)
  if(!live){
   box(foam,x,y+1.388,rear-.298,.158,2.23,.596)
   return
  }
  const point=(j,v)=>{
   const t=j/48,phase=t*pi*12
   return [x+.068*Math.sin(phase)*(.5+v*.5)+.019*v*v,y+2.454-v*2.204+.012*v*Math.cos(phase),
      rear-t*(.557+.054*v)-.029*v]
  }
  for(const [lo,hi,c] of [[0,.042,pearl],[.042,.923,foam],[.923,.945,C.water],[.945,1,foam]]){
   const verts=[],ids=[]
   for(let j=0;j<=48;j++){
    verts.push(...point(j,lo),...point(j,hi))
    const i=2*j
    if(j<48)ids.push(i,i+1,i+2,i+2,i+1,i+3)
   }
   k.surface(c,verts,ids)
  }
  for(let j=0;j<=48;j+=8){
   const [u,v,z]=point(j,0)
   cyl(steel,u,v+.04,z,.012,.092,7)
   box(pearl,u,y+2.511,z,.044,.036,.046)
  }
 }

 const staff=(x,y,z,a=pi)=>person(x,y,z,a,white,true)
 function core(x,y,z,i,h,west=false){
  if(k.playable){
   const [lx]=plan.core(west).lift
   const w=west?2.38:4.88,edge=x-w/2,front=z-1.415
   // 净空留给活动轿厢。只包外缘，门洞、数码牌和光带都与双扇门对中。
   const top=west&&i===plan.gardenLevel?h:y===levels[8]?h+.03:levels[i+1]-y
   if(T){
    const shell=[x,z,w,2.83,west?.025:.214]
    const left=edge+shell[4],right=x+w/2-shell[4]
    band(deep,shell,y,y+top,0,.008,(a,b)=>Math.max(a[1],b[1])<front+.0001)
    const face=(l,r,lo,hi)=>box(deep,(l+r)/2,y+(lo+hi)/2,front+.004,r-l,hi-lo,.008)
    face(left,lx-.73,0,2.26)
    face(lx+.73,right,0,2.26)
    face(left,right,2.26,top)
    // 井道顶板只在终点层封口。
    if(west?i===plan.gardenLevel:i===8)slab(deep,x,y+top-.026,z,w,.05,2.83,shell[4])
    for(const side of [-1,1]){
     box(steel,lx+side*.786,y+1.185,front-.036,.103,2.37,.087)
     box(ink,lx+side*.744,y+1.142,front-.078,.026,2.284,.042)
    }
    box(ink,lx,y+2.304,front-.056,1.575,.088,.061)
    box(steel,lx,y+2.359,front-.036,1.676,.069,.088)
    box(light,lx,y+2.36,front-.091,1.58,.037,.038)
    box(steel,lx,y+.012,front-.042,1.463,.024,.148)
    box(ink,lx+.938,y+1.162,front-.031,.122,.322,.062)
    for(const dy of [-.062,.062])box(C.led,lx+.938,y+1.162+dy,front-.07,.073,.088,.018)
   }
   if(!west){
    slab(deep,11.46,y+h/2,z,2.436,h,2.812,.2)
    slab(deep,7.974,y+h/2,z,.347,h,2.812,.17)
    const q=11.286
    box(steel,q,y+1.185,z-1.421,1.643,2.37,.097)
    box(ink,q,y+1.166,z-1.476,1.564,2.329,.034)
    for(const side of [-1,1])box(pearl,q+side*.365,y+1.12,z-1.51,.708,2.224,.024)
    sign('后勤专用',q,y+2.562,z-1.461,1.32,.272,pi,C.led,ink)
    box(light,q,y+2.36,z-1.516,1.58,.037,.038)
    box(C.led,q+.938,y+1.162,z-1.451,.082,.258,.05)
   }
   sign('▲  '+(i+1)+' F',lx,y+2.562,z-1.461,.746,.272,pi,C.led,ink)
   for(let j=0;j<7;j++)box(oak,edge-.032,y+h/2,z-.96+.302*j,.095,h-.089,.068)
   sign((i+1)+'F',edge-.095,y+2.093,z,1.264,1.34,-pi/2,C.white)
   if(west&&i===plan.gardenLevel){
    const b=-9.01
    for(const s of [-1,1])for(const v of [-1,1])cyl(steel,b+s*1.368,y+1.304,z+1.929*v,.046,2.6,9)
    slab(C.clear,b,y+2.643,z,2.927,.097,4.244,.193)
    slab(white,x,y+2.853,z,2.55,.122,3.066,.25)
   }
   return
  }
  // One pair of lifts and a two-flight stair. Their centres stay fixed across the stack.
  const w=west?2.38:4.88
  slab(deep,x,y+h/2,z,w,h,2.83,.214)
  for(const s of west?[0]:[-1,1]){
   const q=x+s*1.046
   box(steel,q,y+1.185,z-1.421,1.643,2.37,.097)
   box(ink,q,y+1.166,z-1.476,1.564,2.329,.034)
   for(const side of [-1,1])box(pearl,q+side*.365,y+1.12,z-1.51,.708,2.224,.024)
   sign('▲  '+(i+1)+' F',q,y+2.562,z-1.461,.746,.272,pi,C.led,ink)
   box(light,q,y+2.36,z-1.516,1.58,.037,.038)
   box(C.led,q+.938,y+1.162,z-1.451,.082,.258,.05)
  }
  for(let j=0;j<7;j++)box(oak,x-w/2-.032,y+h/2,z-.96+.302*j,.095,h-.089,.068)
  const b=x+w/2+1.42
  if((west&&i===3)||i===8){
   for(const s of [-1,1]){
    box(C.clear,b+s*1.376,y+.574,z,.076,1.148,3.922)
    box(steel,b+s*1.376,y+1.16,z,.084,.084,3.91)
   }
   box(white,b,y+.573,z+1.938,2.82,1.143,.104)
   box(steel,b,y+1.161,z+1.939,2.82,.084,.114)
   if(west){
    for(const s of [-1,1])for(const v of [-1,1])cyl(steel,b+s*1.368,y+1.304,z+1.929*v,.046,2.6,9)
    slab(C.clear,b,y+2.643,z,2.927,.097,4.244,.193)
    slab(white,x,y+2.853,z,w+.17,.122,3.066,.25)
   }
   return
  }
  h=levels[i+1]-y
  box(white,b+1.36,y+1.3,z,.108,2.6,3.778)
  box(white,b,y+1.3,z+1.92,2.84,2.6,.134)
  box(oak,b,y+h*.5-.08,z+1.385,2.76,.16,1.048)
  for(const s of [-1,1]){
   for(let j=0;j<11;j++){
    const u=(s===-1?j+1:22-j)*h/22
    box(pearl,b+s*.675,y+u-.083,z-1.719+j*.244,1.325,.165,.25)
    box(steel,b+s*.675,y+u,z-1.838+j*.244,1.33,.015,.033)
   }
   const low=s===-1?y:y+h
   line(steel,[b+s*.069,low+.84,z-1.82],[b+s*.069,y+h/2+.84,z+.938],.037)
   for(let j=0;j<=10;j+=2)box(steel,b+s*.069,low+(y+h/2-low)*j/10+.42,z-1.82+.2758*j,.034,.85,.034)
  }
  sign((i+1)+'F',x-w/2-.041,y+2.093,z,1.264,1.34,-pi/2,C.white,deep)
 }
 function cabinets(x,y,z,n,c=foam,contents){
  k.fixture?.("cabinet","cabinet",x,z)
  box(white,x,y+.494,z,n*.685,.974,.613)
  for(let j=0;j<n;j++){
   const u=x+.685*(j-(n-1)/2)
   box(c,u,y+.481,z-.31,.656,.876,.039)
   box(steel,u,y+.743,z-.346,.213,.037,.052)
   if(live){
    box(white,u,y+.605,z-.331,.648,.013,.005)
    box(white,u,y+.301,z-.331,.648,.013,.005)
    for(const h of [.211,.489])edge(steel,u,y+h,z-.346,.213,.032,.051)
    box(ink,u,y+.062,z-.323,.653,.062,.039)
   }
  }
  box(pearl,x,y+1.01,z,n*.7,.093,.7)
  contents?.()
  k.fixture?.()
 }
 function screen(x,y,z,label,w=3.47){
  if(live){
   edge(ink,x,y+2.257,z,w,1.31,.107)
   edge(deep,x,y+2.265,z+.048,w-.18,1.079,.064)
   for(const s of [-1,1]){
    const u=x+s*1.474
    edge(steel,u,y+1.93,z+.071,.094,.589,.102)
    edge(steel,u,y+.045,z,.449,.089,.426)
    for(let j=0;j<7;j++)box(ink,x+s*(.803+j*.054),y+2.443,z+.081,.028,.226,.017)
   }
   box(C.led,x+w/2-.139,y+1.718,z-.058,.087,.021,.018)
  }else box(ink,x,y+2.257,z,w,1.31,.107)
  sign(label,x,y+2.576,z-.06,w-.19,.48,pi,C.white,deep)
  for(let j=0;j<3;j++)sign(['A 016     03    →','A 017     04    →','B 022     05    →'][j],x,y+2.238-j*.207,z-.065,w-.58,.202,pi,j?foam:C.lemon)
 }
 function roomFront(x,y,z,w,label,c=teal){
  box(white,x+.691,y+1.341,z,w-1.403,2.681,.129)
  box(c,x+.691,y+1.055,z-.083,w-1.404,.126,.046)
  box(c,x,y+2.572,z,w,.309,.193)
  sign(label,x+.51,y+2.06,z-.086,w-2,.39,pi,c)
  for(const s of [0,1])box(steel,x-w/2+.047+s*1.299,y+1.204,z,.074,2.408,.18)
 }
 function desk(x,y,z,kind){
  k.fixture?.("desk","desk",x,z)
  slab(oak,x,y+.797,z,2.2,.095,.806,.08)
  for(const s of [-1,1])box(white,x+s*.92,y+.386,z,.101,.779,.723)
  monitor(x+.51,y+.845,z)
  if(kind)device(kind,x-.524,y+.845,z)
  k.fixture?.()
  bench(x-.28,y,z-.902,1,1,C.blue)
  bench(x-.16,y,z+.79,1,-1,ink)
 }
 function southRooms(i,y){
  const bays=i<4?4:3,w=bays===4?4.56:5.48,x0=10.22-w*bays/2
  const end=i<4?10.184:9.427
  for(let j=0;j<=bays;j++){
   const x=x0+j*w
   box(white,x,y+1.322,(end+4.07)/2,.137,2.643,end-4.07)
   box(oak,x,y+2.663,(end+4.07)/2,.154,.067,end-4.07)
   if(j===bays)break
   const u=x+w/2
   const label=i===1?['内科','外科','儿科','眼科'][j]:i===2?['标本接收','检验室','阅片室','超声'][j]:
    i===3?['配液','治疗室','观察室','日间病房'][j]:(i+1)+'0'+(j+1)+'  病房'
   roomFront(u,y,4.058,w,label)
   if(i===1||i===2){
    desk(u-.217,y,6.438,i===1?['pulse','report','gauze','sample'][j]:['sample','scope','report','gauze'][j])
    cabinets(u,y,9.592,5,foam,()=>{
     for(let n=0;n<5;n++)cyl(n%2?teal:C.coral,u-.88+n*.185,y+1.183,9.514,.063,.256,7)
     if(i===2)box(steel,u+1.363,y+1.358,9.511,.63,.641,.495)
    })
    if(j%2===0)staff(u+.69,y,7.39)
   }else{
    const twin=i>3&&i<8
    box('#acd5d2',u,y+.862,end-.351,w-.24,1.694,.135)
    box(white,u,y+1.287,end-.463,w-.37,.234,.124)
    if(twin){
     cabinets(u,y,end-.833,1,oak)
     box(ink,u-1.826,y+1.953,end-.514,.676,.454,.123)
     box(deep,u-1.826,y+1.953,end-.589,.62,.398,.053)
     if(live){
      waveform(u-1.884,y+1.992,end-.623,.431,.171)
      for(let n=0;n<3;n++)box(n?C.led:C.lemon,u-1.61,y+2.063-.069*n,end-.622,.073,.023,.008)
      for(let n=0;n<5;n++)box(n===0?C.lemon:steel,u-2.054+n*.061,y+1.807,end-.623,.044,.018,.012)
      box(steel,u-1.826,y+1.728,end-.502,.071,.212,.069)
     }else for(let n=-6;n<=6;n++)box(C.led,u-1.826+n*.041,y+1.97+.084*Math.sin(n*1.757),end-.624,.043,.034,.018)
     for(const s of [-1,1])sign(label.slice(0,3)+(s<0?' A':' B'),u+1.311*s,y+1.289,end-.543,.542,.172,pi,deep)
     box(wood,u,y+.064,end-3.306,w-.25,.052,.128)
    }
    for(const s of twin?[-1,1]:[0]){
     const bx=u+s*1.288
     bed(bx,y,end-1.761,false,i===3?[null,'treatment','observation','day'][j]:'ward')
     iv(bx-.826,y,end-1.651)
     box(light,bx,y+1.543,end-.462,1.224,.116,.095)
     box(C.led,bx+.456,y+1.287,end-.54,.16,.114,.044)
    }
    if(twin){
     if(k.playable)divider(u,y,end)
     else box(steel,u,y+2.556,end-1.969,.063,.066,3.044)
     if(!k.playable)for(let n=0;n<9;n++)box(n%2?foam:'#90beba',u+n%2*.052,y+1.387,end-.77-.082*n,.08,2.307,.096)
    }else{
     bench(u+1.343,y,5.872,2,1,wood)
     cabinets(u+1.47,y,end-.786,1,oak,()=>{
      if(i===3&&j!==3)device(['pulse','gauze','tray'][j],u+1.47,y+1.057,end-.786)
     })
    }
    if(j===2&&i<8)person(u+.726,y,5.986,.338,C.brass)
   }
  }
 }
 function lobby(y){
  // Paired stripes correspond to the public entrance and the separate emergency door.
  for(const [x,c,d] of [[9.5,teal,4.863],[2.9,C.red,10.873]]){
   for(const s of [-1,1])box(c,x+s*.39,y+.009,-9.763+d/2,.066,.016,d)
  }
  slab('#bcded7',9.565,y+.016,-3.825,8.3,.036,4.866,2.39)
  station(9.56,y,-3.78,'挂号   /   导诊',5.546,(x,h,z)=>device('checkin',x-1.51,h,z))
  for(let j=0;j<18;j++){
   const x=9.498+(j-8.5)*.301
   box(j%2?wood:oak,x,y+2.535,-1.256,.187,5.064,.184)
  }
  box(deep,9.503,y+2.603,-1.418,4.987,1.347,.132)
  cross(11.242,y+2.606,-1.543,.889,C.light)
  sign('中央医院',8.977,y+2.604,-1.502,3.323,.876)
  for(const [r,h] of [[2.798,3.56],[2.179,3.879]]){
   ring(wood,9.56,y+h,-3.78,r,.211,.22)
   ring(light,9.56,y+h-.133,-3.78,r,.162,.061)
   for(const a of [0,2.094,4.188])cyl(steel,9.56+Math.sin(a)*r,y+(h+5)/2,-3.78+Math.cos(a)*r,.018,5-h,6)
  }
  for(const x of [6.373,12.291])tree(x,y,-2.624,2.117)
  box(white,5.152,y+1.428,-3.292,.162,2.849,8.96)
  if(k.playable){
   for(const [u,w] of [[1.098,2.21],[4.34,1.49]]){
    box(white,u,y+1.341,-5.289,w,2.681,.129)
    box(C.red,u,y+1.055,-5.372,w,.126,.046)
   }
   box(C.red,2.504,y+2.572,-5.289,5,.309,.193)
   sign('急诊分诊',1.12,y+2.06,-5.375,1.93,.39,pi,C.red)
  }else roomFront(2.504,y,-5.289,4.975,'急诊分诊',C.red)
  bed(2.47,y,-2.83,true,'emergency');iv(1.544,y,-2.32)
  if(!k.playable)staff(3.566,y,-2.003,1.495)
  cabinets(2.377,y,.66,5)
  for(let j=0;j<3;j++){
   const x=14.39+1.064*j
   k.fixture?.("kiosk","workstation",x,-8.623)
   box(white,x,y+.786,-8.623,.817,1.574,.55)
   box(teal,x,y+1.329,-8.326,.741,.684,.077)
   sign(k.playable&&j===2?'取报告':'取号',x,y+1.337,-8.274,.602,.281,0)
   if(j!==1)device(j?'report':'ticket',x,y,-8.623,0)
   if(live){
    edge(steel,x,y+.067,-8.623,.851,.134,.602)
    box(C.led,x,y+1.098,-8.282,.478,.033,.013)
    box(pearl,x,y+.794,-8.348,.637,.046,.219)
    box(white,x,y+.666,-8.219,.194,.016,.098)
   }
   box(ink,x,y+.679,-8.303,.444,.086,.09)
   k.fixture?.()
  }
  for(const z of [-6.029,-4.601])bench(16.457,y,z,5,1,z<-5?teal:C.water)
  cyl(white,plan.pillar.x-plan.cx,y+2.465,plan.pillar.z-plan.cz,.393,4.923,24)
  cyl(teal,15.11,y+1.348,-2.327,.401,.231,24)
  for(const x of [3.623,9.796,16.343]){
   cabinets(x,y,9.457,7,foam,()=>{
    if(x>6)for(let j=0;j<4;j++){
     box(steel,x,y+1.134+j*.338,9.521,4.73,.039,.516)
     for(let m=-6;m<=6;m++){
      const u=x+.341*m,h=y+1.292+j*.338,t=(j+m+6)%3
      if(live){
       edge([foam,white,oak][t],u,h,9.566,.286,.27,.309)
       const color=[deep,teal,wood][t]
       box(color,u,h+.064,9.408,.274,.051,.011)
       for(let n=0;n<3;n++)box(steel,u-.027,h-.008-.033*n,9.407,.179-.046*(n%2),.013,.008)
      }else box([foam,white,oak][t],u,h,9.566,.286,.27,.309)
     }
     if(live)for(const s of [-1,1])box(steel,x+s*2.321,y+1.289+j*.338,9.521,.052,.341,.498)
    }
   })
   station(x,y,6.946,x<6?'住院登记':x<13?'中药房':'西药房',4.2,(u,h,v)=>{
    if(x<6)device('stamp',u,h,v-.24)
   })
  }
  for(const x of [2.73,9.681,16.22])bench(x,y,3.965,5,1,C.water)
  for(const [x,z,a,c] of [[11.47,-5.55,.1,C.red],[6.738,-5.837,.923,C.blue],[17.167,-7.849,pi,wood],[12.032,3.424,2.833,C.green],[4.838,4.923,-.77,C.blue]])person(x,y,z,a,c)
 }
 // 西翼沿用北门与圆角岛台的轴线。迁馆后的首层全部交给专科门诊。
 function outpatient(y){
  const x=-13.5,z=-4.207
  k.fixture?.('guide','counter',x,z)
  slab(deep,x,y+.47,z,7.64,.939,4.878,.583)
  slab(steel,x,y+.972,z,7.783,.089,4.94,.562)
  slab(pearl,x,y+1.029,z,7.822,.078,4.997,.57)
  slab(teal,x,y+1.08,z,5.51,.065,1.093,.539)
  if(live){
   for(const v of [-1,1]){
    const face=z+v*2.446
    box(oak,x,y+.197,face,6.329,.047,.027)
   }
   for(let j=0;j<9;j++)for(const s of [-1,1])box(wood,x+s*3.822,y+.517,z+.416*(j-4),.025,.693,.076)
  }
  for(const v of [-1,1]){
   const yaw=v<0?pi:0
   sign('西区门诊    /    挂号导诊',x,y+.553,z+v*2.453,5.446,.503,yaw)
   for(const dx of [-2.22,0,2.22])monitor(x+dx,y+1.07,z+v*1.71,yaw)
   sign('2F  专科门诊    3F  影像    4F  手术室    5F  花园',x,y+1.889,z+v*.067,5.634,.552,yaw,white,deep)
  }
  device('stamp',x-.97,y+1.068,z-1.893)
  device('checkin',x+2.22,y+1.068,z-1.71)
  box(deep,x,y+1.889,z,5.78,.622,.124)
  for(const dx of [-2.62,2.62])box(steel,x+dx,y+1.346,z,.056,.53,.067)
  k.fixture?.()
  for(const dx of [-2.22,2.22])staff(x+dx,y,z+2.947,pi)
  for(let j=0;j<4;j++){
   const u=-20.48,v=-6.51+1.51*j
   k.fixture?.('terminal','workstation',u,v)
   box(white,u,y+.815,v,.52,1.63,.87)
   box(deep,u+.284,y+1.257,v,.074,.634,.806)
   if(j===0||j===3)device(j?'report':'ticket',u,y,v,pi/2)
   sign(j===3?'自助取报告':'自助挂号',u+.329,y+1.25,v,.73,.233,pi/2)
   box(ink,u+.281,y+.687,v,.1,.083,.461)
   if(live){
    edge(steel,u,y+.066,v,.573,.132,.923)
    box(C.led,u+.326,y+1.084,v,.018,.036,.45)
    edge(pearl,u+.342,y+.824,v,.21,.059,.641)
    box(white,u+.378,y+.68,v,.118,.012,.204)
   }
   k.fixture?.()
  }
  bench(-16.12,y,.57,6,1)
  bench(-16.12,y,2.057,6,1,C.water)
  tree(-18.973,y,1.22,2.71)
  person(-16.12,y,-7.478,.075,C.blue);person(-8.845,y,-5.192,-1.023,C.red)
 }
 function gallery(y){
  const x=-13.5,z=-4.207
  slab(deep,x,y+.47,z,7.64,.939,4.878,.583)
  slab(steel,x,y+.972,z,7.783,.089,4.94,.562)
  slab(C.water,x,y+1.029,z,7.544,.052,4.698,.471)
  // A three-dimensional city exhibit using the actual coastline and plots.
  const sx=v=>x+(v-786)/250,sz=v=>z+(v-452)/250
  for(const p of city.landforms.slice(0,3)){
   const shape=p.points.map(([u,v])=>[sx(u),sz(v)])
   k.solid(C.linen,shape,y+1.066,.044)
  }
  for(const b of city.allBuildings){
   if(b.x0<0||b.y0< -74||b.x0>1505||b.y0>887||b.infill)continue
   const h=Math.min(.687,b.height/169)
   box(b.name==='中央医院'?C.red:white,sx(b.x0+b.w/2),y+1.081+h/2,sz(b.y0+b.d/2),b.w/262,h,b.d/262)
  }
  sign('潮湾市    /    城市总览',x,y+.55,z-2.449,5.446,.503)
  for(let j=0;j<5;j++){
   box(oak,-19.467,y+1.274,-6.63+1.811*j,.126,2.545,1.416)
   box(teal,-19.384,y+1.454,-6.63+1.811*j,.055,1.251,1.06)
  }
  bench(-14.37,y,.351,6,-1,wood)
  person(-16.12,y,-7.478,.075,C.blue);person(-8.845,y,-5.192,-1.023,C.red)
  person(-12.426,y,-.717,pi,teal)
  tree(-18.167,y,2.434,2.763)
 }
 function surgery(y){
  const z=-8.318,wall=-5.39
  const mint='#a7d6cf',sea='#347c81'
  // 两间手术室沿北立面并排。入口居中，门扇收在两侧，外走廊一直通向连廊。
  box(deep,-5.32,y+2.651,-3.87,.122,.561,2.813)
  sign('4F   手术区',-5.25,y+2.651,-3.87,2.349,.39,pi/2,C.white)
  sign('东楼   日间治疗',-5.39,y+2.651,-3.87,2.349,.39,-pi/2,C.white)
  for(const s of [-1,1])cyl(steel,-5.32,y+3.384,-3.87+s*1.109,.019,.955,8)
  box(white,-13,y+1.931,-8.527,.144,3.862,6.274)
  for(const [j,x] of [-16.67,-9.33].entries()){
   const side=j?1:-1
   for(const s of [-1,1]){
    const u=x+s*2.345
    box(mint,u,y+1.924,wall,2.656,3.848,.137)
    box(teal,u,y+.994,wall,2.656,.102,.167)
    box(steel,u,y+.106,wall,2.656,.212,.155)
    box(deep,x+s*1.021,y+1.222,wall,.098,2.444,.238)
    if(!T){
     box(white,x+s*1.574,y+1.218,wall+.104,1.014,2.39,.061)
     box(steel,x+s*1.18,y+1.033,wall+.191,.041,.454,.042)
    }
    if(live){
     const a=x+s*1.574
     edge(white,a,y+1.218,wall+.104,1.014,2.39,.061)
     edge(steel,a,y+1.633,wall+.143,.727,.718,.035)
     edge(C.window,a,y+1.633,wall+.169,.657,.651,.024)
     box(teal,a,y+1.004,wall+.144,1.006,.101,.027)
     line(steel,[a-s*.394,y+.826,wall+.191],[a-s*.394,y+1.24,wall+.191],.02)
     for(const v of [.826,1.24])line(steel,[a-s*.394,y+v,wall+.137],[a-s*.394,y+v,wall+.191],.02)
     box(C.led,x+s*1.041,y+2.364,wall+.137,.071,.121,.046)
     box(steel,x+s*1.694,y+.006,z,.032,.011,3.376)
     box(steel,x,y+.006,z+s*1.674,3.41,.011,.032)
    }
   }
   box(mint,x,y+3.129,wall,2.054,1.45,.143)
   box(deep,x,y+2.776,wall+.081,3.496,.655,.168)
   box(foam,x,y+2.43,wall+.082,4.133,.08,.218)
   sign(j?'02    手术室':'01    手术室',x,y+2.785,wall+.17,2.7,.481,0)
   box(ink,x-2.701,y+1.543,wall+.12,.727,.412,.086)
   if(k.theatreSign)k.theatreSign(j,x-2.701,y+1.543,wall+.166)
   else sign('准备中',x-2.701,y+1.543,wall+.166,.64,.24,0,C.led)
   sign('出口',x,y+2.751,wall-.079,1.194,.343,pi,teal)
   // 分段床板、升降柱、侧轨与锁定底座。
   k.fixture('operating-table','workstation',x,z,{theatre:j})
   slab(steel,x,y+.072,z,.889,.144,1.517,.197)
   slab(pearl,x,y+.214,z,.624,.183,1.07,.096)
   slab(steel,x,y+.553,z,.446,.564,.71,.088)
   slab(deep,x,y+.77,z,.496,.076,.757,.078)
   slab(white,x,y+.874,z,.844,.138,2.367,.124)
   for(const [dz,d,w] of [[-.933,.44,.598],[-.346,.679,.79],[.286,.539,.791],[.87,.591,.697]]){
    if(live)mesh(teal,k.forms.cushion(w,.137,d),x,y+1.004,z+dz)
    else box(teal,x,y+1.004,z+dz,w,.137,d)
   }
   if(live){
    for(const s of [-1,1]){
     line(steel,[x+s*.444,y+.89,z-1.041],[x+s*.444,y+.89,z+1.041],.021,10)
     for(const dz of [-.831,.831])edge(steel,x+s*.41,y+.887,z+dz,.102,.062,.081)
     edge(steel,x+s*.432,y+.891,z-.501,.126,.078,.167)
     line(steel,[x+s*.427,y+.896,z-.5],[x+s*.751,y+.925,z-.359],.031)
     mesh(sea,k.forms.cushion(.231,.082,.653),x+s*.696,y+.992,z-.287,s*.34)
    }
    mesh(foam,k.forms.cushion(.431,.092,.276),x,y+1.113,z-.948)
    for(const s of [-1,1])box(steel,x+s*.284,y+.266,z,.036,.044,.631)
   }
   k.fixture()
   // 麻醉机与监护屏。控制器、管线和显示内容都附在车体上。
   const a=x-side*1.588,b=z-.797
   k.fixture('anesthesia','workstation',a,b)
   slab(steel,a,y+.17,b,.825,.112,.679,.093)
   slab(white,a,y+.642,b,.763,.892,.623,.067)
   slab(pearl,a,y+1.09,b,.841,.073,.739,.064)
   box(steel,a,y+1.373,b-.106,.082,.553,.082)
   box(ink,a,y+1.682,b,.799,.535,.122)
   if(live){
    edge(deep,a,y+1.682,b+.062,.734,.476,.018)
    waveform(a+.094,y+1.753,b+.076,.421,.191)
    waveform(a+.094,y+1.574,b+.076,.421,.085)
    for(const [n,label] of ['72','98','16'].entries())sign(label,a-.219,y+1.819-n*.138,b+.077,.185,.131,0,n===2?C.lemon:C.led)
    for(const u of [-1,1])for(const t of [-1,1])line(ink,[a+u*.321-.04,y+.074,b+t*.237],[a+u*.321+.04,y+.074,b+t*.237],.073,10)
    for(let r=0;r<3;r++){
     edge(foam,a,y+.366+r*.233,b+.318,.665,.211,.041)
     edge(steel,a,y+.41+r*.233,b+.352,.191,.026,.053)
    }
    for(const u of [-.204,0,.204])cyl(steel,a+u,y+1.158,b+.172,.052,.068,10)
    for(const t of [-1,1]){
     cyl(t>0?teal:steel,a+t*.438,y+.766,b-.039,.078,.705,14)
     cyl(pearl,a+t*.438,y+1.129,b-.039,.047,.064,10)
    }
   }
   if(!j&&!T)k.interaction('pulse',a,b,0)
   k.fixture()
   // 器械车，滑轮与托盘都落在本车的接触面内。
   const tx=x+side*1.778,tz=z+.628
   k.fixture('sterile-cart','rack',tx,tz)
   for(const h of [.198,.597,.984])slab(steel,tx,y+h,tz,.829,.059,.526,.055,4)
   for(const u of [-1,1])for(const t of [-1,1]){
    const px=tx+u*.356,pz=tz+t*.209
    cyl(steel,px,y+.569,pz,.024,.913,9)
    if(live)line(ink,[px-.03,y+.078,pz],[px+.03,y+.078,pz],.077,9)
   }
   device(j?'gauze':'tray',tx,y+1.014,tz)
   k.fixture()
   cabinets(x-side*.267,y,-11.237,5,foam)
   if(!T)for(const s of [-1,1])cyl(white,x+s*.462,y+2.549+s*.094,z+s*.618,.477,.345,16)
   if(live){
    // 一对独立的旋臂、关节、灯盘和内圈透镜，最下缘高于人员头顶。
    const baseZ=z-.338
    cyl(pearl,x,y+3.781,baseZ,.314,.171,32)
    cyl(steel,x,y+3.524,baseZ,.068,.532)
    for(const s of [-1,1]){
     const ax=x+s*1.202,az=baseZ+s*.428,h=y+3.541+s*.118
     const lx=x+s*.462,lz=z+s*.618,ly=y+2.549+s*.094
     line(white,[x,h,baseZ],[ax,h,az],.072,12)
     cyl(teal,x,h,baseZ,.102,.137,14)
     cyl(steel,ax,h-.128,az,.094,.394,14)
     line(white,[ax,h-.257,az],[lx,ly+.281,lz],.059,12)
     cyl(steel,lx,ly+.172,lz,.054,.273)
     cyl(white,lx,ly+.035,lz,.231,.187,36,.477)
     ring(teal,lx,ly-.052,lz,.461,.041,.079,40)
     cyl(deep,lx,ly-.073,lz,.435,.038,40)
     cyl(steel,lx,ly-.143,lz,.025,.173)
     for(let n=0;n<8;n++){
      const u=lx+Math.cos(n*pi/4)*.287,v=lz+Math.sin(n*pi/4)*.287
      cyl(steel,u,ly-.103,v,.106,.043,14)
      cyl(C.light,u,ly-.125,v,.087,.016,14)
     }
    }
    for(const u of [-2.24,2.24]){
     const v=x+u
     box(pearl,v,y+3.827,z,.51,.067,3.271)
     box(C.light,v,y+3.787,z,.391,.022,3.101)
    }
   }
  }
  // 准备区的双盆洗手台靠南，护士台面向家属通道。
  const x=-16.51
  station(x,y,-.392,'手术区   /   术前准备',4.18,(u,h,v)=>device('report',u,h,v-.221))
  box(white,x,y+1.321,2.772,4.914,2.642,.119)
  box(teal,x,y+1.992,2.695,4.92,.506,.081)
  sign('刷手区',x,y+1.991,2.648,2.31,.394)
  cabinets(x,y,2.299,6,foam,()=>{
   if(!T)for(const s of [-1,1]){
    box(steel,x+s*.99,y+1.09,2.283,1.39,.085,.591)
    box(steel,x+s*.99,y+1.402,2.499,.066,.143,.471)
    box(pearl,x+s*.99+.552,y+1.481,2.577,.139,.282,.139)
   }
   if(!live)return
   for(const s of [-1,1]){
    const u=x+s*.99
    slab(steel,u,y+1.071,2.283,1.39,.047,.591,.12)
    slab(ink,u,y+1.097,2.283,1.276,.014,.506,.108)
    line(steel,[u,y+1.44,2.71],[u,y+1.44,2.306],.033)
    cyl(steel,u,y+1.384,2.306,.036,.122,9)
    edge(pearl,u+.552,y+1.481,2.577,.139,.282,.139)
    box(teal,u+.552,y+1.508,2.505,.102,.121,.014)
   }
  })
  person(-13.54,y,-2.07,-pi/2,C.blue)
 }

 function rehab(y){
  const p=[-13,-3.5,16.21,17.15,4.34]
  const portal=(a,b)=>k.playable?a[0]>-4.6&&b[0]>-4.6&&Math.max(a[1],b[1])>-5.63&&Math.min(a[1],b[1])<-2.11:a[0]>-4.6&&b[0]>-4.6&&(a[1]+b[1])/2>-5.82&&(a[1]+b[1])/2<-2.03
  band(C.clear,west,y,y+1.26,.203,.041,portal)
  band(steel,west,y+1.24,y+1.309,.2,.07,portal)
  band('#d0e0c4',p,y+.017,y+.051,0,1.409)
  for(const a of [.032,1.323])band(white,p,y+.052,y+.064,a,.048)
  for(const x of [-18.05,-13.41,-8.342]){
   tree(x,y,-11.273,x===-13.41?4.38:3.3)
   planter(x,y,-9.469,3.575,1.27)
  }
  for(const z of [-6.89,-3.02,.91])tree(-20.387,y,z,3.22)
  for(const [x,z] of [[-7.35,4.167],[-16.86,4.039],[-7.54,-7.53]])tree(x,y,z,3.36)
  for(let i=-1;i<=1;i++){
   const x=-15.66+2.137*i
   for(const z of [-6.79,-2.126]){
    cyl(wood,x,y+1.46,z,.072,2.931,10)
    if(live){
     cyl(steel,x,y+.079,z,.097,.158,12)
     edge(wood,x,y+2.838,z,.211,.163,.24)
     line(wood,[x,y+2.353,z],[x,y+2.923,z+(z<-4?.547:-.547)],.048,8)
    }
   }
   box(wood,x,y+2.971,-4.481,.172,.168,5.617)
  }
  for(let i=0;i<15;i++)box(oak,-15.66,y+3.121,-7.128+i*.377,5.57,.175,.205)
  for(const z of [-6.009,-3.674])bench(-15.706,y,z,5,z<-5?1:-1,teal)
  planter(-15.776,y,.281,4.688,1.713)
  for(const x of [-10.9,-9.7]){
   for(const z of [-7.521,-5.48,-3.682]){
    cyl(steel,x,y+.428,z,.031,.865,live?14:9)
    if(live){
     cyl(steel,x,y+.029,z,.092,.058,16)
     cyl(deep,x,y+.803,z,.046,.069,12)
    }
   }
   if(live){
    line(white,[x,y+.882,-7.579],[x,y+.882,-3.613],.047,14)
    for(const z of [-7.579,-3.613])orb(steel,x,y+.882,z,.048,.048,.048,1)
   }else box(white,x,y+.882,-5.596,.09,.088,3.966)
  }
  person(-10.258,y,-5.712,.08,C.brass);staff(-8.761,y,-5.689,-pi/2)
  person(-14.539,y,-2.963,pi,C.blue)
 }
 for(let i=0;i<9;i++){
  if(k.only&&+k.only[1]!==i)continue
  const y=levels[i],h=levels[i+1]-y-.35
  if(!k.only||k.only[0]==='E'){
  layer('E'+i)
  core(10.24,y,1.138,i,h)
  if(!i)lobby(y)
  else{
   if(i===3){
    for(const z of [-8.672,-5.833])for(const x of [3.83,16.59]){
     bench(x,y,z,4,1,z<-7?teal:C.blue)
     for(const u of [-1.46,0,1.46])iv(x+u,y,z+(k.playable?.455:.153))
    }
   }else if(i<3){
    for(const x of [4.55,15.47])for(const z of [-8.49,-6.935])bench(x,y,z,6,1,z<-8?teal:C.water)
    for(const x of [4.367,15.944]){
     for(const u of [-1,1])box(steel,x+u*1.474,y+1.058,-5.42+(k.playable?.059:0),.062,2.124,.067)
     screen(x,y,-5.44,i===1?'门诊叫号':'检验叫号')
    }
   }else{
    for(const x of [k.playable&&i===8?7.02:4.824,15.086]){
     // 退台层的北面玻璃比病区向内收。茶几完整留在玻璃内，树池留在露台一侧。
     const lounge=k.playable&&i===4,tableZ=lounge?-6.526:-6.927
     bench(x,y,lounge?-5.531:-5.648,4,-1,i%2?C.blue:teal)
     k.fixture?.("table","coffee",x,tableZ)
     cyl(oak,x,y+.498,tableZ,.664,.083,18)
     cyl(deep,x,y+.243,tableZ,.097,.471)
     if(x>10)device('tray',x,y+.541,tableZ)
     if(live){
      cyl(steel,x,y+.037,tableZ,.317,.073,24,.365)
      cyl(steel,x,y+.439,tableZ,.162,.049,20)
     }
     k.fixture?.()
     tree(k.playable&&i===8&&x<10?2.021:x-1.925,y,lounge&&x<10?-5.301:-5.613,2.361)
    }
   }
   station(10.026,y,-4.636,i===1?'门诊分诊':i===2?'检验接待':i===3?'输液登记':'护士站',3.882,(x,h,z)=>{
    if(i>=3)device('report',x,h,z-.261)
    if(i>=4){
     device('gauze',x-1.541,h,z-.104)
     device('pulse',x+1.567,h,z-.104)
    }
   })
   if(i===4){
    if(k.playable){
    for(const x of [3.15,6.65,12.7,16.57])tree(x,y,-9.22,x===12.7?3.52:2.82)
    for(const x of [5,14.3])bench(x,y,-8.19,3,-1,wood)
    for(const x of [6,14])bench(x,y,10.91,4,1,wood)
    for(const x of [-.32,20.84])for(const z of [x<0?-6.65:-4.24,3.92])tree(x,y,z,3.33)
    }
    for(const x of [4.66,15.42]){bench(x,y,5.082,4,1);planter(x,y,4.197,3.9)}
    tree(9.877,y,6.73,3.11)
   }else southRooms(i,y)
   staff(6.478,y,2.542,1.74)
   if(i<=3)person(4.177,y,-3.294,pi/2,C.coral)
   if(i!==4)tree(2.488,y,1.258,2.437)
  }
  }
  if(i<=(k.playable?plan.gardenLevel:3)&&(!k.only||k.only[0]==='W')){
   layer('W'+i)
   core(-11.62,y,1.374,i,i===(k.playable?plan.gardenLevel:3)?2.81:h,true)
   if(!i)k.playable?outpatient(y):gallery(y)
   if(i===1){
    for(let j=0;j<3;j++){
     const x=-17.622+j*4.629
     desk(x,y,-8.49,['pulse','report','sample'][j])
     cabinets(x,y,-10.803,4,foam,()=>{if(j===1)device('gauze',x,y+1.057,-10.803)})
     box(white,x-2.246,y+1.267,-8.409,.115,2.536,5.372)
     box(white,x-.57,y+1.323,-5.798,3.21,2.644,.146)
     sign(['口腔科','耳鼻喉科','皮肤科'][j],x-.572,y+1.908,-5.698,2.524,.528,0,teal)
     if(j!==1)staff(x+.821,y,-9.245,.211)
    }
    for(const z of [-2.562,-.817])bench(-16.231,y,z,7,-1)
    planter(-16.499,y,2.864,4.923)
   }
   if(i===2){
    scanner(-15.947,y,-.253);scanner(-9.78,y,-6.736)
    box(white,-13.133,y+1.279,-3.753,.126,2.553,8.039)
    box(C.screen,-16.684,y+1.237,-5.239,6.883,2.47,.112)
    desk(-16.55,y,-7.324,'report');staff(-15.632,y,-8.087,.2)
    cabinets(-15.797,y,-10.454,6,foam,()=>{
     for(const [j,kind] of ['gauze','scope','sample'].entries())device(kind,-16.97+1.17*j,y+1.057,-10.454)
    })
    sign('CT   /   影像',-16.77,y+2.182,-5.166,3.31,.548,0,white,teal)
   }
   if(k.playable&&i===3)surgery(y)
   if(i===(k.playable?plan.gardenLevel:3))rehab(y)
  }
 }
}

if(typeof module!=='undefined')module.exports=hospitalRooms
