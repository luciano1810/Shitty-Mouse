'use strict'

// 城市音乐厅北岸迁建研究。地块外的步道、临水台阶和园景在 b-north 里。
module.exports=({T,layer,mesh,box,cyl,rod,person,sign})=>{
  const X=623,Z=437.5,C=773,M=402,F=3.2,U=6.4,stage=F+.54,pi=Math.PI
  const sides=[-1,1],stone='#ebdfc7',ash='#cec2ab',white='#fffae8',black='#252334'
  const pine='#123e44',blue='#265b61',deep='#112f38',glass='#9bdada',glow='#ffe0a8'
  const brass='#edb65f',bronze='#95582f',copper='#cf8641',walnut='#72412e',oak='#cb8e56'
  const honey='#e6b475',rose='#9e3543',velvet='#662636',rug='#862b39',gold='#ffd04d'
  const p=(x,y,z)=>[x-X,y,z-Z]
  const B=(c,x,y,z,w,h,d,a=0)=>box(c,...p(x,y,z),w,h,d,a)
  const R=(c,a,b,r=.04,n=6)=>rod(c,p(...a),p(...b),r,n)
  const D=(c,x,y,z,r,h,n=12)=>cyl(c,...p(x,y,z),r,h,n)
  const S=(text,x,y,z,w,h,a=0,bg=pine,fg=white)=>sign(text,...p(x,y,z),w,h,a,bg,fg)
  const G=(g,c,x,y,z,a=0)=>mesh(g,c,...p(x,y,z),a)
  const slab=(c,x0,x1,z0,z1,y,h)=>B(c,(x0+x1)/2,y-h/2,(z0+z1)/2,x1-x0,h,z1-z0)
  function quad(c,a,b,d,e){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d,...e],3))
    g.setIndex([0,1,2,0,2,3])
    mesh(g,c,-X,0,-Z)
  }
  function coreFloor(y,colour){
    // 西北电梯井和东北双跑梯始终留洞，南侧三层横廊联系两翼包厢。
    const shape=new T.Shape()
    const edge=y===U?[[758.6,392.62],[787.4,392.62],[787.4,411.38],[758.6,411.38]]:
      [[758.35,392.33],[787.65,392.33],[787.65,411.67],[758.35,411.67]]
    edge.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z))
    shape.closePath()
    function cut(x0,z0,x1,z1){
      const h=new T.Path()
      h.moveTo(x0,-z0);h.lineTo(x0,-z1);h.lineTo(x1,-z1);h.lineTo(x1,-z0)
      h.closePath();shape.holes.push(h)
    }
    cut(759.32,393,761.96,395.76)
    cut(783.55,393,786.84,397.12)
    if(y===U)cut(762.45,392.81,783.29,409.24)
    const g=new T.ExtrudeGeometry(shape,{depth:.23,bevelEnabled:false})
    mesh(g.rotateX(-pi/2),colour,-X,y-.23,-Z)
  }
  function cores(y,end=false){
    const h=end?2.74:F
    B(ash,760.64,y+h/2,393,2.85,h,.19)
    for(const x of [759.29,761.99])B(stone,x,y+h/2,394.4,.19,h,2.96)
    for(const k of sides){
      B(pine,760.64+k*.98,y+1.21,395.80,.71,2.42,.19)
      B('#759397',760.64+k*.31,y+1.08,395.83,.601,2.16,.085)
    }
    B(pine,760.64,y+2.31,395.84,1.37,.30,.10)
    S('客梯  '+(1+Math.round(y/F))+'F',760.64,y+2.30,395.90,1.28,.27)
    B(glow,761.57,y+1.15,395.91,.12,.28,.052)
    if(!end){
      // 两条梯段分别向北、向南，每层 18 个等高踏步，平台朝南开口。
      const step=F/18,run=2.88/9
      slab(stone,783.55,786.84,393,394.24,y+F/2,.18)
      for(let i=0;i<9;i++){
        const z=397.12-run*(i+.5)
        B(ash,786.03,y+(i+.5)*step,z,1.61,step,run)
        B(stone,784.36,y+(17.5-i)*step,z,1.61,step,run)
      }
      for(const k of sides){
        const x=785.195+k*.082
        R(bronze,[x,y+F/2+.93,394.2],[x,y+F/2-k*F/2+.93,397.05])
        for(const i of [0,4,8])D(bronze,x,y+F/2-k*(i+.4)*step+.42,394.31+run*i,.033,.96,6)
      }
    }
    for(const x of [783.5,786.89])B(stone,x,y+h/2,395.02,.13,h,4.22)
    B(ash,785.2,y+h/2,392.96,3.47,h,.17)
    if(end)B(bronze,786.02,y+.5,397.1,1.57,1,.08)
  }

  layer('musicBase')
  slab(stone,758.36,787.64,392.3,411.7,.082,.15)
  cores(0)
  // 入口内退，南北门厅和东西疏散通廊在首层交会。
  for(const k of sides){
    const z=M+k*8.5,a=k>0?0:pi
    B(pine,C,2.67,z,6.12,.49,.15)
    S(k>0?'湖景休息厅':'城市音乐厅',C,2.68,z+k*.091,3.35,.44,a)
    for(const j of sides){
      const x=C+j*3.04
      B(stone,x,1.5,M+k*9.01,.24,2.88,1.23)
      B(brass,x-j*.132,1.47,M+k*9.01,.049,2.8,1.18)
      B(glass,C+j*2.23,1.25,z,1.46,2.37,.04)
      for(const v of [1.49,2.91])B(pine,C+j*v,1.25,z,.075,2.4,.11)
      B(blue,C+j*8.41,.26,M+k*9.14,10.64,.34,.18)
      B(glass,C+j*8.41,1.66,M+k*9.14,10.64,2.42,.04)
      for(let i=0;i<9;i++){
        const u=C+j*(3.28+1.31*i)
        B(pine,u,1.63,M+k*9.14,.085,2.66,.15)
        if(i%3===2)B(stone,u,1.52,M+k*9.32,.47,2.91,.51)
      }
      const side=C+j*13.81
      B(glass,side,1.51,M+k*5.10,.04,2.81,8.09)
      for(let i=0;i<7;i++)B(pine,side,1.51,M+k*(1.05+i*1.35),.14,2.88,.08)
    }
    B(pine,C+k*13.81,2.66,M,.19,.55,2.09)
    B(ash,C+k*13.81,1.4,M-1.08,.34,2.7,.17)
    B(ash,C+k*13.81,1.4,M+1.08,.34,2.7,.17)
    for(const x of [764,782]){
      D(stone,x,1.53,M+k*5.42,.27,2.90,12)
      D(brass,x,.23,M+k*5.42,.3,.28)
    }
  }
  B(ash,C,.09,M,4.78,.018,16.73)
  for(const k of sides){
    B(bronze,C+k*2.36,.102,M,.05,.018,16.8)
    const x=C+6.35*k
    // 门厅两边是售票和存衣，后台走东侧服务带。
    B(walnut,x,.58,396.36,4.5,.99,.77)
    B(white,x,1.107,396.36,4.65,.08,.88)
    for(let i=-6;i<=6;i++)B(oak,x+i*.33,.59,395.97,.11,.86,.08)
    S(k<0?'票务':'寄存',x,.72,395.89,1.62,.51,pi)
    for(const j of sides){
      B(black,x+j*1.19,1.32,396.4,.50,.32,.08)
      B(blue,x+j*1.19,1.32,396.35,.43,.26,.032)
    }
    B(ash,x,1.53,397.83,6.7,2.90,.14)
    B(ash,x+3.26*k,1.53,399.29,.18,2.9,2.9)
    B(ash,x-3.26*k,1.53,399.29,.18,2.9,2.9)
    B(stone,x-.79*k,1.53,400.66,5.11,2.9,.18)
    B(blue,x,.52,398.55,3.25,.66,1.08)
    for(const j of sides){
      B(blue,x+2.39*j,.37,407,.91,.56,3.25)
      B(pine,x+2.77*j,.66,407,.18,.81,3.25)
      D(oak,x+.79*j,.49,407,.52,.08,16)
      D(walnut,x+.79*j,.30,407,.16,.4,8)
    }
    person(...p(x+1.76,.09,395.1),pi,pine)
  }

  layer('auditorium')
  coreFloor(F,stone);cores(F)
  // 北台朝南。五米乘四米地毯是剧情演区，乐器和指挥独立于坐席。
  slab(walnut,763.95,782.05,393.26,398.65,stage,.54)
  slab(honey,763.92,782.08,393.28,398.66,stage+.025,.025)
  for(let i=0;i<17;i++)B(oak,764.4+i*1.075,stage+.028,395.95,.021,.005,5.23)
  B(brass,C,stage-.114,398.66,18.05,.095,.04)
  B(velvet,C,stage+.035,396.5,5,.022,4)
  B(rug,C,stage+.05,396.5,4.79,.018,3.8)
  B(walnut,C,stage+.31,395.8,2.4,.51,1.4)
  B(oak,C,stage+.59,395.8,2.44,.06,1.43)
  for(const k of sides){
    for(let i=0;i<3;i++)B(oak,C+k*7.19,F+.09*(3-i),398.83+i*.35,1.61,.18*(3-i),.35)
    B(walnut,C+k*8.77,F+1.74,395.79,.24,3.48,4.85)
    for(let i=0;i<6;i++)B(i%2?rose:velvet,C+k*(8.16+i*.139),stage+1.55,398.25,.15,3.1,.34+.14*Math.sin(i))
    S('舞台',C+k*8.49,stage+2.58,398.56,.75,.31,0,velvet,white)
  }
  // 扇形吸声背板、渐变音管与两翼木质反射面。
  B(walnut,C,stage+1.95,393.47,17.76,3.90,.26)
  for(let i=-27;i<=27;i++){
    const x=C+i*.315,h=3.22+.46*Math.cos(i*.31)
    B(i%2?copper:oak,x,stage+h/2,393.70,.23,h,.29,i*.013)
    if(Math.abs(i)<=15){
      const height=1.88+1.45*Math.abs(Math.sin((i+15)*pi/10))+.48*Math.cos(i*pi/16)
      D(brass,x,stage+.3+height/2,393.97,.118,height,10)
      D(bronze,x,stage+.31+height,393.97,.126,.055,10)
      B(walnut,x,stage+.66,394.09,.142,.13,.03)
    }
  }
  // 大号的喇叭口、回弯、三只活塞及吹嘴。
  const tuba=stage+.625
  const bell=[.085,.12,.10,.54,.16,.78,.24,.95,.43,1.12,.64,1.20,.65,1.245,.55,1.195,.38,1.15,.20,.95,.12,.81]
  const profile=[]
  for(let i=0;i<bell.length;i+=2)profile.push(new T.Vector2(bell[i],bell[i+1]))
  G(new T.LatheGeometry(profile,32),gold,772.68,tuba,395.8)
  D(bronze,772.68,tuba+.80,395.8,.124,.02,18)
  G(new T.TorusGeometry(.646,.031,6,32).rotateX(pi/2),brass,772.68,tuba+1.24,395.8)
  for(let i=0;i<3;i++){
    const x=773.16+i*.195
    D(gold,x,tuba+.46,396.03,.063,.60,10)
    D(brass,x,tuba+.81,396.03,.034,.16,8)
    D(gold,x,tuba+.9,396.03,.077,.043,10)
    const loop=new T.TorusGeometry(.42-i*.095,.04,6,20,pi).rotateZ(pi)
    G(loop,gold,773.12,tuba+.452,396.045-i*.113)
  }
  R(gold,[773.53,tuba+.63,396.03],[773.84,tuba+.78,396.03],.051)
  R(brass,[773.84,tuba+.78,396.03],[773.94,tuba+.78,396.03],.08)
  person(...p(771.42,stage+.06,396.7),pi/2,black)
  R(black,[771.56,stage+1.32,396.70],[771.92,stage+1.22,396.31],.085)
  R(white,[771.92,stage+1.22,396.31],[772.14,stage+1.84,396.1],.024)
  R(black,[771.46,stage+1.30,396.74],[771.95,stage+1.44,397.06],.081)
  // 两组大提琴。将琴身的上下琴腹、束腰和琴颈独立成形，琴弓斜过琴弦。
  function cello(x,z,a){
    const c=Math.cos(a),s=Math.sin(a),q=(u,h,v)=>[x+u*c+v*s,stage+h,z-u*s+v*c]
    const shape=new T.Shape()
    shape.moveTo(0,.14)
    shape.bezierCurveTo(-.42,.14,-.43,.45,-.26,.55)
    shape.bezierCurveTo(-.07,.74,-.52,1.03,0,1.09)
    shape.bezierCurveTo(.52,1.03,.07,.74,.26,.55)
    shape.bezierCurveTo(.43,.45,.42,.14,0,.14)
    shape.closePath()
    G(new T.ExtrudeGeometry(shape,{depth:.15,curveSegments:6,bevelEnabled:false}),bronze,x,stage,z,a)
    R(black,q(0,.026,.07),q(0,.26,.07),.019)
    B(walnut,...q(0,1.18,.10),.11,.84,.1,a)
    D(oak,...q(0,1.62,.08),.092,.13,8)
    for(const k of sides){
      R(white,q(.031*k,.29,.17),q(.031*k,1.55,.17),.01)
      R(black,q(.124*k,.43,.16),q(.163*k,.61,.16),.015)
    }
    R(white,q(-.49,.45,.197),q(.58,.9,.197),.021)
    D(black,...q(0,.48,-.47),.26,.10,10)
    D(black,...q(0,.24,-.47),.042,.48,6)
    R(black,q(.52,.04,.32),q(.52,.96,.32),.027)
    B(black,...q(.52,1,.34),.50,.34,.04,a)
    B(white,...q(.52,1,.31),.455,.298,.012,a)
  }
  for(const k of sides){
    for(const [u,v] of [[3.08,397.12],[4.61,396.53],[5.86,395.35]])cello(C+k*u,v,-k*.54)
  }

  // 池座以北为正向。每排左右各 11 席，排距 1.01m，前排五位剧情观众入席。
  function seat(x,y,z,a,guest){
    const c=Math.cos(a),s=Math.sin(a),q=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c]
    const part=(colour,u,h,v,w,t,d)=>B(colour,...q(u,h,v),w,t,d,a)
    part(black,0,.224,.03,.35,.43,.27)
    part(rose,0,.457,-.038,.509,.134,.46)
    part(velvet,0,.66,.219,.556,.75,.13)
    part(rose,0,.81,.153,.478,.377,.066)
    part(copper,0,.996,.289,.31,.023,.014)
    for(const k of sides)part(walnut,k*.273,.601,-.021,.059,.079,.478)
    if(guest){
      part(guest,0,.776,-.044,.382,.5,.27)
      for(const k of sides){
        R(black,q(k*.1,.55,-.1),q(k*.11,.48,-.353),.072)
        R(black,q(k*.11,.48,-.353),q(k*.11,.065,-.382),.061)
        R(guest,q(k*.19,.91,-.03),q(k*.203,.667,-.212),.067)
      }
      D('#c88862',...q(0,1.16,-.089),.146,.284,9)
      D(guest===blue?ash:walnut,...q(0,1.282,-.073),.154,.112,9)
    }
  }
  const guests=[blue,'#d47946',pine,'#b85438',blue]
  for(let i=0;i<8;i++){
    const y=F+.11*i,z=400.57+1.01*i
    slab(walnut,765.14,780.86,z-.505,z+.505,y+.014,i*.11+.014)
    slab(rug,772.1,773.9,z-.504,z+.504,y+.028,.015)
    for(const k of sides){
      B(glow,C+k*.868,y+.039,z-.46,.043,.018,.09)
      B(brass,C+k*7.806,y+.019,z,.058,.017,.971)
      for(let j=0;j<11;j++){
        const index=j*2+(k>0?1:0)
        seat(C+k*(1.19+j*.625),y+.018,z,0,i===0&&index<5?guests[index]:null)
      }
    }
  }
  // 池座背后降回 +3.20m 横廊。两侧平地通至舞台、客梯和楼梯。
  for(let i=0;i<5;i++){
    const y=F+.154*(5-i)
    slab(rug,772.1,773.9,408.145+i*.29,408.435+i*.29,y+.023,y-F+.023)
    B(brass,C,y+.03,408.398+i*.29,1.78,.018,.034)
  }
  for(const k of sides){
    const x=C+k*4.475
    B(walnut,x,F+.49,408.15,6.86,.98,.14)
    B(copper,x,F+.996,408.15,6.86,.046,.169)
    const wall=C+k*10.12
    for(const [z,d] of [[395.75,5.34],[404.35,6.39]]){
      B(walnut,wall,F+.60,z,.22,1.2,d)
      for(let i=0;i<6;i++){
        const v=z+d*((i+.5)/6-.5)
        B(i%2?oak:honey,wall-k*.143,F+.613,v,.197,1.207,d/6-.045,k*.12)
      }
      B(brass,wall,F+1.217,z,.34,.048,d)
    }
    for(const z of [399.57,408.46]){
      B(pine,wall,F+.013,z,.73,.025,1.43)
      B(glow,wall,F+.035,z,.109,.019,.82)
    }
    // 湖面一侧的低窗台与候场坐凳随二层保留。
    B(blue,C+6.62*k,F+.314,410.37,4.06,.47,.65)
    B(oak,C+6.62*k,F+.575,410.37,4.11,.064,.68)
    B(pine,C,F+.22,M+9.04*k,27.72,.44,.149)
  }
  for(const k of sides){
    B(pine,C+13.83*k,F+.22,M,.154,.44,18.18)
    for(let j=0;j<6;j++)B(oak,C+12.39*k,F+.016,398.35+j*1.95,2.50,.027,.057)
  }

  layer('boxes')
  coreFloor(U,oak);cores(U,true)
  // 两翼沿外廊各接三间开放式包厢，每间四席，朝向舞台。
  for(const k of sides){
    const x=C+k*9.33
    for(let j=0;j<3;j++){
      const z=400.61+j*2.95
      slab(walnut,x-1.37,x+1.37,z-1.455,z+1.455,U,.28)
      B(rug,x,U+.014,z,2.62,.025,2.77)
      B(walnut,x-k*1.31,U+.378,z,.16,.83,2.93)
      B(brass,x-k*1.31,U+.83,z,.179,.079,2.95)
      for(let i=0;i<4;i++)seat(x-k*.39,U+.03,z+(i-1.5)*.657,k*1.13)
      for(const side of sides)B(walnut,x,U+.425,z+side*1.398,2.72,.85,.087)
    }
    B(pine,C+10.35*k,U+.49,395.9,.098,1.01,6.4)
    B(walnut,C+9.88*k,F+1.62,395.85,.205,3.24,5.98)
    B(walnut,C+10.12*k,F+2.14,404.35,.18,1.86,6.40)
    for(const j of [0,1,2]){
      const x=C+k*(2.09+3.28*j)
      B(blue,x,U+.51,409.29,3.25,1.02,.13)
      B(brass,x,U+1.03,409.29,3.25,.06,.17)
    }
    for(const h of [F,U])for(const z of [398.58,407.69]){
      D(bronze,C+11.65*k,h+1.6,z,.152,3.2,10)
    }
  }
  B(blue,C,U+.51,409.29,.91,1.02,.13)
  layer('musicShell')
  // 声学反射板浮在舞台上方，与外部折帆一同拆除。
  for(const v of [395.15,397.17,399.19]){
    const y=8.24+(v-395.15)*.22
    for(let i=-2;i<=2;i++){
      const x=C+i*3.13,h=y-.19*i*i
      G(new T.BoxGeometry(3.04,.134,1.56).rotateZ(-i*.127).rotateX(-.14),honey,x,h,v)
      for(const j of sides)D(bronze,x+j*.77,h+.855,v,.023,1.57,6)
    }
  }

  // 三片铜帆共用两道斜脊，脊下留深青色高侧窗。屋檐与竖片逐点取同一断面。
  const lerp=(a,b,u)=>a+(b-a)*u
  function roof(m,u,t){
    const wave=Math.sin(pi*t)
    const edges=[758.09,767.69-2.71*t+.51*wave,780.43-2.74*t+.36*wave,787.91]
    const low=[9.69-.74*t,10.22+.31*Math.cos(2*pi*t),10.27-.43*t][m]
    const high=[10.91+1.38*t,13.07+1.29*t,10.32+.76*t][m]
    const x=lerp(edges[m],edges[m+1],u),z=392.09+t*19.82
    const y=lerp(low,high,u**1.72)+.87*wave*(1-.60*u)-.35*Math.sin(pi*u)
    return [x,y,z]
  }
  const drop=([x,y,z],d)=>[x,y-d,z]
  const tones=[['#c17b40','#c98647','#d48e4e'],['#d69850','#df9f57','#e5a65d'],['#b9703a','#c37b43','#c98749']]
  for(let m=0;m<3;m++){
    const n=[10,15,11][m],steps=16
    for(let i=0;i<n;i++)for(let j=0;j<steps;j++){
      const point=(di,dj)=>roof(m,(i+di)/n,(j+dj)/steps)
      const a=point(0,0),b=point(0,1),d=point(1,1),e=point(1,0)
      const finish=tones[m][(i+Math.floor((i+j*.6)/5))%3]
      quad(finish,a,b,d,e)
      quad(walnut,drop(e,.21),drop(d,.21),drop(b,.21),drop(a,.21))
      // 细立缝分出各片屋面板，檐口加深，脊顶落铜包边。
      R(i===0?brass:'#f1bc76',a,b,i===0?.052:.022,5)
      if(!j||j===steps-1){
        const [r,s]=j?[b,d]:[a,e]
        quad(bronze,r,s,drop(s,.29),drop(r,.29))
        R(brass,r,s,.051);R(glow,drop(r,.268),drop(s,.268),.029)
      }
      if(i===n-1){
        const c=m===2?drop(e,.29):roof(m+1,0,j/steps)
        const f=m===2?drop(d,.29):roof(m+1,0,(j+1)/steps)
        quad(m===2?bronze:deep,e,d,f,c)
        R(brass,e,d,.069);R(bronze,drop(e,.211),drop(d,.211),.054)
        if(m!==2)R(copper,e,c,.036)
      }
      if(m===0&&!i)quad(bronze,a,b,drop(b,.29),drop(a,.29))
    }
  }

  // 临湖和临街两面。一层入口上方玻璃后退，外侧木翼摊开成渐变的扇形。
  for(const k of sides){
    const z=M+k*9.04,t=(z-392.09)/19.82
    for(let m=0;m<3;m++){
      const n=[11,17,11][m],left=roof(m,0,t)[0],right=roof(m,1,t)[0]
      const start=m?0:(759.1-left)/(right-left),end=m===2?(786.9-left)/(right-left):1
      for(let i=0;i<n;i++){
        const a=drop(roof(m,lerp(start,end,i/n),t),.19)
        const b=drop(roof(m,lerp(start,end,(i+1)/n),t),.19)
        const x=(a[0]+b[0])/2,top=(a[1]+b[1])/2
        const mid=Math.abs(x-C)<4.53
        const y=F+.43
        // 临湖前厅与上层横廊透过实木遮阳翼看湖，舞台北墙用背衬玻璃。
        const finish=k>0&&Math.abs(x-C)<9.52?glass:mid?deep:i%3===1?pine:blue
        quad(finish,[a[0],y,z],[b[0],y,z],b,a)
        R(deep,[a[0],y,z+k*.053],[a[0],a[1],z+k*.053],.042)
        const foot=mid?6.81:3.29+.32*Math.cos(i*.65)
        const run=.255+.19*(1+Math.sin((x-C)*.51))
        B(i%4===0?bronze:copper,x,(foot+top)/2,z+k*(.101+run/2),.149,top-foot,run,(x-C)*.032)
        B(brass,x+.034,(foot+top)/2,z+k*(.091+run),.056,top-foot,.063)
      }
    }
    const face=9.74*k+M
    B(deep,C,5.60,face,9.84,1.91,.18)
    for(const h of [4.67,6.54])B(brass,C,h,face+k*.102,9.92,.075,.064)
    S('城 市 音 乐 厅',C,5.61,face+k*.103,9.61,1.73,k<0?pi:0,deep,'#fff1cc')
    B(pine,C,3.12,face,29.46,.31,.28)
    B(brass,C,3.265,face+k*.156,29.52,.079,.048)
    B(glow,C,2.972,face+k*.149,29.46,.036,.033)
    for(const j of sides){
      const x=C+j*13.86
      B(stone,x,1.54,M+k*8.78,.74,2.90,.89)
      B(blue,x,4.79,M+k*8.85,.42,3.25,.41)
      B(bronze,C+j*4.83,4,face,.14,1.61,.154)
      R(copper,[C+j*4.83,4.53,face],[C+j*5.52,3.23,face],.058)
    }
    // 两个长边入口与两级檐下暗槽。侧面的石材板和木翼沿进深交替。
    const x=C+k*13.86
    for(let j=0;j<24;j++){
      const z0=M-9.04+j*18.08/24,z1=z0+18.08/24,m=k<0?0:2
      const cap=v=>{
        const t=(v-392.09)/19.82,u=(x-roof(m,0,t)[0])/(roof(m,1,t)[0]-roof(m,0,t)[0])
        return drop(roof(m,u,t),.164)
      }
      const a=cap(z0),b=cap(z1),cut=j<6||j>20
      const y=F+.37,h=(a[1]+b[1])/2-y,z=(z0+z1)/2
      quad(cut?ash:j%4===0?blue:pine,[x,y,z0],[x,y,z1],b,a)
      if(cut){
        B(stone,x+k*.12,y+h*.50,z,.21,h-.06,z1-z0-.023)
      }else{
        B(oak,x+k*.37,y+h*.50,z,.62,h,.15,.24*k)
        B(brass,x+k*.68,y+h*.50,z-.078,.054,h,.088)
      }
      if(j%3===0&&Math.abs(z-M)>1.25)B(stone,x+k*.07,1.5,z,.39,2.89,.28)
    }
    B(pine,C+k*14.65,3.11,M,.24,.32,19.52)
    B(brass,C+k*14.794,3.26,M,.069,.071,19.54)
    B(glow,C+k*14.791,2.975,M,.061,.032,19.46)
  }
}
