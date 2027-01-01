// 拉通球场和停车楼的外檐。上层公共环廊的玻璃、檐口及东翼屋面
// 各自能随当前楼层剖开，接缝仍引用同组控制点。
function jinghuStadiumWing(kit){
  const {layer}=kit
  const {rim,arc,eastStart:first,eastBays:count,shoulder}=JinghuForm
  const pi=Math.PI,seal=(q,y)=>[q[0],y,q[1]],mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t)
  const {quad,rib:R,flush}=jinghuPanels(kit)
  const deep='143946',jade='167478',iron='295463',warm='e8dcc3',brass='d4994a',ivory='f2ecda',light='ffda90'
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

  layer('gallery')
  // 0..65 沿东翼的分格，之后沿西侧原有碗形的分格走回起点。
  // 西面分格仅有东面一半宽，用同一条窗台线对齐两侧。
  const seam=i=>i<=count?shoulder(i):arc(11-(i-count))
  for(let i=0;i<JinghuForm.count;i++){
    const a=seam(i),b=seam(i+1),len=Math.hypot(b[0]-a[0],b[1]-a[1])
    function wall(t,y,d=0){
      const [x,z]=mix(a,b,t)
      return [x+(b[1]-a[1])*d/len,y,z+(a[0]-b[0])*d/len]
    }
    const band=(c,y,t,d=0)=>quad(c,wall(0,y,d),wall(1,y,d),wall(1,t,d),wall(0,t,d))
    band(deep,5.85,6.46,.023)
    band(brass,5.93,6.02,.07)
    band(ivory,6.32,6.48,.055)
    band(deep,6.42,6.86)
    // 同一玻璃只画一个方向的面，半透材质在游戏内本身双面。
    quad(i%4?'86a297':'95aaa0',wall(0,6.86),wall(1,6.86),wall(1,10.24),wall(0,10.24),false)
    band(brass,7.49,7.56,.031)
    band(iron,10.17,10.76,.011)
    band(ivory,10.76,11.15,.032)
    const n=Math.ceil(len/1.64)
    for(let v=0;v<n;v++)R(warm,wall(v/n,6.46,.01),wall(v/n,10.91,.01),.103)
  }
  flush()
  layer('lid')
  for(let i=0;i<count;i++){
    const a=shoulder(i),b=shoulder(i+1),len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const outward=[(b[1]-a[1])/len,(a[0]-b[0])/len]
    const h=section(i).e,k=section(i+1).e
    function wall(t,y,d=0){
      const q=mix(a,b,t)
      return [q[0]+d*outward[0],y,q[1]+d*outward[1]]
    }
    const band=(c,y,t,d=0)=>quad(c,wall(0,y,d),wall(1,y,d),wall(1,t,d),wall(0,t,d))
    band(deep,11.15,11.53)
    band(brass,11.44,11.53,.062)
    quad(jade,wall(0,11.53,-.109),wall(1,11.53,-.109),wall(1,k-.32,-.109),wall(0,h-.32,-.109))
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
      const c=v===9?'ebe3c8':
        v===1?'c6d6cd':['fcf8e9','f1f0e2','e4e9dc','f6f3e9'][(first-i-1)%4]
      quad(window?'9edade':c,A(v),A(v+1),B(v+1),B(v),!window)
      if(!window)quad('d0b382',A(v,-.196),B(v,-.196),B(v+1,-.196),A(v+1,-.196))
      if(i&&i%2===0)R(i%8?'afb9ae':brass,A(v,.027),A(v+1,.027),i%8?.022:.036,5)
      if(i%4===1)R(ivory,A(v,-.27),A(v+1,-.27),.075)
      if(window){
        R(iron,A(v,.114),A(v+1,.114),.064)
        R(v===4?brass:ivory,A(v,.112),B(v,.112),v===4?.115:.052)
        if(v===5)R(brass,A(6,.112),B(6,.112),.115)
      }
    }
    R(ivory,A(10),B(10),.09,8)
    quad(iron,A(10),B(10),B(10,-.5),A(10,-.5))
    if(i%8===0&&i>4&&i<61){
      for(let k=0;k<10;k++){
        R(iron,A(k,-.83),A(k+1,-.83),.084)
        R('708f8a',A(k,-.83),A(k+1,-.26),.045)
      }
    }
  }
  flush()
}

