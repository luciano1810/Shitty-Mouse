'use strict'
// 与比赛场共用外圈分格编号。沿看台东北角向南，在南门以东回接。
// 地面保持分开的建筑支点，上方连续的楼板与屋面共用这道曲线。
const {rim}=require('./b-lake-bowl.cjs')
const pi=Math.PI,co=Math.cos(7.1*pi/180),si=Math.sin(7.1*pi/180)
const count=65,first=76
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
function arc(j,r=13){
  const [x,,z]=rim(j,17+r,7+r,r,0)
  return [609.5+x*co+z*si,442.5+z*co-x*si]
}
function shoulder(i,roof=false){
  const r=roof?12.86:13
  const knots=[
    [0,arc(first,r)],
    [18,[651.27,431.2],[632,419.57],[646.24,420.59]],
    [27,[657.26,444.1],[652.82,435.72],[655.82,438.93]],
    [40,[659.63,471.02],[659.68,452.52],[659.63,462.46]],
    [45,[654.24,476.92],[659.63,475.37],[658.18,476.92]],
    [50,[644.38,476.92],[651,476.92],[648,476.92]],
    [56,[635.92,470.15],[639.72,476.92],[638.24,474.91]],
    [count,arc(11,r),[632.03,462.23],[627.38,460.53]]
  ]
  const k=knots.findIndex(([n])=>n>=i)
  if(!k)return knots[0][1]
  const [start,a]=knots[k-1],[end,d,b,c]=knots[k],u=(i-start)/(end-start)
  return mix(mix(mix(a,b,u),mix(b,c,u),u),mix(mix(b,c,u),mix(c,d,u),u),u)
}
function outline(){
  const points=[]
  for(let i=0;i<=count*2;i++)points.push(shoulder(i/2))
  for(let j=10;j>first-192;j--)points.push(arc(j))
  return points
}
function join({T,layer,mesh,box,cyl,rod,sign,person}){
  const deep='#143946',jade='#167478',iron='#295463',warm='#e8dcc3',brass='#d4994a',ivory='#f2ecda',light='#fff6c4'
  const p=(x,y,z)=>[x-623,y,z-437.5]
  const B=(c,x,y,z,...args)=>box(c,...p(x,y,z),...args)
  const R=(c,a,b,r,n=6)=>rod(c,p(...a),p(...b),r,n)
  const seal=(q,y)=>[q[0],y,q[1]]
  const facets=new Map()
  function quad(c,a,b,d,e){
    if(!facets.has(c))facets.set(c,[])
    facets.get(c).push(...a,...b,...d,...a,...d,...e)
  }
  function flush(){
    for(const [c,v] of facets){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(v,3))
      mesh(g,c,-623,0,-437.5)
    }
    facets.clear()
  }
  // 仅浇筑看台外的增量，原环廊、楼梯口和车库楼板各自保持原位。
  layer('link')
  const deck=[]
  for(let i=0;i<=count*2;i++)deck.push(shoulder(.5*i))
  for(let j=12;j<first;j++)deck.push(arc(j))
  const shape=new T.Shape(deck.map(([x,z])=>new T.Vector2(x-623,437.5-z)))
  for(const [x,u,z,v] of [[644.91,649.01,430,434.86],[640,658,455,475]]){
    const path=new T.Path()
    path.moveTo(x-623,437.5-z);path.lineTo(x-623,437.5-v)
    path.lineTo(u-623,437.5-v);path.lineTo(u-623,437.5-z);path.closePath()
    shape.holes.push(path)
  }
  mesh(new T.ExtrudeGeometry(shape,{depth:.49,bevelEnabled:false}).rotateX(-pi/2),warm,0,5.91,0)
  for(const [x,z] of [[642.35,430.33],[650.15,430.33],[642.33,443.42],[650.17,445.72],[640.42,455.64],[657.39,455.64],[641.3,474.28],[657.34,474.28]]){
    cyl(deep,...p(x,3,z),.217,5.98,12)
    for(const k of [-1,1])R(iron,[x,4.28,z],[x+1.25*k,5.92,z],.135)
  }
  for(const [x,z] of [[642.5,429.2],[642.5,442.5],[642.5,454.02],[651.5,451.73],[653.9,442.16]]){
    cyl(iron,...p(x,6.91,z),.28,1.025,14)
    cyl(brass,...p(x,7.428,z),.293,.091,14)
  }
  // 让橙色进场带两侧有真正可以停留的地方。靠北是观赛服务台，靠南是赛前休息区。
  function kiosk(x,z,w,t){
    B(jade,x,7.03,z,w,1.26,1.05)
    B(ivory,x,7.72,z,w+.21,.14,1.19)
    for(const k of [-1,1]){
      B(deep,x+.46*k*w,7.91,z-.42,.109,3.02,.11)
      B(deep,x+.227*k*w,7.96,z,.54,.4,.091)
    }
    B(deep,x,9.21,z,w+.24,.79,1.37)
    B(brass,x,9.6,z,w+.28,.078,1.44)
    sign(t,...p(x,9.21,z+.694),w,.7,0,deep,ivory)
    person(...p(x+.65,6.4,z-.98),0,jade)
  }
  kiosk(640.95,430.51,4.53,'赛 事 服 务')
  for(const [x,z] of [[642.91,450.68],[648.84,450.68],[636.25,453.53],[644.23,426.66]]){
    cyl(iron,...p(x,6.67,z),1.52,.54,24)
    cyl('#be8355',...p(x,6.974,z),1.59,.087,24)
    cyl('#8fac77',...p(x,7.1,z),1.09,.283,18)
    for(let j=0;j<6;j++){
      const u=j*pi/3
      mesh(new T.DodecahedronGeometry(.51,0),j%2?'#729566':'#588873',...p(x+.51*Math.cos(u),7.23,z+.51*Math.sin(u)))
    }
  }
  for(const [x,z] of [[643.2,432.5],[641.7,432.23],[640.85,433.38],[649.02,448.7],[647.51,448.9],[642.57,448.7],[642.2,445.17],[644.9,452.14],[634.16,456.93],[641.4,452.32],[632.13,447.37],[635.06,450.75]]){
    person(...p(x,6.41,z),z*.3,[jade,'#c97748',ivory,'#5278a2'][Math.floor(2*x+z)%4])
  }
  layer('upper')
  // 三层外沿到首层架空处使用同一条深色水平带。检修门外与机房同标高。
  B(iron,648,9.46,454.15,5.1,.28,1.7)
  for(const k of [-1,1])R(iron,[648+k*2.37,9.57,453.4],[648+k*2.37,8.22,455],.097)
  R(brass,[645.51,10.55,453.39],[650.49,10.55,453.39],.049)
  for(const x of [645.51,648,650.49])B(deep,x,10.04,453.39,.065,1.04,.065)
  // 柱头伸到架空层顶部。靠车道部分用边梁，无新增落地柱。
  for(const [x,z] of [[642.5,429.2],[642.5,442.5],[642.5,454.02],[651.5,451.73],[653.9,442.16]]){
    const crown=x>650?13.62:14.78
    cyl(iron,...p(x,(7.25+crown)/2,z),.18,crown-7.25,12)
    for(const k of [-1,1])R('#638388',[x,crown-1.1,z],[x+k*1.18,crown+.34,z],.111)
  }
  // 屋盖由比赛场原有的每道径向肋条继续放样，不叠加第二套建筑。
  function section(i){
    const j=first-i
    const a=arc(j,12.86),b=shoulder(i,true)
    const [x]=rim(j,29.86,19.86,12.86,0)
    const h=17.12+1.12*(x/30)**2+.139*Math.cos(pi*j/12)
    const d=Math.hypot(a[0]-b[0],a[1]-b[1]),weight=Math.min(1,d/9)
    const e=h+(14.49+.69*Math.cos(i/13)-h)*weight
    function at(t,rise=0){
      const q=mix(a,b,t)
      return seal(q,h+(e-h)*t+.37*weight*Math.sin(pi*t)+rise)
    }
    return {e,at}
  }
  // 下段接原有环廊窗带；整道竖片沿弧线连续旋转，迎湖一面有深色玻璃退进。
  for(let i=0;i<count;i++){
    const a=shoulder(i),b=shoulder(i+1),len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const outward=[(b[1]-a[1])/len,(a[0]-b[0])/len]
    const h=section(i).e,k=section(i+1).e
    function wall(t,y,d=0){
      const q=mix(a,b,t)
      return [q[0]+d*outward[0],y,q[1]+d*outward[1]]
    }
    const band=(c,y,t,d=0)=>quad(c,wall(0,y,d),wall(1,y,d),wall(1,t,d),wall(0,t,d))
    band(deep,5.85,6.46,.02)
    band(brass,5.93,6.02,.07)
    band(ivory,6.32,6.48,.055)
    band(deep,6.42,6.86)
    band(i>31&&i<54?'#23535b':i%4?'#436668':'#315960',6.86,10.53,-.12)
    band(brass,7.49,7.56,.031)
    band(iron,10.17,10.76)
    band(ivory,10.76,11.15,.032)
    band(deep,11.15,11.53)
    band(brass,11.44,11.53,.062)
    quad(jade,wall(0,11.53,-.109),wall(1,11.53,-.109),wall(1,k-.32,-.109),wall(0,h-.32,-.109))
    const n=Math.ceil(len/1.64)
    for(let v=0;v<n;v++)R(warm,wall(v/n,6.52,.01),wall(v/n,10.91,.01),.086,5)
    const m=Math.max(2,Math.round(len/.48))
    for(let v=0;v<m;v++){
      const u=v/m,t=u+.53/m
      const high=h+(k-h)*u-.39
      const c=(i%8===0&&v===0)?brass:ivory
      const lo=wall(u,11.54,.163),hi=wall(u+.2/m,high,.179)
      quad(c,lo,wall(t,11.54,-.084),wall(t+.2/m,high,-.09),hi)
      R(c,lo,hi,.042,5)
    }
    quad(iron,wall(0,h-.56,.052),wall(1,k-.56,.052),wall(1,k-.12,.052),wall(0,h-.12,.052))
    R(brass,wall(0,h-.396,.139),wall(1,k-.396,.139),.063)
    R(light,wall(0,h-.263,.147),wall(1,k-.263,.147),.034)
  }
  flush()
  layer('lid')
  // 一道梭形的天窗照亮东侧大厅，端部逐渐收束。肋线从看台一直延续到外檐。
  const row=i=>{
    const {at}=section(i)
    const t=Math.max(0,1-((i-25)/12)**2),half=.264*Math.sqrt(t)
    const cuts=[0,.075,.16,.29-half*.43,.47-half,.47,.47+half,.69+half*.43,.84,.94,1]
    return (v,h=0)=>at(cuts[v],h)
  }
  for(let i=0;i<count;i++){
    const A=row(i),B=row(i+1)
    for(let v=0;v<10;v++){
      const window=v===4||v===5
      if(window&&(i<13||i>=37))continue
      const c=window?(v===4?'#689b9f':'#8fb6b6'):v===9?'#ebe3c8':
        v===1?'#c6d6cd':['#fcf8e9','#f1f0e2','#e4e9dc','#f6f3e9'][(first-i-1)%4]
      quad(c,A(v),A(v+1),B(v+1),B(v))
      if(!window)quad('#d0b382',A(v,-.196),B(v,-.196),B(v+1,-.196),A(v+1,-.196))
      if(i&&i<count)R(i%8?'#afb9ae':brass,A(v,.027),A(v+1,.027),i%8?.022:.036,5)
      if(i%3===1)R(ivory,A(v,-.27),A(v+1,-.27),.075)
      if(window){
        R(iron,A(v,.114),A(v+1,.114),.064)
        R(v===4?brass:ivory,A(v,.112),B(v,.112),v===4?.115:.052)
        if(v===5)R(brass,A(6,.112),B(6,.112),.115)
      }
    }
    R(ivory,A(10),B(10),.09,8)
    quad(iron,A(10),B(10),B(10,-.5),A(10,-.5))
    if(i%4===0&&i>4&&i<61){
      for(let k=0;k<10;k++){
        R(iron,A(k,-.83),A(k+1,-.83),.084)
        R('#708f8a',A(k,-.83),A(k+1,-.26),.045)
      }
    }
  }
  flush()
}
module.exports=join
module.exports.outline=outline
