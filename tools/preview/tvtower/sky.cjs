'use strict'

// Three public floors. The shaft, glazing, structural slabs and parapet belong to tower.cjs.
module.exports=({T,layer,mesh,box,cyl,rod,sign,person})=>{
  const PI=Math.PI,deg=PI/180,sides=[-1,1]
  const ink='#173840',blue='#185761',jade='#428981',sky='#85bcb9',cream='#fff3d7',pearl='#f7f4e6'
  const oak='#c38650',brass='#dfa759',elm='#975836',bronze='#815132',red='#db522d',honey='#ffcd73'
  const dark='#333842',metal='#899ba1',skin='#cf9065',soil='#604335',leaf='#38765b'
  // The local +z axis points toward the windows, +x is tangent to the ring.
  function frame(theta,r,y,turn=0){
    const yaw=PI/2-theta+turn,x=r*Math.cos(theta),z=r*Math.sin(theta)
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const p=(u,h,v)=>[x+c*u+s*v,y+h,z-s*u+c*v]
    return {p,yaw,
      b:(col,u,h,v,w,t,d,a=0)=>box(col,...p(u,h,v),w,t,d,yaw+a),
      d:(col,u,h,v,rad,t,n=12)=>cyl(col,...p(u,h,v),rad,t,n),
      tube:(col,a,b,rad,n=7)=>rod(col,p(...a),p(...b),rad,n),
      form:(g,col,u,h,v)=>mesh(g,col,...p(u,h,v),yaw),
      guest:(u,v,col,angle=0)=>person(...p(u,0,v),yaw+angle,col)
    }
  }
  const radial=(a,r,h)=>[r*Math.cos(a),h,r*Math.sin(a)]
  function arc(col,lo,hi,inner,outer,y,h,n=24){
    const shape=new T.Shape()
    shape.absarc(0,0,outer,-lo,-hi,true)
    shape.absarc(0,0,inner,-hi,-lo,false)
    shape.closePath()
    mesh(new T.ExtrudeGeometry(shape,{depth:h,curveSegments:n,bevelEnabled:false}).rotateX(-PI/2),col,0,y,0)
  }
  function seat(theta,r,y,angle){
    const l=theta-angle,u=theta+angle
    arc(ink,l+.03,u-.03,r-.18,r+.18,y,.33,6)
    for(let i=-2;i<=2;i++)arc(i%2?oak:elm,l,u,r+i*.109-.05,r+i*.109+.05,y+.33,.11,7)
    for(const a of [l+.05,theta,u-.05]){
      const {b}=frame(a,r,y)
      b(ink, .42, .22,.052,.052,.61)
    }
    arc(oak,l,u,r+.19,r+.26,y+.61,.185,7)
    arc(brass,l,u,r+.18,r+.26,y+.795,.022,7)
  }
  function plant(theta,r,y){
    const {form,d,tube}=frame(theta,r,y)
    form(new T.CylinderGeometry(.292,.2,.46,10),cream,0,.23,0)
    d(elm,0,.045,0,.213,.058)
    d(soil,0,.456,0,.265,.021)
    for(let i=0;i<10;i++){
      const a=i*2.4,reach=.18+i%3*.068,h=.72+i%5*.11
      const x=Math.cos(a)*reach,z=Math.sin(a)*reach
      tube(leaf,[0,.45,0],[x,h,z],.013,5)
      const frond=new T.SphereGeometry(1,6,4).scale(.089,.205,.049).rotateZ(-.71).rotateY(-a)
      form(frond,[leaf,'#729955','#437e60'][i%3],x,h,z)
    }
  }

  layer('lookout')
  const deck=154
  // The rail returns on both sides of the glass, leaving a 1.65 m opening on the aisle.
  const start=.15*PI,end=.40*PI,mid=(start+end)/2
  function handrail(points){
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i]
      cyl(ink,x,deck+.535,z,.029,1.07,8)
      cyl(brass,x,deck+.03,z,.067,.06,8)
      if(!i)continue
      const [xx,zz]=points[i-1]
      for(const h of [.16,.59,1.07])rod(h>1?oak:metal,[x,deck+h,z],[xx,deck+h,zz],h>1?.043:.016,8)
    }
  }
  for(const s of sides){
    const a=s===1?end:start
    const path=[8.53,7.67,6.81,5.95].map(r=>[r*Math.cos(a),r*Math.sin(a)])
    for(let j=1;j<=2;j++){
      const t=a+(mid+s*.14-a)*j/2
      path.push([5.95*Math.cos(t),5.95*Math.sin(t)])
    }
    handrail(path)
  }
  for(const a of [start,end]){
    const {b}=frame(a,7.22,deck)
    b(brass,0,.012,0,.078,.023,2.49)
  }
  for(const r of [5.96,8.47])arc(brass,start,end,r-.045,r+.045,deck+.004,.022,12)
  // A brass compass set into the solid floor. Avoid the glazed sector.
  arc(brass,0,2*PI,5.28,5.318,deck+.004,.009,72)
  arc(blue,0,2*PI,5.33,5.385,deck+.004,.009,72)
  for(let i=0;i<120;i++){
    const {b}=frame(i*3*deg,5.43,deck)
    const major=i%15===0
    b(i===90?red:brass,0,.012,major?.105:.03,major?.087:.026,.012,major?.25:.092)
  }
  function binocular(theta){
    const {d,b,tube}=frame(theta,7.85,deck)
    d(ink,0,.042,0,.315,.084,20)
    d(metal,0,.108,0,.19,.063)
    d(blue,0,.631,0,.105,1.015)
    d(brass,0,.27,0,.111,.073)
    d(brass,0,1.12,0,.13,.13)
    b(ink,0,1.215,0,.44,.085,.145)
    for(const s of sides){
      b(blue,s*.208,1.35,0,.062,.30,.133)
      tube(brass,[s*.163,1.46,0],[s*.253,1.46,0],.064,10)
      tube(ink,[s*.245,1.46,0],[s*.25,1.35,-.23],.028)
      tube(ink,[s*.055,1.486,-.34],[s*.055,1.47,-.19],.042)
      tube(cream,[s*.083,1.47,-.209],[s*.083,1.427,.225],.087,12)
      tube(ink,[s*.083,1.427,.222],[s*.083,1.42,.277],.09,12)
      tube(sky,[s*.083,1.422,.275],[s*.083,1.42,.282],.076,12)
    }
    b(red,0,1.49,0,.042,.092,.21)
  }
  for(const a of [10,99,239])binocular(a*deg)
  for(const a of [-43,154])seat(a*deg,7.75,deck,.225)
  // City table, with a miniature waterfront, bridges and a red marker for the tower.
  {
    const {b,d,guest}=frame(PI,7.04,deck)
    d(ink,0,.11,0,.79,.22,24)
    d(blue,0,.51,0,.59,.77,24)
    d(oak,0,.888,0,1.18,.095,36)
    d(brass,0,.946,0,1.13,.031,36)
    d(sky,0,.969,0,1.08,.022,36)
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      if(i*i+j*j>21||Math.abs(i*.56-j)<.83)continue
      b(cream,.20*i,.994,.20*j,.201,.035,.201)
      const h=.05+.047*((i*i+7*j+38)%5)
      b((i+j)%3===0?jade:pearl,.20*i,1.01+h/2,.20*j,.135,h,.115)
    }
    b(oak,.57,1.022,.314,.067,.027,.65)
    d(red,-.2,1.25,.4,.038,.49)
    d(red,-.2,1.47,.4,.086,.07)
    guest(.34,-1.51,red)
  }
  frame(105*deg,7.53,deck).guest(0,0,blue)
  frame(12*deg,7.33,deck).guest(.19,0,red)
  frame(257*deg,8.18,deck).guest(0,0,blue)
  frame(mid-.18,7.75,deck).guest(0,0,cream,.52)
  frame(193*deg,7.15,deck).guest(.15,0,sky,1.28)

  layer('tea')
  const tea=158.5
  // Tub chairs follow the window. The outer chair faces inward across the tea table.
  function chair(theta,r,turn,col,shirt){
    const {d,tube,form}=frame(theta,r,tea,turn)
    for(const s of sides)for(const k of sides)
      tube(elm,[s*.245,.019,k*.234],[s*.186,.422,k*.168],.032)
    d(elm,0,.398,0,.349,.085,18)
    d(col,0,.476,0,.344,.092,18)
    for(let j=0;j<10;j++){
      const a=-1.29+j*.258,h=.51-.23*Math.abs(Math.sin(a+.129))
      form(new T.CylinderGeometry(.369,.347,h,3,1,false,PI+a,.26),col,0,.44+h/2,0)
      tube(brass,[.369*Math.sin(PI+a),.44+h,.369*Math.cos(PI+a)],
        [.369*Math.sin(PI+a+.258),.44+h,.369*Math.cos(PI+a+.258)],.012,5)
    }
    if(!shirt)return
    d(shirt,0,.779,0,.206,.515,8)
    d(skin,0,1.146,.028,.144,.278,8)
    d(dark,0,1.268,.017,.153,.118,8)
    for(const s of sides){
      tube(dark,[s*.098,.561,.04],[s*.142,.50,.328],.08)
      tube(dark,[s*.142,.49,.328],[s*.14,.096,.4],.066)
      tube(ink,[s*.14,.062,.4],[s*.14,.062,.53],.066)
      tube(shirt,[s*.168,.962,0],[s*.259,.755,.176],.078)
      tube(skin,[s*.259,.755,.176],[s*.199,.807,.415],.055)
    }
  }
  const tables=[-17,36,88,137,228,286]
  for(const [i,a] of tables.entries()){
    const theta=a*deg
    const {d,tube,b}=frame(theta,7.15,tea)
    d(i%2?'#dfc8a2':'#e6d5b3',0,.009,0,1.33,.017,32)
    d(ink,0,.048,0,.345,.064,16)
    d(brass,0,.39,0,.069,.68)
    d(elm,0,.694,0,.527,.078,24)
    d(oak,0,.744,0,.541,.045,24)
    for(const s of sides){
      d(cream,s*.083,.783,s*.294,.108,.022)
      d(pearl,s*.083,.83,s*.294,.065,.079)
      d(elm,s*.083,.871,s*.294,.052,.006)
    }
    if(i%3===1){
      d(blue,.206,.862,0,.058,.189)
      for(const s of sides){
        tube(leaf,[.206,.90,0],[.206+s*.071,1.102,.064],.008)
        d(red,.206+s*.071,1.102,.064,.05,.07,6)
      }
      b(cream,-.139,.777,0,.193,.02,.316,.33)
    }else{
      d(jade,-.081,.863,0,.13,.175)
      d(blue,-.081,.959,0,.112,.035)
      d(brass,-.081,.995,0,.032,.042)
      tube(jade,[.012,.851,0],[.145,.978,0],.029)
      d(cream,.276,.784,-.018,.136,.027)
      d(honey,.276,.833,-.018,.091,.071,8)
    }
    chair(theta,6.23,0,i%2?jade:blue,[null,red,cream,null,sky,null][i])
    chair(theta,8.07,PI,i%2?blue:jade,[cream,sky,null,null,red,red][i])
  }
  for(const a of [9,62,165,200,256,311])plant(a*deg,8.23,tea)
  // Counter faces the western windows, the barista works between it and the wall.
  {
    const {b,d,guest,p,yaw}=frame(PI,4.72,tea)
    b(blue,0,.49,0,4.24,.967,.72)
    b(elm,0,.102,.362,4.23,.132,.025)
    for(let i=-20;i<=20;i++)b(oak,i*.101,.539,.37,.034,.73,.038)
    b(cream,0,1.003,0,4.37,.10,.826)
    b(brass,0,.935,.387,4.37,.03,.046)
    b(ink,0,1.21,-1.53,4.36,2.42,.183)
    b(oak,0,.467,-1.395,4.32,.926,.311)
    for(const y of [.94,1.49,2.04]){
      b(oak,0,y,-1.39,4.37,.053,.321)
      for(let i=-5;i<=5;i++){
        d(i%3===1?red:i%2?cream:jade,i*.36,y+.154,-1.36,.096,.25,9)
        d(brass,i*.36,y+.302,-1.36,.098,.043,9)
      }
    }
    sign('云端茶座',...p(0,2.71,-1.59),2.03,.379,yaw,blue,cream)
    b(ink,1.54,1.224,0,.754,.346,.424)
    b(metal,1.54,1.4,0,.805,.071,.448)
    for(let i=0;i<3;i++)d(cream,1.32+.22*i,1.491,0,.083,.125)
    b(ink,-1.695,1.134,.123,.088,.157,.112)
    b(blue,-1.695,1.292,.133,.392,.243,.064)
    b(sky,-1.695,1.292,.17,.352,.195,.019)
    for(const s of sides){
      d(elm,.61*s,1.076,0,.228,.039,18)
      for(let j=-1;j<=1;j++)d(cream,.61*s+.125*j,1.149,0,.055,.112)
    }
    guest(.139,-.884,red)
    guest(-1.546,1.013,blue,PI)
  }
  layer('terrace')
  const roof=163
  for(const a of [54,148,236,317])seat(a*deg,5.54,roof,.245)
  for(const a of [13,113,204,271,277])
    frame(a*deg,6.98,roof).guest(0,0,a===271?red:a===204?jade:blue)
  return {
    tea:[3.95,160.32,-5.2,6.46,159.65,1.8,66],
    deck:[.85,156.26,6.97,6.78,154.57,2.63,67]
  }
}
