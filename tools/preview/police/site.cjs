// The model looks south from the channel. Local +X is east, +Z is south.
'use strict'
const {T,colors,pi,mesh,layer,box,cyl,rod,sign,round,poly,person,tree,frame,sides}=require('./kit.cjs')
const {navy,white,ink,stone,wood,silver,sea,glow,olive}=colors
const {local,plot}=require('./site-data.cjs')
const {drive,cx}=require('../../../src/worldgen/buildings/special/police/definition.js')
const at=(x,z)=>[x-513,z-734]
module.exports=({shore,opposite,far,buildings,replace,roads,bus,rail})=>{
  const coast=shore.map(local),bounds=[-63,69,-62,66]
  const [W,E,N,S]=bounds,road='#7e8b8e',walk='#e3dbcb'
  function strand(x){
    const i=coast.findIndex(p=>p[0]>x),a=coast[i-1],b=coast[i]
    return a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0])
  }
  const line=[[W,strand(W)],...coast.filter(([x])=>x>W&&x<E),[E,strand(E)]]
  layer('site')
  box(sea,3,-.91,-73,432,.83,268)
  poly('#c9ccb6',[...line,[E,S],[W,S]],-.99,1.0)
  poly('#e9dfca',[...line,...line.map(([x,z])=>[x,z+2.436]).reverse()],.01,.059)
  layer('horizon')
  poly('#a5b4ae',[...opposite.map(local),[217,-284],[-213,-284]],-1,1.021)
  for(const [X,Z,w,d,h] of far){
    const [x,z]=at(X+w/2,Z+d/2)
    box('#a5b7b6',x,h/2,z,w,h,d)
    box('#ccd1c7',x,h+.15,z,w+.147,.316,d+.156)
    for(let y=1.84;y<h;y+=3.2)box('#698b99',x,y,z,w+.114,1.236,d+.104)
  }
  layer('site')
  // Retain the continuous waterfront walk, including its rail and lamps.
  for(let x=-60;x<=64;x+=2){
    const a=strand(x)+.26,b=strand(x+2)+.26
    cyl(ink,x,.542,a,.037,.953,6)
    for(const y of [.677,1.02])rod('#65757b',[x,y,a],[x+2,y,b],.033)
    if(x%12===0){
      cyl(ink,x,1.819,a+.444,.042,3.581,7)
      cyl(ink,x,3.605,a+.444,.198,.102,8)
      cyl(glow,x,3.431,a+.444,.149,.243,8)
    }
  }
  const patches=['#75b8bc','#83c7c4','#aedbd1']
  for(let j=0;j<250;j++){
    const x=-61+((j*137.44)%125),z=strand(x)-.76-((j*15.42)%35)
    box(patches[j%3],x,-.482,z,.48+(j*1.78%2),.015,.046+.043*(j%3),.039*Math.sin(j))
  }
  // One low boat on the channel, echoing the passing traffic in the original capture.
  const {b,p}=frame(18,-.422,-33,-1.238)
  round('#38667a',18,-.138,-33,2.496,.616,9.704,1.164,-1.238)
  b(white,0,.824,-.469,2.323,.456,6.651)
  b(white,0,1.414,-1.946,1.965,1.109,2.187)
  b('#476572',0,1.695,-1.946,1.99,.427,2.235)
  b(white,0,2.046,-1.946,2.154,.159,2.355)
  b(wood,0,1.12,.513,1.822,.113,2.369)
  cyl(white,...p(0,2.643,-2.351),.044,1.537)
  for(const s of sides)rod('#c6e2d4',p(s*1.076,0,-3.997),p(s*2.516,0,-13.529),.058)
  const roadList=roads.map(r=>({...r,points:r.points.map(([x,z,y])=>[...at(x,z),y])}))
  function pavement(r,highway=false,train=false){
    const width=train?5.31:r.width,q=width/2
    let dist=0,pier=0
    for(let i=1;i<r.points.length;i++){
      const [x,z,y]=r.points[i-1],[u,v,h]=r.points[i],dx=u-x,dz=v-z,L=Math.hypot(dx,dz)
      if(!L)continue
      let t0=0,t1=L
      for(const [start,l,lo,hi] of [[x,dx,W+4,E-4],[z,dz,N+4,S-4]]){
        if(!l){if(start<lo||start>hi)t1=0;continue}
        const a=(lo-start)*L/l,b=(hi-start)*L/l
        t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))
      }
      if(t0>=t1)continue
      const step=(t,d)=>[x+(dx*t-dz*d)/L,z+(dz*t+dx*d)/L],a=Math.atan2(-dz,dx)
      const [X,Z]=step((t0+t1)/2,0),deck=highway||train,Y=deck?(y+h)*.5:r.id==='cape-main'?.083:.063
      function strip(c,d,w,b,o,l=t0,k=t1){
        if(k<=l)return
        const [U,V]=step((k+l)*.5,d)
        const g=new T.BoxGeometry(k-l+.017,b,w)
        if(deck)g.rotateZ(Math.atan2(h-y,L))
        mesh(g,c,U,Y+o,V,a)
      }
      if(deck)strip('#aaa99f',0,width+.302,.586,-.365)
      else strip(walk,0,width+2*r.sidewalk,.056,-.049)
      strip(train?'#687579':road,0,width,.069,-.035)
      for(const s of sides){
        const offset=s*(q-.171)
        if(s<0&&r.id===drive.road&&dx>0&&Z>13&&Z<33){
          const t=X=>(X-cx-step(0,offset)[0])*L/dx
          strip(white,offset,.082,.011,.009,t0,Math.min(t1,t(drive.left)))
          strip(white,offset,.082,.011,.009,Math.max(t0,t(drive.right)),t1)
        }else strip(white,offset,.082,.011,.009)
        if(deck)strip('#e5e1d3',s*(q-.071),.171,.608,.247)
        if(train)for(const e of sides)strip(silver,1.17*s+.615*e,.107,.127,.163)
      }
      if(!train){
        for(let t=-dist%3.717;t<t1-t0;t+=3.717)strip('#ffedbd',0,.093,.014,.014,t0+Math.max(0,t),Math.min(t0+t+1.571,t1))
        if(highway)strip('#c6c7c5',0,.22,.55,.18)
      }
      if(deck&&dist>=pier){
        box('#b7b4aa',X,Y/2-.697,Z,1.285,Y+.112,1.817,a)
        box('#c9c7b9',X,Y-.918,Z,1.887,.716,width*.81,a)
        pier=dist+14
      }
      dist+=t1-t0
    }
  }
  for(const r of roadList.filter(r=>!r.id.startsWith('hw-')))pavement(r)
  layer('transport')
  for(const r of roadList.filter(r=>r.id.startsWith('hw-')))pavement(r,true)
  pavement({points:rail.points.map(([x,z,y])=>[...at(x,z),y])},false,true)
  for(const stop of bus){
    const [x,z]=at(stop.x,stop.z)
    if(x>E-2||z>S-3)continue
    const a=z>37?pi:0
    cyl(ink,x,1.36,z,.069,2.659)
    box(navy,x,2.368,z,2.32,.695,.151)
    sign(stop.name,x,2.368,z+.082*Math.cos(a),2.274,.614,a,navy,white)
    person(x+.742,.079,z+.329,a,'#ae6e4b')
  }
  layer('site')
  for(let x=-48;x<43;x+=4.671)tree(x,.027,strand(x)+3.806,2.617+.514*Math.sin(x),Math.round(53+x))
  for(const [x,z,i] of [[-17.821,-18,1],[-11,-18,2],[7,-17.126,3],[26,-14,2],[-6.364,18.131,3],[8.37,13.785,1],[15.673,12.064,2],[-25.754,19.591,2]])person(x,.062,z,i*pi*.5,['','#ae6e4b',olive,navy][i],false,i)
  for(let i=0;i<7;i++)tree(-30.126+.748*Math.sin(i),.026,-9.71+3.89*i,3.525+i*.085,i)
  for(const x of [-27.251,30.221,37.74,-16.354,20.22])tree(x,.051,x<0?30.263:21.043,4.453,Math.floor(x+33))
  // Current houses are separated from neighbours for the in-place changeover.
  for(const f of buildings){
    const {w,d,h,floors}=f,[x,z]=at(f.x+w/2,f.z+d/2)
    if(x-w/2<W||x+w/2>E||z-d/2<N||z+d/2>S)continue
    const old=replace.some(b=>b.id===f.id)
    layer(old?'original':z<14?'village':'nearby')
    const roof=old?'#c66239':'#bd7452',wall=old?'#f1dfc6':'#e9d9c4'
    box(wall,x,h/2,z,w,h,d)
    for(const s of sides){
      for(const a of [s*pi/2,s===1?0:pi]){
        const k=Math.abs(a)===pi/2,wid=k?d:w,dep=k?w:d,g=frame(x,0,z,a)
        for(let m=0;m<floors;m++){
          const n=Math.floor(wid/2.66)
          for(let j=0;j<n;j++){
            const u=wid*((j+.5)/n-.5)
            g.b('#55727a',u,1.625+m*3.2,dep/2+.025,1.689,1.491,.071)
            g.b('#e5d8bf',u,1.625+m*3.2,dep/2+.074,.053,1.49,.063)
            g.b(white,u,.829+m*3.2,dep/2+.094,1.839,.127,.231)
          }
        }
      }
      const g=new T.BoxGeometry(w+.222,.197,d/2+.231).rotateX(s*.099)
      mesh(g,roof,x,h+.21+d*.026,z+s*d/4)
    }
    box('#857268',x,1.39,z+d/2+.099,1.84,2.761,.19)
    box('#437b74',x,2.802,z+d/2+.4,w*.63,.24,.884)
  }
  layer('original')
  for(const [x,z] of [[-21,-9],[-15,-5],[-12,-8],[-7,-7],[1,-8],[18,-10]])tree(x,.038,z,3.412,Math.abs(x))
  layer('border')
  for(const [i,A] of plot.entries()){
    const [x,z]=local(A),[u,v]=local(plot[(i+1)%plot.length])
    box('#f68d31',(x+u)/2,.252,(z+v)/2,Math.abs(u-x)+.217,.052,Math.abs(v-z)+.217)
  }
}
