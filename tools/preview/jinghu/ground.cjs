// 镜湖西岸场地模型。建筑地块以闭区间栅格存储，道路和湖岸则是连续坐标。
'use strict'
module.exports=({T,layer,box,cyl,rod,mesh,sign,person,city,lakeStudy})=>{
  const X=623,Z=437.5,pi=Math.PI,L=569,R=lakeStudy?839:768,N=lakeStudy?368:399,S=516
  const B=(c,x,y,z,...a)=>box(c,x-X,y,z-Z,...a)
  const white='#fff9e9',bone='#e4e0d1',ink='#244747',blue='#45696b'
  const sides=[-1,1]
  layer('site')
  // 依出口的真实位置分块。保留洞口给楼梯及客梯，避免整块底板封住入口。
  const openings=lakeStudy?[[644.5,649.5,437.5,445],require('./b-metro.cjs').hole]:[[650.5,655.5,436.6,443.2]]
  const panels=[]
  let west=L
  for(const [a,b,z,v] of openings){
    panels.push([west,a,N,S],[a,b,N,z],[a,b,v,S])
    west=b
  }
  panels.push([west,R,N,S])
  for(const [x0,x1,z0,z1] of panels){
    B('#d1bca0',(x0+x1)/2,-.76,(z0+z1)/2,x1-x0,1.02,z1-z0)
    B('#dfe3d3',(x0+x1)/2,-.125,(z0+z1)/2,x1-x0,.25,z1-z0)
  }
  const planes=[([x])=>x-L,([x])=>R-x,([,z])=>z-N,([,z])=>S-z]
  function clip(poly,dist){
    const out=[]
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],a=dist(p),b=dist(q)
      if(a>=0)out.push(p)
      if(a*b<0)out.push(p.map((t,j)=>t+(q[j]-t)*a/(a-b)))
    }
    return out
  }
  const lake=city.lagoons.find(l=>l.name==='镜湖').points
  // 顺着真实湖岸法线依次做绿坡、浅色环湖步道、岸石和水面。
  for(const [d,y,c] of [[5,.013,'#c0d3af'],[2.75,.024,'#f2ead7'],[.46,.033,'#9fbca9'],[0,.044,'#63b7b7']]){
    const edge=lake.map(([x,z],i)=>{
      const a=lake[(i+lake.length-1)%lake.length],b=lake[(i+1)%lake.length]
      const dx=b[0]-a[0],dz=b[1]-a[1],k=d/Math.hypot(dx,dz)
      return [x+k*dz,z-k*dx]
    })
    const shape=new T.Shape(planes.reduce(clip,edge).map(([x,z])=>new T.Vector2(x-X,Z-z)))
    mesh(new T.ShapeGeometry(shape).rotateX(-pi/2),c,0,y,0)
  }
  for(const [x,z,w] of [[678,436,2.4],[687,429,3.1],[694,445,1.9],[710,433,3.6],[722,448,3.8],[741,434,2.6],[759,454,3.4]]){
    B('#a5d8ce',x,.063,z,w,.014,.12)
    B('#a5d8ce',x+1.6,.063,z+.63,w*.5,.014,.09)
  }
  // 把道路两侧偏移线逐段裁剪，保留曲线和跨越整块底板的南湾大道。
  const streets=['st-m1','st-m2','st-m5','st-m7','st-m8','loc-m5','art-south-ew']
  const rods=new Map()
  function strip(c,y,poly){
    const q=planes.reduce(clip,poly)
    if(q.length<3)return
    if(!rods.has(c))rods.set(c,[])
    const xyz=rods.get(c)
    for(let k=1;k<q.length-1;k++){
      for(const [x,z] of [q[0],q[k+1],q[k]])xyz.push(x-X,y,z-Z)
    }
  }
  for(const r of city.roads.filter(r=>streets.includes(r.id))){
    const p=r.points,w=r.width/2,h=w+r.sidewalk
    const rows=p.map(({x,z},i)=>{
      const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)]
      const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1
      return d=>[x+d*dz/l,z-d*dx/l]
    })
    let along=0
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],dx=p[i].x-p[i-1].x,dz=p[i].z-p[i-1].z
      const run=Math.hypot(dx,dz)
      if(!run)continue
      const band=(c,y,l,r)=>strip(c,y,[a(l),a(r),b(r),b(l)])
      band('#eee9dc',.059,-h,h)
      band('#a2abaa',.079,-w,w)
      for(const s of sides)band(white,.097,s*(w-.17)-.052,s*(w-.17)+.052)
      const pt=(t,o)=>[p[i-1].x+(dx*t+dz*o)/run,p[i-1].z+(dz*t-dx*o)/run]
      for(let u=-(along%4.5);u<run;u+=4.5){
        const l=Math.max(0,u),v=Math.min(run,u+1.9)
        if(v>l)strip(white,.103,[pt(l,-.065),pt(l,.065),pt(v,.065),pt(v,-.065)])
      }
      along+=run
    }
  }
  for(const [c,xyz] of rods){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    mesh(g,c)
  }

  // 附近的运动地块、零散绿地保留在原来的街坊中。
  for(const f of city.fillers){
    const x0=f.x0,z0=f.y0,x1=f.x1+1,z1=f.y1+1
    if(x0<L||z0<N||x1>R||z1>S)continue
    if(lakeStudy&&x1>756&&x0<798&&z1>386&&z0<423)continue
    if(lakeStudy?(x1>575&&x0<680&&z1>401&&z0<457):(x1>585&&x0<661&&z1>419&&z0<458))continue
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0
    if(['pocketpark','plaza','tennis','pool','fountain'].includes(f.kind)){
      const sport=f.kind==='tennis',pool=f.kind==='pool'||f.kind==='fountain'
      B(sport?'#8db5a1':pool?'#92c9c5':f.kind==='plaza'?'#ede7d7':'#c5d5b1',x,.018,z,w-.12,.034,d-.12)
      if(sport){
        for(const j of sides){
          B(white,x+j*w*.41,.05,z,.088,.02,.82*d)
          B(white,x,.05,z+j*d*.41,.82*w,.02,.088)
          B(white,x+j*w*.23,.05,z,.075,.02,.82*d)
        }
        B(white,x,.05,z,.46*w,.02,.07)
        B(bone,x,.39,z,.062,.7,.86*d)
      }
    }
  }
  function tree(x,z,h,i){
    const rad=.31*h
    cyl('#90755d',x-X,h*.29,z-Z,.14,h*.58,6)
    const g=new T.DodecahedronGeometry(1,0).scale(rad,h*.36,rad*.91)
    mesh(g,['#719a79','#8eac7f','#97b584','#71977b','#9eb97c'][i%5],x-X,h*.665,z-Z,i*.78)
  }
  // 湖畔行道树避开场下换乘口、车道和既有南口。
  const groves=[[580.8,443,4.2],[583.08,452.39,3.8],[580,476,4.7],[590,471,4],
    [651,409,4.5],[655,411,5],[660.5,420.5,3.4],[663.4,415.3,4.7],[669,416,3.9],
    [685,407,4.9],[691,411,4.4],[706,404,4],[712,405.6,4.8],[723,407,5],[725,411,3.3],
    [755,414,5.2],[760,415,4.3],[662,456.4,3.6],[667,458,3.8],[674,463.5,4.3],
    [692,470,4.7],[696,472,4],[702,470,3.7],[719,473,5.4],[722.6,471,3.7],
    [743,474,4.2],[747,473.2,5],[756,472,3.9],[761,470.6,4.8],[764,473,3.2]]
  groves.forEach(([x,z,h],i)=>{
    if(lakeStudy&&x===760&&z===415)return
    if(lakeStudy&&x>=575&&x<680&&z>401&&z<456)return
    if(!city.allBuildings.some(k=>x>k.x0-.8&&x<k.x1+1.8&&z>k.y0-.8&&z<k.y1+1.8))tree(x,z,h,i)
  })

  // 局部坐标 u 沿正面横向，v 朝向外侧。
  function frame(x,z,a){
    const co=Math.cos(a),si=Math.sin(a)
    const at=(u,y,v)=>[x-X+u*co+v*si,y,z-Z-u*si+v*co]
    const panel=(c,u,y,v,w,h,d)=>box(c,...at(u,y,v),w,h,d,a)
    const tag=(text,u,y,v,w,h,bg=ink)=>sign(text,...at(u,y,v),w,h,a,bg,white)
    return {at,panel,tag}
  }
  const heading=.17647,orange='#d68446'
  for(const [x,z,s] of [[632.985,436.181,1],[639.63,434.995,-1]]){
    const a=heading+s*pi/2,{panel,tag,at}=frame(x,z,a)
    // 站位距车道中心 3.375m，站牌沿场馆内街入口上方过梁嵌装。
    layer('streetwalls')
    panel(ink,0,3.96,-1.23,2.84,.69,.23)
    panel(orange,0,4.265,-1.102,2.84,.085,.035)
    tag('12 路   城市体育馆',0,3.92,-1.10,2.76,.56,ink)
    layer('site')
    person(...at(.91,.13,0),a-.21,s>0?orange:blue)
  }
  {
    const {panel,tag,at}=frame(635.2,435.786,heading)
    panel(white,0,1.53,0,1.97,2.13,8.15)
    panel(ink,0,1.87,0,1.99,1.08,8.19)
    panel('#327d75',0,.78,0,2,.55,8.17)
    panel('#dfbf7e',0,1.13,0,2,.13,8.16)
    panel(bone,0,2.71,-.57,1.45,.23,3.21)
    for(const k of sides){
      for(const v of [-2.52,2.53]){
        rod('#334140',at(k*.83,.57,v),at(k*1.03,.57,v),.46,12)
        rod('#b5b9ac',at(k*1.03,.57,v),at(k*1.05,.57,v),.21,10)
      }
      for(let j=-3;j<=3;j++)panel(white,k,1.86,j*1.09,.03,1.12,.095)
      panel(white,k*.69,.94,4.107,.34,.16,.049)
    }
    for(const v of [-.36,3.38]){
      panel(ink,-1.024,1.42,v,.06,2.05,1.01)
      panel(white,-1.06,1.42,v,.018,1.98,.048)
    }
    tag('12 路',0,2.21,4.111,1.17,.39)
  }

  // 原馆、车库及三座街屋全部纳入新场馆，两座跨北界的街屋不保留残段。
  const replaced=new Set(['bld-civic-park-128','bld-civic-park-130','infill-0368','infill-0393','infill-0470'])
  function bounds(b){
    const x0=Math.max(L,b.x0),z0=Math.max(N,b.y0),x1=Math.min(R,b.x1+1),z1=Math.min(S,b.y1+1)
    return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0}
  }
  function face(b,dir){
    const {x,z,w,d}=bounds(b),a={E:pi/2,S:0,W:-pi/2,N:pi}[dir]
    const side=dir==='W'||dir==='E',len=side?d:w,dep=side?w:d
    const sin=Math.sin(a),cos=Math.cos(a)
    const u=(b.entrance.x+.5-x)*cos-(b.entrance.y+.5-z)*sin
    return {...frame(x+dep*sin/2,z+dep*cos/2,a),len,u}
  }
  for(const b of city.allBuildings){
    if(replaced.has(b.id)||lakeStudy&&['bld-civic-park-129','bld-civic-park-123'].includes(b.id))continue
    const {x,z,w,d}=bounds(b)
    if(w<2||d<2)continue
    const garage=b.id==='bld-civic-park-129',concert=b.id==='bld-civic-park-123'
    layer(garage?'garage':'context')
    // 公共停车楼可独立显隐。周边白模只表达轮廓，压低模型高度以露出南立面。
    const h=garage?b.height:concert?5.25:Math.min(4.3,b.height*.52)
    B('#e6e3d8',x,(h-.15)/2,z,w-.12,h-.15,d-.12)
    B('#f6f3e8',x,h-.14,z,w,.28,d)
    B('#cfcec3',x,.23,z,w,.46,d)
    if(garage){
      // 停车楼各层通风带及西侧车道口。
      for(const dir of ['E','W','N','S']){
        const {panel,len,u,tag}=face(b,dir)
        for(let f=0;f<4;f++){
          panel('#b8c5bd',0,1.82+3.2*f,-.04,len-.66,1.15,.09)
          panel('#f4efe0',0,2.53+3.2*f,.01,len,.21,.21)
        }
        for(let j=-2;j<=2;j++)panel('#e8e4d8',j*len/5,h/2,.04,.34,h-.3,.22)
        if(dir==='W'){
          panel(blue,u,1.5,.17,5.12,2.88,.12)
          tag('P   公共停车楼',u,3.14,.25,5.2,.85,blue)
        }
      }
    }
    if(concert){
      for(const dir of ['S','N','E','W']){
        const {panel,len,tag}=face(b,dir)
        panel('#bdc8bf',0,h*.48,0,len-1.38,h*.7,.08)
        for(let i=-5;i<=5;i++)panel('#f1ebd9',len*i/11,h*.48,.22,.46,h*.91,.55)
        if(dir==='S'){
          panel(bone,0,2.76,.79,8.53,.25,1.75)
          tag('城市音乐厅',0,2.84,1.68,5.65,.76,'#718986')
        }
      }
      B('#f1efdf',x,h+.38,z,w*.67,.76,d*.56)
    }
  }
}
