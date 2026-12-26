// 镜湖站。既有线按里程采样，新通道按城市场地测绘折点放样。剖视时只留墙脚和扶手。
'use strict'
const entry=require('../../../src/worldgen/buildings/shared/station-entry.js')
const source=require.resolve('../../../src/sim/transit/rail/section.js')
const rail=require('node:vm').runInNewContext(
  require('node:fs').readFileSync(source,'utf8')+'\nRailSection',{},{filename:source})

module.exports=({T,layer,box,cyl,rod,mesh,sign,person,city,path,lakeStudy})=>{
  const st=city.stationIndex.levels.get('mirror'),line=city.stationIndex.lineOf(st)
  const {profile,station,carriage}=rail,{start,end,stairV,stringer}=station
  const link=entry.layout(city,st),left=Math.min(-6,link.lo-.88)
  const B=st.y,P=B+profile.platform,H=st.hallHeight,half=city.railSection.half
  const X=623,Z=437.5,pi=Math.PI,sides=[-1,1]
  const ink='#183444',steel='#577284',concrete='#9daeb1',stone='#dfdacc',white='#fffbec'
  const blue='#2389cc',sky='#73cafa',amber='#f6c255',bronze='#a96739',orange='#fa8a46'
  const at=(u,v=0)=>line.at(st.s+u,v)
  const yaw=p=>-Math.atan2(p.dz,p.dx)
  function pt(u,v,y){const p=at(u,v);return [p.x-X,y,p.z-Z]}
  function part(color,u,v,y,w,h,d){box(color,...pt(u,v,y),w,h,d,yaw(at(u)))}
  function label(text,u,v,y,w,h,angle,bg=ink,fg=white){
    sign(text,...pt(u,v,y),w,h,angle+yaw(at(u)),bg,fg)
  }

  // 连续截面比逐段放置方盒更适合曲轨和斜接转角。每行是轴线点和横向单位偏移。
  function sweep(rows,c,y,h,width,offset=0){
    const xyz=[]
    const face=(a,b,c,d)=>xyz.push(...a,...b,...c,...a,...c,...d)
    let last
    for(const [x,z,nx,nz] of rows){
      const ring=[[1,-1],[1,1],[-1,1],[-1,-1]].map(([dy,d])=>{
        const v=offset+d*width/2
        return [x-X+v*nx,y+dy*h/2,z-Z+v*nz]
      })
      if(!last)face(ring[3],ring[2],ring[1],ring[0])
      else for(let j=0;j<4;j++){
        const k=(j+1)%4
        face(last[j],last[k],ring[k],ring[j])
      }
      last=ring
    }
    face(...last)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.computeVertexNormals()
    mesh(g,c)
  }
  function alignment(a,b){
    const n=Math.ceil((b-a)/1.4)
    return Array.from({length:n+1},(_,i)=>{
      const p=at(a+(b-a)*i/n)
      return [p.x,p.z,-p.dz,p.dx]
    })
  }
  // 每节车厢为刚体，车顶设备、轮对和车门随该节车厢转向。
  function train(center,side){
    const {length:L,width:W,wheelRadius:r}=carriage
    for(const j of [-1,0,1]){
      const p=at(center+j*profile.spacing,side*1.36)
      const local=(u,h,v)=>[p.x-X+u*p.dx-v*p.dz,p.y+h,p.z-Z+u*p.dz+v*p.dx]
      const panel=(c,u,h,v,x,y,z)=>box(c,...local(u,h,v),x,y,z,yaw(p))
      const shape=new T.Shape(),w=W/2-.05
      shape.moveTo(-w,.43);shape.lineTo(w,.43);shape.lineTo(w,2.52)
      shape.quadraticCurveTo(w,2.83,w-.31,2.83);shape.lineTo(.31-w,2.83)
      shape.quadraticCurveTo(-w,2.83,-w,2.52);shape.closePath()
      const shell=new T.ExtrudeGeometry(shape,{depth:L-.1,bevelSegments:2,curveSegments:3,bevelSize:.05,bevelThickness:.05})
      mesh(shell.translate(0,0,-(L-.1)/2).rotateY(pi/2),white,...local(0,0,0),yaw(p))
      panel(ink,0,.36,0,L-.32,.22,1.69)
      panel(blue,0,2.88,0,L-.41,.06,1.38)
      panel(concrete,0,2.98,0,3.34,.17,1.23)
      for(let i=-4;i<=4;i++)panel(steel,i*.34,3.075,0,.098,.026,.94)
      for(const s of sides){
        const v=s*W/2
        panel(ink,0,1.9,v,L-.12,.95,.037)
        panel(blue,0,1.05,v,L-.08,.36,.043)
        panel(blue,0,1.58,v+s*.025,1.4,2.04,.038)
        panel(ink,0,1.58,v+s*.05,.034,2.02,.01)
        for(const k of sides){
          panel(ink,k*.339,1.91,v+s*.056,.51,.87,.016)
          panel(white,k*2.07,1.9,v+s*.024,.105,.96,.025)
          for(const q of sides)mesh(new T.CylinderGeometry(r,r,.145,10).rotateX(pi/2),ink,
            ...local(k*profile.bogie+q*profile.axle,profile.railTop+r,s*profile.halfGauge),yaw(p))
        }
      }
      if(j){
        panel(steel,-j*profile.spacing*.5,1.52,0,profile.spacing-L+.02,1.94,1.64)
        panel(ink,j*L/2,1.89,0,.032,1.18,1.88)
        panel(blue,j*L/2,1.08,0,.04,.4,2)
        for(const s of sides)panel(j===side?white:'#ee6242',j*(L/2+.025),.83,s*.65,.045,.115,.32)
      }
    }
  }
  function tunnel(){
    // 截至体育场北侧 z=410，向东穿过 B04 至 x=775。这里是等高的双线区间。
    const a=410-at(-160).z-160,b=775-st.x,rows=alignment(a,b)
    sweep(rows,steel,B-.48,.64,city.railSection.bedWidth)
    sweep(rows,'#344653',B-.17,.13,5.48)
    for(const s of sides){
      for(const u of [a,half]){
        const ends=alignment(u,u===a?-half:b)
        sweep(ends,'#245373',B-.36,.75,1.02,3.21*s)
        sweep(ends,blue,B+.18,.6,.24,3.62*s)
        sweep(ends,sky,B+.5,.052,.26,3.62*s)
      }
      for(let u=a;u<b;u+=.625)
        part('#867d70',u,s*1.36,B+profile.sleeperTop-.0685,.2,.137,2.14)
      for(const k of sides){
        const v=s*1.36+k*profile.halfGauge
        sweep(rows,ink,B+.053,.065,.158,v)
        sweep(rows,white,B+profile.railTop-profile.railHeight/2,profile.railHeight,profile.railWidth,v)
      }
    }
    train(-148,1)
    train(0,-1)
  }

  function platform(s){
    const slab=(a,b,inset)=>{
      const rows=alignment(a,b)
      sweep(rows,stone,P-.4,.8,7.78-inset,s*(7.78+inset)/2)
      sweep(rows,amber,P+.017,.034,.19,s*(inset+.21))
      sweep(rows,ink,P-.14,.21,.04,s*inset)
    }
    let a=-half
    for(const u of rail.recesses){
      slab(a,u-1,2.585);slab(u-1,u+1,3.83)
      for(let i=0;i<profile.steps;i++)part(steel,u,s*(2.51+1.36*(i+.5)/profile.steps),
        B+rail.stepTop(i+1)-.082,1.99,.164,1.36/profile.steps)
      a=u+1
    }
    slab(a,half,2.585)
    const rows=alignment(-half,half)
    sweep(rows,steel,P+.49,.98,.16,s*7.7)
    sweep(rows,blue,P+.78,.18,.18,s*7.7)
    for(const k of sides){
      for(const h of [.22,.62,1.04])part(steel,k*half,s*5.22,P+h,.09,.09,5)
      for(const d of [2.76,5.22,7.68])part(steel,k*half,s*d,P+.51,.1,1.04,.1)
    }
    for(const u of [-profile.spacing,0,profile.spacing]){
      part(blue,u,s*3.4,P+.017,1.92,.03,.17)
      for(const j of sides)part(blue,u+j*.92,s*3.83,P+.017,.08,.03,.74)
    }
    for(const u of [-16,-9]){
      part(bronze,u,s*6.03,P+.44,2,.09,.47)
      part(bronze,u,s*6.25,P+.69,2,.41,.065)
      for(const j of sides)part(ink,u+j*.76,s*6.03,P+.22,.09,.44,.43)
    }
    part(ink,-12,s*7.14,P+2.12,5.26,1.1,.14)
    for(const u of [-14.25,-9.75])part(ink,u,s*7.23,P+1.32,.12,2.64,.12)
    for(const k of sides)label('B04  镜湖站',-12,s*7.14+k*.08,P+2.12,5.18,1.02,k>0?0:pi,blue)
    for(const u of [left+.16,start-.16])part(steel,u,s*7.48,(P+H)/2,.24,H-P,.24)
    for(const [u,v,c] of [[-10.6,4.1,blue],[-6.3,3.97,bronze],[13.9,3.76,steel],[16.8,5.1,amber]])
      person(...pt(u,s*v,P),s>0?pi:0,c)
    // 沿两座侧台分别下行，梯顶与各自闸机后的平台衔接。
    const v=s*stairV,n=28,run=(end-start)/n,rise=(H-P)/n
    for(let i=0;i<n;i++){
      part(i%2?stone:'#c6c1b6',start+(i+.5)*run,v,H-i*rise-.14,run+.005,.28,2.48)
      part(amber,start+(i+1)*run-.022,v,H-i*rise+.012,.042,.024,2.44)
    }
    for(const k of sides){
      const d=v+k*stringer
      for(const h of [-.23,.99])rod(h>0?bronze:ink,pt(start,d,H+h),pt(end,d,P+h),h>0?.049:.108)
      for(let i=0;i<=n;i+=4)part(steel,start+i*run,d,H-i*rise+.38,.068,1.23,.068)
    }
  }
  function hall(){
    const middle=(left+start)/2,span=start-left
    part(stone,middle,0,H-.21,span,.42,15.66)
    for(const u of [left,start])part(steel,u,0,H-.56,.39,.4,15.55)
    const parapet=(a,b,d)=>{
      part(concrete,(a+b)/2,d,H+.53,b-a,1.06,.11)
      part(ink,(a+b)/2,d,H+1.09,b-a,.065,.14)
      part(blue,(a+b)/2,d,H+.32,b-a,.12,.13)
    }
    if(lakeStudy){
      // 音乐厅专用北口，位于两组闸机以西，和西端体育场通道分别接入非付费区。
      parapet(left,-2.6,-7.69);parapet(1.4,start,-7.69)
      part('#24b797',-.6,-6.87,H+.029,.16,.04,1.98)
    }else parapet(left,start,-7.69)
    parapet(left,link.lo,7.69);parapet(link.hi,start,7.69)
    // 西端非付费区 v=-7.20…-2.80 留空，避让站名牌、售货机及西北角柱。
    for(const [u,a,b] of [[left,-7.77,-7.2],[left,-2.8,7.77],[start,-4.68,4.68]]){
      part(concrete,u,(a+b)/2,H+.56,.13,1.12,b-a)
      part(ink,u,(a+b)/2,H+1.14,.16,.055,b-a)
    }
    for(const {side:s,u,posts,width,entry:v,aisle} of rail.fareGates({...st,hallLeft:left},link.hi)){
      for(const d of posts){
        part(concrete,u,d,H+.515,1.4,1.03,width)
        part(ink,u,d,H+1.053,1.38,.067,width)
        part('#8be6b0',u-.5,d,H+1.097,.21,.028,.145)
      }
      const back=u+.7,cap=aisle?link.stairEnd:back
      part(steel,(start+back)/2,posts[0],H+.53,start-back,1.06,.08)
      if(aisle)part(steel,(cap+back)/2,posts[2],H+.53,cap-back,1.06,.08)
      part(steel,cap,(posts[2]+s*7.69)/2,H+.53,.08,1.06,7.69-Math.abs(posts[2]))
      part(blue,middle,v,H+.014,span,.028,.16)
      part(blue,1.22,v/2,H+.014,.17,.028,Math.abs(v))
      for(const j of sides)part(steel,start,s*stairV+j*1.32,H+1.5,.09,3,.09)
      part(ink,start,s*stairV,H+2.65,.138,.72,2.87)
      label(s>0?'1  青岬站 →':'2  骑楼站 →',start-.081,s*stairV,H+2.65,2.82,.65,-pi/2,blue)
      for(const i of [left+.45,start-.5])part(steel,i,s*7.47,H+1.54,.31,3.08,.31)
    }
    part(ink,left+.48,3.77,H+1.13,.91,2.26,1.5)
    part(sky,left+.948,3.77,H+1.4,.025,.98,1.29)
    for(let i=0;i<4;i++)part(ink,left+.97,3.77,H+1.05+i*.24,.03,.038,1.29)
    part(ink,left+.12,0,H+2.17,.14,1.4,5)
    label('B04  镜湖站',left+.205,0,H+2.17,4.96,1.34,pi/2,blue)
    part(amber,0,6.82,H+.03,.15,.045,2.65)
    for(const [u,v,c] of [[-3.4,-4.85,bronze],[-1.7,1.8,blue],[.8,4.6,steel],[2.2,-3.6,amber]])
      person(...pt(u,v,H),v<0?-pi/2:0,c)
  }

  function southExit(){
    const {accessLevels:landings,facing:f,stairSide:k}=st
    const {street,bottom,turn,outer,apron}=entry
    const angle=-Math.atan2(k*f.x,-k*f.z)
    function landing(a,b,y){const p=city.entryPoint(st,a,b);return [p.x-X,y,p.z-Z]}
    function fit(c,a,b,y,w,h,d){box(c,...landing(a,b,y),w,h,d,angle)}
    // 街面直梯及东侧双跑梯的轮廓与游戏中的地面留洞一致。
    const top=street+3.2
    for(const s of sides){
      for(const b of [-1.34,1.34,bottom,turn,outer])fit(steel,s*1.38,b,(H+top)/2,.115,top-H,.115)
      fit('#65949e',0,s*1.35,(H+top)/2,.072,top-H,2.7)
    }
    fit(ink,0,0,H-.14,2.76,.28,2.74)
    for(const {y} of landings){
      fit(stone,0,(1.35+bottom)/2,y-.093,bottom-1.35,.186,3.12)
      fit(blue,0,0,y+.068,2.81,.147,2.8)
      if(y===H||y===street){
        const dir=y===H?-1:1
        if(y===H){
          const gap=st.exitDistance-7.83-1.35
          fit(stone,-1.35-gap/2,(link.lo+link.hi)/2,y-.112,link.hi-link.lo,.224,gap)
        }
        for(const s of sides)fit(steel,dir*1.38,s*.51,y+1.15,1.0,2.3,.061)
        fit(ink,dir*1.4,0,y+2.57,2.74,.57,.12)
        sign(y===H?(lakeStudy?'↑ 南口 · 南湾大道':'↑ 街面出口'):'B04  镜湖站',...landing(dir*1.47,0,y+2.57),2.69,.53,
          angle+(dir===1?0:pi),blue,white)
      }
    }
    for(let i=1;i<landings.length;i++){
      const y=landings[i-1].y,Y=landings[i].y,mid=(y+Y)/2,n=entry.steps(Y-y)
      fit(stone,0,(turn+outer)/2,mid-.1,outer-turn,.2,3.12)
      fit(blue,0,outer,mid+.46,.09,.92,3.12)
      for(const s of sides){
        const base=s>0?y:Y,run=(turn-bottom)/n
        for(let j=0;j<n;j++){
          const v=bottom+j*run,h=base+(mid-base)*(j+.5)/n
          fit(j%2?stone:'#c6c1b6',s*.77,v+run/2,h-.13,run+.006,.26,1.5)
          fit(amber,s*.77,v+.026,h+.011,.052,.022,1.47)
        }
        for(const edge of [s*.04,s*1.47]){
          rod(bronze,landing(edge,bottom,base+.89),landing(edge,turn,mid+.89),.047)
          for(let j=0;j<=4;j++)fit(steel,edge,bottom+(turn-bottom)*j/4,
            base+(mid-base)*j/4+.4,.064,.99,.064)
        }
      }
    }
    const {back,front,right,left}=apron
    fit(stone,(front+back)/2,(left+right)/2,street-.07,right-left,.14,front-back)
    for(const b of [-1.86,3.48])fit(steel,4.18,b,(top+street)/2,.14,top-street,.14)
    fit(ink,1.46,.78,top,5.75,.2,5.96)
    fit(blue,1.46,.78,top+.125,5.53,.05,5.84)
    fit(ink,4.4,.78,top-.24,5.74,.67,.125)
    sign('B04   镜湖站    中央线',...landing(4.48,.78,top-.24),5.64,.62,angle,blue,white)
    for(const s of sides)fit(steel,s*1.55,(bottom+outer)/2,street+.56,outer-bottom,1.12,.15)
    fit(ink,0,(bottom+outer)/2,top,outer-bottom+.24,.19,3.39)
    for(let j=0;j<5;j++)fit('#78a7b3',0,bottom+.5+j,top+.125,.86,.07,3.12)
  }

  function concourse(){
    const legs=path.slice(1).map(([x,z],i)=>{
      const [a,b]=path[i],length=Math.hypot(x-a,z-b)
      return {a,b,length,dx:(x-a)/length,dz:(z-b)/length}
    })
    // 夹角平分线放样，折点两侧保持 4.4 m 通行净宽，终点与北向核心筒平接。
    const rows=path.map(([x,z],i)=>{
      const a=legs[Math.max(0,i-1)],b=legs[Math.min(i,legs.length-1)]
      const dot=1+a.dx*b.dx+a.dz*b.dz
      return [x,z,-(a.dz+b.dz)/dot,(a.dx+b.dx)/dot]
    })
    sweep(rows,ink,H-.26,.32,4.86)
    sweep(rows,orange,H-.05,.1,4.8)
    sweep(rows,'#ffdfae',H+.011,.022,.065)
    for(const s of sides){
      const run=s===1?rows.slice(0,-1):rows
      sweep(rows,'#fbcc82',H+.011,.022,.129,s*1.84)
      sweep(run,concrete,H+.285,.57,.18,s*2.29)
      sweep(run,steel,H+.16,.18,.21,s*2.29)
      sweep(run,white,H+.454,.06,.205,s*2.29)
      sweep(run,ink,H+.947,.076,.083,s*2.29)
      // 每侧立柱沿斜接后的实际扶手排布，内弯不会多出伸进通道的端柱。
      const edge=run.map(([x,z,nx,nz])=>[x-X+s*2.29*nx,z-Z+s*2.29*nz])
      for(let i=1;i<edge.length;i++){
        const [x,z]=edge[i-1],[u,v]=edge[i],n=Math.ceil(Math.hypot(u-x,v-z)/2.2)
        for(let j=0;j<n;j++)cyl(steel,x+(u-x)*j/n,H+.744,z+(v-z)*j/n,.041,.45,6)
      }
    }
    let chainage=0
    for(const leg of legs){
      const {a,b,dx,dz,length}=leg,angle=yaw(leg)
      const point=(u,v,h)=>[a-X+dx*u-dz*v,H+h,b-Z+dz*u+dx*v]
      const fit=(c,u,v,h,w,t,d)=>box(c,...point(u,v,h),w,t,d,angle)
      for(let u=5-chainage%5;u<length-.6;u+=5){
        if(u<2.25||length-u<2.25)continue
        fit('#d77240',u,0,.005,.025,.01,4.37)
        for(const s of sides)for(const k of sides)
          rod(white,point(u-s*.255,s*.95+k*.205,.031),point(u+s*.185,s*.95,.031),.04)
      }
      for(let u=3.5;u<length-1.4;u+=7.2){
        const n=Math.floor((u+chainage)/3.5),s=n%2?1:-1
        person(...point(u,.88*s,0),angle+s*pi/2,[blue,bronze,steel,white][n%4])
        if(n%3===1)person(...point(u-.46,1.43*s,0),angle+s*pi/2,ink)
      }
      chainage+=length
    }
    // 仅保留三道双面导向门架，俯视时能连续追踪整条橙色通道。
    for(const [i,u] of [[0,.27],[2,13.9],[5,3.8]]){
      const {a,b,dx,dz}=legs[i],angle=yaw(legs[i])
      const point=(du,v,h)=>[a-X+(u+du)*dx-v*dz,H+h,b-Z+(u+du)*dz+v*dx]
      for(const k of sides)cyl(ink,...point(0,2.3*k,1.38),.085,2.76)
      box(ink,...point(0,0,2.62),.19,.77,4.72,angle)
      sign('↑  体育场出口',...point(-.105,0,2.62),4.63,.71,angle-pi/2,ink,'#ffb968')
      sign('↑  B04  镜湖站',...point(.105,0,2.62),4.63,.71,angle+pi/2,blue,white)
    }
  }

  layer('tunnel')
  tunnel()
  layer('station')
  for(const side of sides)platform(side)
  hall()
  southExit()
  layer('passage')
  concourse()
}
