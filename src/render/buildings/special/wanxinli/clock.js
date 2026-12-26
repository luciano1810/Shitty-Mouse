// 游戏内西关站的钟表修配廊、检修梯前室与报时机房。位置沿用城市的米制坐标。
// 站厅和检修楼梯各自保留原有通行控制，钟楼只装配两端平台和室内陈设。
function wanxinliClock(kit){
  'use strict'
  const {T,p,box,cyl,mesh,beam,sign,part}=kit
  const {ivory,porcelain,pine,brass,ink,gold,jade,wood,light}=p
  const H=22.35,floor=26.60,pi=Math.PI,tau=2*pi
  const iron='263b40',steel='93a7a0',bronze='95582b',honey='e4a349',shine='ffe099'
  const slab=(x0,x1,z0,z1,y,c,h=.22)=>box(c,(x0+x1)/2,y-h/2,(z0+z1)/2,x1-x0,h,z1-z0)
  const axle=(c,x,y,z,r,len,n=16)=>mesh(new T.CylinderGeometry(r,r,len,n).rotateX(pi/2),c,x,y,z)
  const ring=(c,x,y,z,r,t,horizontal=false,n=24)=>
    mesh(new T.TorusGeometry(r,t,5,n),c,x,y,z,0,0,horizontal?pi/2:0)
  const lot=kit.city.getBuilding(kit.city.stationIndex.hubs.get('west').buildingId)
  const shop=lot.floors[4],stair=lot.serviceCore.stairs
  const back=stair.y-stair.h/2,front=stair.y+stair.h/2

  part('workshop',null,()=>{
    slab(217.2,230,81.68,back,H,'d9b990',.24)
    slab(217.2,227,back,89.34,H,'d9b990',.24)
    for(let i=0;i<11;i++){
      const z=82.58+i*.57,w=z<back?12.69:9.76
      box('bd986e',217.235+w/2,H+.004,z,w,.007,.018)
    }
    for(const [l,r] of [[217.28,222.69],[224.37,227.1]]){
      box(jade,(l+r)/2,H+.54,89.26,r-l,1.08,.13)
      box(gold,(l+r)/2,H+1.08,89.26,r-l,.064,.18)
    }
    for(let i=0;i<=4;i++)box(pine,217.25+i*3.17,H+.5,82.30,.124,1,.146)
    box(pine,223.59,H+.984,82.30,12.82,.074,.16)
    for(const {x,seat} of shop.desks){
      // 每个工作位后方都有自己的收件格，铜夹下留着几张待取修理单。
      box(wood,x,H+1.8,82.43,3.97,1.57,.152)
      for(let i=0;i<6;i++)for(let j=0;j<3;j++){
        const u=x+(i-2.5)*.64,h=H+1.314+j*.491
        box((i+j)%2?'af7243':'995832',u,h,82.526,.593,.445,.046)
        box(brass,u,h+.045,82.566,.254,.094,.047)
        if((2*i+j+Math.floor(x))%5<2){
          box('f4ddaf',u,h-.079,82.571,.169,.206,.018)
          for(let k=0;k<3;k++)box(k?ink:bronze,u,h-.041-k*.04,82.583,.126,.01,.008)
        }
      }
      box(wood,x,H+.46,85.12,4.32,.92,.96)
      box(ink,x,H+.965,85.12,4.53,.09,1.11)
      box(brass,x,H+.957,85.675,4.53,.024,.016)
      for(const t of [-1,0,1]){
        const u=x+t*1.35
        for(const row of [.255,.676]){
          box('995832',u,H+row,85.603,1.285,.372,.028)
          box(ink,u,H+row,85.628,.35,.122,.034)
          box(gold,u,H+row+.025,85.652,.27,.044,.041)
        }
      }
      // 东凳让开外廊转角，手推车可以绕过梯井背面。
      cyl(wood,seat,H+.096,86.31,.34,.192)
      cyl(bronze,seat,H+.413,86.31,.113,.481)
      ring(brass,seat,H+.348,86.31,.276,.022,true,12)
      for(const k of [-1,1])box(wood,seat+k*.175,H+.348,86.31,.189,.041,.041)
      cyl(wood,seat,H+.643,86.31,.372,.072)
      cyl(jade,seat,H+.723,86.31,.395,.096)
      for(const k of [-1,1]){
        const u=x+k*1.989
        cyl(brass,u,H+1.56,84.82,.023,1.09)
        beam(brass,[u,H+2.10,84.82],[u-k*.27,H+2.28,85.14],.045)
        cyl(pine,u-k*.27,H+2.185,85.14,.189,.19,.066)
        cyl(light,u-k*.27,H+2.085,85.14,.16,.032)
      }
    }
    const hours=shop.hours.map(t=>CityTime.clock(t/60)).join(' – ')
    box(wood,223.43,H+1.99,82.47,2.04,1.03,.114)
    sign('凭单取表',223.43,H+2.167,82.541,1.945,.518,0,pine,light)
    sign(hours,223.43,H+1.731,82.541,1.945,.332,0,ivory,ink)
    box(wood,227.7,H+1.041,85.557,1.058,.058,.208)
    box(brass,227.7,H+1.246,85.584,1.023,.389,.056)
    for(const x of [218.12,221.68])box(brass,x,H+1.61,89.21,.05,2.47,.06)
    box(pine,219.9,H+2.04,89.2,4.16,.786,.1)
    sign('西 关　钟 表 修 配',219.9,H+2.04,89.13,4.1,.73,pi,pine,light)
    sign('西 关　钟 表 修 配',219.9,H+2.04,89.27,4.1,.73,0,pine,light)

    // 站厅从西侧进入检修梯前室。不在楼梯前沿或接驳门槛横放栏杆。
    slab(227,230,back,94.5,H,ivory)
    for(const x of [227.05,228,229,229.95])box(ink,x,H+.53,94.44,.084,1.06,.084)
    for(const h of [.22,.63,1.06]){
      box(h>1?gold:pine,228.5,H+h,94.44,2.98,.08,.09)
      box(h>1?gold:pine,227.05,H+h,91.96,.084,.08,1.92)
      box(pine,227.05,H+h,94.29,.084,.08,.34)
    }
    for(const v of [front+.04,91.96,92.89])box(ink,227.05,H+.53,v,.084,1.06,.084)
    box(ink,229.95,H+.53,93.04,.084,1.06,.084)
    box(ink,227.05,H+.53,94.12,.084,1.06,.084)
  })

  for(const [label,flag] of [['营业中','shopOpen'],['暂停收件','shopClosed']]){
    part(flag,null,()=>sign(label,227.7,H+1.25,85.62,.96,.31,0,pine,light))
  }
  wanxinliWorktops(kit,H)
  part('watchPieces',null,()=>{
    // 一只铜壳座钟翻过柜沿。落点在原工作位前方，与另一侧收件台无关。
    const u=221.6,v=86.142
    cyl(bronze,u,H+.095,v,.227,.158,.207,24)
    cyl(iron,u,H+.176,v,.156,.016,.165,20)
    cyl(gold,u,H+.19,v,.053,.026,.044,8)
    box(wood,u+.062,H+.056,v-.252,.566,.081,.154,-.16)
    for(let i=0;i<7;i++){
      const a=i*2.4,d=.253+.024*i
      mesh(new T.CylinderGeometry(.088,.068,.014,5,1,false,0,1.5),i%3?porcelain:brass,
        u+d*Math.sin(a),H+.019,v+d*Math.cos(a),a)
    }
    box(iron,u-.32,H+.02,v-.12,.017,.013,.207,.6)
    box(iron,u+.29,H+.02,v+.088,.017,.013,.16,-.4)
  })

  const x=223.55,z=91.13,y=floor
  part('room',null,()=>{
    // The standard 3 × 4 m stair owns the whole opening, including the side walls.
    slab(217.12,227,86.3,95.94,y,wood)
    slab(227,230,86.3,back,y,wood)
    slab(227,230,front,95.94,y,wood)
    for(let i=0;i<=20;i++){
      const v=86.56+i*.45,l=v+.21>back&&v-.21<front?9.74:12.72
      box('d2a16b',217.26+l/2,y+.002,v,l,.013,.421)
    }
    for(const k of [-1,1]){
      box(ivory,k>0?230.149:x-6.26,30.51,z,.31,7.86,9.5)
      for(const v of [87.73,89.96,92.19,94.42]){
        if(k>0 && v>back && v<front)continue
        const u=k>0?229.97:x-6.078
        box(jade,u,30.5,v,.12,5.97,1.84)
        for(let i=-1;i<=1;i++)box('95aaa0',u-.09*k,30.48,v+i*.537,.087,5.45,.431)
        for(let j=-2;j<=2;j++)box(ink,u-.15*k,30.5+j,v,.051,.087,1.74)
      }
    }
    box('c88e5a',x,30.51,95.69,12.48,7.87,.28)
    for(let i=-3;i<=3;i++){
      const u=x+1.8*i
      box(wood,u,30.54,95.47,.168,7.86,.189)
      box(jade,u,31.43,95.33,1.46,4.28,.157)
      for(const j of [-1,0,1])box('69928c',u+j*.407,31.42,95.21,.352,3.93,.099)
      for(let j=-1;j<=1;j++)box(brass,u,31.57+j*1.01,95.14,1.32,.048,.058)
    }
    for(const h of [27.08,28.78,33.95])box(pine,x,h,95.26,12.43,.192,.196)
    for(const u of [218.55,222.83,226.93]){
      beam(ink,[u,34.15,95.33],[u,33.59,94.64],.094)
      cyl(pine,u,33.52,94.64,.348,.225,.115)
      cyl(light,u,33.37,94.64,.254,.094)
    }
  })
  part('tower',null,()=>{
    // Fluted corner piers frame a deep enamel face. No separate tower on the plaza.
    box(ivory,x,30.49,86.34,12.72,7.85,.4)
    for(const k of [-1,1]){
      box(pine,x+k*4.69,30.68,86.07,2.277,6.51,.22)
      for(let j=-2;j<=2;j++){
        const u=x+k*4.69+j*.412
        box('95aaa0',u,30.67,85.928,.32,6.05,.12)
        box(brass,u-.17,30.68,85.798,.084,6.18,.196)
      }
      for(const v of [86.49,95.66]){
        const u=x+k*6.28
        box(ivory,u,30.67,v,.746,8.26,.73)
        for(const s of [-1,1])box(brass,u+s*.22,30.44,v-.392,.071,7.38,.058)
        for(const yy of [27.14,33.96])box(pine,u,yy,v,.909,.61,.971)
      }
      for(let j=0;j<4;j++){
        const v=87.77+j*2.211
        box(pine,k>0?230.37:x-6.45,30.54,v,.116,5.98,1.746)
        for(let i=-1;i<=1;i++)box('86a297',k>0?230.476:x-6.556,30.54,v+i*.499,.107,5.47,.418)
        for(const h of [28.44,30.44,32.44])box(gold,k>0?230.55:x-6.63,h,v,.064,.096,1.722)
      }
    }
    for(const [cy,w,d,c,th] of [[26.59,13.69,10.48,ink,.37],[26.94,13.55,10.36,gold,.136],
      [34.22,13.53,10.37,ivory,.42],[34.54,14.09,10.95,pine,.32],[34.78,14.26,11.12,gold,.148]])
      if(cy<28){
        for(const k of [-1,1]){
          box(c,x,cy,z+k*(d/2-.18),w,th,.36)
          box(c,x+k*(w/2-.18),cy,z,.36,th,d-.72)
        }
      }else box(c,x,cy,z,w,th,d)
    function disc(c,r,dist,n=48){
      axle(c,x,30.62,dist,r,.106,n)
    }
    disc('824c2a',3.627,86.079,8);disc(gold,3.487,85.969,8)
    disc(pine,3.18,85.853);disc(brass,3.045,85.747);disc(light,2.88,85.64)
    for(let i=0;i<60;i++){
      const a=i*pi/30
      box(i%5?brass:pine,x+Math.sin(a)*2.56,30.62+Math.cos(a)*2.56,85.54,
        i%5?.036:.141,i%5?.196:.459,.071,0,-a)
    }
    // Hipped green-tile roof with a small daylight lantern. The apron and
    // perimeter seams share their four corners instead of four detached roofs.
    function hip(y0,w,d,h,a,b){
      const corners=(w,d,y)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x+u,y,z+v])
      const lo=corners(w,d,y0),hi=corners(a,b,y0+h)
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        const v=[lo[i],hi[i],hi[j],lo[i],hi[j],lo[j]]
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));g.computeVertexNormals()
        mesh(g,pine,0,0,0)
        beam(gold,lo[i],hi[i],.147)
        const pt=(arr,t)=>arr[i].map((v,k)=>v*(1-t)+arr[j][k]*t)
        for(let k=1;k<24;k++)beam(jade,pt(lo,k/24),pt(hi,k/24),.071)
      }
    }
    hip(34.82,7.18,5.62,2.49,3.61,2.34)
    box(ink,x,37.54,z,7.22,.53,4.69)
    for(let k=-5;k<=5;k++)for(const v of [-1,1])box(light,x+k*.6,37.55,z+2.352*v,.43,.32,.065)
    hip(37.8,3.82,2.63,1.14,2.03,.077)
    box(brass,x,38.96,z,4.3,.145,.19)
    for(const k of [-1,1])cyl(gold,x+2.049*k,39.14,z,.14,.597,.032)
  })
  // Both hands start at twelve. Looking south at the north face, +Z is clockwise.
  for(const [id,len,thick,v] of [['hour',1.65,.194,85.429],['minute',2.205,.122,85.333]]){
    part(id,[x,30.62,v],()=>{
      box(ink,x,30.62+(len-.372)/2,v,thick,len+.372,.109)
      box(pine,x,30.62+len,v,thick*1.72,thick*1.72,.082,0,pi/4)
      axle(brass,x,30.62,v-.087,.223,.106,20)
    })
  }

  const gearA=[222.27,30.26,91.35],gearB=[224.67,30.26,91.35]
  const jam=[223.71,30.26,91.13],weight=[226.32,30.45,90.64]
  const bell=[219.27,32.87,91.32],hammer=[219.27,32.03,91.32]
  const sheave=[225.64,32.87,90.64],cord='ad6a36'
  const sphere=(c,x,y,z,a,b=a,d=a)=>mesh(new T.SphereGeometry(1,10,7).scale(a,b,d),c,x,y,z)
  function plate(shape,c,x,y,z,depth,angle=0){
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:8})
    mesh(geometry.translate(0,0,-depth/2),c,x,y,z,0,angle)
  }

  part('machine',null,()=>{
    // A cast-iron bed carries the two rear bearings. The bell hangs between
    // the west standards, and the winding pulley is cantilevered to the east.
    for(const x of [217.96,220.60,225.78]){
      box(iron,x,floor+.15,92.04,.68,.30,1.55)
      box(brass,x,floor+.33,92.04,.54,.086,1.40)
      box(pine,x,30.14,92.31,.31,6.91,.42)
      box(gold,x,30.17,92.085,.055,6.49,.04)
      for(const y of [27.12,28.34,32.32,33.23]){
        box(ink,x,y,92.31,.41,.22,.51)
        axle(honey,x,y,92.037,.072,.09,6)
      }
      beam(pine,[x,32.56,92.3],[x,33.34,91.02],.18)
      box(ink,x,33.43,91.83,.37,.34,1.95)
      for(const k of [-1,1])axle(steel,x+k*.178,floor+.174,91.25,.055,.065,6)
    }
    box(ink,222.27,33.45,92.35,9.13,.39,.48)
    box(gold,222.27,33.60,92.085,9.12,.072,.05)
    box(pine,219.27,33.40,91.32,2.99,.38,.33)
    for(const k of [-1,1]){
      const x=219.27+k*.38
      box(iron,x,33.07,91.32,.14,.70,.25)
      axle(gold,x,32.87,91.32,.133,.37,8)
      beam(ink,[219.27+k*.47,33.3,92.3],[219.27+k*1.33,32.40,92.3],.15)
    }
    box(iron,223.19,30.26,92.32,5.39,.46,.49)
    for(const [x,y] of [gearA,gearB]){
      beam(pine,[x,30.24,92.3],[x-.74,28.26,92.3],.16)
      beam(pine,[x,30.24,92.3],[x+.74,28.26,92.3],.16)
      axle(bronze,x,y,92.05,.46,.42)
      axle(iron,x,y,91.94,.308,.64)
    }
    // Winding cabinet, oil cups and a scale along the fall of the weight.
    box(ink,223.17,28.23,92.21,5.52,.31,.61)
    box(wood,223.15,27.42,92.04,4.33,1.5,.99)
    for(const y of [26.74,28.12])box(bronze,223.15,y,92.03,4.61,.145,1.22)
    for(const x of [221.62,224.68]){
      box(ink,x,27.42,91.528,.86,1.06,.08)
      for(let i=0;i<6;i++)box(steel,x,27.07+i*.14,91.47,.63,.05,.05)
      cyl(honey,x,28.35,91.83,.142,.32,.18)
      cyl(brass,x,28.54,91.83,.10,.10)
    }
    box(gold,223.15,27.44,91.47,1.94,.79,.12)
    sign('西关站  ·  机械钟',223.15,27.53,91.397,1.81,.39,pi,ink,light)
    sign('检修前请锁定重锤',223.15,27.21,91.396,1.58,.19,pi,gold,ink)
    // 铺开的帆布工具卷。扳手和备用套筒在同一个作业面上。
    box('766f51',223.47,floor+.018,90.66,1.465,.018,.907)
    for(const k of [-1,1])box('af9362',223.47,floor+.03,90.66+k*.41,1.457,.01,.025)
    mesh(new T.CylinderGeometry(.061,.061,.91,10).rotateX(pi/2),'998663',222.798,floor+.07,90.66)
    for(let i=0;i<4;i++){
      const z=90.39+i*.169,r=.047+i*.008
      cyl(steel,222.99,floor+.071,z,r,.086,r,10)
      cyl(iron,222.99,floor+.116,z,r*.72,.008,r*.72,6)
    }
    for(let i=0;i<2;i++){
      box(steel,223.2+i*.122,floor+.048,90.75,.031,.027,.532)
      box(i?wood:iron,223.2+i*.122,floor+.057,90.455,.077,.062,.229)
    }
    box(ink,226.43,29.78,92.35,.55,6.24,.15)
    for(let i=0;i<=24;i++){
      const w=i%4?.22:.42
      box(i%4?steel:gold,226.20+w/2,26.90+i*.24,92.25,w,.046,.049)
    }
    cyl(iron,weight[0],floor+.038,weight[2],.58,.076)
    cyl(bronze,weight[0],floor+.089,weight[2],.485,.026)
    box(pine,225.64,33.43,91.54,.29,.28,2.14)
    box(iron,225.64,33.10,90.92,.25,.78,.16)
    axle(iron,...sheave,.677,.22,32)
    ring(brass,...sheave,.606,.064)
    axle(gold,sheave[0],sheave[1],sheave[2]-.10,.21,.24,10)
    axle(iron,sheave[0],sheave[1],sheave[2]-.23,.115,.046,6)
  })
  function gear(id,pivot,count,phase,face,spokes){
    const [x,y,z]=pivot
    part(id,pivot,()=>{
      // Same module, matched pitch radii. At rest a tooth of A faces a gap of B.
      const r=count*.06,base=r*Math.cos(pi/9),root=r-.129,tip=r+.103
      const inv=a=>Math.tan(a)-a
      const flank=radius=>pi/(2*count)+inv(pi/9)-inv(Math.acos(Math.min(1,base/radius)))-.004
      const wheel=new T.Shape()
      for(let i=0;i<count;i++){
        const a=phase+i*tau/count
        for(const s of [-1,1]){
          const samples=[root,Math.max(root,base),r,tip]
          if(s===1)samples.reverse()
          for(const radius of samples){
            const b=a+s*flank(radius)
            wheel[!i&&s===-1&&radius===root?'moveTo':'lineTo'](radius*Math.cos(b),radius*Math.sin(b))
          }
        }
      }
      wheel.closePath()
      const cut=new T.Path()
      cut.absarc(0,0,root-.135,0,tau,true)
      wheel.holes.push(cut)
      plate(wheel,face,x,y,z,.39)
      ring(shine,x,y,z-.19,root-.044,.024,false,32)
      ring(bronze,x,y,z-.19,root-.123,.021,false,32)
      for(let i=0;i<spokes;i++){
        const a=i*tau/spokes+phase,cs=Math.cos(a),sn=Math.sin(a)
        const reach=root-.085
        box(face,x+reach*.5*cs,y+reach*.5*sn,z,reach,.148,.244,0,a)
        box(bronze,x+reach*.5*cs,y+reach*.5*sn,z-.127,reach-.055,.038,.018,0,a)
        axle(iron,x+reach*cs,y+reach*sn,z-.20,.046,.045,6)
      }
      axle(bronze,x,y,z,.33,.58)
      axle(face,x,y,z-.23,.268,.23)
      axle(iron,x,y,z-.36,.143,.14,8)
      axle(shine,x,y,z-.44,.073,.03,6)
      if(id==='gearB'){
        axle(ink,x,y,90.787,.308,.35)
        ring(brass,x,y,90.55,.303,.04)
        axle(brass,x,y,90.559,.276,.079)
        axle(iron,x,y,90.50,.136,.099,6)
      }
    })
  }
  gear('gearA',gearA,24,0,honey,8)
  gear('gearB',gearB,16,pi/16,'c38145',6)

  part('rope',null,()=>{
    for(const [x,bottom] of [[224.96,gearB[1]],[weight[0],weight[1]+.84]]){
      cyl(cord,x,(bottom+sheave[1])/2,weight[2],.055,sheave[1]-bottom,.055,9)
      for(let y=bottom+.075;y<sheave[1];y+=.205)cyl('dfae66',x,y,weight[2],.059,.036,.059,8)
    }
    mesh(new T.TorusGeometry(.68,.055,7,24,pi),cord,...sheave)
    // The pull-cord is reachable from the floor beside the winding drum.
    cyl(cord,226.32,29.88,89.925,.036,4.8,.036,8)
    beam(cord,[226.32,32.28,89.925],[226.32,32.28,90.64],.065)
    ring(brass,226.32,27.345,89.925,.145,.043,false,12)
  })
  part('weight',weight,()=>{
    const [x,y,z]=weight
    cyl(iron,x,y,z,.408,1.30,.408,24)
    for(const k of [-1,1]){
      cyl(gold,x,y+k*.58,z,.453,.185,.453,24)
      cyl(brass,x,y+k*.698,z,.372,.06,.372,24)
    }
    for(let i=0;i<12;i++){
      const a=i*tau/12
      cyl('53665f',x+.407*Math.sin(a),y,z+.407*Math.cos(a),.023,.92,.023,6)
    }
    ring(brass,x,y+.827,z,.127,.051,false,16)
    cyl(cord,x,y+.968,z,.089,.15)
    axle(bronze,x,y,z-.39,.256,.124)
    axle(gold,x,y,z-.464,.188,.047,8)
    axle(iron,x,y,z-.49,.088,.03,6)
  })
  part('jam',jam,()=>{
    const body='536067',edge='ad583c',angle=.665,[x,y,z]=jam
    const jaw=new T.Shape()
    const contour=[[-.097,-1.26],[-.092,-.36],[-.28,-.15],[-.32,.123],
      [-.165,.283],[-.165,.022],[0,-.079],[.165,.022],[.165,.283],
      [.32,.123],[.28,-.15],[.092,-.36],[.097,-1.26]]
    for(const [i,[a,b]] of contour.entries())jaw[i?'lineTo':'moveTo'](a,b)
    jaw.closePath()
    plate(jaw,body,x,y,z,.173,angle)
    const xy=t=>[x+Math.sin(angle)*t,y-Math.cos(angle)*t]
    box(edge,...xy(.79),z-.093,.077,.72,.026,0,angle)
    ring(body,...xy(1.395),z,.159,.086,false,16)
    ring(edge,...xy(1.395),z-.059,.155,.024,false,16)
  })
  // 约八十厘米长的检修扳手。
  kit.parts.jam.scale.setScalar(.46)
  part('bell',bell,()=>{
    const [x,y,z]=bell
    box(bronze,x,y,z,.91,.201,.27)
    ring(gold,x,y-.22,z,.259,.087,false,24)
    // Return the lip up the inside, leaving the mouth open around the clapper.
    const shape=[[1.22,-2.48],[1.21,-2.33],[1.07,-2.24],[.92,-2.04],
      [.79,-1.44],[.72,-.912],[.63,-.729],[.39,-.582],[.235,-.526],
      [.222,-.389],[.08,-.392],[.08,-.668],[.46,-.752],[.60,-.99],
      [.692,-1.49],[.829,-2.07],[.944,-2.29],[1.074,-2.48],[1.22,-2.48]]
    mesh(new T.LatheGeometry(shape.map(([r,h])=>new T.Vector2(r,h)),32),honey,x,y,z)
    for(const [r,h,t,c] of [[1.192,-2.45,.07,bronze],[1.206,-2.373,.051,shine],
      [.997,-2.122,.043,bronze],[.797,-1.45,.033,brass],[.754,-1.12,.04,shine],
      [.698,-.854,.037,bronze],[.263,-.55,.057,shine]])ring(c,x,y+h,z,r,t,true)
    for(let i=0;i<12;i++){
      const a=tau*i/12
      sphere(brass,x+.852*Math.sin(a),y-1.79,z+.852*Math.cos(a),.09,.136,.09)
    }
  })
  // 拉索由摆锤释放。掉锤后，断开的拉索不再挡住地面。
  part('pull',null,()=>{
    cyl(cord,219.27,28.42,91.32,.022,1.97,.022,9)
    ring(gold,219.27,27.31,91.32,.144,.029,false,16)
  })
  part('hammer',hammer,()=>{
    const [x,y,z]=hammer
    axle(ink,x,y,z,.121,.414,10)
    cyl(iron,x,y-1.04,z,.063,2.08)
    sphere(bronze,x,y-2.09,z,.276,.286,.276)
    cyl(gold,x,y-2.09,z,.287,.092)
    cyl(iron,x,y-2.36,z,.089,.222)
    ring(brass,x,y-2.57,z,.135,.041,false,16)
  })
}

