'use strict'

// 镜湖北岸音乐厅室外空间、原音乐厅地块的球迷广场。坐标与城市地契对齐。
module.exports=({T,city,layer,mesh,box,cyl,rod,person,sign})=>{
  const pi=Math.PI,S=[-1,1],p=(x,y,z)=>[x-623,y,z-437.5]
  const B=(c,x,y,z,...a)=>box(c,...p(x,y,z),...a)
  const C=(c,x,y,z,...a)=>cyl(c,...p(x,y,z),...a)
  const R=(c,a,b,r,n=5)=>rod(c,p(...a),p(...b),r,n)
  const P=(x,z,a,c,h=.075)=>person(...p(x,h,z),a,c)
  const granite='#bdbeb0',stone='#ebdfc7',cream='#fff2d9',pine='#123e44',green='#347260',ink='#2b434b'
  const copper='#cf8641',brass='#deb16b',wood='#b1774c',red='#e9723e',steel='#5f7a75'
  const ground='#e6dcc7',sand='#d4c5a8',lawn='#9fb887',leaf=['#649367','#8da665','#7da475','#63876c']
  const mx=(l,r)=>(l+r)/2
  const rect=(c,l,r,n,s,y=.065)=>B(c,mx(l,r),y/2,mx(n,s),r-l,y,s-n)
  function poly(c,pts,y){
    const shape=new T.Shape(pts.map(([x,z])=>new T.Vector2(x-623,437.5-z)))
    mesh(new T.ShapeGeometry(shape).rotateX(-pi/2),c,0,y,0)
  }
  function outline(w,d,r){
    const a=w/2,b=d/2,g=new T.Shape()
    g.moveTo(-a+r,-b);g.lineTo(a-r,-b);g.quadraticCurveTo(a,-b,a,-b+r)
    g.lineTo(a,b-r);g.quadraticCurveTo(a,b,a-r,b);g.lineTo(-a+r,b)
    g.quadraticCurveTo(-a,b,-a,b-r);g.lineTo(-a,-b+r);g.quadraticCurveTo(-a,-b,-a+r,-b)
    return g
  }
  function rounded(c,x,z,w,d,r,y,h,inset=0){
    const g=outline(w,d,r)
    if(inset)g.holes.push(outline(w-2*inset,d-2*inset,r-inset))
    mesh(new T.ExtrudeGeometry(g,{depth:h,bevelEnabled:false,curveSegments:4}).rotateX(-pi/2),c,...p(x,y,z))
  }
  function ellipse(c,x,z,rx,rz,w,y){
    const g=new T.RingGeometry(1-w/rx,1,56).rotateX(-pi/2).scale(rx,1,rz)
    mesh(g,c,...p(x,y,z))
  }
  function tree(x,z,h,i){
    const r=h*.26
    C('#836044',x,h*.305,z,.12,.61*h,6)
    for(let k=0;k<3;k++){
      const a=2*pi*k/3+i*.81,dx=Math.sin(a)*r*.58,dz=Math.cos(a)*r*.58
      R('#836044',[x,h*.36,z],[x+dx,h*.69,z+dz],.065)
      const g=new T.DodecahedronGeometry(1,0).scale(r*.84,r*(.78+.08*k),r*.82)
      mesh(g,leaf[(i+(k===1?1:0))%4],...p(x+dx,h*(.65+k*.045),z+dz),a)
    }
    mesh(new T.IcosahedronGeometry(r*.78,0),leaf[(i+1)%4],...p(x,.85*h,z),i)
  }
  function planter(x,z,w,d,h,i){
    rounded(granite,x,z,w,d,.32,.056,.372)
    rounded(cream,x,z,w+.07,d+.07,.33,.427,.094)
    rounded(lawn,x,z,w-.22,d-.22,.23,.517,.04)
    if(h)tree(x,z,h,i)
    for(let k=0;k<8;k++){
      const a=k*pi/4+.25,r=.22+.06*(k%3)
      mesh(new T.IcosahedronGeometry(r,0),leaf[(k+i)%4],...p(x+(.5*w-.41)*Math.sin(a),.61,z+(.5*d-.41)*Math.cos(a)))
    }
  }
  function bench(x,z,a,w=2.6){
    const b=(c,u,y,v,dx,h,d)=>B(c,x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a),dx,h,d,a)
    for(const s of S){
      b(pine,w*.383*s,.28,0,.083,.48,.48)
      b(pine,w*.383*s,.69,-.229,.063,.645,.077)
    }
    for(let j=0;j<3;j++)b(wood,0,.52,(j-1)*.165,w,.084,.15)
    for(let j=0;j<2;j++)b(wood,0,.798+j*.142,-.22,w,.12,.063)
  }
  function light(x,z){
    C(pine,x,.44,z,.086,.85,7)
    C(cream,x,.935,z,.09,.183,7)
    C(copper,x,1.053,z,.113,.052,7)
  }
  // 将道路的实际人行道外缘再退 18cm。线段斜率会影响沿 Z 方向的净退距。
  function edge(id,x){
    const street=city.roads.find(r=>r.id===id)
    for(let i=1;i<street.points.length;i++){
      const a=street.points[i-1],b=street.points[i]
      if(x<Math.min(a.x,b.x)||x>Math.max(a.x,b.x)||a.x===b.x)continue
      const slope=(b.z-a.z)/(b.x-a.x)
      return a.z+slope*(x-a.x)+(street.width/2+street.sidewalk+.18)*Math.hypot(1,slope)
    }
    throw Error('No street alignment at '+x)
  }
  function forecourt(id,l,r,n,s,c){
    const pts=[[r,s],[l,s]]
    for(let j=0;j<=48;j++){
      const x=l+(r-l)*j/48
      pts.push([x,Math.max(n,edge(id,x))])
    }
    poly(c,pts,.064)
  }

  layer('northSite')
  // 楼内柱廊和客梯均由主馆建模。地面连续到四扇门，不跨入主体。
  forecourt('st-m1',756.12,797.76,387.05,392,ground)
  rect(ground,756.12,758,392,412)
  rect(ground,788,797.76,392,412)
  rect(ground,756.12,797.76,412,421.9)
  rect(cream,770,776,387.12,392,.074)
  rect(cream,770,776,412,421.9,.074)
  rect(cream,756.12,758,401,403,.075)
  rect(cream,788,797.76,401,403,.075)
  for(const i of S){
    rect(copper,773+2.83*i-.055,773+2.83*i+.055,387.12,392,.082)
    rect(copper,773+2.83*i-.055,773+2.83*i+.055,412,421.9,.082)
    for(let j=0;j<3;j++)rect(sand,773+i*(2.13-.51*j)-.025,773+i*(2.13-.51*j)+.025,387.12,392,.08)
    for(const z of [388.18,391.07,413.25,420.87])light(773+i*3.34,z)
  }
  for(const x of [759,762,765,768,778,781,784,787]){
    rect(sand,x-.023,x+.023,Math.max(387.12,edge('st-m1',x)+.08),392,.074)
  }
  planter(763.52,388.54,6.35,1.75,4.2,0)
  bench(763.52,389.94,0,3.87)
  planter(782.47,389.24,5.78,1.49,3.85,1)
  bench(782.47,390.53,0,3.54)
  planter(791.56,391.24,3.98,1.25,3.72,2)
  // 原门前儿童游戏场移到东门北边，保留 7×8 米。以木滑梯、木琴和跳桩组成。
  rounded('#c4b079',793.5,396.8,7,8,.82,.065,.039)
  rounded('#dfc896',793.5,396.8,6.71,7.7,.68,.104,.022)
  for(const i of S)for(const j of S)C(wood,792.03+.62*i,.95,395.03+.57*j,.073,1.73,7)
  B(copper,792.03,1.12,395.03,1.47,.14,1.38)
  B('#73a289',792.03,1.839,395.03,1.5,.117,1.37)
  for(const i of S){
    R(pine,[792.03+i*.475,.13,393.49],[792.03+i*.475,1.19,394.45],.041)
    R(red,[792.03+i*.49,1.28,395.56],[792.03+i*.49,.327,398.35],.082)
  }
  for(let k=0;k<4;k++)B(wood,792.03,.292+k*.22,393.64+k*.217,.99,.079,.207)
  const slope=new T.BoxGeometry(.98,.065,2.96).rotateX(Math.atan2(.953,2.79))
  mesh(slope,'#e8a04e',...p(792.03,.685,396.96))
  for(let i=0;i<8;i++){
    const z=394.41+i*.48,h=.84+.112*i
    C([green,brass,copper,red][i%4],795.96,h/2+.117,z,.137,h,8)
    C(cream,795.96,h+.124,z,.145,.03,8)
  }
  for(let i=0;i<5;i++)C(i%2?wood:green,793.34+i*.56,.23+(i%2)*.063,399.42-.36*Math.sin(i),.205,.24+(i%2)*.126,9)
  bench(789.13,397.83,pi/2,3.15)
  planter(791.8,406.12,5.56,2.38,4.28,3)
  bench(791.8,404.36,pi,3.61)
  planter(795.96,409.66,2.34,4.52,4.25,1)
  bench(794.2,409.66,-pi/2)
  planter(790.92,411.01,2.68,2.08,3.43,2)
  P(774.62,390.45,.15,red);P(773.37,388.74,2.75,pine);P(764.53,391.21,-.91,green)
  P(789.13,395.11,1.38,pine);P(794.67,396.56,1.94,'#6c9aae',.127)
  P(789.7,401.84,-1.63,copper);P(794.59,405.99,2.18,green)

  // 亲水阶坐北朝南，三层坐凳之间留一列六级矮踏步。
  for(let j=0;j<3;j++){
    const h=.96-.32*j,z=416.11+1.13*j
    for(const k of S){
      const w=4.18+.31*j,x=763.69+k*(.77+w/2)
      B('#c4bba2',x,h/2+.065,z,w,h-.042,1.13)
      for(let i=0;i<5;i++)B(i===4?wood:'#c19463',x,h+.064,z-.44+i*.22,w,.071,.204)
      B(brass,x,h-.035,z+.57,w,.051,.024)
    }
    for(let i=0;i<2;i++)B(stone,763.69,(h-i*.16)/2+.075,z+(i-.5)*.565,1.54,h-i*.16,.56)
  }
  for(const x of [758.74,761.18,762.89,764.49,766.2,768.64])C(pine,x,.855,415.59,.038,1.58,6)
  for(const k of S)for(const y of [1.29,1.63])B(pine,763.69+2.86*k,y,415.59,4.24,.052,.054)
  function seated(x,y,z,c){
    B(c,x,y+.34,z,.396,.637,.328)
    C('#bf8661',x,y+.835,z,.15,.297,7)
    C(ink,x,y+.967,z,.16,.101,7)
    for(const k of S){
      const u=x+.121*k
      R(ink,[u,y+.098,z],[u,y+.066,z+.406],.076)
      R(ink,[u,y+.066,z+.4],[u,y-.289,z+.472],.067)
      R(c,[x+k*.195,y+.54,z],[x+k*.224,y+.198,z+.192],.066)
    }
  }
  seated(760.7,1.062,416.36,green);seated(761.5,1.062,416.36,red)
  seated(766.41,.744,417.49,pine)
  // 原 fl-1294 水池向南门东侧收拢，低沿浅水，四周仍可步行。
  rounded(granite,782.24,416.52,10.85,5.39,1.25,.06,.195)
  rounded(cream,782.24,416.52,10.91,5.43,1.26,.245,.175,.268)
  rounded('#68b5b2',782.24,416.52,10.39,4.96,1.04,.25,.09)
  rounded('#85c6be',782.24,416.52,9.96,4.51,.87,.339,.012)
  for(let j=0;j<5;j++){
    const x=779.17+j*1.55,z=416.39+.33*Math.cos(j*1.7)
    C('#5f9995',x,.353,z,.425,.013,12)
    C('#abe1cf',x,.369,z,.311,.026,12)
    C(cream,x,.378,z,.112,.03,9)
    const h=.28+.175*(2-Math.abs(j-2))
    C('#d6ece5',x,.393+h/2,z,.037,h,6)
  }
  planter(791.24,416.87,2.83,3.58,4.62,3)
  bench(789.29,416.87,-pi/2,2.82)
  planter(795.46,418.13,2.18,3.31,4.18,0)
  bench(795.46,415.95,pi,2.04)
  for(let i=0;i<5;i++){
    rect(sand,770.4+.38*i,770.45+.38*i,412.06,416.38-i*.66,.08)
    rect(sand,775.55-.38*i,775.6-.38*i,417.68+i*.66,421.84,.08)
  }
  for(const x of [757,763,769,777,783,789,796])B(granite,x,.076,420.9,.034,.016,1.96)
  ellipse(brass,773,417.15,1.46,1.46,.083,.084)
  P(772.02,413.52,.81,green);P(773.94,417.35,-1.4,pine)
  P(776.32,417.87,.12,copper);P(761.82,420.43,-.71,red)
  P(785.57,420.14,-1.1,steel);P(792.53,413.43,.43,pine)

  layer('plaza')
  // 南边止于南湾大道北侧人行道外，东边止于原篮球场之前。保留西侧原树。
  forecourt('st-m2',589.18,616.51,466,482.81,'#dcd5c1')
  rect(stone,596.02,611.83,467.28,482.7,.071)
  for(let i=0;i<=6;i++){
    const z=467.54+i*2.48
    B('#cec3ab',602.7,.077,z,26.64,.009,.038)
  }
  for(let i=0;i<6;i++){
    const x=596.6+2.92*i
    B('#cec3ab',x,.078,474.97,.046,.01,15.36)
  }
  // 用嵌铜中圈呼应球场；圈内无固定家具、栏杆和柜台。
  const x0=603.93,z0=474.81
  ellipse('#d0b893',x0,z0,5.33,5.33,.49,.086)
  ellipse(copper,x0,z0,4.84,4.84,.109,.09)
  ellipse(cream,x0,z0,4.59,4.59,.081,.09)
  C(cream,x0,.089,z0,.43,.022,24)
  C(copper,x0,.107,z0,.23,.02,18)
  B(cream,x0,.094,z0,15.13,.015,.088)
  for(const k of S){
    rect(green,x0+k*6.36-.087,x0+k*6.36+.087,467.4,482.6,.084)
    rect(red,x0+k*6.6-.055,x0+k*6.6+.055,467.4,482.6,.084)
    for(const z of [468.21,481.69])light(x0+k*7.15,z)
  }
  // 两侧树阵顺着集散方向排布，西侧的既有树位仅补树池。
  planter(590,471,1.51,2.05,0,1)
  for(let i=0;i<3;i++){
    const z=[468.86,474.76,480.53][i]
    planter(594.35,z,2.22,2.67,4.25+i*.23,i)
    bench(596.01,z,pi/2,2.46)
    planter(613.43,z,2.31,2.67,4.68-i*.16,i+1)
    bench(611.78,z,-pi/2,2.46)
  }
  planter(590.42,480.48,1.99,2.31,3.79,2)
  // 西侧两座可撤的赛日摊车，售卖口朝向场内步道。
  function cart(z,c,food){
    const x=590.64
    B(cream,x,.667,z,1.32,1.033,2.24)
    B(c,x,.462,z,1.36,.43,2.26)
    B(wood,x,1.164,z,1.59,.115,2.38)
    for(const k of S){
      R(ink,[x-.55,.247,z+.81*k],[x+.55,.247,z+.81*k],.189,10)
      for(const j of S)C(pine,x+j*.57,1.771,z+k*1.06,.034,1.28,5)
    }
    for(let j=0;j<7;j++){
      const code=j%2?cream:c
      B(code,x,2.4,z+(j-3)*.38,2.02,.13,.38)
      B(code,x+.96,2.253,z+(j-3)*.38,.079,.25,.38)
    }
    B(pine,x+.63,1.94,z,.05,.36,1.87)
    sign(food?'凉茶  ·  果饮':'围巾  ·  队徽',...p(x+.665,1.94,z),1.83,.33,pi/2,pine,cream)
    if(food){
      for(let i=0;i<5;i++)C(i%2?red:green,x+.27,1.396,z-.77+i*.165,.072,.35,7)
      C(steel,x-.22,1.516,z+.53,.241,.61,8)
    }else for(let i=0;i<4;i++){
      B(i%2?red:green,x+.17,1.285,z-.78+.52*i,.74,.134,.37)
      B(cream,x+.37,1.356,z-.78+.52*i,.069,.03,.37)
    }
    P(x-.88,z,pi/2,c)
  }
  cart(474.15,red,true);cart(477.35,green,false)
  for(const [x,z,a,c] of [[592.01,474.39,-1.7,pine],[591.97,477.84,-1.95,red],
    [598.47,468.71,2.82,pine],[599.25,469.94,3.04,red],[599.98,469.45,-2.97,steel],
    [607.63,470.04,2.14,green],[609.47,474.12,-.71,copper],[610.14,474.77,2.68,pine],
    [601.15,480.3,1.92,red],[602.51,480.01,2.43,pine],[608.01,481.31,-2.86,green]])P(x,z,a,c)
}
