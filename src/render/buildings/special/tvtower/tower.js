// Metres relative to the surveyed parcel centre. Positive X faces the bus stop.
function tvTowerEnvelope(api){
 const {T,layer,box,cyl,rod,mesh,sign,person,fixture=()=>{}}=api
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
 const {skin,levels,playable}=api
 // Slab edges sit immediately behind the continuous curtain wall.
 function plate(c,y,d,inset=.145){
  const [x,z]=skin.axes(y)
  if(playable&&y>.13)return openPlate(c,y,d,x-.012,z-.012)
  const g=new T.CylinderGeometry(1,1,d,192).scale(x-inset,1,z-inset)
  mesh(g,c,0,y-d/2,0)
 }
 // Cut only the service core. All six lift and stair landings face south.
 function openPlate(c,y,d,x,z=x,window=null){
  const outline=new T.Shape()
  outline.absellipse(0,0,x,z,0,tau,false)
  const well=new T.Path()
  well.moveTo(-3,-3);well.lineTo(-3,3);well.lineTo(3,3);well.lineTo(3,-3);well.closePath()
  outline.holes.push(well)
  if(window)outline.holes.push(window)
  const slab=new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:false,curveSegments:48})
  mesh(slab.rotateX(Math.PI/2),c,0,y,0)
 }
 function core(y,h,label){
  if(playable){
   // The game supplies the moving car, its doors and the two stair runs.
   box(ink,-1.5,y+h/2,-1,3,h+.01,4)
   for(const s of [-1,1]){
    box(ink,s*2.985,y+h/2,0,.04,h,6)
    for(let i=-9;i<=9;i++)box(teal,s*3,y+h/2,i*.3,.08,h,.1)
   }
   box(ink,0,y+h/2,-2.985,6,h,.04)
   for(let i=-9;i<=9;i++)box(teal,i*.3,y+h/2,-3,.1,h,.08)
   box(ink,0,y+(h+2.99)/2,3.02,6,h-2.99,.04)
   sign(label+'  电梯',-1.5,y+2.704,3.046,1.82,.36,0,ink,light)
   sign('←  电梯 · 楼梯',3.065,y+1.67,0,2.31,.43,Math.PI/2,ink)
   return
  }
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
 fixture('front')
 wedge('#b45735',1.14,4.35,5.28,-1.72,-.59,1.01)
 wedge(ivory,1.2,4.28,5.35,-1.75,-.56,.065)
 for(let i=0;i<26;i++){let a=-1.7+i*.043;cyl(bronze,...at(5.29,a,.64),.035,.99)}
 for(const a of [-1.45,-1.05]){
  box(ink,...at(4.89,a,1.43),.1,.36,.55,-a)
  person(...at(4.04,a,.135),-a,teal)
  person(...at(6.01,a,.135),a,bronze)
 }
 // Two curved benches follow the glazing. Leave the east and south approaches open.
 for(const [i,a] of [2.34,3.94].entries()){
  fixture('bench'+i)
  wedge(ink,.45,6.76,7.43,a-.27,a+.27,.32)
  wedge('#497270',.59,6.72,7.49,a-.28,a+.28,.14)
  wedge('#89644e',.94,7.44,7.53,a-.28,a+.28,.42)
 }
 for(const a of [.79,1.95,4.35,5.36]){
  fixture('plant'+a)
  const [x,,z]=at(8.16,a,0)
  cyl('#b89e7c',x,.55,z,.56,.84,20)
  for(let i=0;i<10;i++){
   const t=i*tau/10
   rod('#406856',[x,.93,z],[x+.55*Math.cos(t),1.52+.58*Math.sin(i*16)**2,z+.55*Math.sin(t)],.146)
  }
 }
 for(const [x,z] of [[6,-.5],[3.8,4.6],[.8,5],[-5,-1],[-4.4,3.6],[-1.5,8],[6.1,-4.7]])person(x,.14,z,x,x>3?verm:steel)
 fixture(null)
 // Public archive: lenses, tape reels and a camera on a tripod.
 box(ink,-8.68,1.81,0,.16,3.36,6)
 sign('潮湾影像档案',-8.58,2.97,0,3.4,.48,Math.PI/2,ink)
 for(const z of [-1.85,0,1.85]){
  fixture('display'+z)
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
 // The four edit bays share the exact desk, monitor and chair references in the floor plan.
 const ash='#939d9e',night='#132732',sea='#367384',mint='#97f2d7',amber='#ffe7a1',wood='#b5764c'
 const channels=['海湾新闻','城市纪实','声画合成','晚报剪辑']
 for(const [i,a] of [.58,2.56,3.72,5.7].entries()){
  const pos=(r,y,u)=>[Math.cos(a)*r-Math.sin(a)*u,11.4+y,Math.sin(a)*r+Math.cos(a)*u]
  const part=(c,r,y,u,d,h,w)=>box(c,...pos(r,y,u),d,h,w,-a)
  const pin=(col,r,h,u,rad,length)=>rod(col,pos(r,h,u),pos(r-length,h,u),rad,12)
  const dot=(col,r,h,u,rad,height)=>cyl(col,...pos(r,h,u),rad,height,12)
  // Suspended acoustic blades and a luminous channel number over each console.
  fixture(null)
  part('#345766',6.95,.008,0,2.65,.014,4.82)
  for(const s of [-1,1])part('#d2b985',6.95,.017,s*2.34,2.59,.006,.023)
  for(const u of [-1.85,1.85])part(night,6.98,3.934,u,1.52,.118,.048)
  for(let k=0;k<7;k++)part(k%2?steel:night,6.98+(k-3)*.218,3.72,0,.095,.35,4.35)
  for(const r of [6.762,7.416])part(amber,r,3.543,0,.082,.015,4.15)
  part(night,6.16,3.477,0,.095,.404,2.16)
  for(const s of [-1,1])part(steel,6.16,3.861,s*.811,.038,.383,.047)
  sign('0'+(i+1)+'   /   '+channels[i],...pos(6.105,3.477,0),2.11,.36,-Math.PI/2-a,night,ivory)

  fixture('editDesk'+i)
  part(ink,7.87,.465,0,.15,.584,4.49)
  part(wood,7.38,.82,0,1.38,.1,4.65)
  part(night,6.69,.809,0,.018,.057,4.66)
  part('#d2b985',6.679,.836,0,.009,.008,4.64)
  for(const s of [-1,1]){
   part(night,7.398,.397,s*2.1,1.21,.77,.39)
   for(let j=0;j<3;j++){
    part(steel,6.776,.19+j*.212,s*2.1,.039,.191,.348)
    part(ash,6.749,.231+j*.212,s*2.1,.033,.021,.175)
   }
   part(night,7.53,1.085,s*2.106,.272,.43,.25)
   for(const [y,rad] of [[1.012,.087],[1.203,.034]]){
    pin(ash,7.398,y,s*2.106,rad,.018)
    pin(night,7.382,y,s*2.106,rad*.78,.013)
    pin(steel,7.37,y,s*2.106,rad*.35,.011)
   }
  }
  for(const u of [-1.34,0,1.34]){
   fixture('editDesk'+i)
   part(steel,7.604,.886,u,.265,.031,.393)
   part(ash,7.67,.981,u,.069,.18,.111)
   part(night,7.67,1.266,u,.08,.598,1.14)
   part('#253b4c',7.627,1.271,u,.012,.534,1.077)
   // A preview pane, bins, stereo meters and three separate tracks on the cut line.
   const panel=(c,x,y,w,h,depth=0)=>part(c,7.616-depth*.004,1.277+y,u+x,.006,h,w)
   const n=i*3+Math.round(u/1.34)+1
   const sun=n%3===1
   panel(sun?'#eb9c62':n%3?'#457aa2':'#81c4cc',.049,.082,.572,.283)
   panel(sun?'#a95845':'#27768d',.049,-.006,.572,.086,1)
   pin('#ffdf8c',7.609,1.438,u+.217,.043,.006)
   for(let j=0;j<9;j++){
    const h=.033+.091*(.5+.5*Math.cos(j*2.988+n))
    panel(j%3?ink:steel,-.207+j*.047,.032+h/2,.043,h,2)
   }
   panel(ivory,.191,.041,.068,.013,2)
   panel(ivory,.213,.068,.01,.057,2)
   for(let j=0;j<4;j++){
    panel([teal,bronze,sea,ash][(j+n)%4],-.451,.185-j*.065,.094,.048)
    panel(ash,-.333,.194-j*.065,.109,.011)
    panel(steel,-.348,.173-j*.065,.079,.008)
   }
   for(let j=0;j<4;j++){
    const h=.081+.116*Math.abs(Math.sin(n+j))
    panel(j===1?gold:mint,.389+.032*j,-.016+h*.5,.015,h)
   }
   for(let k=0;k<3;k++)for(let j=0;j<5;j++)
    panel([sea,'#66b0bd','#419a87','#b57858','#9383bb'][(j+k+n)%5],-.405+j*.199,-.108-k*.052,.186,.038)
   panel('#ff7258',.316*Math.cos(n*2),-.149,.011,.194,2)
   panel(mint,.461,-.27,.033,.009)
   part(night,6.95,.888,u,.225,.036,.624)
   for(let row=0;row<4;row++)for(let k=-4;k<=4;k++)
    part(k===-4&&row===3?bronze:row===3?steel:ash,6.87+row*.051,.91,u+k*.065,.033,.011,.056)
   part(ink,7.024,.876,u+.462,.35,.012,.208)
   part(ash,7.018,.904,u+.462,.142,.046,.084)
   part(night,7.042,.882,u-.496,.34,.026,.244)
   dot(steel,7.086,.918,u-.496,.088,.047)
   dot(ash,7.086,.946,u-.496,.064,.013)
   for(let j=0;j<3;j++)part([teal,verm,gold][j],6.934,.908,u-.56+.064*j,.047,.014,.047)
   // Seat, casters, hub, arms and backrest all go away with the same chair.
   fixture('edit'+i+(u?'/'+u:''))
   const color=i%2?'#387a75':'#345766'
   for(let j=0;j<5;j++){
    const t=tau*j/5,r=6.23+.218*Math.cos(t),v=u+.218*Math.sin(t)
    rod(steel,pos(6.23,.144,u),pos(r,.077,v),.023)
    dot(night,r,.041,v,.039,.082)
   }
   dot(ash,6.23,.228,u,.045,.195)
   dot(night,6.23,.349,u,.09,.098)
   dot(night,6.23,.384,u,.24,.04)
   dot(color,6.23,.428,u,.24,.064)
   part(night,5.99,.638,u,.052,.59,.079)
   part(color,5.98,.793,u,.096,.506,.516)
   part(steel,5.925,.739,u,.021,.047,.511)
   for(const side of [-1,1]){
    part(night,6.175,.526,u+side*.244,.054,.227,.028)
    part(steel,6.203,.647,u+side*.244,.31,.033,.055)
   }
   if(u===0||a>3&&u<0)person(...pos(6.28,.035,u),Math.PI/2-a,.5<a&&a<3?bronze:steel)
  }
 }
 for(const side of [-1,1]){
  fixture('files'+side)
  const shelf=(c,x,y,z,w,h,d)=>box(c,x,11.4+y,side*z,w,h,d)
  shelf(ink,0,1.2,9.50,5.64,2.4,.113)
  for(const y of [.11,.594,1.128,1.662,2.19,2.367])shelf(wood,0,y,9.24,5.64,.062,.64)
  for(let j=-3;j<=3;j++)shelf(ink,.923*j,1.2,9.24,.055,2.37,.634)
  for(let j=-3;j<3;j++){
   const x=(j+.5)*.923
   shelf(steel,x,.343,9.219,.844,.401,.558)
   shelf(ash,x,.376,8.919,.281,.023,.045)
   for(let k=0;k<3;k++){
    const y=.625+k*.534
    if((j+k+side+6)%4===1){
     // Film can with a recessed circular spool and a brass hub.
     const reel=(c,z,d,r)=>rod(c,[x,11.4+y+.228,z*side],[x,11.4+y+.228,(z-d)*side],r,24)
     reel(steel,9.28,.279,.228);reel(ash,9.005,.023,.215);reel(night,8.985,.022,.169)
     reel('#bb8e4f',8.968,.023,.08)
     for(let m=0;m<6;m++){
      const xx=x+Math.cos(tau*m/6)*.139,yy=11.4+y+.228+Math.sin(tau*m/6)*.139
      rod(ash,[xx,yy,8.962*side],[xx,yy,8.941*side],.027)
     }
    }else for(let f=0;f<6;f++){
     const v=x+(f-2.5)*.139,h=.323+.032*((j+f+4*k+6)%4)
     shelf([ink,teal,steel,bronze,pearl,steel][(f+2*k+j+6)%6],v,y+h/2,9.183,.129,h,.414)
     shelf(ivory,v,y+h*.68,8.97,.087,h*.31,.016)
     shelf(k%2?gold:teal,v,y+.048,8.968,.13,.032,.018)
    }
   }
  }
  shelf(ink,0,2.283,9.03,5.54,.137,.22)
  sign(side<0?'新闻资料    /    栏目母带':'外采素材    /    城市档案',0,13.68,side*8.91,1.67,.149,side<0?0:Math.PI,ink,ivory)
 }
 fixture(null)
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
 if(playable){
  box(ink,8.5,.144,-.5,1.25,.028,.78)
  box(teal,8.5,.159,-.5,1.05,.002,.60)
  // Both signs face the reader. The lintel conceals the backs of the letters.
  sign('出  口',8.94,3.58,-.645,2.26,.64,-Math.PI/2,'#155047',ivory)
  box(ink,2.27,3.365,3.055,1.36,.451,.084)
  sign('出口  →',2.27,3.365,3.113,1.29,.397,0,'#155047',ivory)
  for(const s of [-1,1]){
   box(steel,9.1,1.58,-.5+s*.627,.09,2.9,.12)
  }
  box(glass,9.13,2.76,-.5,.049,.54,2.32)
  box(steel,9.12,2.47,-.5,.087,.078,2.34)
  box(steel,9.1,1.58,-1.394,.09,2.9,.546)
  box(steel,9.1,1.58,.266,.09,2.9,.21)
 }
 // Project the nameboard to the leading edge so the near soffit does
 // not mask the lettering when looking up from the pavement.
 box(charcoal,10.367,3.574,-.645,.186,.848,4.176)
 box('#dfa759',10.374,4.007,-.645,.219,.044,4.227)
 for(const s of [-1,1])box(steel,9.766,3.533,-.645+1.755*s,1.154,.139,.116)
 sign('中 央 电 视 塔',10.47,3.574,-.645,4.03,.73,Math.PI/2,charcoal,ivory)
 // A shallow fan follows the oval facade, cantilevered from the two returns.
 // Reuse the profile for the anodised edge, recessed diffuser and lower lip.
 const mid=-.645
 function visor(c,y,h,start,end){
  const outline=new T.Shape()
  const curve=(i,r)=>9.205+r-.337*(i/10)**2
  const z=i=>-mid-i*.226
  outline.moveTo(curve(-10,start),z(-10))
  for(let i=-10;i<=10;i++)outline.lineTo(curve(i,end),z(i))
  for(let i=10;i>=-10;i--)outline.lineTo(curve(i,start),z(i))
  outline.closePath()
  mesh(new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2),c,0,y,0)
 }
 visor(silver,3.075,.102,-.239,1.263)
 visor('#899ba1',3.011,.071,.083,1.206)
 visor(light,3.018,.049,1.202,1.214)
 visor('#dfa759',2.987,.032,1.177,1.24)
 for(const side of [-1,1]){
  const u=mid+side*2.046
  box('#899ba1',9.261,1.554,u,.243,2.812,.176)
  box('#dfa759',9.395,1.691,u,.027,2.317,.046)
  box(charcoal,9.311,.375,u,.324,.485,.254)
  box('#899ba1',9.323,.637,u,.351,.052,.278)
  rod('#899ba1',[9.344,2.248,u],[10.027,3.024,u],.048)
  box('#dfa759',9.351,2.241,u,.205,.115,.218)
  for(const y of [.334,2.159])box(silver,9.214,y,mid+1.544*side,.107,.061,.895)
  box('#899ba1',9.219,.222,mid+side*1.54,.125,.195,.927)
  for(let j=0;j<5;j++){
   const z=mid+side*(1.269+j*.132)
   box('#dfa759',9.195,1.326,z,.018,.113+.264*Math.sin((j+1)*.524),.034)
  }
 }
 for(let i=-3;i<=3;i++){
  const z=mid+i*.512
  box(charcoal,9.679-.019*i*i,3.004,z,.869,.028,.053)
 }
 for(const z of [-1.422,.396]){
  box(charcoal,9.236,1.233,z,.177,.386,.181)
  box('#97f2d7',9.334,1.312,z,.028,.051,.113)
 }
 box('#899ba1',9.293,2.931,mid,.237,.136,.56)
 box(ink,9.426,2.923,mid,.049,.076,.378)
 for(let i=0;i<3;i++)box('#97f2d7',9.454,2.924,mid+(i-1)*.086,.014,.029,.03)
 for(const z of [-2.548,1.264])box('#dfa759',10.473,3.601,z,.047,.749,.052)
 for(const [lo,hi] of [[-2.7,-1.66],[.36,1.35]]){
  box(glass,9.14,1.58,(lo+hi)/2,.055,2.9,hi-lo)
  box(steel,9.2,1.58,lo<0?hi:lo,.067,2.9,.068)
 }
 skin.build(api)
 // Sky galleries. The first deck has a clear wedge with a real opening in the soffit.
 // The furniture and structural model share one set of local gallery levels.
 const {deck,tea,roof}=levels
 layer('deck')
 const aa=.15*Math.PI,bb=.4*Math.PI,outer=9.36
 if(playable){
  // The slab and the glass share the very same edge vertices. An independent
  // pair of curved strips can leave slivers of sky visible between them.
  const pane=new T.Shape()
  pane.absarc(0,0,8.45,aa,bb,false)
  pane.absarc(0,0,6,bb,aa,true)
  pane.closePath()
  openPlate(pearl,deck,.58,outer,outer,pane)
  const panel=new T.ExtrudeGeometry(pane,{depth:.1,bevelEnabled:false,curveSegments:48})
  mesh(panel.rotateX(Math.PI/2),glass,0,deck,0)
 }else{
  wedge(pearl,deck,.1,outer,bb,aa+tau,.58)
  wedge(pearl,deck,.1,6,aa,bb,.58)
  wedge(pearl,deck,8.45,outer,aa,bb,.58)
  wedge(glass,deck,6,8.45,aa,bb,.1)
 }
 for(let j=0;j<=5;j++)rod(steel,at(6,aa+(bb-aa)*j/5,deck-.07),at(8.45,aa+(bb-aa)*j/5,deck-.07),.065)
 core(deck,4.06,'04')
 layer('cafe')
 if(playable)openPlate('#e9d0a5',tea,.44,outer)
 else cyl('#e9d0a5',0,tea-.22,0,outer,.44,96)
 core(tea,4.13,'05')
 layer('pod')
 for(const h of [deck,tea]){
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
  for(const y of [deck,tea]){
   panel('#728c98',y,4.14,.08)
   panel(ink,y,.31,.13)
   panel(ink,y+3.46,.66,.17)
   rod(i%3?ink:steel,at(9.16,a,y),at(9.16,a,y+4.16),i%3?.054:.114)
  }
 }
 const trim='#d7d9d5'
 for(const y of [deck,tea,roof]){
  hoop(ink,9.22,y-.52,.205)
  hoop(steel,9.29,y-.43,.095)
  hoop(trim,9.18,y-.175,.21)
  hoop(trim,9.39,y-.11,.065)
 }
 layer('roof')
 if(playable)openPlate('#ead6b4',roof,.37,outer)
 else cyl('#ead6b4',0,roof-.185,0,outer,.37,96)
 wedge(trim,roof+.35,7.81,9.31,0,tau,.35)
 for(let i=0;i<60;i++)rod(steel,at(7.8,i*tau/60,roof),at(7.8,i*tau/60,roof+(playable?.8:1.53)),.042)
 for(let i=0;i<5;i++)hoop(i===4?charcoal:steel,7.8,roof+.42+i*(playable?.09:.275),i===4?.08:.026)
 core(roof,3.34,'06')
 if(playable)cyl(ink,0,roof+3.295,0,4.31,.09,64)
}

if(typeof module!=='undefined')module.exports=tvTowerEnvelope;
