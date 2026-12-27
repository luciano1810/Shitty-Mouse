'use strict'

// 设计稿和互动观景镜共用同一套支架、转轴和双筒镜头。
function observationBinoculars({d,b,tube}){
  const ink='#173840',metal='#899ba1',blue='#185761',brass='#dfa759',cream='#fff3d7',sky='#85bcb9',red='#db522d'
  d(ink,0,.042,0,.315,.084,20)
  d(metal,0,.108,0,.19,.063)
  d(blue,0,.631,0,.105,1.015)
  d(brass,0,.27,0,.111,.073)
  d(brass,0,1.12,0,.13,.13)
  b(ink,0,1.215,0,.44,.085,.145)
  for(const s of [-1,1]){
    b(blue,s*.208,1.35,0,.062,.30,.133)
    tube(brass,[s*.163,1.46,0],[s*.253,1.46,0],.064,10)
    tube(ink,[s*.245,1.46,0],[s*.25,1.35,-.23],.028)
    tube(ink,[s*.055,1.486,-.34],[s*.055,1.47,-.19],.042)
    tube(cream,[s*.083,1.47,-.209],[s*.083,1.427,.225],.087,12)
    tube(ink,[s*.083,1.427,.222],[s*.083,1.42,.277],.09,12)
    tube(sky,[s*.083,1.422,.275],[s*.083,1.42,.282],.076,12)
  }
  b(red,0,1.49,0,.042,.092,.21)
}

