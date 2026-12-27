// The block is modelled in game coordinates. Only the viewer recentres it on the new tower.
'use strict'
const fs=require('node:fs'),path=require('node:path')
module.exports=({T,city,layer,mesh,box,cyl,rod,sign,person})=>{
  const bounds=[665,127,789,255], [W,N,E,S]=bounds, origin=[727,196]
  const sides=[-1,1],pi=Math.PI,cream='#faf5e8',stone='#d9d6c9',ink='#314950',teal='#326a6d',red='#c65547'
  const inside=(x,z)=>x>=W&&x<=E&&z>=N&&z<=S
  const overlaps=b=>b.x1>=W&&b.x0<E&&b.y1>=N&&b.y0<S
  const data=b=>({id:b.id,name:b.name,x:b.x0,z:b.y0,w:b.w,d:b.d,height:b.height,door:[b.entrance.x+.5,b.entrance.y+.5]})
  const plot=data(city.allBuildings.find(b=>b.id==='bld-downtown-010'))
  // Keep the retired fourteen-storey envelope for the before / after switch.
  Object.assign(plot,{name:'中央广播塔',height:44.8})
  const buildings=city.allBuildings.filter(b=>overlaps(b)&&b.id!==plot.id).map(data)
  const existing=[plot.id]
  const gardens=city.fillers.filter(overlaps).map(b=>({kind:b.kind,x:b.x0,z:b.y0,w:b.x1+1-b.x0,d:b.y1+1-b.y0}))
  const roads=city.roads.filter(r=>['st-north-ew','art-cbd','st-n6','st-n7','loc-n5','loc-n6'].includes(r.id))
    .map(({name,id,width,sidewalk,points})=>({name,id,width,sidewalk,points:points.map(p=>[p.x,p.z])}))
  const bus=[]
  const stops=fs.readFileSync(path.resolve(__dirname,'../../../docs/transport/bus-stops.csv'),'utf8')
  for(const row of stops.trim().split(/\r?\n/).slice(1)){
    const a=row.split(','),x=+a[19],z=+a[20]
    if(!inside(x,z))continue
    const old=bus.find(b=>b.id===a[5])
    if(old){if(!old.lines.includes(a[0]))old.lines.push(a[0]);continue}
    bus.push({id:a[5],name:a[4],lines:[a[0]],x,z,drive:[+a[17],+a[18]],direction:a[6]})
  }
  const line=city.railways.find(r=>r.id==='red'),st=city.stations.find(s=>s.id==='central')
  const points=line.points.filter(p=>inside(p.x,p.z))
  const rail={name:line.name,code:line.code,points:points.map(p=>[p.x,p.z,p.y]),
    piers:line.piers.map(p=>line.at(p.s,p.offset)).filter(p=>inside(p.x,p.z)).map(p=>[p.x,p.z,p.y]),
    station:{name:st.name,code:st.code,x:st.x,z:st.z,door:[st.entrance.x+.5,st.entrance.y+.5]}}
  const survey={bounds,origin,plot,existing,buildings,gardens,roads,bus,rail}
  // Frame: u points right on a front elevation, v points toward the observer.
  function frame(x,z,a,base=0,grade=0){
    const c=Math.cos(a),s=Math.sin(a)
    const pt=(u,y,v)=>[x+u*c+v*s,base+y+grade*v,z+v*c-u*s]
    function panel(color,u,y,v,w,h,d){
      if(!grade)return box(color,...pt(u,y,v),w,h,d,a)
      mesh(new T.BoxGeometry(w,h,d).rotateX(-Math.atan(grade)),color,...pt(u,y,v),a)
    }
    return {pt,panel}
  }
  layer('site')
  box('#c5bdb1',727,-.72,191,E-W,.96,S-N)
  box('#e4e1d6',727,-.12,191,E-W,.24,S-N)
  // Clip a continuous ribbon to the model base, including long road segments with both ends outside.
  const planes=[([x])=>x-W,([x])=>E-x,([,z])=>z-N,([,z])=>S-z]
  function clip(poly,dist){
    const result=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],u=dist(a),v=dist(b)
      if(u>=0)result.push(a)
      if(u*v<0)result.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)))
    }
    return result
  }
  const ribbons=new Map()
  function surface(color,y,polygon){
    const poly=planes.reduce(clip,polygon)
    if(poly.length<3)return
    if(!ribbons.has(color))ribbons.set(color,[])
    const verts=ribbons.get(color)
    for(let k=1;k<poly.length-1;k++)for(const [x,z] of [poly[0],poly[k],poly[k+1]])verts.push(x,y,z)
  }
  for(const {points:p,width,sidewalk} of roads){
    const w=width/2,d=w+sidewalk
    let dist=0
    for(let j=1;j<p.length;j++){
      const [x,z]=p[j-1],dx=p[j][0]-x,dz=p[j][1]-z,len=Math.hypot(dx,dz)
      if(!len)continue
      const pt=(t,q)=>[x+(t*dx-q*dz)/len,z+(t*dz+q*dx)/len]
      const strip=(c,y,l,r,a=0,b=len)=>surface(c,y,[pt(a,l),pt(a,r),pt(b,r),pt(b,l)])
      strip('#f4efe1',.021,-d,d)
      strip('#9ea6a4',.036,-w,w)
      for(const k of sides)strip('#ece9da',.043,k*(w-.16)-.055,k*(w-.16)+.055)
      for(let t=-dist%4.3;t<len;t+=4.3){
        if(t+1.8>0)strip('#f9f5e8',.045,-.052,.052,Math.max(0,t),Math.min(t+1.8,len))
      }
      dist+=len
    }
  }
  for(const [c,verts] of ribbons){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));mesh(geo,c)
  }
  for(const [x,z,w,d] of [[740.7,216.5,3.1,4.5],[678.64,216.5,7,4.5],[740.7,134.5,3.1,5],[678.6,134.5,7,5]]){
    box('#9ea6a4',x,.051,z,w+.82,.01,d+.82)
    for(const side of sides){
      for(let i=.32;i<w;i+=.63)box(cream,x-w/2+i,.061,z+side*(d/2+1.43),.33,.012,1.64)
      for(let i=.32;i<d;i+=.63)box(cream,x+side*(w/2+1.43),.061,z-d/2+i,1.64,.012,.33)
    }
  }
  // Warm paving and small objects occupy only existing public-space parcels.
  function tree(x,z,h,i){
    cyl('#967762',x,.28*h,z,.115,h*.56,7)
    mesh(new T.DodecahedronGeometry(1,0).scale(h*.32,h*.345,h*.31),['#75967b','#96ad7d','#8baa89'][i%3],x,.68*h,z,.83*i)
  }
  for(const {x,z,w,d,kind} of gardens){
    if(!inside(x,z)||!inside(x+w,z+d))continue
    const green=kind.includes('garden')||kind==='pocketpark'
    if(!green&&!['plaza','cafe','market'].includes(kind))continue
    box(green?'#bdcbaa':kind==='cafe'?'#e1cfaf':'#f0ebdf',x+w/2,.019,z+d/2,w-.07,.038,d-.07)
    if(green||kind==='plaza'){
      for(let i=1.5;i<w-1;i+=4.85)tree(x+i,z+Math.min(d/2,1.47),d<3?2.7:3.7+Math.sin(i)*.45,Math.floor(x+i))
    }
  }
  for(const [x,z] of [[717,210],[723,209.6],[729,210],[734.9,209.5],[708,193.5],[761,210],[708,223.5]]){
    const pole='#97876c'
    cyl(pole,x,1.13,z,.041,2.2,8)
    cyl(cream,x,.79,z,.58,.095,12)
    mesh(new T.CylinderGeometry(.13,1.31,.39,10),x===723||x===761?teal:'#e7b16b',x,2.32,z)
    for(const k of sides){
      cyl(pole,x+k*.89,.27,z,.047,.48,7)
      cyl(ink,x+k*.89,.5,z,.255,.092,9)
    }
  }
  for(const [x,z,i] of [[719,208.35,2],[726,211.7,3],[731,208.8,5],[736.8,212.1,1],[742.9,201,2],[738.4,198,6],[737.85,192.2,1],[740,213,3],[757,207,6],[711,194.5,1]]){
    person(x,.055,z,i,[teal,ink,'#ac6347','#8d7b62'][i%4])
  }
  layer('site')
  for(const x of [721,727,733])box('#f1e3cc',x,.027,210,.06,.029,5.98)
  // Bus bays and vehicles use the same curb and drive coordinates as the route plan.
  for(const b of bus){
    const yaw=Math.atan2(b.drive[0]-b.x,b.drive[1]-b.z)
    const {pt,panel}=frame(b.x,b.z,yaw)
    panel(ink,0,1.23,0,.08,2.44,.08)
    panel(ink,0,2.33,0,1.81,.52,.095)
    panel('#de993c',0,2.625,0,1.81,.065,.12)
    sign(b.lines[0]+'  '+b.name,...pt(0,2.33,.054),1.76,.46,yaw,ink,cream)
    if(!['中央电视塔','中央广播塔'].includes(b.name))continue
    panel(cream,1.47,2.79,.19,3.34,.125,1.17)
    panel(teal,1.47,2.69,.755,3.29,.1,.075)
    panel('#9fcfd6',1.5,1.45,-.19,2.91,2.44,.06)
    for(const i of [.1,2.92])panel(ink,i,1.38,-.19,.084,2.73,.09)
    panel('#997354',1.5,.53,.05,1.67,.095,.405)
    for(const i of [.89,2.1])panel(ink,i,.277,.05,.065,.47,.31)
    person(...pt(-.74,.04,.36),yaw-.36,teal)
    person(...pt(2.48,.04,.6),yaw+.2,'#b07650')
    if(b.id!=='P194')continue
    const busFrame=frame(...b.drive,0),bp=busFrame.panel
    bp(cream,0,1.47,0,1.62,2.1,7.12)
    bp(ink,0,1.79,0,1.64,1.04,7.15)
    bp(teal,0,.8,0,1.65,.64,7.16)
    bp('#e2a158',0,1.17,0,1.66,.088,7.18)
    bp('#d7d5c8',0,2.58,0,1.24,.21,3.36)
    for(const s of sides){
      for(const z of [-2.2,2.2]){
        rod(ink,busFrame.pt(.72*s,.44,z),busFrame.pt(.86*s,.44,z),.39,12)
        rod(stone,busFrame.pt(.86*s,.44,z),busFrame.pt(.877*s,.44,z),.18,12)
      }
      for(let j=-3;j<=3;j++)bp(cream,.83*s,1.76,.92*j,.035,1.02,.062)
      bp(cream,.53*s,.91,3.594,.25,.17,.033)
    }
    for(const z of [2.42,-1.18]){
      bp(ink,-.841,1.46,z,.04,1.96,.95)
      bp(stone,-.869,1.49,z,.018,1.93,.05)
    }
    sign('13 路',...busFrame.pt(0,2.07,3.586),1.19,.35,0,ink,cream)
  }
  layer('rail')
  // Red line: invert no axes. Interpolate positions, grades and pier offsets directly by chainage.
  const first=points[0].s,last=points.at(-1).s
  const frameAt=(s,o=0)=>{
    const p=line.at(s,o)
    return frame(p.x,p.z,Math.atan2(p.dx,p.dz),p.y,p.grade)
  }
  for(let start=first;start<last;start+=1.25){
    const len=Math.min(last-start,1.25),f=frameAt(start+len/2)
    f.panel('#a1a9a6',0,-.48,0,city.railSection.bedWidth,.64,len+.036)
    f.panel('#838782',0,-.17,0,5.48,.13,len+.039)
    for(const k of sides){
      f.panel('#86928f',k*1.94,-.98,0,.46,.48,len+.036)
      f.panel(stone,k*2.84,-.01,0,.17,.37,len+.036)
      for(const t of [-.3125,.3125])f.panel('#776c62',k*1.36,-.044,t,2.14,.137,.21)
      for(const off of [.76,1.96])f.panel(ink,k*off,.076,0,.112,.107,len+.046)
      f.panel('#666962',k*1.36,3.19,0,.036,.045,len+.055)
    }
  }
  for(const {s,offset} of line.piers){
    if(s<first||s>last)continue
    const p=line.at(s,offset),f=frameAt(s)
    cyl('#a5aeab',p.x,(p.y-1.4)/2,p.z,.575,p.y-1.4,12)
    cyl('#8c9793',p.x,.35,p.z,.8,.7,12)
    f.panel('#a5aeab',0,-1.39,0,5.7,.55,1.27)
    for(const k of sides)f.panel('#6d7774',k*2.83,1.88,0,.094,3.72,.094)
    f.panel('#6d7774',0,3.69,0,5.75,.13,.11)
    for(const k of sides)f.panel(ink,k*1.36,3.43,0,.068,.45,.06)
  }
  for(let i=0;i<4;i++){
    const {panel}=frameAt(840-i*7.24,1.36)
    panel(cream,0,1.68,0,2.14,2.29,6.98)
    panel(ink,0,1.98,0,2.17,1.22,7)
    panel(red,0,1.13,0,2.19,.36,7.02)
    panel('#c4c8bc',0,2.89,0,1.82,.22,5.89)
    panel('#767b74',0,.43,0,1.67,.43,5.4)
    for(const k of sides){
      for(const z of [-2.76,-1.57,-.52,.52,1.57,2.76])panel(cream,k*1.09,1.98,z,.035,1.23,.097)
      for(const z of [-2.16,2.16]){
        panel(red,k*1.108,1.63,z,.046,2,1.08)
        panel(ink,k*1.135,1.98,z,.024,1,.84)
        panel(cream,k*1.154,1.63,z,.027,1.97,.038)
      }
      panel(cream,k*.73,1.1,3.528,.27,.13,.043)
    }
  }
  // The east approach view can cut the foreground without removing the skyline behind the tower.
  for(const b of [plot,...buildings]){
    const x0=Math.max(W,b.x),z0=Math.max(N,b.z),x1=Math.min(E,b.x+b.w),z1=Math.min(S,b.z+b.d)
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0,h=b.height
    if(w<2||d<2)continue
    const dx=b.x+b.w/2-origin[0],dz=b.z+b.d/2-origin[1]
    layer(existing.includes(b.id)?'existing':dx*.82+dz*.57 < -9?'backdrop':'context')
    box('#dedcd2',x,h/2,z,w-.075,h,d-.075)
    box('#edeadf',x,h-.12,z,w,.24,d)
    box('#d1d2c7',x,h+.25,z,w*.42,.5,d*.37)
    if(Math.hypot(x-727,z-196)>49)continue
    for(const dir of [0,pi/2,pi,-pi/2]){
      const side=Math.abs(Math.sin(dir))>.5,len=side?d:w,dep=side?w:d
      const {panel}=frame(x,z,dir)
      for(let floor=1.66;floor<h-1;floor+=3.2)panel('#c3cbc6',0,floor,dep/2-.026,len-.83,1.81,.061)
      const n=Math.ceil(len/3)
      for(let k=1;k<n;k++)panel('#e5e3d9',len*(k/n-.5),h/2,dep/2+.04,.144,h-.4,.115)
      panel('#eceade',0,3.09,dep/2+.067,len,.18,.2)
    }
  }
  return survey
}
