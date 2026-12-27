// Floor 2. North cutaway looks south. The advertised 12 m screen is at the
// plaza, so this room has a confidence monitor and the actual vision mixer.
function tvTowerStudio({T,layer,mesh,box,cyl,rod,sign,person,playable,stage,fixture=()=>{}}){
 const base=5.4, pi=Math.PI, navy='#103848',dark='#122831',ink='#081c29',slate='#416679',
  teak='#b56740',oak='#dfa36c',cream='#fff4d9',bone='#dcd9c5',lamp='#fff1ad',sun='#ffbe62',
  red='#ee4b2c',teal='#136174',aqua='#67c8bf',mint='#aff1db',glass='#9bdada',skin='#ce9069'
 const B=(c,x,y,z,...args)=>box(c,x,base+y,z,...args)
 const C=(c,x,y,z,...args)=>cyl(c,x,base+y,z,...args)
 const R=(c,a,b,...args)=>rod(c,[a[0],a[1]+base,a[2]],[b[0],b[1]+base,b[2]],...args)
 const label=(t,x,y,z,w,h,bg=navy,fg=cream)=>sign(t,x,y+base,z,w,h,pi,bg,fg)
 function oval(c,x,y,z,w,h,d){
  mesh(new T.CylinderGeometry(1,1,h,48).scale(w/2,1,d/2),c,x,y+base,z)
 }
 function disc(c,x,y,z,r){
  R(c,[x,y,z],[x,y,z-.012],r,36)
 }
 function cabinet(x,z,w){
  B(teak,x,.415,z,w,.81,.62)
  for(const s of [-1,1]){
   B(oak,x+s*w/4,.45,z-.32,w*.478,.66,.043)
   B(navy,x+s*.11,.64,z-.354,.106,.035,.035)
  }
  B(cream,x,.85,z,w+.04,.075,.72)
 }
 function chair(x,z,dir=1){
  for(let j=0;j<5;j++){
   const t=j*2*pi/5
   R(dark,[x,.12,z],[x+.264*Math.cos(t),.07,z+.264*Math.sin(t)],.026)
  }
  C(slate,x,.28,z,.05,.37)
  B(navy,x,.47,z,.49,.1,.47)
  B(teal,x,.78,z-dir*.21,.48,.58,.107)
 }
 function seated(x,z,coat,dir=1,y=0){
  if(playable)return
  const zz=d=>z+dir*d
  for(const s of [-1,1]){
   R(slate,[x+s*.09,y+.52,z],[x+s*.12,y+.41,zz(.36)],.094)
   R(dark,[x+s*.12,y+.41,zz(.36)],[x+s*.12,y+.075,zz(.42)],.072)
   R(coat,[x+s*.166,y+.98,z],[x+s*.27,y+.784,zz(.18)],.074)
   R(coat,[x+s*.27,y+.784,zz(.18)],[x+s*.15,y+.925,zz(.45)],.063)
   C(skin,x+s*.15,y+.936,zz(.465),.067,.065)
  }
  C(coat,x,y+.79,z,.204,.54,9)
  B(cream,x,y+.985,zz(.188),.118,.155,.02)
  C(skin,x,y+1.228,z,.154,.31,9)
  C(dark,x,y+1.35,zz(-.025),.165,.139,9)
  for(let s of [-1,1])B(ink,x+s*.057,y+1.24,zz(.145),.02,.024,.018)
 }
 layer('studio')
 // Acoustic end walls, with a clear portal at each end. Both rooms open on
 // the circulation loop, not through the glass or into the backs of the lifts.
 for(const s of [-1,1]){
  B(s===1?teal:navy,s*3.556,2.34,-3.46,7.112,4.68,.18)
  B(dark,s*7.85,3.65,-3.46,1.564,2.06,.18)
  B(s===1?teal:navy,s*8.87,2.34,-3.46,.5,4.68,.18)
  B(oak,s*8.557,1.31,-3.46,.155,2.62,.18)
  for(const x of [7.08,8.48])B(oak,s*x,1.33,-3.46,.076,2.66,.265)
  B(red,s*7.78,2.66,-3.46,1.48,.08,.27)
  sign(s>0?'01   演播厅':'02   导播室',s*7.78,base+2.97,-3.346,1.34,.328,0,navy)
  // Follow the inner ellipse along the northern arc. Only the carpet
  // changes outline, equipment and operators keep their real dimensions.
  const carpet=new T.Shape()
  carpet.moveTo(0,-3.55)
  const start=Math.asin(3.55/10.24)
  for(let j=0;j<=28;j++){
   const t=start+(pi/2-start)*j/28
   carpet.lineTo(s*9.27*Math.cos(t),-10.24*Math.sin(t))
  }
  carpet.closePath()
  mesh(new T.ExtrudeGeometry(carpet,{depth:.026,bevelEnabled:false}).rotateX(pi/2),s===1?navy:slate,0,base+.027,0)
 }
 for(const x of [-.056,.056])B(glass,x,2.03,-7.09,.013,3.28,7.06)
 for(const y of [.22,3.88])B(navy,0,y,-7.09,.15,.42,7.06)
 for(let j=0;j<=4;j++)B(teak,0,2.07,-3.595-j*1.7475,.143,4.11,.071)
 // Studio A. The large disc is the setting sun above a stylised waterfront.
 B(ink,3.61,2.26,-3.63,6.82,4.31,.18)
 B(teal,3.61,2.21,-3.74,6.72,4.04,.044)
 for(let i=0;i<5;i++)B(i%2?slate:navy,3.61,.68+i*.156,-3.77,6.67,.14,.044)
 disc(sun,5.48,2.63,-3.813,1.09)
 for(let i=0;i<9;i++)B(teal,5.48,1.63+i*.12,-3.843,2.25,.083-i*.008,.013)
 for(let j=0;j<27;j++){
  const h=.11+.45*Math.sin(154*j)**2+(j%4===1?.48:0),x=.47+.242*j
  B(j%3?navy:slate,x,1.29+h*.5,-3.864,.201,h,.035)
  if(j%4===1)B(cream,x,1.35+h,-3.864,.021,.18,.022)
 }
 for(const y of [1.26,4.24])B(lamp,3.61,y,-3.925,6.64,.046,.033)
 label('潮湾晚报',2.285,3.12,-3.9,3.245,.73,teal)
 label('T I D E    /    1 8 : 3 0',2.285,2.53,-3.9,2.47,.306,teal,mint)
 for(let j=0;j<2;j++){
  for(let k=0;k<6;k++)B(k%2?teak:oak,j?6.93:.3,2.16,-3.68-k*.154,.095,4.25,.094)
  B(lamp,j?6.93:.3,2.16,-4.56,.079,4.25,.074)
 }
 if(playable){
  // The low bevel follows TVTowerPlan.stageRise down to the studio carpet.
  const rim=h=>stage.rim-stage.bevel*h/stage.h
  for(const [c,lo,hi] of [[teak,0,.17],[lamp,.17,.20],[slate,.20,.245],[teal,.245,stage.h]]){
   const g=new T.CylinderGeometry(rim(hi),rim(lo),hi-lo,64,1,true).scale(stage.rx,1,stage.rz)
   mesh(g,c,3.61,base+(lo+hi)/2,-5.405)
  }
  oval(teal,3.61,stage.h-.011,-5.405,2*stage.rx*rim(stage.h),.022,2*stage.rz*rim(stage.h))
 }else for(const [c,y,h,w,d] of [[teak,.113,.17,6.32,3.15],[lamp,.19,.04,6.3,3.13],[slate,.225,.05,6.25,3.12],[teal,.252,.012,5.91,2.79]]){
  oval(c,3.61,y,-5.405,w,h,d)
 }
 fixture('anchorDesk')
 for(const [c,y,h,w,d] of [[ink,.298,.084,3.84,.93],[oak,.665,.648,3.8,.91],[cream,1.013,.13,4.23,1.17],[navy,1.097,.051,4.25,1.19]]){
  oval(c,3.61,y,-5.719,w,h,d)
 }
 for(let i=-16;i<=16;i++){
  const t=i*.08
  C(teak,3.61+1.9*Math.sin(t),.64,-5.719-.455*Math.cos(t),.028,.582,6)
 }
 for(const s of [-1,1]){
  const x=3.61+s*.716
  seated(x,-5.135,s<0?red:navy,-1,.25)
  const seatZ=playable?-4.79:-5.135
  fixture(s<0?'anchor':'reporter')
  C(dark,x,.48,seatZ,.061,.463)
  C(navy,x,.714,seatZ,.242,.076)
  fixture('anchorDesk')
  B(cream,x,1.135,-5.582,.36,.014,.25,.14*s)
  R(dark,[x+s*.26,1.13,-5.81],[x+s*.195,1.37,-5.69],.015)
  C(dark,x+s*.195,1.38,-5.69,.034,.063)
 }
 // Wheeled pedestal, zoom barrel, tally, viewfinder and pan arm.
 function camera(x,z,turn,id){
  fixture('camera'+x)
  const a=Math.cos(turn),b=Math.sin(turn)
  const p=(u,y,v)=>[x+u*a+v*b,y,z+v*a-u*b]
  for(const t of [0,2.094,4.189]){
   const foot=p(.44*Math.sin(t),.11,.44*Math.cos(t))
   R(slate,[x,.31,z],foot,.054)
   C(ink,foot[0],.085,foot[2],.082,.111)
  }
  C(ink,x,.576,z,.133,.77)
  C(cream,x,1.07,z,.093,.354)
  C(navy,x,1.257,z,.196,.105)
  B(dark,x,1.49,z,.48,.376,.67,turn)
  R(slate,p(0,1.49,.284),p(0,1.49,.507),.148,16)
  B(ink,...p(0,1.5,.56),.524,.39,.19,turn)
  B(red,...p(0,1.713,.088),.131,.06,.115,turn)
  B(ink,...p(0,1.65,-.34),.367,.27,.092,turn)
  B(aqua,...p(0,1.65,-.395),.295,.202,.02,turn)
  R(slate,p(.178,1.415,0),p(.32,1.216,-.709),.032)
  label(id,x-b*.35,1.407,z-a*.392,.218,.115)
 }
 camera(1.545,-8.385,.545,'02')
 camera(4.451,-7.69,-.331,'01')
 person(4.94,base+.03,-8.26,-.331,teal)
 if(!playable)R(teal,[4.78,1.31,-8.189],[4.977,1.208,-8.256],.073)
 fixture(null)
 // Suspended grid with paired lighting bars and individual barn doors.
 for(const z of [-4.41,-6.87]){
  for(let j=0;j<3;j++)R(ink,[.44,4.98,z+.125*j],[6.681,4.98,z+.125*j],.032)
  for(const x of [.61,3.61,6.63]){
   R(slate,[x,4.98,z+.122],[x,5.575,z+.122],.029)
   R(ink,[x,4.98,z-.02],[x,4.98,z+.277],.03)
  }
  for(const x of [1.04,2.76,4.46,6.18]){
   R(ink,[x,4.98,z+.12],[x,4.78,z+.12],.025)
   B(dark,x,4.698,z+.12,.62,.17,.397)
   B(lamp,x,4.607,z+.12,.55,.021,.334)
   for(const s of [-1,1])B(ink,x+s*.289,4.542,z+.12,.023,.139,.366)
  }
 }
 // Program feed, preview banks and dual VU meters share a fixed bezel.
 const wall=-3.595, mx=-3.64
 for(let j=0;j<45;j++)B(j%2?teak:oak,-.283-.153*j,2.234,wall,.065,4.437,.07)
 B(dark,mx,2.36,-3.694,6.58,2.7,.131)
 B(ink,mx,2.36,-3.791,4.13,2.466,.096)
 label('●   ON AIR',mx,4.038,-3.705,1.53,.337,red)
 for(const s of [-1,1])for(let i=0;i<4;i++){
  const x=mx+s*2.671,y=1.449+i*.61
  B(ink,x,y,-3.812,1.102,.586,.094)
  B(i%2?teal:navy,x,y,-3.871,1.018,.526,.028)
  if(i===0){
   for(let j=0;j<12;j++){
    const h=.1+.259*Math.sin(j*1.51+s*.3)**2
    B(j%3?mint:sun,x-.42+j*.076,y-.2+h/2,-3.9,.047,h,.014)
   }
  }else if(i===1){
   for(let j=0;j<6;j++)B([sun,aqua,mint,red,cream,teal][j],x-.4+.16*j,y,-3.9,.154,.455,.018)
  }else{
   for(let j=0;j<7;j++){
    const h=.08+.21*Math.sin(s*j+i)**2
    B(j%2?slate:aqua,x-.39+j*.131,y-.21+h/2,-3.898,.112,h,.022)
   }
   B(i===3?red:lamp,x+.29,y+.182,-3.923,.278,.052,.015)
  }
 }
 layer('live')
 B(teal,mx,2.36,-3.85,4,2.26,.03)
 for(let j=0;j<15;j++){
  const h=.15+.535*Math.sin(j*85)**2
  B(j%2?navy:slate,mx-1.822+j*.26,1.247+h/2,-3.884,.243,h,.025)
 }
 disc(sun,mx+1.217,2.59,-3.9,.518)
 for(let j=0;j<4;j++)B(teal,mx+1.217,2.181+j*.086,-3.937,1.042,.04,.017)
 label('潮湾保险',mx-.594,2.861,-3.962,2.187,.404,teal)
 label('绝对零鼠患',mx-.594,2.278,-3.962,2.252,.536,navy,lamp)
 label('LIVE   /   海湾中央站',mx,1.474,-3.968,3.466,.255,red)
 layer('pirate')
 B(red,mx,2.36,-3.85,4,2.26,.03)
 // Pixel-art ident. The tail curls over the two haunches on the hijacked feed.
 const sprite=[
  '  ##   ##  ',' #xx###xx# ',' #xo###ox# ','  #ooooo#  ','  #ooooo#  ',
  ' #ooooooo# ','#oooxxxooo#','#ooxx#xxoo#','#ooxx#xxoo#',' ##oo#oo## ','  xx   xx  ']
 sprite.forEach((line,i)=>[...line].forEach((v,j)=>{
  if(v!==' ')B({'#':ink,x:'#fc9990',o:cream}[v],mx+.883-j*.159,3.342-i*.164,-3.882,.162,.167,.021)
 }))
 const tail=[[0,2.22],[-.19,1.81],[-.55,1.66],[-.93,1.81],[-1.25,2.42],[-1.5,2.55],[-1.607,2.375]]
 for(let i=1;i<tail.length;i++)R('#fba599',[mx+tail[i-1][0],tail[i-1][1],-3.917],[mx+tail[i][0],tail[i][1],-3.917],.046)
 label('信 号 劫 持   /   12 M',mx,1.394,-3.985,3.42,.239,navy)
 layer('studio')
 // Desk top has a clear access edge in front of the red programme switch.
 for(let i=-1;i<=1;i++){
  if(playable)layer(i===0?'desk':'studio')
  if(i)fixture(i<0?'visionDesk':'soundDesk')
  const x=mx+.42+i*1.755
  B(teak,x,.476,-5.921,1.47,.875,.763)
  B(navy,x,.495,-6.315,1.331,.666,.073)
  B(oak,x,.935,-5.921,1.76,.119,1.374)
  B(dark,x,1.006,-5.922,1.66,.045,1.241)
  B(ink,x,1.364,-5.448,.08,.61,.087)
  B(ink,x,1.502,-5.448,1.28,.629,.07)
  B(i===0?teal:navy,x,1.502,-5.49,1.197,.554,.022)
  for(let j=0;j<8;j++){
   const h=.084+.259*Math.sin(j*1.52+i)**2
   B(i===0?mint:aqua,x-.486+.136*j,1.29+h*.5,-5.513,.074,h,.018)
  }
  B(i===0?red:sun,x+.396,1.715,-5.52,.283,.049,.015)
  if(i!==0){
   for(let j=0;j<9;j++){
    const q=x-.63+j*.156
    B(slate,q,1.035,-6.071,.021,.023,.489)
    B(cream,q,1.063,-6.073+.14*Math.sin(j*i),.079,.032,.073)
    for(let k=0;k<2;k++)C(k===0?red:teal,q,1.056,-5.728+.135*k,.038,.049,8)
   }
   fixture(i<0?'vision':'sound')
   chair(x,-7.041)
   if(playable)continue
   seated(x,-7.041,i>0?teal:oak)
   for(const s of [-1,1])C(dark,x+s*.148,1.248,-7.04,.056,.148)
   R(dark,[x-.174,1.28,-7.04],[x,1.451,-7.04],.018)
   R(dark,[x+.174,1.28,-7.04],[x,1.451,-7.04],.018)
  }else{
   for(let j=0;j<11;j++)for(let k=0;k<4;k++)
    B(k===3&&j===3?red:k===1&&j===8?mint:k%2?slate:bone,x-.68+j*.13,1.054,-5.635-k*.142,.107,.048,.089)
   B(cream,x,1.063,-6.375,.376,.06,.283)
   B('#ff2814',x,1.125,-6.375,.303,.095,.225)
  }
 }
 // A guard by the copy room. Paper only appears after the player jumps.
 if(playable)layer('copier')
 const px=-6.445,pz=-4.846
 B(bone,px,.49,pz,.99,.962,.858)
 for(let i=0;i<3;i++){
  B(cream,px,.153+.215*i,pz-.447,.936,.195,.051)
  B(slate,px,.178+.215*i,pz-.481,.272,.036,.02)
 }
 B(navy,px,.805,pz-.376,.884,.21,.177)
 B(cream,px,.987,pz,1.077,.153,.958)
 B(ink,px,1.081,pz,.977,.043,.8)
 B(bone,px,1.152,pz,.932,.103,.72)
 B(cream,px-.12,1.24,pz+.08,.632,.102,.477)
 B(red,px+.406,1.073,pz-.4,.089,.051,.08)
 B(cream,px+.073,.733,pz-.611,.42,.013,.42)
 if(!playable){
  person(-6.361,base+.038,-6.369,.56,navy)
  B(slate,-6.361,1.704,-6.369,.359,.045,.482)
  B(sun,-6.361,1.174,-6.584,.087,.091,.027)
 }
 layer('paper')
 // Reserve the half diagonal of an A3 sheet at the wall, even as it spins.
 function paperPoint(x,z){
  const r=Math.max(1,Math.hypot(x/8.985,z/9.9))
  return [x/r,z/r]
 }
 for(let j=0;j<30;j++){
  const angle=j*2.4,r=.45+1.065*(j%9)/9
  const [x,z]=paperPoint(px+.213+r*Math.cos(angle),pz-.98+r*Math.sin(angle)),y=1.241+2.322*Math.sin(41*j)**2
  const sheet=new T.BoxGeometry(.302,.012,.398).rotateX(.94+Math.sin(j)).rotateZ(.44*Math.sin(2.58*j))
  mesh(sheet,j%8===2?sun:cream,x,base+y,z,angle)
 }
 if(playable)layer('sheets')
 for(let j=0;j<15;j++){
  const [x,z]=paperPoint(px-.32+.944*Math.cos(j*7.79),pz-1.06+1.183*Math.sin(j*1.54))
  B(cream,x,.042+j*.001,z,.305,.003,.424,j*7)
 }
 if(!playable)B(cream,-6.361,1.56,-6.527,.283,.331,.035,.189)
 if(!playable)B(red,-6.361,1.64,-6.559,.209,.053,.014,.189)
 layer('studio')
 // South-facing newsroom. Leave 2.3 m in front of the lifts, the stair
 // landing and the two cross-aisles free of loose desks or noticeboards.
 function workstation(x,z,dir,occupied,seat){
  fixture('newsDesk'+(x<0?-2.19:2.19))
  B(dark,x,.979,z,.047,.453,.073)
  B(ink,x,1.171,z,.677,.396,.063)
  B(teal,x,1.171,z-dir*.035,.629,.346,.02)
  for(let j=0;j<4;j++)B(j===0?sun:mint,x+.024*j,1.256-.055*j,z-dir*.051,.474-.05*j,.016,.01)
  B(slate,x,.806,z-dir*.336,.45,.032,.158)
  B(cream,x+.555,.799,z-dir*.245,.224,.023,.281,.35)
  C(teal,x-.49,.84,z-dir*.34,.058,.131)
  fixture(seat)
  chair(x,z-dir*.946,dir)
  if(occupied)seated(x,z-dir*.946,dir===1?teal:red,dir)
 }
 for(const x of [-2.19,2.19]){
  fixture('newsDesk'+x)
  for(const u of [-1.62,0,1.62])B(navy,x+u,.378,7.46,.099,.726,1.15)
  B(oak,x,.748,7.46,3.38,.071,1.381)
  B(cream,x,.933,7.46,3.2,.363,.043)
  for(const s of [-1,1])for(const d of [-1,1]){
   const seat='news'+(x<0?'W':'E')+(s<0?1:2)+(d>0?'':'Back')
   workstation(x+s*.84,7.46-d*.152,d,x*s<0||s*d<0,seat)
  }
 }
 // Edit racks, field kits, audio recording booth and an open staff pantry.
 fixture('rack')
 for(const z of [-1.828,-1.026,-.224]){
  B(navy,-8.636,1.05,z,.812,2.1,.721)
  for(let j=0;j<11;j++){
   B(dark,-8.219,.165+.166*j,z,.06,.14,.631)
   B(j%2?mint:sun,-8.175,.165+.166*j,z+.21,.033,.045,.096)
  }
 }
 for(let j=0;j<3;j++){
  fixture('cases')
  const z=1.22+j*.76
  B(slate,-8.229,.305,z,.968,.61,.611)
  for(const dx of [-.32,.32])B(bone,-8.229+dx,.321,z,.041,.65,.636)
  B(dark,-8.229,.64,z,.19,.069,.052)
 }
 fixture(null)
 for(const [z,end] of [[-.53,9.65],[2.55,9.36]]){
  B(navy,(6.11+end)/2,1.525,z,end-6.11,3.05,.074)
  for(let j=0;6.28+.172*j<end;j++)B(j%2?teak:oak,6.23+.172*j,1.54,z+(z<0?.06:-.06),.085,2.93,.059)
 }
 B(glass,6.181,1.444,.531,.033,2.841,2.1)
 B(oak,6.181,2.971,1.02,.111,.162,3.13)
 for(const z of [-.53,1.563,2.55])B(navy,6.181,1.47,z,.097,2.94,.097)
 sign('03  录音间',6.115,base+2.957,2.035,.86,.257,-pi/2,navy,cream)
 fixture('boothDesk')
 B(oak,7.59,.757,.671,2.45,.11,.657)
 for(const x of [6.606,8.63])B(navy,x,.377,.671,.057,.754,.58)
 R(ink,[7.089,.798,.56],[7.089,1.37,.56],.024)
 R(ink,[7.089,1.37,.56],[7.527,1.16,1.039],.021)
 C(dark,7.53,1.174,1.039,.068,.197)
 fixture('booth')
 chair(7.761,1.498,-1)
 seated(7.761,1.498,navy,-1)
 fixture('pantry')
 cabinet(-6.382,4.303,2.382)
 B(navy,-6.908,1.17,4.337,.59,.574,.438)
 B(ink,-6.908,1.162,4.113,.39,.365,.053)
 for(let j=0;j<4;j++)C(j===2?red:cream,-6.327+j*.227,.968,4.223,.072,.155)
 for(const x of [-5.493,5.493]){
  fixture('break'+x)
  C(teak,x,.346,6.321,.127,.603)
  C(oak,x,.677,6.321,.8,.081,24)
  for(const s of [-1,1]){
   fixture('stool'+x+'/'+s)
   C(navy,x+s*1.072,.211,6.321,.176,.396)
   C(teal,x+s*1.072,.444,6.321,.329,.1)
  }
  fixture('break'+x)
  B(cream,x+.2,.737,6.308,.39,.018,.296,.33)
  C(red,x-.39,.792,6.131,.072,.155)
 }
 for(const [x,z] of [[-7.922,3.072],[7.457,4.531],[4.484,8.222],[-4.484,8.222]]){
  fixture('plant'+x)
  C(teak,x,.285,z,.336,.57)
  for(let j=0;j<8;j++)R(j%2?'#3d755b':'#68a975',[x,.421,z],[x+.375*Math.cos(j*2.4),1.017+.378*Math.sin(j*5)**2,z+.375*Math.sin(j*2.4)],.101)
 }
 for(const [x,z,c] of [[5.72,-1.86,red],[-5.66,.29,navy],[-6.14,3.328,teal],[3.98,4.8,slate]])person(x,base+.026,z,x,c)
 return {
  camera:[0,11.12,-17.63,0,7.32,-5.7,48],
  cameraClose:[-3.78,10.14,-14.52,-3.72,7.292,-5.2,44],
  cameraPlan:[0,31,-.01,0,base,0,53],
  copier:[px+.07,base+1.28,pz],
  desk:[mx+.42,base+1.175,-6.375]
 }
}

if(typeof module!=='undefined')module.exports=tvTowerStudio;