// State and time come from the venue. No simulation callbacks, accounting or
// wall-clock timers here. Re-entering the room samples the same settled pose.
function wanxinliClockPose(parts,state,now,liveHour){
  const {hits}=state
  const weightAt=hits.weight??Infinity,jamAt=hits.jam??Infinity
  const cut=now>=weightAt,locked=now>=jamAt
  const drop=Math.max(0,Math.min(1,(now-weightAt)/.79))
  const spin=Math.max(0,Math.min(1,(Math.min(now,jamAt)-weightAt)/.79))
  const lock=now-jamAt
  const recoil=locked&&lock<1.4?Math.sin(lock*27)*Math.exp(-5*lock):0
  // Stop the hands at the first loss of drive. If the wrench was first,
  // the weight is still free to fall but there is no angular impulse.
  const hour=(cut||locked?state.clockHour:null)??liveHour??state.clockHour??0
  const angle=hour*(2*Math.PI)-4.2*spin*spin-recoil*.28
  parts.minute.rotation.z=angle
  parts.hour.rotation.z=angle/12
  parts.gearA.rotation.z=-angle
  parts.gearB.rotation.z=angle*1.5
  parts.weight.position.y=30.45-3.02*drop*drop
  parts.rope.visible=!cut

  const lift=locked?Math.min(lock/.48,1):0
  parts.jam.position.set(223.71,26.677+3.583*lift+.78*Math.sin(lift*Math.PI),90.84+.29*lift)
  parts.jam.rotation.set((1-lift)*Math.PI/2,0,recoil*.09)
  const strike=Math.max(0,now-(hits.hammer??Infinity))
  const chime=now-(state.chimedAt??-Infinity)
  const swing=chime<1.6&&hits.hammer==null?Math.sin(chime*10.4)*Math.exp(-2.5*chime):0
  parts.pull.visible=hits.hammer==null
  parts.pull.position.x=.644*swing
  const fall=Math.max(0,Math.min(1,(strike-1.18)/.768))
  parts.bell.rotation.z=hits.hammer==null?.034*swing:strike<4?.092*Math.sin(strike*11)*Math.exp(-strike*1.32):0
  // The released clapper hits the floor on its pull ring, tips over, then
  // rests on the ball, keeping the long shaft above the floorboards.
  const tip=Math.min(1,Math.max(0,(strike-1.948)/.54))
  const tilt=tip*tip*Math.PI/2
  parts.hammer.rotation.set(tilt,0,hits.hammer==null?.24*swing:strike<1.18?.55*Math.sin(strike*13)*Math.exp(-strike*.87):0)
  parts.hammer.position.z=91.32-2.705*Math.sin(tilt)
  parts.hammer.position.y=tip>0?
    26.609+Math.max(2.705*Math.cos(tilt)+.041,2.09*Math.cos(tilt)+.287):
    32.03-2.675*fall*fall

  // 越过柜沿后按重力下落，砸地时换成同位置的破件。
  const elapsed=Math.max(0,now-(hits.watches??Infinity))
  const edge=Math.min(1,elapsed/.28),t=Math.min(.426,Math.max(0,elapsed-.28))
  parts.watches.rotation.x=edge*.83+t*1.74
  parts.watches.position.set(221.6,23.36+.05*Math.sin(edge*Math.PI)-4.905*t*t,85.41+.29*edge+.45*t)
  parts.watches.visible=t<.426
  parts.watchPieces.visible=!parts.watches.visible
}
