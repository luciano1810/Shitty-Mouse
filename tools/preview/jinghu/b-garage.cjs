'use strict'

// B 案：沿用公共停车楼原地契、层高和两个交通核。图中车辆表示既有图纸里的车辆位置。
module.exports=({T,city,layer,mesh,box,cyl,rod,person,sign})=>{
  const garage=city.getBuilding('bld-civic-park-129')
  const {x0:W,y0:N,core}=garage,E=garage.x1+1,S=garage.y1+1
  const X=623,Z=437.5,pi=Math.PI,C=(W+E)/2,M=(N+S)/2
  const stair=core.stairs,lift=core.elevator,gate=garage.entrance.y+.5,top=garage.height
  const floor=garage.floors.map(f=>f.y),bridge=floor[2],sides=[-1,1]
  const pine='#143946',teal='#205a5c',stone='#d9dace'
  const cream='#f8eed6',white='#fff9e9',steel='#638388',brass='#c88c46',amber='#f49a3e'
  const tyre='#202d33',window='#274856',red='#d34d38',blue='#4892af',sage='#88a689'
  const p=(x,y,z)=>[x-X,y,z-Z]
  const B=(c,x,y,z,w,h,d,a=0)=>box(c,...p(x,y,z),w,h,d,a)
  const R=(c,a,b,r,n=6)=>rod(c,p(...a),p(...b),r,n)
  const D=(c,x,y,z,r,h,n=12)=>cyl(c,...p(x,y,z),r,h,n)
  const label=(s,x,y,z,w,h,a,bg=pine,fg=white)=>sign(s,...p(x,y,z),w,h,a,bg,fg)
  const mat=(c,x0,x1,z0,z1,y,h=.018)=>B(c,(x0+x1)/2,y+h/2,(z0+z1)/2,x1-x0,h,z1-z0)
  const turn=(c,x,y,z,angle,size=.58)=>{
    const dx=Math.sin(angle)*size,dz=Math.cos(angle)*size
    for(const s of sides)R(c,[x-.48*dx+s*.42*dz,y,z-.48*dz-s*.42*dx],[x+.48*dx,y,z+.48*dz],.05)
  }

  function slab(y,open=true){
    const shape=new T.Shape()
    shape.moveTo(W,-N);shape.lineTo(E,-N);shape.lineTo(E,-S);shape.lineTo(W,-S);shape.closePath()
    const cut=(x,z,w,d)=>{
      const q=new T.Path()
      q.moveTo(x,-z);q.lineTo(x,-z-d);q.lineTo(x+w,-z-d);q.lineTo(x+w,-z);q.closePath()
      shape.holes.push(q)
    }
    if(open){
      for(const {x,y:z,w,h} of [stair,lift])cut(x-w/2,z-h/2,w,h)
      if(y<=bridge)cut(644.16,455.64,2.6,4.9)
    }
    const g=new T.ExtrudeGeometry(shape,{depth:.209,bevelEnabled:false})
    mesh(g.rotateX(-pi/2),open?'#abb5af':stone,-X,y-.209,-Z)
  }
  function car(x,y,z,c,reverse){
    // 两侧车轮支承、倒角车顶、前后灯组和色带在切掉设备层后仍能辨认。
    const a=reverse?pi:0,j=reverse?-1:1
    const part=(ink,u,h,v,w,t,d)=>B(ink,x+u*j,y+h,z+v*j,w,t,d)
    part(tyre,0,.32,0,1.58,.23,3.51)
    part(c,0,.59,0,1.78,.54,3.85)
    part(c,0,.86,1.35,1.68,.12,1.04)
    part(c,0,.855,-1.53,1.66,.11,.65)
    const profile=new T.Shape()
    profile.moveTo(-1.30,.82);profile.lineTo(-.72,1.42);profile.lineTo(.77,1.42)
    profile.lineTo(1.39,.82);profile.closePath()
    const canopy=new T.ExtrudeGeometry(profile,{depth:1.58,bevelEnabled:false})
    mesh(canopy.translate(0,0,-.79).rotateY(-pi/2),window,...p(x,y,z),a)
    part(c,0,1.43,.025,1.59,.092,1.52)
    part(tyre,0,.582,1.932,.91,.17,.048)
    part(amber,0,.48,-1.933,.46,.13,.031)
    for(const k of sides){
      part(white,k*.644,.71,1.938,.37,.133,.028)
      part('#b92728',k*.59,.71,-1.938,.49,.123,.03)
      part(c,k*.79,1.126,-.034,.036,.599,.085)
      part(c,k*.94,.982,.774,.158,.105,.183)
      for(const q of sides){
        const wheel=(r,h,off,tint)=>mesh(new T.CylinderGeometry(r,r,h,12).rotateZ(pi/2),
          tint,...p(x+k*off,y+.307,z+q*1.20))
        wheel(.305,.19,.818,tyre);wheel(.157,.025,.918,stone)
      }
    }
  }
  function parking(level,y){
    // 车位中心按 FloorPlans 的南北两排放样，不据车辆示意推算库容。
    const cars=level?[[648,459],[652,459],[644,471],[648,471],[652,471],[656,471]]:
      [[650,458],[643,472],[647,472],[651,472],[655,472]]
    const colours=[blue,red,white,sage,brass,teal]
    cars.forEach(([x,z],i)=>{
      const s=z<M?1:-1
      for(const k of sides)B(white,x+k*1.11,y+.012,z,.073,.021,4.31)
      B(white,x,y+.012,z-2.12*s,2.27,.021,.073)
      B(pine,x,y+.09,z-1.62*s,1.29,.18,.13)
      car(x,y+.012,z,colours[(i+level*2)%colours.length],s<0)
    })
    for(const x of [643.1,647.7,652.3,655.9])turn(white,x,y+.042,465.87,pi/2,.77)
    for(let i=0;i<6;i++)B(cream,644.18+i*.51,y+.016,461.6,.29,.025,.084)
    if(!level){
      // 西侧车道在原坐标进场，车梯前留一车长的候车位。
      for(const k of sides)B(amber,645.46+k*1.22,y+.018,463.75,.079,.036,4.2)
      for(const z of [462.37,463.71])turn(amber,645.46,y+.048,z,pi,.74)
      B(amber,645.46,y+.02,465.82,2.47,.04,.13)
    }
  }

  function cores(i,y,Y){
    const h=Y-y
    // 西侧原值班室、折返梯与东北角旅客电梯。电梯门向南，直通标线区。
    const desk=i===3?654.71:642.51
    for(const k of sides)B(teal,desk+k*1.47,y+1.21,457.5,.1,2.42,3.13)
    B(pine,desk,y+.54,459.01,2.95,1.08,.12)
    B(steel,desk,y+1.63,459.018,2.94,1.1,.105)
    B(cream,desk,y+2.29,457.51,3.14,.18,3.26)
    for(const v of [-.86,0,.86])B(pine,desk+v,y+1.63,459.09,.065,1.1,.068)
    const {x:sx,y:sz}=stair,{x:ex,y:ez}=lift
    for(const k of sides){
      B(pine,sx+k*.995,y+1.08,sz,.084,2.16,4)
      if(i===3)continue
      const base=k>0?Y:y,dh=(y+Y)/2-base
      for(let t=0;t<10;t++)B(cream,sx+k*.48,base+dh*(t+.5)/10-.09,463.82-t*.305,.914,.18,.313)
      R(brass,[sx+k*.09,base+.9,463.95],[sx+k*.09,base+dh+.9,460.95],.039)
    }
    B(stone,sx,(i===3?y:(y+Y)/2)-.09,460.5,1.98,.18,1)
    B(teal,ex,y+h/2,ez,2,h,2)
    for(const k of sides)B(steel,ex+.337*k,y+1.07,ez+1.04,.651,2.14,.088)
    B(amber,ex,y+2.23,ez+1.08,.62,.096,.065)
    label('LIFT    '+(i+1)+'F',ex,y+2.52,ez+1.018,1.62,.36,0,pine,cream)
    if(i===3)return
    // 北侧既有值班室旁的空带改为小型升车平台，独立于旅客电梯。
    for(const s of sides){
      B(pine,645.46+1.31*s,y+h/2,458.09,.115,h,4.98)
      B(amber,645.46+1.31*s,y+.65,460.64,.17,1.3,.14)
    }
    B(steel,645.46,y+h/2,455.66,2.65,h,.14)
    B(pine,645.46,y+2.51,460.62,2.8,.45,.18)
    label('升车平台',645.46,y+2.51,460.724,2.72,.4,0,pine,cream)
    if(!i)B(steel,645.46,y-.072,458.09,2.59,.153,4.96)
    else for(let k=0;k<11;k++)B(k===5?amber:steel,645.46,y+.106+k*.208,460.52,2.54,.197,.104)
  }

  // 首两层沿用球场基座的深青通风带。三层以上共用球场外皮。
  function screen(i,y,Y){
    for(const [cx,cz,len,angle,cut] of [
      [W+.13,M,S-N,-pi/2,i===0?[gate-M-2.55,gate-M+2.55]:null],
      [E-.13,M,S-N,pi/2,null],[C,N+.13,E-W,pi,i===2?[C-656,C-653]:null],[C,S-.13,E-W,0,null]
    ]){
      const ca=Math.cos(angle),sa=Math.sin(angle)
      const panel=(c,u,h,v,w,t,d,a=0)=>B(c,cx+u*ca+v*sa,h,cz-u*sa+v*ca,w,t,d,angle+a)
      const ranges=cut?[[-len/2,cut[0]],[cut[1],len/2]]:[[-len/2,len/2]]
      if(i<2){
        panel(pine,0,Y-.265,0,len,.53,.25)
        panel(brass,0,Y-.51,.107,len,.046,.064)
        panel(cream,0,Y-.048,.065,len,.096,.13)
      }
      for(const [a,b] of ranges){
        const length=b-a,center=(a+b)/2,n=Math.ceil(length/(i===2?1.47:3.58))
        if(i===2){
          panel(pine,center,y+.067,0,length,.134,.126)
          for(const h of [.35,.68])panel(steel,center,y+h,0,length,.041,.052)
          panel(brass,center,y+1.013,0,length,.074,.091)
          for(let j=0;j<=n;j++)panel(pine,a+.04+(length-.08)*j/n,y+.5,0,.069,1,.081)
          continue
        }
        panel(pine,center,y+.28,0,length,.56,.23)
        panel(steel,center,y+.554,.084,length,.042,.099)
        // 横向百叶退到竖翼后，保留各层自然通风缝。
        for(let j=0;j<7;j++)panel(pine,center,y+.70+j*(Y-y-1.4)/6,-.123,length,.186,.088)
        for(let j=0;j<=n;j++){
          const u=a+.099+(length-.198)*j/n
          panel(pine,u,(Y+y)/2,-.12,.19,Y-y,.32)
        }
        const m=Math.max(1,Math.round(length/.84))
        for(let j=0;j<m;j++){
          const u=a+length*(j+.5)/m
          panel(cream,u,(Y+y+.03)/2,.064,.096,Y-y-1.04,.319,.16)
        }
      }
    }
  }

  function threshold(){
    mat(stone,638.2,W,gate-2.55,gate+2.55,.077,.048)
    B(pine,639.95,2.95,gate,.42,.89,5.52)
    B(amber,639.69,2.47,gate,.61,.113,5.54)
    label('P   体育场停车场',639.726,2.95,gate,5.39,.82,-pi/2,pine,cream)
    for(const k of sides){
      B(pine,640.08,1.33,gate+k*2.64,.32,2.66,.195)
      for(let j=0;j<3;j++)B(amber,639.91,.47+j*.28,gate+k*2.64,.033,.14,.195)
    }
    B(amber,640.62,.71,464.04,.43,1.24,.36)
    B(pine,640.62,1.14,464.04,.47,.42,.4)
    for(let j=0;j<8;j++)B(j%2?white:red,640.62,1.29,464.29+j*.345,.078,.098,.35)
    turn(pine,639.26,.17,465.23,pi/2,.83)
  }
  function walk(){
    const h=bridge
    // 连廊与三层无高差。东梯南门外沿、北向出入口及横穿车道的斑马线。
    mat(amber,653,656,N,459.61,h+.004)
    mat(amber,653,654.98,459.61,462.18,h+.004)
    mat(amber,648.79,657.13,462.18,463.79,h+.004)
    for(let j=0;j<9;j++)B(cream,649.65,h+.023,464.11+j*.47,1.74,.029,.236)
    for(const z of [456.3,458.29,460.8])turn(white,653.92,h+.069,z,pi,.58)
    for(const x of [650.18,652.34])turn(white,x,h+.069,462.99,pi/2,.58)
    for(const z of [455.6,457.22,458.86,460.48,461.98]){
      D(pine,653.09,h+.39,z,.07,.78)
      D(amber,653.09,h+.70,z,.079,.11)
    }
    for(const y of [.44,.83])B(brass,653.09,h+y,458.8,.065,.071,6.45)
    for(const x of [650.79,652.51,654.38,656.44])D(pine,x,h+.4,463.8,.071,.8)
    for(const y of [.42,.82])B(brass,653.61,h+y,463.8,5.7,.066,.074)
    for(const k of sides)B(teal,654.5+k*1.59,h+1.31,N+.2,.18,2.62,.3)
    B(pine,654.5,h+2.476,N+.2,3.32,.43,.25)
    label('↑  观众环廊    3F',654.5,h+2.48,N+.335,3.25,.397,0,pine,white)
    label('停车区    3F',654.5,h+2.48,N+.052,3.25,.397,pi,pine,white)
    person(...p(654.05,h+.03,458.55),pi,blue)
    person(...p(655.89,h+.03,462.86),-pi/2,brass)
  }
  function machines(){
    const y=floor[3]
    // 北向检修门净宽 4 米。机柜错至门侧，门扇内开后不侵占通道。
    for(const k of sides){
      const edge=648+k*2.068
      B(pine,edge,y+1.21,N+.14,.136,2.42,.23)
      B(teal,edge,y+1.17,N+1.21,.091,2.34,1.98)
      B(steel,edge-k*.061,y+1.01,N+2.02,.058,.3,.059)
    }
    B(pine,648,y+2.58,N+.14,4.28,.39,.24)
    label('设备检修    4F',648,y+2.58,N+.012,3.28,.36,pi,pine,cream)
    mat(steel,646,650,N,N+.29,y,.016)
    for(const x of [642,649,655]){
      D(steel,x,y+1.01,472,.91,1.93,16)
      for(const h of [.14,1.19,1.98])D(pine,x,y+h,472,.942,.085,16)
      R(brass,[x,y+1.84,472],[x+1.44,y+1.84,472],.096)
      R(brass,[x+1.44,y+1.84,472],[x+1.44,y,472],.096)
    }
    for(const x of [642,651.65]){
      B(steel,x,y+1.13,457.25,1.95,2.26,1.71)
      for(let j=0;j<9;j++)B(pine,x,y+.27+j*.212,458.122,1.64,.097,.066)
    }
    // 12.80 m 封板以上为球场统一屋盖。
    slab(top,false)
  }

  // 三层北口接入公共大厅，沿原路线只铺设橙色面层。
  function link(){
    const h=bridge
    mat(amber,653,656,443,N,h+.004)
    mat(amber,650.5,653,443,446,h+.004)
    for(const z of [452.6,450.05,447.5])turn(white,654.5,h+.049,z,pi,.82)
    for(const x of [652.02,654.45])turn(white,x,h+.049,444.5,-pi/2,.82)
    person(...p(653.94,h+.023,448.93),pi,teal)
    person(...p(655.04,h+.023,451.83),0,red)
    person(...p(652.73,h+.023,443.78),-pi/2,sage)
  }
  for(let i=0;i<floor.length;i++){
    layer(i<2?'parking':i===2?'p3':'pTop')
    const y=i?floor[i]:.13,Y=floor[i+1]??(top-.209)
    slab(y,!!i)
    if(i<3)screen(i,y,Y)
    cores(i,y,Y)
    if(i<3)parking(i,y)
    if(!i)threshold()
    if(i===2){walk();link()}
    if(i===3)machines()
  }
}
