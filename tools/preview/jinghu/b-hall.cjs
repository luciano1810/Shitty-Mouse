'use strict'

// 都使用地契的 X、Z。只有比赛场及其外檐随场线旋转，地面两道街墙按道路退界。
const angle=7.1*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle),pi=Math.PI
function rim(){
  const ring=[]
  for(let q=0;q<4;q++)for(let i=0;i<=18;i++){
    const a=q*pi/2+i*pi/36
    const x=(q===0||q===3?17:-17)+13*Math.cos(a),z=(q<2?7:-7)+13*Math.sin(a)
    ring.push([609.5+x*co+z*si,442.5+z*co-x*si])
  }
  return ring
}
function clip(p,dist){
  const out=[]
  p.forEach((a,i)=>{
    const b=p[(i+1)%p.length],u=dist(...a),v=dist(...b)
    if(u>=0)out.push(a)
    if(u*v<0)out.push(a.map((t,k)=>t+(b[k]-t)*u/(u-v)))
  })
  return out
}
function arrival({T,city,layer,mesh,box,rod,cyl,person,sign}){
  const pine='#143946',jade='#205a5c',water='#338687',glass='#9bdada',warm='#e8dcc3'
  const cream='#f8eed6',gold='#c88c46',amber='#f49a3e',slate='#456165',stone='#b8b7ac',white='#fffaf2'
  const p=(x,y,z)=>[x-623,y,z-437.5]
  const B=(c,x,y,z,...arg)=>box(c,...p(x,y,z),...arg)
  const R=(c,a,b,r=.04)=>rod(c,p(...a),p(...b),r)
  const S=(txt,x,y,z,w,h,a=0,bg=pine)=>sign(txt,...p(x,y,z),w,h,a,bg,white)
  const M=(c,x,u,z,v,y,h)=>B(c,(x+u)/2,y-h/2,(z+v)/2,u-x,h,v-z)
  const floor=(poly,y,h,c)=>{
    const shape=new T.Shape(poly.map(([x,z])=>new T.Vector2(x-623,437.5-z)))
    if(poly===arc){
      for(const x of [603.8,607.1]){
        const path=new T.Path(),cx=x-623
        path.moveTo(cx-1.29,-6.5);path.lineTo(cx+1.29,-6.5)
        path.lineTo(cx+1.29,-12.1);path.lineTo(cx-1.29,-12.1);path.closePath()
        shape.holes.push(path)
      }
    }
    mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-pi/2),c,0,y-h,0)
  }
  const arc=rim()
  // 南界随桂园街，东界按环湖西路西侧几段切线裁去。两条街都保留双侧人行道。
  const lower=[(x,z)=>453.06+.12077*(x-579.0711)-z,(x,z)=>632.25-x,
     (x,z)=>630.05+.204*(z-430)-x,(x,z)=>626.86+.39*(z-421)-x].reduce(clip,arc)
  const edge=(poly,y,h,up)=>{
    for(let i=0;i<poly.length;i++){
      const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length],len=Math.hypot(u-x,v-z)
      const m=Math.ceil(len/1.62),t=-Math.atan2(v-z,u-x)
      for(let j=0;j<m;j++){
        const f=(j+.5)/m,a=x+(u-x)*f,b=z+(v-z)*f,d=len/m
        const panel=(c,H,V,W,T,D)=>B(c,a-Math.sin(t)*V,H,b-Math.cos(t)*V,W,T,D,t)
        const door=up?a>637&&b>433.5&&b<443.1:
          (b>454&&Math.abs(a-605.6)<4.7)||(a>629&&b>435&&b<439.9)||(a<581&&b>444&&b<449)
        if(!door){
          panel((j+i)%4===0?jade:slate,y+h*.5,.11,d+.015,h,.16)
          panel(pine,y+.28,0,d+.024,.56,.28)
          panel(water,y+h-.94,.02,d,.56,.18)
          for(const k of [1.08,h-1.3])panel(gold,y+k,-.014,d+.04,.056,.12)
          B((i*2+j)%3===0?cream:warm,x+(u-x)*j/m,y+h*.5,z+(v-z)*j/m,.128,h,.41,t+.16)
        }
        panel(pine,y+h-.265,0,d+.055,.53,.34)
        panel(cream,y+h-.04,-.12,d+.046,.115,.41)
        panel(gold,y+h-.48,-.18,d+.026,.093,.11)
      }
    }
  }
  layer('base')
  floor(lower,.13,.13,warm)
  edge(lower,.13,5.77,false)
  for(const [x,z] of [[604,453],[607,453.4],[610,453.8],[615,454],[619,450.6],[590,449],[593,449],[623,438],[622,431]]){
    person(...p(x,.13,z),x*.6,x%2?water:amber)
  }
  // 南广场到雨棚下的街口，建筑檐边与桂园街平行。
  // 南广场在街对面。仅在原车道上加斑马线，保留两侧原有路缘。
  const crossX=605.04,crossZ=457.9796+.12077*(crossX-579.0711)
  for(let j=-4;j<=4;j++){
    const x=crossX-.12*j*.467,z=crossZ+.9928*j*.467
    B(white,x,.121,z,5.38,.02,.24,-.1202)
  }
  for(const k of [-1,1]){
    B(cream,crossX-k*.48,.071,crossZ+k*4.04,5.44,.031,1.99,-.1202)
    for(const j of [-1,1]){
      const x=crossX-k*.33+2.91*j,z=crossZ+k*2.73+.35*j
      cyl(pine,...p(x,.41,z),.081,.72,8)
      cyl(gold,...p(x,.7,z),.088,.112,8)
    }
  }
  person(...p(605.84,.14,459.55),3.02,amber)
  person(...p(603.87,.14,462.78),-.12,water)
  const tz=456.27
  B(pine,605.55,4.58,tz,10.66,1.16,.46,-.1202)
  S('镜 湖 足 球 场     /     南 门',605.51,4.6,tz+.25,10.36,1,-.1202)
  for(const x of [601.4,609.8]){
    B(cream,x,2.18,tz+.12077*(x-605.6),.37,4.1,.42)
    B(gold,x,1.1,tz+.12077*(x-605.6),.41,.23,.47)
  }
  // 首层楼梯和服务台在入口以里，场地上方为不落柱的比赛层。
  for(const s of [-1,1]){
    B(jade,605+s*8,.73,451,4.6,1.2,1.1)
    B(cream,605+s*8,1.38,451,4.82,.1,1.23)
    B(pine,605+s*8,2.59,450.25,4.84,.77,.17)
    S(s>0?'寄 存':'票 务',605+s*8,2.59,450.35,4.71,.71)
    for(let j=-1;j<=1;j++)B(slate,605+s*8+j*1.42,1.65,451,.53,.47,.112)
  }
  const stairs=(x,z,y,h,n,run,w,dz)=>{
    for(let j=0;j<n;j++){
      const yy=y+(j+1)*h/n,zz=z+dz*(j+.5)*run/n
      B(warm,x,yy-.122,zz,w,.244,run/n+.014)
      if(j%5===0)B(gold,x,yy+.008,zz,w,.016,.081)
    }
    for(const s of [-1,1]){
      const a=x+s*(w*.5-.052)
      for(let i=0;i<=4;i++){
        const b=z+dz*run*i/4,V=y+h*i/4
        B(pine,a,V+.45,b,.061,.98,.065)
      }
      R(gold,[a,y+1,z],[a,y+h+1,z+dz*run],.059)
      R(slate,[a,y-.17,z],[a,y+h-.17,z+dz*run],.095)
    }
  }
  // 竖向交通，地铁出站口有三跑及一部贯通电梯。
  const H=city.stationIndex.levels.get('mirror').hallHeight
  layer('shaft')
  M(warm,644.5,649.5,437.5,445,H,.23)
  for(let i=0;i<3;i++){
    const d=i===1?1:-1,h=(.13-H)/3,y=H+h*i
    stairs(i===1?645.47:647.35,d===1?438.95:443.47,y,h,21,4.52,1.78,d)
    M(warm,644.52,648.29,d===1?443.47:437.5,d===1?445:438.95,y+h,.2)
  }
  const elevator=(x,z,y,t,landings)=>{
    B(jade,x,(t+y)/2,z,1.99,t-y,1.93)
    for(const f of landings){
      for(const s of [-1,1])B(stone,x+s*.367,f+1.09,z+.986,.712,2.18,.06)
      B(gold,x,f+2.34,z+.99,1.47,.17,.07)
    }
  }
  elevator(649.31,440,H,0,[H])
  layer('hall')
  for(const [x,u,z,v] of [[642,644.5,430,450.5],[644.5,650.5,430,437.5],[649.5,650.5,437.5,445],[644.5,650.5,445,450.5],[644.5,648.28,437.5,438.95],[648.28,649.5,441,445]]){
    M(warm,x,u,z,v,.13,.13)
  }
  elevator(649.31,440,0,6.15,[.13])
  for(const z of [430,450.5]){
    B(water,646.25,3.1,z,8.5,6,.14)
    for(let i=0;i<6;i++)B(cream,642.11+i*1.654,3.1,z,.179,6.12,.29)
  }
  for(const x of [642.08,650.42]){
    for(const [a,b] of [[430,435],[438,447],[450,450.5]]){
      B(glass,x,3.08,(a+b)/2,.094,6,b-a)
      for(let i=a;i<b-.1;i+=1.25)B(cream,x,3.13,i,.34,6.11,.11)
      B(pine,x,.42,(a+b)/2,.243,.55,b-a)
    }
    for(const z of [436.5,448.5]){
      B(pine,x,3.87,z,.32,.82,3.3)
      S(z===436.5?'球 场 东 厅':'B04   镜 湖 站',x+(x>645?.18:-.18),3.87,z,3.19,.75,x>645?pi/2:-pi/2,z===436.5?pine:'#1f699a')
    }
    B(gold,x,5.82,440.25,.34,.095,20.52)
    B(pine,x,6.01,440.25,.32,.285,20.5)
  }
  stairs(645.9,434.86,.13,3.135,18,3.67,1.93,-1)
  M(stone,644.91,649,430.11,431.19,3.265,.2)
  stairs(647.96,431.19,3.265,3.135,18,3.67,1.93,1)
  for(const [x,z] of [[644,434.9],[647,436.7],[648,447.3],[643,442.3],[644.2,448.2]])person(...p(x,.13,z),x*.7,z>445?amber:water)
  for(const x of [644.5,648.29])R(gold,[x,1.17,439],[x,1.17,445])
  R(gold,[644.5,1.17,445],[648.29,1.17,445])
  S('↑  镜湖站   B04',646.27,2.7,444.86,3.63,.63,pi,'#256ca5')

  layer('link')
  floor(arc,6.4,.5,cream)
  // 东翼通廊和停车区共用一整层，洞口由 b-wing 统一放样。
  elevator(649.31,440,6.4,9.33,[6.4])
  for(const x of [645,649])R(gold,[x,7.35,430.15],[x,7.35,434.89])
  for(const [x,u,z,v] of [[644.1,650.5,443,446],[644.1,647.1,439.5,443],[637.15,647.1,436.5,439.5],[630.9,637.15,435.58,437.92],[631.2,634.0,437.92,439.97]]){
    M(amber,x,u,z,v,6.425,.023)
  }
  for(const [x,z,s] of [[648.83,444.5,0],[645.6,444.5,1],[645.6,441.43,1],[645.6,438,0],[642.44,438,0],[639.16,438,0],[635.91,436.74,0],[632.58,436.74,0]]){
    for(const d of [-1,1])R(white,[x+(s?.38*d:.32),6.48,z+(s?.32:.38*d)],[x-(s?0:.35),6.48,z-(s?.35:0)],.06)
  }
  for(const [x,z] of [[646.6,442],[644.87,439.2],[639.18,437.31],[638.22,438.8],[634.22,436.73],[631.78,439.24]]){
    person(...p(x,6.43,z),-pi/2,x<639?jade:'#df613a')
  }
  // 南门双梯上达环廊，在上方平台留出开口。
  for(const x of [603.8,607.1]){
    stairs(x,452.6,.13,6.27,35,8.6,2.52,-1)
    for(const s of [-1,1])R(gold,[x+1.27*s,7.38,444],[x+1.27*s,7.38,449.6])
  }
  for(const r of [-1,1]){
    const x=609.5+co*r*26.51,z=442.5-si*r*26.51
    B(jade,x,8.64,z,2,4.48,1.91,angle)
    for(const k of [-1,1])B(stone,x+si*k*.37-co*r,7.46,z+co*k*.37+si*r,.062,2.12,.706,angle)
    B(gold,x-co*r,8.72,z+si*r,.079,.16,1.47,angle)
  }
  // 更衣、看台下的服务用房围绕同一条环廊。
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      if(s===1&&i<=0&&i>=-1)continue
      const a=6.35*i,b=s*10,x=609.5+a*co+b*si,z=442.5+b*co-a*si
      B(pine,x,6.6,z,6.2,.4,4.93,angle)
      B(jade,x,7.84,z,6.18,2.3,4.89,angle)
      B(warm,x,9.07,z,6.27,.27,5.06,angle)
      B(gold,x-si*s*2.52,8.72,z-co*s*2.52,6.16,.11,.065,angle)
      for(const d of [-1,1])B(slate,x+d*co*1.8-si*s*2.51,7.68,z-d*si*1.8-co*s*2.51,1.32,2.34,.135,angle)
    }
  }
  layer('upper')
  edge(arc,6.4,4.48,true)
}
arrival.rim=rim
module.exports=arrival
