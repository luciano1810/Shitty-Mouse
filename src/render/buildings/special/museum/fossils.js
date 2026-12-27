// The mounted theropod is articulated in independent groups for the chapter-four demonstration.
function museumFossils(api,plan,design){
 const {T,P,PI,TAU,cos,sin,layer,mesh,box,cyl,ball,gem,rod,tube,slab,disk,grid,figure,sign,between}=api
 const y=plan.floors[1],base=y+.51,bone=P.ivory,joint='#d3a876'
 const pt=(x,h,z=0)=>[x,base+h,z]
 layer('supports')
 for(const x of [-5.33,-1.27,2.4,4.49]){
  const h=x<-3?2.12:x<0?3.24:x<3?3.55:4.88
  rod(P.iron,pt(x,0,0),pt(x,h,0),.037)
 }
 layer('fossil')
 disk(P.dark,-.45,y+.13,.03,8.31,1.87,.13)
 disk(P.bronze,-.45,y+.39,.03,8.17,1.77,.261)
 disk(P.warm,-.45,y+.438,.03,8.24,1.81,.053)
 disk(P.ink,-.45,base,.03,8.28,1.84,.074)
 for(const x of [-5.33,-1.27,2.4,4.49]){
  cyl(P.bronze,x,base+.037,0,.153,.074)
 }
 // Long bones have expanded ends and a narrower shaft.
 function long(a,b,r){
  const mid=between(a,b,.56)
  rod(bone,a,mid,1.15*r,r*.72,10);rod(bone,mid,b,r*.72,1.16*r,10)
  for(const q of [a,b])ball(joint,...q,r*1.31,r*1.09,r*1.17)
 }
 const spine=new T.CatmullRomCurve3([[-7.96,1.92,-.51],[-6.57,1.79,-.42],[-5.33,2.16,0],[-3.36,3.18,.12],[-1.36,3.78,0],[.24,3.87,0],[1.74,3.94,0],[2.65,4.09,0],[3.42,4.82,.04],[4.39,5.16,0]].map(a=>new T.Vector3(...pt(...a))))
 const v=t=>spine.getPointAt(t).toArray()
 const joints=[0,.35,.53,.72,.875,1],moving=[]
 for(let g=0;g<5;g++){
  const a=joints[g],b=joints[g+1],id='spine'+g
  layer(id);moving.push(id)
  const n=[19,9,10,8,7][g]
  for(let i=0;i<n;i++){
   const t=a+(b-a)*i/n,r=.038+Math.min(t*2.28,1)*.125-(t>.8?.022:0)
   const A=v(t),B=v(t+(b-a)/n),[x,h,z]=A
   rod(joint,A,B,r*.8,r*.8)
   ball(bone,x,h,z,.133,r,r)
   if(t>.12)rod(bone,[x,h,z],[x-.095,h+r*(t<.8?2.47:1.63),z],r*.34,r*.23)
   if(t>.09&&t<.42)rod(joint,[x,h-.035,z],[x-.173,h-r*2.2,z],r*.27,r*.087)
   if(t>.395&&t<.863)for(const s of [-1,1])rod(bone,A,[x-.053,h+.044,z+s*r*1.76],r*.38,r*.24)
  }
 }
 layer('spine2')
 for(let i=0;i<13;i++){
  const [x,h,z]=v(.532+i*.0226),w=.84-.015*(i-6)**2,L=1.73-.024*(i-5)**2
  for(const s of [-1,1]){
   const q=s*w
   tube(bone,[[x,h,z+s*.09],[x-.16,h-.163,z+q*.71],[x-.29,h-L*.43,z+q],[x-.27,h-L*.77,z+q*.84],[x+.01,h-L,z+q*.34]],.053+(12-i)*.001,14,8)
   if(i<10)rod(joint,[x+.01,h-L,z+q*.34],[x+.16,h-L-.132,z+q*.1],.033,.016)
  }
 }
 for(const s of [-1,1]){
  layer('spine1')
  tube(bone,[pt(-2.44,3.37,.31*s),pt(-1.78,3.68,.417*s),pt(-1.1,3.55,.48*s),pt(-.47,3.25,.52*s)],.182,13,9)
  long(pt(-1.4,3.5,.4*s),pt(-1.93,2.51,.25*s),.111)
  long(pt(-.83,3.38,.48*s),pt(-.26,2.24,.27*s),.115)
  long(pt(-1.93,2.51,.25*s),pt(-.26,2.24,.27*s),.073)
  layer('legs')
  const m=s===1?-.66:.78,z=.57*s,hip=pt(-1.26,3.36,.44*s),knee=pt(-.43+m*.47,2.01,z)
  const heel=pt(-1.52+m,1.03,z),ankle=pt(-1.27+m,.218,z)
  long(hip,knee,.173);long(knee,heel,.146)
  long([knee[0]-.18,knee[1],z+.101*s],[heel[0]-.12,heel[1]+.07,z+.088*s],.052)
  for(let j=-1;j<=1;j++){
   const toe=pt(ankle[0]+.46-.09*Math.abs(j),.14,z+j*.21)
   long([heel[0],heel[1],z+j*.077],[ankle[0],ankle[1],z+j*.084],.061)
   long([ankle[0],ankle[1],z+j*.084],toe,.071)
   rod(joint,toe,[toe[0]+.205,toe[1]-.125,toe[2]+j*.097],.081,.008)
  }
  layer('spine3')
  const shoulder=pt(2.37,3.36,.49*s),elbow=pt(1.91,2.66,.66*s),hand=pt(2.64,2.47,.68*s)
  long(pt(.93,3.91,.47*s),shoulder,.107);long(shoulder,elbow,.098)
  long(elbow,hand,.066);long(pt(1.95,2.53,.65*s),pt(2.63,2.4,.71*s),.04)
  for(const j of [-1,1]){
   const knuckle=pt(2.87,2.38+j*.091,(.69+.087*j)*s)
   long(hand,knuckle,.042)
   rod(bone,knuckle,pt(3.07,2.17+.095*j,(.7+.13*j)*s),.057,.004)
  }
 }
 layer('skull');moving.push('skull')
 // Open eye, temporal, antorbital and nasal fenestrae are cut through both cheek plates.
 function plate(outline,holes,z,thickness){
  const loop=p=>p.map(([x,h])=>new T.Vector2(x,h))
  const shape=new T.Shape(loop(outline))
  for(const hole of holes)shape.holes.push(new T.Path(loop(hole)))
  mesh(new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelThickness:.022,bevelSize:.019,bevelSegments:2}),bone,0,base,z)
 }
 for(const s of [-1,1]){
  const z=s*.347
  plate([[4.16,4.89],[4.02,5.27],[4.19,5.66],[4.58,5.8],[4.98,5.72],[5.48,5.45],[6.09,5.32],[6.33,5.16],[6.41,4.85],[6.34,4.71],[5.66,4.68],[4.95,4.81],[4.53,4.65],[4.19,4.71]],
   [[[4.19,5.29],[4.29,5.56],[4.48,5.59],[4.52,5.32],[4.42,4.99],[4.26,5.06]],
    [[4.63,5.48],[4.74,5.62],[4.93,5.54],[4.99,5.38],[4.84,5.04],[4.66,5.11]],
    [[5.11,4.96],[5.24,5.34],[5.48,5.31],[5.94,5.08],[5.82,4.92],[5.51,4.89]],
    [[5.96,5.21],[6.14,5.16],[6.25,5.01],[6.11,5.01]]],z-.048,.096)
  plate([[4.17,4.72],[4.58,4.67],[4.86,4.51],[5.69,4.22],[6.12,4.23],[6.21,4.14],[5.81,3.99],[5.46,4.01],[4.64,4.26],[4.17,4.49]],
    [[[4.58,4.47],[4.85,4.43],[5.07,4.27],[4.76,4.34],[4.57,4.41]]],z*.87-.041,.082)
  long(pt(4.54,5.72,z),pt(4.98,5.66,z),.071)
  for(let j=0;j<13;j++){
   const t=j/12,x=4.92+1.41*t,d=.132+.091*sin(t*PI)+.062*(j%2),h=4.83-.139*t
   rod(bone,pt(x,h,z),pt(x-.044,h-d,z*.95),.055,.006)
   if(j<11)rod(joint,pt(x,4.52-.353*t,z*.9),pt(x-.046,4.65-.33*t,z*.9),.041,.005)
  }
  ball(joint,...pt(4.28,4.66,z),.164,.143,.138)
 }
 for(const [x,h,w,r] of [[4.29,5.53,.37,.102],[4.78,5.64,.37,.093],[5.56,5.36,.36,.065],[6.23,5.11,.34,.13],[6.32,4.89,.35,.138],[6.09,4.13,.31,.085]])
  rod(bone,pt(x,h,-w),pt(x,h,w),r,r,12)
 layer('fossil')
 // Back wall, ruler and time graduations are visible through the north gallery opening.
 box(P.deep,-1.12,y+3.58,5.52,11.98,7.16,.225)
 for(let j=-35;j<=24;j++){
  box('#315052',j*.2,y+3.57,5.395,.053,7.11,.049)
  box(P.copper,j*.2,y+.35,5.352,.026,j%5?.132:.345,.055)
 }
 for(let i=0;i<4;i++)box(P.copper,-1.12,y+6.83+i*.054,5.338,11.98,.019,.036)
 sign('白 垩 纪',-4.89,y+6.23,5.319,3.31,1.03,PI,null,P.chalk)
 sign('C R E T A C E O U S',-4.89,y+5.52,5.32,3.72,.49,PI,null,P.warm)

 for(let j=-4;j<=4;j++){
  const x=j*1.76
  cyl(P.bronze,x,y+.45,-2.24,.023,.86)
  cyl(P.ink,x,y+.032,-2.24,.132,.06)
  ball(P.copper,x,y+.88,-2.24,.052)
  if(j!==4)tube(P.rust,[[x,y+.86,-2.24],[x+.88,y+.61,-2.24],[x+1.76,y+.86,-2.24]],.024,9)
 }
 if(api.playable)layer('lectern')
 box(P.oak,1.04,y+.55,-2.9,1.94,1.08,.66)
 box(P.deep,1.04,y+1.12,-2.9,2.11,.096,.79)
 if(api.playable){
  // 常设讲台只装馆徽，主持人和现场任务交代活动。徽面和外墙共用一条螺旋。
  layer('seal')
  const medal=(r,d,z,c)=>mesh(new T.CylinderGeometry(r,r,d,56).rotateX(PI/2),c,1.04,y+.566,z)
  medal(.276,.016,-3.237,P.bronze)
  medal(.269,.008,-3.248,P.copper)
  medal(.258,.006,-3.254,P.deep)
  api.ammonite('#ebbf77',1.034,y+.529,-3.26,.237)
  layer('lectern')
 }else{
  sign('国际鼠害专家团',1.04,y+.77,-3.24,1.84,.32)
  sign('化石鉴定会',1.04,y+.408,-3.24,1.66,.347,PI,P.deep,P.warm)
 }
 for(const x of [.72,1.21]){
  rod(P.ink,[x,y+1.12,-2.96],[x+.01,y+1.449,-2.72],.022)
  ball(P.ink,x,y+1.467,-2.705,.05,.055,.081)
 }
 const button=[design.button[0],y+.8,design.button[1]]
 cyl(P.bronze,button[0],y+.356,button[2],.125,.71)
 if(api.playable)layer('button')
 cyl(P.rust,...button,.21,.136)
 if(!api.playable){
 figure(1.975,y,-2.505,2.94,P.chalk)
 box(P.sea,1.986,y+1.19,-2.743,.028,.275,.026)
 box(P.ink,1.87,y+1.202,-2.716,.163,.123,.022)
 box(P.warm,1.87,y+1.221,-2.731,.124,.019,.014)
 for(const k of [-1,1])box(P.ink,2.007+.068*k,y+1.609,-2.667,.106,.063,.044)
 figure(6.83,y,-3.08,4.79,P.sea)
 for(const [i,x] of [-5.29,-3.22,5.18].entries()){
  const z=i===2?-4.34:-4.68
  figure(x,y,z,x<0?.68:-.79,[P.rust,P.gold,P.iron][i])
  box(P.ink,x,y+1.38,z+.25,.34,.189,.26)
  rod(P.ink,[x,y+1.392,z+.29],[x,y+1.392,z+.56],.077)
 }
 }
 return {base,moving:['legs',...moving],button}
}
if(typeof module!=='undefined')module.exports=museumFossils;
