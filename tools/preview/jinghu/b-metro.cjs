'use strict'

// B 案沿站厅北壁非付费区向北。线路以厅外缘起算，终点在电梯、楼梯之间的到达平台。
// 地面网球场止于 X753，泳池止于 Z398，西门前铺装从 X756.12 开始。
const route=[[740.2342,485.6605],[740.2342,480.5],[750.5,406],[750.5,402],[754.58,402]]
const hole=[753.08,756.08,398.24,408.84]

module.exports=musicPassage
module.exports.route=route
module.exports.hole=hole

function musicPassage({T,city,layer,box,cyl,rod,mesh,sign,person}){
  const station=city.stationIndex.levels.get('mirror'),H=station.hallHeight
  const pi=Math.PI,sides=[-1,1],S=.075
  const ink='#103f47',green='#147565',jade='#24b797',aqua='#97f0cd',white='#fff9e5'
  const steel='#41646b',stone='#e1ddce',gold='#daa456',blue='#237eb3',glass='#9bdada'
  const xyz=(x,y,z)=>[x-623,y,z-437.5]
  const B=(c,x,y,z,...args)=>box(c,...xyz(x,y,z),...args)
  const R=(c,a,b,r=.04,n=6)=>rod(c,xyz(...a),xyz(...b),r,n)
  const tag=(s,x,y,z,w,h,ang,bg=ink,fg=white)=>sign(s,...xyz(x,y,z),w,h,ang,bg,fg)
  const slab=(c,l,r,n,s,y,t)=>B(c,(l+r)/2,y-t/2,(n+s)/2,r-l,t,s-n)

  // 等高过湖。seaDepth 是距岸的格数，并无湖床等高线。剖开顶板和墙体，
  // 留下拱框、壁脚与灯带，标明行走净高和路径；不能由水色推算覆土厚度。
  layer('musicPassage')
  const [L,U,N,F]=hole,X=(L+U)/2
  const line=route.map(a=>a.slice())
  line[line.length-1][0]=L
  const segment=([a,b],[x,z])=>{
    const length=Math.hypot(x-a,z-b),dx=(x-a)/length,dz=(z-b)/length
    const theta=-Math.atan2(dz,dx)
    const loc=(u,v,h)=>[a+dx*u-dz*v,H+h,b+dz*u+dx*v]
    const bar=(c,u,v,h,w,t,d)=>B(c,...loc(u,v,h),w,t,d,theta)
    return {dx,dz,length,theta,loc,bar}
  }
  const legs=line.slice(1).map((v,i)=>segment(line[i],v))
  const rows=line.map(([x,z],i)=>{
    const a=legs[Math.max(0,i-1)],b=legs[Math.min(i,legs.length-1)]
    const d=1+a.dx*b.dx+a.dz*b.dz
    return {x,z,nx:-(a.dz+b.dz)/d,nz:(a.dx+b.dx)/d,r:i<2?1.8:1.2}
  })
  // 上岸后在网球场下收窄至 2.4 m，最后一折水平接入直梯与首跑之间。
  const end=legs[1],start=end.loc(end.length-9,0,0)
  rows.splice(2,0,{x:start[0],z:start[2],nx:-end.dz,nz:end.dx,r:1.8})
  const edge=(p,v,h)=>[p.x+p.nx*v,H+h,p.z+p.nz*v]
  const strip=(c,offset,half,h,t)=>{
    const positions=[]
    const face=(a,b,c,d)=>positions.push(...a,...b,...c,...a,...c,...d)
    let prev
    for(const p of rows){
      const ring=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([s,j])=>
        xyz(...edge(p,offset(p.r)+s*half(p.r),h+j*t/2)))
      if(prev)for(let j=0;j<4;j++){
        const k=(j+1)%4
        face(prev[j],prev[k],ring[k],ring[j])
      }
      else face(...ring.slice().reverse())
      prev=ring
    }
    face(...prev)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.computeVertexNormals()
    mesh(g,c)
  }
  strip(ink,()=>0,r=>r+.19,-.27,.34)
  strip(jade,()=>0,r=>r+.17,-.05,.1)
  strip(aqua,()=>0,()=>.038,.008,.016)
  for(const s of sides){
    const onWall=r=>s*(r+.08)
    strip(stone,onWall,()=>.08,.29,.58)
    strip(green,onWall,()=>.091,.31,.17)
    strip(white,onWall,()=>.093,.56,.042)
    strip(ink,onWall,()=>.048,.975,.085)
    strip(white,r=>s*(r-.24),()=>.049,.009,.018)
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],p=edge(a,onWall(a.r),0),q=edge(b,onWall(b.r),0)
      const span=Math.hypot(q[0]-p[0],q[2]-p[2]),n=Math.ceil(span/2.06)
      for(let j=0;j<n;j++)B(steel,p[0]+(q[0]-p[0])*j/n,H+.75,p[2]+(q[2]-p[2])*j/n,.056,.42,.056)
    }
  }
  const frame=(leg,u,away,back)=>{
    const {loc,bar,theta}=leg
    for(const s of sides){
      bar(ink,u,s*1.87,1.59,.145,3.18,.146)
      bar(aqua,u,s*1.79,2.04,.075,1.88,.031)
      R(steel,loc(u,s*1.84,2.75),loc(u,s*1.44,3.11),.052)
    }
    bar(steel,u,0,3.17,.18,.18,3.91)
    if(away){
      bar(ink,u,0,2.754,.16,.694,3.58)
      tag(away,...loc(u-.088,0,2.754),3.53,.648,theta-pi/2,ink,aqua)
      tag(back,...loc(u+.088,0,2.754),3.53,.648,theta+pi/2,blue)
    }else bar(white,u,0,3.071,.12,.036,2.38)
  }
  frame(legs[0],.39,'↑  音乐厅出口','← 乘车   体育场 →')
  for(let j=0;j<8;j++){
    const away=j===3?'↑  北岸音乐厅':j===7?'↱  楼梯 · 电梯':''
    frame(end,3.4+8.65*j,away,'↑  镜湖站 B04')
  }
  for(let j=0;j<15;j++){
    const {bar,loc,theta}=end,u=2.24+4.8*j
    bar(green,u,0,.003,.021,.006,2*(u<66?1.79:1.48))
    for(const s of sides)for(const d of sides)
      R(white,loc(u-s*.285,s*.75+d*.185,.031),loc(u+s*.146,s*.75,.031),.041)
    if(j%3!==1){
      const s=j%2?-1:1
      person(...xyz(...loc(u+1.17,s*.76,0)),theta+s*pi/2,[ink,gold,blue,stone][j%4])
    }
  }
  const f=legs[0]
  // 站厅北缘与直向通道的切角抹平，不跨入付费区。
  f.bar(green,-.005,0,-.045,.063,.086,3.94)
  for(const s of sides)for(const j of sides)
    R(white,f.loc(2.7-s*.25,s*.75+j*.2,.04),f.loc(2.7+s*.18,s*.75,.04),.04)

  // 地下平台西开口，地面平台东开口。电梯向南开门。每次折返均落在整块平台上。
  const base=400.68,toe=403.32,turn=407.11,levels=[0,1,2,3].map(i=>H+(S-H)*i/3)
  const lane=.7175,n=11
  for(let j=0;j<levels.length;j++){
    const y=levels[j]
    if(j===3)layer('musicExit')
    slab(j===0?jade:stone,L,U,base,toe,y,.209)
    for(const s of sides){
      // 地下首层向西出入，最上层向东出入，中间休息平台双侧封边。
      if((j===0&&s<0)||(j===3&&s>0))continue
      B(steel,X+s*1.43,y+.51,402,.105,1.02,2.65)
      B(gold,X+s*1.43,y+1.04,402,.12,.06,2.65)
    }
    if(j===3){
      layer('musicPassage')
      continue
    }
    const mid=(y+levels[j+1])/2
    slab(stone,L,U,turn,F,mid,.205)
    B(green,X,mid+.515,F-.071,3,1.03,.14)
    B(gold,X,mid+1.05,F-.071,3,.05,.14)
    for(const s of sides){
      const from=s<0?y:levels[j+1],run=(turn-toe)/n,rise=(mid-from)/n
      const x=X+s*lane
      if(j===2&&s>0)layer('musicExit')
      for(let t=0;t<n;t++){
        const v=toe+run*(t+.5),h=from+(t+(s<0?1:0))*rise
        B(t%2?stone:'#b8c9bf',x,h-.117,v,1.425,.234,run+.003)
        B(gold,x,h+.008,v+s*(run/2-.027),1.39,.016,.052)
      }
      for(const d of [-.656,.656]){
        const a=x+d
        R(steel,[a,from-.16,toe],[a,mid-.16,turn],.083)
        R(ink,[a,from+.995,toe],[a,mid+.995,turn],.044)
        for(let t=0;t<=4;t++)B(steel,a,from+(mid-from)*t/4+.443,toe+(turn-toe)*t/4,.052,1.1,.052)
      }
      if(j===2&&s>0)layer('musicPassage')
    }
  }
  for(const s of sides){
    for(const z of [base,toe,turn,F-.07])
      B(ink,X+s*1.425,(H+S)/2,z,.132,S-H,.132)
    B(glass,X+s*1.43,(H+S)/2,(toe+F)/2,.103,S-H,F-toe)
  }
  B(ink,U-.097,H+2.31,402,.125,.61,2.54)
  tag('电梯 ←   楼梯 →',U-.17,H+2.31,402,2.48,.55,-pi/2,green)
  const lift=(y,top)=>{
    const h=top-y
    slab(ink,L,U,N,base,y,.16)
    for(const s of sides){
      for(const z of [N+.081,base-.1])B(ink,X+s*1.405,(top+y)/2,z,.155,h,.162)
      B(glass,X+s*1.407,(top+y)/2,(N+base)/2,.077,h,base-N-.16)
      B(steel,X+s*1.172,(top+y)/2,N+.54,.10,h,.10)
      B(green,X+s*1.06,(top+y)/2,base-.078,.68,h,.133)
      B('#8aa7a5',X+s*.361,y+1.105,base-.024,.697,2.21,.066)
      B(glass,X+s*.352,y+1.42,base+.018,.443,.517,.036)
    }
    B(steel,X,(top+y)/2,N+.066,2.83,h,.104)
    B(ink,X,(top+y+2.21)/2,base-.079,1.52,h-2.21,.125)
    B(gold,X+.911,y+1.07,base-.003,.118,.282,.056)
    tag('无障碍电梯',X,y+2.47,base+.018,1.84,.33,0)
  }
  lift(H,S)
  for(const y of levels.slice(1,-1))B(steel,X,y-.11,base-.107,2.83,.22,.203)
  B(stone,X,S-.203,base-.107,2.83,.303,.203)

  layer('musicExit')
  lift(S,3.17)
  // 折返梯的上行最后一跑在东侧，西边半幅封护。电梯口和楼梯共用向东开敞的门廊。
  B(ink,X-lane,S+.54,toe,1.44,1.08,.088)
  B(gold,X-lane,S+1.1,toe,1.44,.058,.112)
  slab(stone,U,756.12,base,toe,S,.092)
  for(const s of sides){
    const x=X+s*1.424
    for(const z of [toe,405.18,turn,F-.071]){
      B(ink,x,1.52,z,.121,2.95,.129)
      B(gold,x,1.159,z,.152,.128,.154)
    }
    B(glass,x,1.98,(F+toe)/2,.054,1.87,F-toe-.13)
    B(green,x,.582,(F+toe)/2,.115,1.042,F-toe-.13)
    B(gold,x,1.128,(F+toe)/2,.13,.072,F-toe-.13)
    for(let i=0;i<16;i++)B(ink,x+s*.068,.581,toe+.207+i*.34,.056,.884,.062)
    B(ink,x+s*.054,2.373,406,.059,.689,4.09)
    tag('B04  镜湖站  ·  音乐厅口',x+s*.095,2.373,406,4.034,.627,s*pi/2,green)
  }
  B(glass,L+.068,2.016,402,.059,1.787,2.47)
  B(green,X,.573,F-.077,2.82,1,.133)
  B(gold,X,1.108,F-.077,2.82,.07,.144)
  B(glass,X,1.989,F-.077,2.81,1.76,.055)
  // 两片檐口以深色梁收边，正对音乐厅西门的一跨向东挑出。
  const roof=(l,r,n,s)=>{
    slab(ink,l,r,n,s,3.048,.163)
    slab(gold,l+.013,r-.013,n+.013,s-.013,3.111,.063)
    slab(green,l+.057,r-.057,n+.057,s-.057,3.167,.056)
  }
  roof(753.047,756.119,398.147,403.357)
  roof(756.119,757.99,400.57,403.357)
  for(const x of [753.153,755.996])B(ink,x,3.044,406.113,.197,.198,5.562)
  for(let i=0;i<6;i++){
    const z=403.37+i*1.083
    B(ink,X,3.03,z,2.96,.145,.09)
    if(i<5)B(glass,X,3.073,z+.541,2.78,.05,1.01)
  }
  B(gold,X,3.126,F-.024,3.011,.056,.116)
  B(ink,X,2.712,F-.078,2.98,.504,.092)
  tag('B04   音乐厅口',X,2.712,F-.023,2.89,.448,0,blue)
  B(ink,757.866,2.69,402,.109,.592,2.705)
  tag('B04   镜湖站',757.935,2.69,402,2.645,.54,pi/2,blue)
  tag('↑ 音乐厅西门',757.803,2.69,402,2.645,.54,-pi/2,green)
  for(const z of [400.769,403.231]){
    B(ink,757.713,1.545,z,.117,2.96,.121)
    B(gold,757.713,.243,z,.175,.337,.175)
    B(white,756.81,2.958,z,1.837,.026,.098)
  }
  // 视线和导盲带均穿过门廊中心，铺装齐平接上西门。
  for(const z of [401.955,402,402.045])B(gold,756.296,.081,z,3.44,.012,.024)
  for(const x of [754.59,755.30])B(gold,x,.085,401.95,.138,.019,1.10)
  person(...xyz(756.942,S,402.472),pi/2,green)
}