// Three public floors. The shaft, glazing, structural slabs and parapet belong to tower.js.
function tvTowerGalleries({T,city,layer,mesh,box,cyl,rod,sign,person,levels,playable,fixture=()=>{}}){
  const PI=Math.PI,deg=PI/180,sides=[-1,1]
  const ink='#173840',blue='#185761',jade='#428981',sky='#85bcb9',cream='#fff3d7',pearl='#f7f4e6'
  const oak='#c38650',brass='#dfa759',elm='#975836',bronze='#815132',red='#db522d',honey='#ffcd73'
  const dark='#333842',metal='#899ba1',skin='#cf9065',soil='#604335',leaf='#38765b'
  // The local +z axis points toward the windows, +x is tangent to the ring.
  function frame(theta,r,y,turn=0){
    const yaw=PI/2-theta+turn,x=r*Math.cos(theta),z=r*Math.sin(theta)
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const p=(u,h,v)=>[x+c*u+s*v,y+h,z-s*u+c*v]
    return {p,yaw,
      b:(col,u,h,v,w,t,d,a=0)=>box(col,...p(u,h,v),w,t,d,yaw+a),
      d:(col,u,h,v,rad,t,n=12)=>cyl(col,...p(u,h,v),rad,t,n),
      tube:(col,a,b,rad,n=7)=>rod(col,p(...a),p(...b),rad,n),
      form:(g,col,u,h,v)=>mesh(g,col,...p(u,h,v),yaw),
      guest:(u,v,col,angle=0)=>person(...p(u,0,v),yaw+angle,col)
    }
  }
  const radial=(a,r,h)=>[r*Math.cos(a),h,r*Math.sin(a)]
  function arc(col,lo,hi,inner,outer,y,h,n=24){
    const shape=new T.Shape()
    shape.absarc(0,0,outer,-lo,-hi,true)
    shape.absarc(0,0,inner,-hi,-lo,false)
    shape.closePath()
    mesh(new T.ExtrudeGeometry(shape,{depth:h,curveSegments:n,bevelEnabled:false}).rotateX(-PI/2),col,0,y,0)
  }
  function seat(theta,r,y,angle){
    const l=theta-angle,u=theta+angle
    arc(ink,l+.03,u-.03,r-.18,r+.18,y,.33,6)
    for(let i=-2;i<=2;i++)arc(i%2?oak:elm,l,u,r+i*.109-.05,r+i*.109+.05,y+.33,.11,7)
    for(const a of [l+.05,theta,u-.05]){
      const {b}=frame(a,r,y)
      b(ink,0,.516,.222,.052,.228,.052)
    }
    arc(oak,l,u,r+.19,r+.26,y+.61,.185,7)
    arc(brass,l,u,r+.18,r+.26,y+.795,.022,7)
  }
  function plant(theta,r,y){
    const {form,d,tube}=frame(theta,r,y)
    form(new T.CylinderGeometry(.292,.2,.46,10),cream,0,.23,0)
    d(elm,0,.045,0,.213,.058)
    d(soil,0,.456,0,.265,.021)
    for(let i=0;i<10;i++){
      const a=i*2.4,reach=.18+i%3*.068,h=.72+i%5*.11
      const x=Math.cos(a)*reach,z=Math.sin(a)*reach
      tube(leaf,[0,.45,0],[x,h,z],.013,5)
      const frond=new T.SphereGeometry(1,6,4).scale(.089,.205,.049).rotateZ(-.71).rotateY(-a)
      form(frond,[leaf,'#729955','#437e60'][i%3],x,h,z)
    }
  }

  layer('lookout')
  const {deck,tea,roof}=levels
  // The four signs sit on the transom. The rotation is that of the city map.
  for(const [i,title] of ['东   E','南   S','西   W','北   N'].entries()){
    const {p,b,yaw}=frame(i*PI/2,9,deck,PI)
    b(ink,0,3.46,0,1.62,.466,.115)
    b(brass,0,3.228,0,1.62,.021,.115)
    sign(title,...p(0,3.462,.067),1.43,.379,yaw,ink,honey)
  }
  // A continuous horizon cut in three reliefs on the west wall opposite the city table.
  {
    const {p,b,yaw,tube}=frame(PI,3.086,deck)
    b(ink,0,1.851,0,5.29,2.456,.096)
    for(const s of sides){
      b(brass,2.642*s,1.851,.05,.038,2.46,.036)
      b(brass,0,1.851+s*1.217,.05,5.32,.033,.031)
    }
    sign('潮 湾 市     /     城 市 沙 盘',...p(0,2.654,.055),3.18,.468,yaw,ink,cream)
    sign('观景廊    137 m      ·      露天平台    146 m',...p(0,.898,.058),3.6,.244,yaw,ink,honey)
    for(let j=0;j<30;j++){
      const h=.254+.55*(.5+.5*Math.cos(17*j))*(1-.37*Math.sin(j*.6))
      b(j%2?blue:jade,(j-14.5)*.16,1.185+h/2,.062,.154,h,.022)
    }
    for(const s of sides){
      b(brass,s*1.29,1.661,.082,.048,.932,.029)
      for(let j=1;j<=4;j++)for(const dir of sides)
        tube(honey,[s*1.29,2.09-j*.05,.1],[s*1.29+dir*j*.235,1.255,.1],.009)
    }
    b(cream,0,1.255,.101,4.87,.041,.034)
    b(sky,0,1.166,.062,4.87,.063,.02)
  }
  // The rail returns on both sides of the glass, leaving a 1.65 m opening on the aisle.
  const start=.15*PI,end=.40*PI,mid=(start+end)/2
  function handrail(points){
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i]
      cyl(ink,x,deck+.535,z,.029,1.07,8)
      cyl(brass,x,deck+.03,z,.067,.06,8)
      if(!i)continue
      const [xx,zz]=points[i-1]
      const len=Math.hypot(xx-x,zz-z),yaw=-Math.atan2(zz-z,xx-x)
      box('#add7d6',(xx+x)/2,deck+.575,(zz+z)/2,len-.071,.782,.02,yaw)
      for(const k of [.108,.892])for(const h of [.257,.894])
        box(brass,x+k*(xx-x),deck+h,z+k*(zz-z),.058,.067,.036,yaw)
      for(const h of [.16,.59,1.07])rod(h>1?oak:metal,[x,deck+h,z],[xx,deck+h,zz],h>1?.043:.016,8)
    }
  }
  for(const s of sides){
    const a=s===1?end:start
    const path=[8.53,7.67,6.81,5.95].map(r=>[r*Math.cos(a),r*Math.sin(a)])
    for(let j=1;j<=2;j++){
      const t=a+(mid+s*.14-a)*j/2
      path.push([5.95*Math.cos(t),5.95*Math.sin(t)])
    }
    handrail(path)
  }
  for(const a of [start,end]){
    const {b}=frame(a,7.22,deck)
    b(brass,0,.012,0,.078,.023,2.49)
  }
  for(const r of [5.96,8.47])arc(brass,start,end,r-.045,r+.045,deck+.004,.022,12)
  for(let i=0;i<=5;i++){
    const a=start+(end-start)*i/5
    const {b,d}=frame(a,7.22,deck)
    if(i>0&&i<5)b(ink,0,.006,0,.051,.011,2.43)
    for(const s of sides)d('#d2b985',0,.025,s*1.254,.048,.014,10)
  }
  for(const a of [start-.055,end+.055]){
    const {b}=frame(a,7.21,deck)
    for(let k=0;k<8;k++)b(k%2?'#ffe7a1':brass,0,.01,k*.298-1.043,.11,.016,.114)
  }
  // A brass compass set into the solid floor. Avoid the glazed sector.
  arc(brass,0,2*PI,5.28,5.318,deck+.004,.009,72)
  arc(blue,0,2*PI,5.33,5.385,deck+.004,.009,72)
  for(let i=0;i<120;i++){
    const {b}=frame(i*3*deg,5.43,deck)
    const major=i%15===0
    b(i===90?red:brass,0,.012,major?.105:.03,major?.087:.026,.012,major?.25:.092)
  }
  for(const a of [0,PI/2,PI,1.5*PI]){
    const {b}=frame(a,5.044,deck)
    for(const s of sides)b(a===1.5*PI?red:blue,s*.068,.013,0,.052,.014,.279,s*-.54)
  }
  for(const a of [10,99,239]){
    arc(blue,(a-4.8)*deg,(a+4.8)*deg,7.24,8.42,deck+.001,.008,7)
    for(const v of [-1,1])arc(brass,(a-4.8)*deg,(a+4.8)*deg,7.82+.525*v,7.85+.525*v,deck+.01,.007,7)
  }
  if(!playable)for(const a of [10,99,239])observationBinoculars(frame(a*deg,7.85,deck))
  for(const [i,a] of [-43,154].entries()){
    fixture('bench'+i)
    seat(a*deg,7.75,deck,.225)
  }
  // 按地图的世界朝向制作 1:1100 铜边浮雕。名牌、刻度和整座城都归属同一个展台。
  {
    fixture('city')
    const table=frame(PI,7.04,deck,PI/2),{b,d,tube,form,p}=table
    const ring=(col,r,y,t)=>form(new T.TorusGeometry(r,t,6,80).rotateX(PI/2),col,0,y,0)
    d(ink,0,.062,0,.79,.124,48)
    d(brass,0,.134,0,.756,.021,48)
    form(new T.CylinderGeometry(.561,.697,.56,48),blue,0,.421,0)
    for(let i=0;i<36;i++){
      const a=i*PI/18
      tube(i%3===0?brass:jade,radial(a,.699,.147),radial(a,.562,.699),.011)
    }
    form(new T.CylinderGeometry(1.137,.562,.15,56),ink,0,.775,0)
    d(brass,0,.853,0,1.164,.026,64)
    d(elm,0,.908,0,1.139,.086,64)
    d(brass,0,.955,0,1.18,.025,80)
    d(ink,0,.977,0,1.174,.024,80)
    d('#276b7b',0,.994,0,1.089,.012,80)
    ring(honey,1.165,.991,.008)
    ring(brass,1.09,.998,.009)
    for(let i=0;i<72;i++){
      const a=i*5*deg,l=i%9===0?.052:i%3===0?.034:.019
      b(i===36?red:cream,Math.sin(a)*1.13,.991,Math.cos(a)*1.13,i%9?.009:.017,.004,l,a)
    }
    b(brass,1.111,.912,0,.072,.099,.55)
    sign('潮湾市   1∶1100',...p(1.149,.912,0),.53,.084,PI/2,ink,cream)
    // 指北针和百米比例尺嵌入留白的海面。不旋转城市来迎合某一个观察方向。
    const rose=new T.BufferGeometry()
    rose.setAttribute('position',new T.Float32BufferAttribute([0,0,-.103,-.045,0,.064,0,.022,.024,.045,0,.064],3))
    rose.setIndex([0,1,2,0,2,3])
    rose.computeVertexNormals()
    form(rose,honey,0,1.003,-.778)
    for(const x of [-.019,.019])b(cream,x,1.003,-.932,.008,.004,.049)
    b(cream,0,1.003,-.932,.008,.004,.061,.699)
    for(let i=-2;i<2;i++)b(i%2?cream:honey,(i+.5)/11,1.003,.756,1/11,.006,.012)
    for(let i=-2;i<=2;i++)b(cream,i/11,1.003,.756,.006,.006,.036)
    relief(table)
    if(!playable)frame(PI,7.04,deck).guest(.34,-1.51,red)
  }

  function relief({d,form,tube}){
    // 所有层用同一把尺。保留西北侧负坐标的街区和离岸岛，陆地基准高出海面 22 mm。
    const s=1/1100,ground=1.022,sea=-.022/s
    const shores=city.landforms.map(island=>island.outline||island.points)
    let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
    for(const coast of shores)for(const [x,z] of coast){
      west=Math.min(west,x);east=Math.max(east,x);north=Math.min(north,z);south=Math.max(south,z)
    }
    const X=x=>(x-(west+east)*.5)*s,Z=z=>(z-(north+south)*.5)*s,Y=h=>ground+h*s
    // 把道路测量点简化到毫米级，保留曲线、桥头和防波堤转角。
    function trace(points,tolerance=1.3){
      if(points.length<3)return points
      const out=[points[0]]
      function walk(a,b){
        const [x,z]=points[a],dx=points[b][0]-x,dz=points[b][1]-z
        const len=dx*dx+dz*dz||1
        let k=-1,gap=tolerance*tolerance
        for(let j=a+1;j<b;j++){
          const u=points[j][0]-x,v=points[j][1]-z
          const f=Math.max(0,Math.min(1,(u*dx+v*dz)/len)),dist=(u-f*dx)**2+(v-f*dz)**2
          if(dist>gap){gap=dist;k=j}
        }
        if(k<0)out.push(points[b])
        else{walk(a,k);walk(k,b)}
      }
      walk(0,points.length-1)
      return out
    }
    function reliefPlate(col,points,lo,hi){
      const outline=new T.Shape(points.map(([x,z])=>new T.Vector2(X(x),-Z(z))))
      const g=new T.ExtrudeGeometry(outline,{depth:(hi-lo)*s,bevelEnabled:false})
      form(g.rotateX(-PI/2),col,0,Y(lo),0)
    }
    // 楼体只绘外露的五面。同色屋面、立面、街道先合批，避免每栋楼生成一个零件和碰撞体。
    const panels=new Map()
    function quad(col,a,b,c,d){
      if(!panels.has(col))panels.set(col,{pos:[],index:[]})
      const {pos,index}=panels.get(col),i=pos.length/3
      for(const [x,h,z] of [a,b,c,d])pos.push(X(x),h*s,Z(z))
      index.push(i,i+1,i+2,i,i+2,i+3)
    }
    function block(wall,x,z,w,depth,lo,hi,cap=wall){
      const rim=[[x,hi,z],[x,hi,z+depth],[x+w,hi,z+depth],[x+w,hi,z]]
      quad(cap,...rim)
      if(hi<=lo)return
      for(let i=0;i<4;i++){
        const a=rim[i],b=rim[(i+1)%4]
        quad(wall,[a[0],lo,a[2]],[b[0],lo,b[2]],b,a)
      }
    }
    function ribbon(col,route,w,h){
      for(let i=1;i<route.length;i++){
        const [x,z]=route[i-1],[u,v]=route[i],len=Math.hypot(u-x,v-z)
        if(len<.05)continue
        const dx=(u-x)/len,dz=(v-z)/len
        const pt=(t,k)=>[x+dx*t-dz*k,h,z+dz*t+dx*k]
        const r=w/2,e=Math.min(r*.36,.9)
        quad(col,pt(-e,-r),pt(-e,r),pt(len+e,r),pt(len+e,-r))
      }
    }
    for(const [i,shore] of shores.entries()){
      const rim=trace(shore)
      reliefPlate(['#d8ceae','#e2d6b2','#b6c79d','#86b983'][i]||cream,rim,sea-1,0)
      ribbon('#5ba7a7',[...rim,rim[0]],14,sea+.9)
      ribbon('#aed8cc',[...rim,rim[0]],5,sea+1.8)
    }
    for(const lake of city.lagoons){
      const rim=trace(lake.points,.68)
      reliefPlate('#418c98',rim,0,1.45)
      ribbon('#81bda6',[...rim,rim[0]],4,2.1)
    }
    for(const park of city.fillers){
      if(park.under||park.over||park.w*park.h<42)continue
      const green=park.theme==='grass'||park.kind==='communitygarden'
      if(green||park.kind==='plaza'||park.kind==='tennis')
        block(green?'#7bac79':park.kind==='tennis'?'#519485':'#f7e4bc',park.x0,park.y0,park.w,park.h,1,1)
    }
    for(const road of [...city.drivingRoads,...city.fringe.roads]){
      if(!road.points||road.crossing||road.elevated||road.id==='bay-park')continue
      const main=road.width>=5
      ribbon(main?'#9a9483':'#b9ad94',trace(road.points.map(p=>[p.x,p.z])),Math.max(3.1,road.width),main?2.6:2)
    }
    for(const deck of city.highways){
      const path=trace(deck.points.map(p=>[p.x,p.z]),.92)
      ribbon('#927452',path,deck.width+2,5.3)
      ribbon('#e7b971',path,deck.width,6.2)
    }
    for(const pier of city.piers)
      block(oak,pier.x0,pier.y0,pier.x1-pier.x0+1,pier.y1-pier.y0+1,sea,1.9)
    for(const span of city.bridges){
      const L=span.length,w=span.half*2
      const at=(t,h,off=0)=>{const q=span.point(t*L,off);return [X(q.x),Y(h),Z(q.z)]}
      const path=[span.point(0),span.point(L)].map(q=>[q.x,q.z])
      ribbon(brass,path,w+3,7)
      ribbon(cream,path,w-2,8)
      for(let i=1;i<8;i++)tube(bronze,at(i/8,sea),at(i/8,7),.0026)
      if(span.type==='stayed')for(const t of [.355,.645]){
        tube(red,at(t,7),at(t,31),.0023)
        for(const k of [-.13,-.065,.065,.13])tube(honey,at(t,30),at(t+k,8),.001)
      }
      if(span.type==='arch')for(let i=0;i<12;i++){
        const arch=j=>at(.238+.524*j/12,8+19.8*Math.sin(PI*j/12))
        tube(red,arch(i),arch(i+1),.0019)
      }
    }
    const {runway,axis,plant}=city.site
    ribbon(ink,[runway.a,runway.b],runway.width,3.1)
    ribbon(oak,runway.parallel,8,3.1)
    for(let i=0;i<14;i++)ribbon(cream,[axis(8+28*i),axis(23+28*i)],3.5,4.3)
    // 白帆电站与两座灯塔的坐标独立于普通建筑地契。
    for(const [x,z] of plant.towers){
      const shell=[[12,0],[8,16],[6.64,31],[7.78,41]].map(([r,h])=>new T.Vector2(r*s,h*s))
      form(new T.LatheGeometry(shell,12),pearl,X(x),ground,Z(z))
      d(ink,X(x),Y(38),Z(z),7.4*s,2*s)
    }
    for(const [x,z] of plant.domes){
      d(sky,X(x),Y(6.3),Z(z),7.6*s,12.6*s)
      form(new T.SphereGeometry(7.6*s,10,4,0,2*PI,0,PI/2),pearl,X(x),Y(12.6),Z(z))
    }
    for(const [x,z,,w,depth] of plant.rooms)block(blue,x-w/2,z-depth/2,w,depth,0,6,cream)
    for(const {x,z,height:h,color} of city.beacons){
      d(pearl,X(x),Y(h/2),Z(z),3*s,h*s,8)
      d(color,X(x),Y(h),Z(z),3.4*s,3*s,8)
    }
    const roofs={oldtown:'#bb7250',commercial:'#d49a64',industrial:'#7f9fa3',waterfront:'#729faa',
      'cape-village':'#d88d61','sail-quay':'#679792','residential-west':'#d3a573'}
    for(const lot of city.allBuildings){
      const {x0:x,y0:z,w,d:depth,height:h}=lot
      const u=x+w/2,v=z+depth/2
      if(lot.tvTower){
        // 真实高度与标高。收腰的双曲塔身和红色障碍灯构成全城唯一的红色高点。
        const profile=[[0,10],[16,9.4],[50,5.5],[88,4.42],[118,5.9],[136.4,9.3]]
        const shaft=new T.LatheGeometry(profile.map(([a,r])=>new T.Vector2(r*s,a*s)),16)
        form(shaft,red,X(u),ground,Z(v))
        const band=(c,r,lo,hi)=>d(c,X(u),Y((lo+hi)/2),Z(v),r*s,(hi-lo)*s,16)
        band(ink,9.46,136.4,146);band(honey,9.65,140.7,142);band(red,9.46,145.7,146.6)
        form(new T.CylinderGeometry(.0012,.0045,23*s,12),red,X(u),Y(158.1),Z(v))
        band(red,1.3,169.6,h-3);band('#ff3e29',2.4,h-3,h)
      }else if(lot.airport||lot.marina||lot.newBay||lot.stadium){
        const footprint=trace(lot.footprint.map(p=>[p.x,p.z]),.58)
        reliefPlate(lot.airport?pearl:lot.newBay?brass:lot.marina?jade:cream,footprint,0,h)
        if(lot.stadium&&typeof JinghuForm!=='undefined'){
          const {world,halfWidth:w}=JinghuForm
          const pitch=[[-22,-w],[22,-w],[22,w],[-22,w]].map(p=>world(...p))
          reliefPlate(leaf,pitch,h,h+1)
          ribbon(cream,[world(0,-w),world(0,w)],1.8,h+2)
        }
      }else{
        const tall=h>27,blockColor=tall?(lot.landmark?blue:'#67979c'):lot.infill?'#e5deca':pearl
        const cap=tall?cream:roofs[lot.district]||'#faf0d5'
        block(blockColor,x,z,w,depth,0,tall?h-3:h,cap)
        if(tall)block(cap,x+w*.09,z+depth*.09,w*.82,depth*.82,h-3,h,lot.landmark?brass:sky)
      }
    }
    for(const [col,{pos,index}] of panels){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setIndex(index)
      g.computeVertexNormals()
      form(g,col,0,ground,0)
    }
  }
  frame(105*deg,7.53,deck).guest(0,0,blue)
  frame(12*deg,7.33,deck).guest(.19,0,red)
  frame(257*deg,8.18,deck).guest(0,0,blue)
  frame(mid-.18,7.75,deck).guest(0,0,cream,.52)
  frame(193*deg,7.15,deck).guest(.15,0,sky,1.28)

  layer('tea')
  const linen='#ead8b1',china='#fffae5',glaze='#468c85',walnut='#75422c',amber='#ffeac1',copper='#ce9861'
  // Glazed ceramics have a visible foot, shoulder and lip. Profile heights are local to the tray.
  function vessel(f,c,x,y,z,profile,n=14){
    f.form(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n),c,x,y,z)
  }
  function cup(f,x,y,z,col=china){
    vessel(f,col,x,y,z,[[.035,0],[.035,.014],[.048,.025],[.062,.075],[.056,.075],[.044,.026],[0,.026]])
    f.d('#a85125',x,y+.062,z,.054,.004)
    f.d(brass,x,y+.017,z,.043,.009)
  }
  function pot(f,x,y,z,c){
    vessel(f,c,x,y,z,[[.066,0],[.069,.024],[.107,.039],[.126,.092],[.113,.132],[.083,.163],[.072,.163]],20)
    f.d(brass,x,y+.16,z,.089,.012,20)
    vessel(f,c,x,y+.166,z,[[.088,0],[.082,.018],[.029,.033],[0,.033]],20)
    f.d(brass,x,y+.212,z,.022,.03)
    f.tube(c,[x+.096,y+.065,z],[x+.156,y+.117,z],.033)
    f.tube(c,[x+.151,y+.113,z],[x+.193,y+.177,z],.024)
    for(let j=0;j<8;j++){
      const point=k=>[x-.092-.089*Math.sin(PI*k/8),y+.099+.062*Math.cos(PI*k/8),z]
      f.tube(c,point(j),point(j+1),.014)
    }
  }
  function sweets(f,x,y,z,k){
    f.d(china,x,y+.012,z,.139,.024,20)
    f.d(linen,x,y+.025,z,.113,.004,20)
    for(const a of [0,2.094,4.189]){
      const u=x+.064*Math.cos(a),v=z+.064*Math.sin(a)
      f.d([oak,'#89a664','#e9b15c'][k%3],u,y+.055,v,.053,.061,8)
      f.d([honey,linen,'#b76232'][k%3],u,y+.09,v,.04,.012,8)
      f.d(red,u,y+.098,v,.011,.006,6)
    }
  }
  // A single upholstered shell follows the same arc and seat height as the NPC seat.
  function chair(theta,r,turn,col,shirt){
    const f=frame(theta,r,tea,turn),{d,tube,form}=f
    for(const s of sides)for(const k of sides){
      tube(walnut,[s*.23,.019,k*.217],[s*.18,.407,k*.166],.033)
      tube(brass,[s*.23,.023,k*.217],[s*.222,.086,k*.209],.034)
    }
    d(elm,0,.398,0,.349,.085,24)
    d(brass,0,.441,0,.349,.013,24)
    d(col,0,.48,0,.34,.084,24)
    const edge=(j,rad,y)=>[rad*Math.sin(j*.129),y,-rad*Math.cos(j*.129)]
    const top=j=>.95-.23*Math.abs(Math.sin(j*.129))
    const shell=(tone,profile)=>{
      const xyz=[],index=[]
      for(let j=-10;j<=10;j++){
        const a=xyz.length/3
        for(const [r,y] of profile(top(j)))xyz.push(...edge(j,r,y))
        if(j===-10)continue
        for(let k=0;k<4;k++){
          const l=a+k,m=a+(k+1)%4
          index.push(l-4,l,m,m,m-4,l-4)
        }
      }
      index.push(0,1,2,2,3,0,80,82,81,80,83,82)
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setIndex(index)
      g.computeVertexNormals()
      form(g,tone,0,0,0)
    }
    shell(col,h=>[[.319,.404],[.323,h],[.369,h],[.356,.404]])
    shell(brass,h=>[[.32,h-.025],[.32,h+.002],[.371,h+.002],[.371,h-.025]])
    for(let j=-9;j<=9;j+=3)
      tube(col,edge(j,.357,.434),edge(j,.369,top(j)-.027),.011)
    if(playable||!shirt)return
    d(shirt,0,.779,0,.206,.515,8)
    d(skin,0,1.146,.028,.144,.278,8)
    d(dark,0,1.268,.017,.153,.118,8)
    for(const s of sides){
      tube(dark,[s*.098,.561,.04],[s*.142,.50,.328],.08)
      tube(dark,[s*.142,.49,.328],[s*.14,.096,.4],.066)
      tube(ink,[s*.14,.062,.4],[s*.14,.062,.53],.066)
      tube(shirt,[s*.168,.962,0],[s*.259,.755,.176],.078)
      tube(skin,[s*.259,.755,.176],[s*.199,.807,.415],.055)
    }
  }
  // Warm pendants are fixed to the ceiling. Table settings belong to the removable tables.
  function pendant(f,x,z,bottom,r){
    const {d,tube,form}=f
    d(ink,x,4.091,z,.124,.069)
    tube(ink,[x,4.064,z],[x,bottom+.26,z],.012)
    d(brass,x,bottom+.289,z,.052,.145)
    form(new T.CylinderGeometry(r*.38,r,.21,20),linen,x,bottom+.141,z)
    d(brass,x,bottom+.046,z,r*1.015,.033,20)
    d(amber,x,bottom+.023,z,r*.937,.022,20)
    d(blue,x,bottom+.245,z,r*.388,.041,20)
    for(let j=0;j<8;j++){
      const a=PI*j/4,u=r*Math.cos(a),v=r*Math.sin(a)
      tube(copper,[x+u*.391,bottom+.241,z+v*.391],[x+u,bottom+.053,z+v],.009)
    }
  }
  arc(walnut,0,PI*2,5.05,5.11,tea+.003,.008,64)
  arc(copper,0,PI*2,5.12,5.15,tea+.003,.008,64)
  // 北侧茶山木刻，三层山脊压住日轮。薄挂板留出巡桌通道。
  {
    const {b,form}=frame(-PI/2,3.074,tea)
    b(walnut,0,1.82,0,5.22,2.16,.072)
    b(linen,0,1.82,.04,5.094,2.034,.02)
    form(new T.CylinderGeometry(.422,.422,.012,40).rotateX(PI/2),bronze,1.418,2.178,.058)
    for(const [j,c] of [sky,jade,blue].entries()){
      const ridge=new T.Shape()
      ridge.moveTo(-2.53,.82)
      for(let k=0;k<=48;k++){
        const x=(k/24-1)*2.53
        ridge.lineTo(x,1.95-.368*j+.217*Math.sin(2.43*x+2*j)+.076*Math.sin(x*5.16-j))
      }
      ridge.lineTo(2.53,.82)
      ridge.closePath()
      form(new T.ExtrudeGeometry(ridge,{depth:.012,bevelEnabled:false}),c,0,0,.066+.014*j)
    }
    for(const s of sides)b(brass,s*2.575,1.82,.054,.028,2.15,.022)
  }
  for(let i=0;i<48;i++){
    const {b}=frame(i*PI/24,6.825,tea)
    b(i%3===0?elm:oak,0,4.042,0,.078,.153,2.96)
  }
  const tables=[-17,36,88,137,228,286]
  for(const [i,a] of tables.entries()){
    const theta=a*deg
    const f=frame(theta,7.15,tea),{d,tube,b,form}=f
    fixture(null)
    pendant(f,0,0,2.382,.305)
    fixture('table'+a)
    const fabric=i%3===1?'#ad6547':i%3===0?'#28635f':'#325a64'
    d(fabric,0,.009,0,1.33,.017,44)
    for(const r of [1.191,1.279])form(new T.TorusGeometry(r,.012,4,48).rotateX(PI/2),linen,0,.018,0)
    for(let j=0;j<16;j++){
      const a=j*PI/8
      b(copper,1.08*Math.sin(a),.019,1.08*Math.cos(a),.084,.008,.084,a+PI/4)
    }
    d(ink,0,.047,0,.345,.06,24)
    vessel(f,brass,0,.078,0,[[.31,0],[.29,.028],[.099,.098],[.079,.187],[.079,.488],[.18,.581]],24)
    d(ink,0,.403,0,.083,.202,20)
    d(walnut,0,.694,0,.527,.078,32)
    d(brass,0,.722,0,.541,.021,32)
    d(oak,0,.747,0,.541,.039,32)
    form(new T.TorusGeometry(.495,.006,4,40).rotateX(PI/2),brass,0,.766,0)
    b(linen,0,.77,0,.767,.006,.36)
    for(const s of sides){
      b(copper,0,.774,s*.158,.76,.003,.009)
      d(china,s*.155,.78,s*.328,.102,.022,16)
      // 正在喝茶的杯子由客人的手部骨骼持有，只在杯托上保留青瓷内圈。
      d(glaze,s*.155,.792,s*.328,.078,.004,16)
      d(china,s*.155,.795,s*.328,.068,.003,16)
      b('#e4edda',s*-.146,.773,s*.312,.107,.012,.212,.15)
      tube(brass,[s*-.18,.792,s*.234],[s*-.146,.792,s*.393],.008)
    }
    if(i%3===1){
      vessel(f,glaze,.204,.774,0,[[.059,0],[.081,.093],[.038,.158],[.032,.223],[.041,.226]])
      for(const s of sides){
        tube(leaf,[.206,.97,0],[.206+s*.074,1.221,.018],.007)
        for(let j=0;j<5;j++){
          const a=j*PI*.4
          form(new T.SphereGeometry(1,7,4).scale(.022,.015,.031).rotateY(a),s>0?red:amber,
            .206+s*.074+.031*Math.sin(a),1.223,.018+.031*Math.cos(a))
        }
        d(honey,.206+s*.074,1.229,.018,.022,.028,10)
        form(new T.SphereGeometry(1,6,4).scale(.021,.073,.032).rotateZ(s*-.93),leaf,.206+s*.071,1.106,0)
      }
      sweets(f,-.129,.774,0,i)
    }else{
      pot(f,-.123,.774,0,i%2?glaze:'#8c5038')
      sweets(f,.22,.774,0,i)
    }
    fixture('tea'+a+'in')
    chair(theta,6.23,0,fabric,[null,red,cream,null,sky,null][i])
    fixture('tea'+a+'out')
    chair(theta,8.07,PI,fabric,[cream,sky,null,null,red,red][i])
  }
  for(const a of [9,62,165,200,256,311]){
    fixture('plant'+a)
    plant(a*deg,8.23,tea)
  }
  // The work aisle runs the length of the bar. Keep both ends open for shift changes.
  {
    const f=frame(PI,4.72,tea),{b,d,guest,p,yaw,tube}=f
    const plaque=(title,x,y,z,w,h,bg=ink,fg=cream)=>sign(title,...p(x,y,z),w,h,yaw,bg,fg)
    fixture(null)
    b(walnut,0,3.513,-.696,4.68,.142,1.918)
    for(let j=-10;j<=10;j++){
      b(oak,j*.22,3.389,-.697,.108,.127,1.89)
      if(j%5===0)b(blue,j*.22,3.844,-.68,.08,.618,.056)
    }
    for(const x of [-1.582,1.582])pendant(f,x,.122,2.175,.208)
    b(brass,0,2.82,-1.52,4.38,.678,.142)
    plaque('云 端 茶 座',0,2.825,-1.438,4.326,.617,'#103938',linen)
    fixture('bar')
    b(blue,0,.491,0,4.24,.967,.72)
    b(walnut,0,.102,.359,4.23,.132,.026)
    for(let i=-20;i<=20;i++)b(i%3?oak:elm,i*.102,.539,.37,.048,.73,.038)
    for(const s of sides)b(copper,s*2.12,.51,0,.037,.842,.765)
    b(china,0,1.003,0,4.37,.10,.826)
    b(brass,0,.935,.387,4.37,.03,.046)
    b(amber,0,.91,.39,4.29,.018,.017)
    b(walnut,0,.526,.39,1.72,.424,.035)
    plaque('云端   /   141.5 m',0,.526,.415,1.664,.377,blue,linen)
    fixture('teaShelf')
    b(ink,0,1.21,-1.53,4.36,2.42,.183)
    b(walnut,0,.467,-1.395,4.32,.926,.311)
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.536
      b(oak,x,.485,-1.235,.512,.806,.035)
      b(elm,x,.485,-1.212,.449,.751,.013)
      b(brass,x,.768,-1.193,.149,.024,.029)
    }
    for(const s of sides)for(const x of [.869,2.144])b(walnut,s*x,1.661,-1.376,.063,1.51,.314)
    for(const [row,y] of [.94,1.421,1.902,2.38].entries()){
      b(elm,0,y,-1.39,4.37,.053,.321)
      if(row>0)b(amber,0,y-.033,-1.288,4.27,.013,.029)
      if(row===3)break
      for(const s of sides)for(let i=0;i<4;i++){
        const x=s*(1.048+i*.301),h=.208+.038*((i*5+row*2)%3)
        const c=[glaze,china,blue,'#a9472e',brass][(i+row*2+(s+1))%5]
        d(c,x,y+.027+h*.5,-1.34,.104,h,14)
        d(brass,x,y+.046+h,-1.34,.11,.04,14)
        d(walnut,x,y+.076+h,-1.34,.025,.021,10)
        b(i%2?cream:linen,x,y+.14,-1.235,.099,.114,.01)
        b(blue,x,y+.156,-1.228,.052,.016,.006)
      }
      for(const s of sides){
        if(!row)pot(f,s*.422,y+.027,-1.336,s<0?glaze:china)
        else plaque([null,['桂花乌龙','蜜香红茶'],['碧螺春','凤凰单丛']][row][s>0?1:0],s*.42,y+.237,-1.424,.777,.334)
      }
    }
    fixture('bar')
    // Warming display, trays and register are fixed parts of the bar.
    b(ink,1.49,1.096,0,1.028,.085,.584)
    for(const s of sides)for(const k of sides)b(copper,1.49+s*.49,1.354,k*.27,.028,.457,.028)
    b('#add7d6',1.49,1.354,.268,.972,.446,.014)
    for(const s of sides)b('#add7d6',1.49+s*.49,1.356,0,.012,.441,.53)
    b(elm,1.49,1.575,0,1.049,.055,.601)
    b(amber,1.49,1.544,0,.937,.015,.449)
    for(const y of [1.151,1.341]){
      b(walnut,1.49,y,0,1.01,.029,.552)
      for(let j=-1;j<=1;j++)sweets(f,1.49+j*.309,y+.015,.033,j+(y>1.2?2:1))
    }
    b(ink,-1.694,1.083,.083,.347,.058,.245)
    b(ink,-1.695,1.175,.123,.088,.156,.112)
    b(blue,-1.695,1.327,.133,.444,.281,.066)
    plaque('云端茶座',-1.695,1.336,.172,.407,.232,ink,honey)
    for(const s of sides){
      const x=s*.476
      b(elm,x,1.076,0,.811,.047,.458)
      for(let j=-4;j<=4;j++)b(oak,x+.082*j,1.104,0,.059,.013,.403)
      pot(f,x-.134,1.111,-.016,s>0?glaze:'#8c5038')
      for(const j of [-1,1])cup(f,x+.19,1.111,j*.094)
    }
    guest(.139,-.884,red)
    guest(-1.546,1.013,blue,PI)
  }
  layer('terrace')
  for(const [i,a] of [54,148,236,317].entries()){
    fixture('bench'+i)
    seat(a*deg,5.54,roof,.245)
  }
  for(const a of [13,113,204,271,277])
    frame(a*deg,6.98,roof).guest(0,0,a===271?red:a===204?jade:blue)
  return {
    tea:[3.95,tea+1.82,-5.2,6.46,tea+1.15,1.8,66],
    deck:[.85,deck+2.26,6.97,6.78,deck+.57,2.63,67]
  }
}

if(typeof module!=='undefined')module.exports=tvTowerGalleries;
