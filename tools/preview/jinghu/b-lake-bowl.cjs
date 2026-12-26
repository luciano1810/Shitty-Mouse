'use strict'

// B 版上部独立构件。原点为中圈，长边沿本地 X，场址的角度和偏移由总图处理。
const pi=Math.PI,N=192
function rim(j,w,d,r,y){
  j=(j%N+N)%N
  const q=Math.floor(j/48),k=q%2?48-j%48:j%48
  const a=(k-20)*pi/36
  const x=k<=20?(w-r)*k/20:k<38?w-r+r*Math.sin(a):w
  const z=k<=20?d:k<38?d-r+r*Math.cos(a):(d-r)*(48-k)/10
  return [q>=2?-x:x,y,q===1||q===2?-z:z]
}

module.exports=({T,layer,box,cyl,rod,mesh,sign,person})=>{
  const S=[-1,1],deck=11.2,grass=deck+.067
  const ink='#143946',deep='#175364',lake='#167478',jade='#218d87',aqua='#48a697'
  const steel='#638388',cream='#f2ecda',white='#fffef0',gold='#d4994a',amber='#ffb84c'
  const orange='#e76b42',stone='#c7d1c5',iron='#295463',light='#fff6c4'
  const patches=new Map()
  function quad(c,p,q,r,s){
    if(!patches.has(c))patches.set(c,[])
    patches.get(c).push(...p,...q,...r,...p,...r,...s)
  }
  function flush(){
    for(const [c,xyz] of patches){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.computeVertexNormals()
      mesh(g,c,0,0,0)
    }
    patches.clear()
  }
  const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t)
  // 四分之一周包括 20 格直边、18 格弧边和 10 格球门端。所有构件共用分格，
  // 外圈半径 13m，内圈半径独立收小，让四个角旗区仍在天窗下。
  function plate(c,w,d,r,y,h){
    const shape=new T.Shape()
    shape.moveTo(w-r,d)
    shape.lineTo(-w+r,d);shape.absarc(-w+r,d-r,r,pi/2,pi)
    shape.lineTo(-w,-d+r);shape.absarc(-w+r,-d+r,r,pi,1.5*pi)
    shape.lineTo(w-r,-d);shape.absarc(w-r,r-d,r,1.5*pi,2*pi)
    shape.lineTo(w,d-r);shape.absarc(w-r,d-r,r,0,pi/2)
    if(w===30)for(const s of S){
      const path=new T.Path(),x=s*26.51
      path.moveTo(x-1,-.95);path.lineTo(x+1,-.95);path.lineTo(x+1,.95);path.lineTo(x-1,.95);path.closePath()
      shape.holes.push(path)
    }
    mesh(new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:h,curveSegments:14}).rotateX(-pi/2),c,0,y-h,0)
  }

  layer('bowl')
  plate('#d8c9ad',30,20,13,deck,.32)
  plate(iron,24.75,15.9,5.1,deck+.031,.031)
  plate('#307c55',24.52,15.67,4.97,grass-.007,.035)
  for(let i=0;i<12;i++){
    const w=44/12
    box(i%2?'#49a661':'#3d9659',w*(i-5.5),grass-.015,0,w,.03,28)
  }
  const paint=grass+.008
  const stripe=(x,z,w,d)=>box(white,x,paint,z,w,.013,d)
  const arc=(x,z,r,start,sweep,n)=>mesh(new T.RingGeometry(r-.054,r+.054,n,1,start,sweep)
    .rotateX(-pi/2),white,x,paint+.009,z)
  stripe(0,0,.105,28)
  arc(0,0,3,0,2*pi,52)
  cyl(white,0,paint+.008,0,.143,.015,16)
  for(const s of S){
    stripe(22*s,0,.11,28.11)
    stripe(0,14*s,44,.11)
    stripe(s*16,0,.108,3)
    for(const x of [13,16])cyl(white,x*s,paint+.008,0,.131,.018,14)
    for(const t of S){
      arc(s*22,t*1.5,6,s>0?(t>0?pi:pi/2):(t>0?-pi/2:0),pi/2,26)
      arc(s*22,t*14,.39,s>0?(t>0?pi/2:pi):(t>0?0:-pi/2),pi/2,9)
    }
    // 后撑式球网。门框明暗相间，两端网色与主客队配色呼应。
    const net=(a,b)=>rod('#e6f2d9',a,b,.011,4)
    const g=(x,y,z)=>[s*(22+x),grass+y,z]
    for(const t of S){
      const z=t*1.55
      rod(white,g(0,0,z),g(0,2.06,z),.057,9)
      for(let i=0;i<5;i++)rod(s>0?orange:deep,g(0,.131+i*.41,z),g(0,.327+i*.41,z),.061,9)
      rod(cream,g(0,2.046,z),g(.713,2.046,z),.037)
      rod(cream,g(.713,2.046,z),g(1.106,.037,z),.033)
      rod(cream,g(1.106,.037,z),g(0,.037,z),.037)
      for(let j=1;j<5;j++)net(g(.713*j/5,2.036,z),g(1.106*j/5,.041,z))
    }
    rod(white,g(0,2.04,-1.604),g(0,2.04,1.604),.061,10)
    for(let i=-8;i<=8;i++){
      const z=i*1.55/8
      net(g(0,2.04,z),g(.713,2.04,z))
      net(g(.713,2.04,z),g(1.106,.041,z))
    }
    for(let i=0;i<=10;i++){
      const y=.041+i*.2,u=1.106-i*.0393
      net(g(u,y,-1.55),g(u,y,1.55))
      for(const t of S)net(g(0,y,t*1.55),g(u,y,t*1.55))
    }
    for(const u of [5,10])stripe(s*u,14,.103,.681)
    // 技术区在侧边步梯之间，避免横穿看台入口。
    box(ink,s*9.93,grass+.232,15.18,4.29,.438,.438)
    for(let i=-3;i<=3;i++){
      const x=s*9.93+i*.599,c=s<0?deep:orange
      box(c,x,grass+.481,15.11,.542,.064,.516)
      box(c,x,grass+.666,15.356,.541,.423,.089)
    }
    box(white,s*12.319,grass+.239,15.155,.397,.452,.406)
    box(lake,s*12.319,grass+.447,15.155,.431,.071,.444)
  }
  function ball(x,y,z,r,c){mesh(new T.IcosahedronGeometry(r,1),c,x,y,z)}
  function player(x,z,a,c,t,keeper){
    const f=(u,h,v)=>[x+Math.sin(a)*v+Math.cos(a)*u,grass+h,z+Math.cos(a)*v-Math.sin(a)*u]
    const skin=t>0?'#d9a176':'#a96d49'
    const h=keeper?.821:.906
    for(const s of S){
      const k=s*t
      const hip=f(.103*s,h,0),knee=f((keeper?.244:.126)*s,.47+.09*k,.144+.225*k)
      const foot=f((keeper?.34:.144)*s,.143-k*.028,(keeper?.164:.387)*k)
      rod(ink,hip,knee,.103)
      rod(c,knee,foot,.071)
      rod(white,foot,f((keeper?.34:.144)*s,.088,(keeper?.164:.387)*k+.142),.076)
      const elbow=f(s*(keeper?.39:.24),h+.246,.083-.16*k)
      rod(c,f(.16*s,h+.438,.11),elbow,.076)
      rod(skin,elbow,f(s*(keeper?.61:.23),h+(keeper?.404:.222-.114*k),.239-.183*k),.059)
    }
    rod(c,f(0,h-.047,0),f(0,h+.472,.11),.203,8)
    rod(t<0?cream:gold,f(0,h+.267,.071),f(0,h+.329,.081),.21,8)
    ball(...f(0,h+.625,.159),.169,skin)
    ball(...f(0,h+.697,.128),.145,ink)
  }
  const bx=3.48,bz=-1.42
  for(const s of S){
    player(20.29*s,.23,s>0?-pi/2:pi/2,s>0?'#755090':amber,s,true)
    const places=s<0?[[-9.18,-2.08],[-2.83,6.37],[2.79,-1.71],[10.39,-7.18]]:[[13.4,-1.23],[4.8,-.64],[5.31,7.65],[-2.62,-6.52]]
    places.forEach(([x,z],i)=>player(x,z,Math.atan2(bx-x,bz-z),s>0?'#ec633b':'#0f73a4',i%2?-1:1,false))
  }
  ball(bx,grass+.12,bz,.12,white)
  ball(bx+.045,grass+.206,bz,.052,ink)
  person(-1.7,grass,14.96,pi,amber)
  person(9.31,grass,-14.97,0,amber)

  // 从边线到外弧均匀退台。两端正中的登场口与主通道平接，保留连续的后沿。
  const row=(j,t,y)=>rim(j,24.7+4.63*t,15.85+3.48*t,5.1+7.23*t,y)
  const strip=(c,a,b,t,u,h,k=h)=>quad(c,row(a,t,h),row(a,u,k),row(b,u,k),row(b,t,h))
  const half=[0,7,14,21,32,39,48]
  const cuts=half.flatMap(v=>[v,96-v,96+v,192-v])
  function stand(a,b,step,isAisle){
    const n=isAisle?10:5,t=step/n,u=(step+1)/n,y=deck+2.05*u
    const prev=deck+2.05*t
    strip(isAisle?stone:'#acb9ac',a,b,t,u,y)
    strip(isAisle?cream:step?steel:deep,a,b,t,t,prev,y)
    if(isAisle){
      strip(amber,a,b,t,t+.021,y+.015)
      return
    }
    // 以分块连续折板画出每排坐垫和椅背，弯道处与踏步同心。
    const mid=(a+b)/2,wave=Math.cos(mid*pi/13)+.44*Math.cos(mid*pi/5)
    const c=step===Math.round(2+wave)&&Math.abs(wave)>.19?
      (Math.abs(wave)>1?gold:cream):[aqua,jade,lake,deep,'#12485c'][step]
    strip(ink,a,b,t+.111,t+.111,y,y+.316)
    strip(c,a,b,t+.063,t+.148,y+.329,y+.309)
    strip(c,a,b,t+.148,t+.172,y+.309,y+.742)
    strip(c,a,b,t+.172,t+.187,y+.742,y+.726)
    strip(iron,a,b,t+.187,t+.189,y+.726,y+.324)
  }
  // 留出两米宽的端部入口，其余各分区有独立的双色踏步带。
  const cutsSorted=[...new Set(cuts)].sort((a,b)=>a-b)
  for(let j=0;j<cutsSorted.length-1;j++){
    const lo=cutsSorted[j],hi=cutsSorted[j+1]
    const gap=v=>v%96===48?1.45:v%96===21||v%96===75?.84:.632
    const a=lo+gap(lo),b=hi-gap(hi),parts=Math.ceil((b-a)*1.5)
    for(let i=0;i<parts;i++){
      const u=a+(b-a)*i/parts,v=a+(b-a)*(i+1)/parts
      for(let k=0;k<5;k++)stand(u,v,k,false)
    }
    for(const e of [a,b])for(let k=0;k<5;k++){
      const y=deck+(k+1)*.41
      quad(steel,row(e,k/5,deck),row(e,k/5,y),row(e,(k+1)/5,y),row(e,(k+1)/5,deck))
    }
    const gate=lo%96===48
    for(const t of [-1,1]){
      const m=lo+t*gap(lo)
      if(!gate)for(let k=0;k<10;k++)stand(lo,m,k,true)
      else{
        strip(ink,lo,m,0,.17,deck+.024)
        strip(ink,lo,m,.61,.85,deck+.024)
        strip(stone,lo,m,.85,1,deck+2.05)
        strip(deep,lo,m,.85,.85,deck,deck+2.05)
        rod(gold,row(m,0,deck+.964),row(m,.87,deck+2.86),.038)
        for(let k=0;k<5;k++)rod(ink,row(m,.2*k,deck+.41*k),row(m,.2*k,deck+.976+.436*k),.037)
      }
    }
    // 少量观众散布于各扇区，不占用阶梯。
    for(let k=0;k<3;k++){
      const q=a+(.23+.245*k)*(b-a),t=((j+3*k)%5+.51)/5
      const [x,y,z]=row(q,t,deck+Math.ceil(5*t)*.41)
      const [xx,,zz]=row(q,t+.1,y),ang=Math.atan2(x-xx,z-zz)
      const ux=Math.sin(ang),uz=Math.cos(ang)
      rod([orange,cream,skyColor(j)][k],[x,y+.453,z],[x+.06*ux,y+.866,z+.06*uz],.173,6)
      ball(x+.076*ux,y+1.026,z+.076*uz,.147,'#dea071')
      for(const s of S)rod(ink,[x+.08*s*uz,y+.433,z-.08*s*ux],[x+.21*ux+.08*s*uz,y+.16,z+.21*uz-.08*s*ux],.071,5)
    }
  }
  function skyColor(j){return j%2?'#3978a5':'#e6ae46'}
  for(let j=0;j<N;j++){
    strip(steel,j,j+1,1,1,deck,deck+2.051)
    rod(iron,row(j,1,deck+2.922),row(j+1,1,deck+2.922),.036)
    if(j%2===0)rod(iron,row(j,1,deck+1.99),row(j,1,deck+2.922),.031)
  }
  for(const s of S){
    box(iron,26.51*s,deck+1.17,0,2,2.96,1.91)
    for(const t of S)box(steel,25.494*s,deck+1.08,t*.37,.042,2.16,.71)
    box(deep,25.464*s,deck+2.39,0,.105,.456,1.942)
    sign(s>0?'东  /  镜湖':'西  /  主场',25.405*s,deck+2.39,0,1.9,.411,-s*pi/2,ink,white)
  }
  flush()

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
      const c=i===5?'#a5c7c9':i===0?'#ebe3c8':['#fcf8e9','#f1f0e2','#e4e9dc','#f6f3e9'][j%4]
      quad(c,A(t),B(t),B(u),A(u))
      quad('#d0b382',A(t,-.189),A(u,-.189),B(u,-.189),B(t,-.189))
      rod(j%8?'#afbaad':gold,A(t,.022),A(u,.022),j%8?.022:.038,5)
      if(j%3===0)rod(cream,A(t,-.265),A(u,-.265),.076,6)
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
      for(let n=-2;n<=2;n++)box(light,x+.294*n*Math.cos(ang)-.135*Math.sin(ang),y,z-.294*n*Math.sin(ang)-.135*Math.cos(ang),.257,.228,.044,ang)
    }
  }
  for(const t of S){
    box(ink,0,12.9,t*19.837,14.1,1.452,.156)
    box(gold,0,12.186,t*19.839,14.25,.081,.169)
    sign('镜   湖   足   球   场',0,12.92,t*19.926,13.836,1.238,t>0?0:pi,ink,white)
  }
  box(ink,-28.95,15.752,0,.266,2.076,7.032)
  sign('镜湖   2  –  1   南港',-28.79,16.127,0,6.71,.982,pi/2,ink,cream)
  sign('下半场     37 : 20',-28.79,15.26,0,6.71,.566,pi/2,ink,amber)
  flush()
}

module.exports.rim=rim