function jinghuStadiumHood(kit){
  const {layer,box,sign}=kit
  const {quad,rib:rod,flush}=jinghuPanels(kit)
  const {rim,count:N}=JinghuForm,pi=Math.PI,S=[-1,1]
  const ink='143946',deep='175364',lake='167478',steel='638388',cream='f2ecda',white='fffef0',
    gold='d4994a',iron='295463',light='ffda90'
  const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t)
  layer('hood')
  // 浅波屋面在两个球门后缓慢升高。金属边梁、采光带、悬挑支架分开成形。
  function rib(j){
    const outer=rim(j,29.86,19.86,12.86,0)
    const inner=rim(j,24.25,15.46,4.34,0)
    const high=17.12+1.12*(outer[0]/30)**2+.139*Math.cos(pi*j/12)
    const at=(t,h=0)=>{
      const p=mix(outer,inner,t)
      p[1]=high+.552*Math.sin(pi*t)-.108*t+h
      return p
    }
    return {at,high,side:(d,y)=>rim(j,29.52+d,19.52+d,12.52+d,y)}
  }
  const ribs=Array.from({length:N},(_,j)=>rib(j))
  for(let j=0;j<N;j++){
    const a=ribs[j],b=ribs[(j+1)%N],A=a.at,B=b.at
    const shell=(c,y,Y,d=0)=>quad(c,a.side(d,y),b.side(d,y),b.side(d,Y),a.side(d,Y))
    shell(ink,11.105,11.446)
    shell(lake,11.446,13.942)
    shell(gold,11.446,11.567,.142)
    shell(ink,13.942,14.29)
    shell(gold,14.11,14.213,.086)
    const h=a.high-1.73,k=b.high-1.73
    quad(iron,a.side(0,14.29),b.side(0,14.29),b.side(0,k),a.side(0,h))
    for(const t of [0,.5]){
      const lo=mix(a.side(.192,11.538),b.side(.192,11.538),t)
      const hi=mix(a.side(.227,h),b.side(.227,k),t+.17)
      const u=mix(a.side(.014,11.539),b.side(.014,11.539),t+.236)
      const v=mix(a.side(.021,h),b.side(.021,k),t+.407)
      const c=j%12===0?gold:cream
      quad(c,lo,u,v,hi);rod(c,lo,hi,.047,5)
    }
    rod(cream,a.side(.12,h),b.side(.12,k),.083)
    if(j%3===0){
      rod(ink,a.side(-.059,13.787),A(.052,-.227),.096,7)
      rod(ink,a.side(-.059,h-.052),A(.452,-.41),.085)
      rod(steel,A(.083,-.628),A(.942,-.65),.063)
      rod(steel,A(.385,-.63),A(.623,-.184),.061)
    }
    for(let i=0;i<7;i++){
      const t=i/7,u=(i+1)/7
      const c=i===5?'a5c7c9':i===0?'ebe3c8':['fcf8e9','f1f0e2','e4e9dc','f6f3e9'][j%4]
      quad(c,A(t),B(t),B(u),A(u))
      quad('d0b382',A(t,-.189),A(u,-.189),B(u,-.189),B(t,-.189))
      if(j%2===0)rod(j%8?'afbaad':gold,A(t,.022),A(u,.022),j%8?.022:.038,5)
      if(j%6===0)rod(cream,A(t,-.265),A(u,-.265),.076,6)
    }
    for(const t of j>=11&&j<76?[1]:[0,1]){
      quad(deep,A(t,-.456),B(t,-.456),B(t),A(t))
      rod(cream,A(t),B(t),.084,7)
      rod(gold,A(t,-.396),B(t,-.396),.071,6)
      rod(light,A(t,-.281),B(t,-.281),.034,5)
    }
    if(j%8===0){
      const [x,y,z]=A(1,-.763),[dx,,dz]=B(1),ang=Math.atan2(z-dz,dx-x)
      rod(iron,A(1,-.396),A(1,-.817),.067)
      box(iron,x,y,z,1.641,.353,.243,ang)
      // A visor over the five lamps. The linked yoke follows the roof angle.
      box(deep,x-.054*Math.sin(ang),y+.164,z-.054*Math.cos(ang),1.626,.026,.254,ang)
      for(const s of [-1,1])box(iron,x+s*.718*Math.cos(ang),y+.212,z-s*.718*Math.sin(ang),.055,.117,.081,ang)
      for(let n=-2;n<=2;n++)box(light,x+.294*n*Math.cos(ang)-.135*Math.sin(ang),y,z-.294*n*Math.sin(ang)-.135*Math.cos(ang),.257,.228,.044,ang)
    }
  }
  for(const t of S){
    box(ink,0,12.9,t*19.837,9.54,1.452,.156)
    box(gold,0,12.186,t*19.839,9.69,.081,.169)
    sign('镜   湖   足   球   场',0,12.92,t*19.926,9.29,1.238,t>0?0:pi,ink,white)
  }
  flush()
}
