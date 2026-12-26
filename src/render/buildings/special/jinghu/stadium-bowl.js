// 屋顶五人制球场，净场线 44 × 28 米。实跑球员及比赛用球由比赛状态驱动。
function jinghuStadiumBowl(kit){
  const {T,layer,part,box,cyl,mesh,rod}=kit
  const {row,count:N,stand:seats,bowl,local,stairs,lift}=JinghuForm
  const {quad,rib,flush}=jinghuPanels(kit)
  const pi=Math.PI
  const S=[-1,1],deck=11.2,grass=JinghuForm.grass
  const ink='143946',deep='175364',lake='167478',jade='218d87',aqua='48a697'
  const steel='638388',cream='f2ecda',white='fffef0',gold='d4994a',amber='ffb84c'
  const orange='e76b42',stone='c7d1c5',iron='295463'

  // 楼梯和电梯井在世界坐标中为正交矩形。先逆转到中圈坐标系再扣洞。
  layer('bowl')
  const polygon=p=>p.map(([x,z])=>{
    const [u,v]=local(x,z)
    return new T.Vector2(u,-v)
  })
  const slab=new T.Shape(polygon(bowl))
  for(const [x,z,u,v] of [stairs,lift]){
    const hole=new T.Path(polygon([[x,z],[x,v],[u,v],[u,z]]))
    hole.closePath()
    slab.holes.push(hole)
  }
  mesh(new T.ExtrudeGeometry(slab,{bevelEnabled:false,depth:.32}).rotateX(-pi/2),'d8c9ad',0,deck-.32,0)
  function plate(c,w,d,r,y,h){
    const shape=new T.Shape()
    shape.moveTo(w-r,d)
    shape.lineTo(-w+r,d);shape.absarc(-w+r,d-r,r,pi/2,pi)
    shape.lineTo(-w,-d+r);shape.absarc(-w+r,-d+r,r,pi,1.5*pi)
    shape.lineTo(w-r,-d);shape.absarc(w-r,r-d,r,1.5*pi,2*pi)
    shape.lineTo(w,d-r);shape.absarc(w-r,d-r,r,0,pi/2)
    mesh(new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:h,curveSegments:14}).rotateX(-pi/2),c,0,y-h,0)
  }

  plate(iron,24.75,15.9,5.1,deck+.005,.005)
  plate('307c55',24.52,15.67,4.97,grass-.007,.007)
  for(let i=0;i<12;i++){
    const w=44/12
    box(i%2?'49a661':'3d9659',w*(i-5.5),grass-.005,0,w,.01,28)
  }
  const paint=grass+.008
  const stripe=(x,z,w,d)=>box(white,x,paint,z,w,.013,d)
  const arc=(x,z,r,start,sweep,n)=>mesh(new T.RingGeometry(r-.054,r+.054,n,1,start,sweep)
    .rotateX(-pi/2),white,x,paint+.009,z)
  stripe(0,0,.105,28)
  arc(0,0,3,0,2*pi,52)
  cyl(white,0,paint+.008,0,.143,.015,16)
  for(const s of S){
    stripe(22*s,0,.11,28.11)
    stripe(0,14*s,44,.11)
    stripe(s*16,0,.108,3)
    for(const x of [13,16])cyl(white,x*s,paint+.008,0,.131,.018,14)
    for(const t of S){
      arc(s*22,t*1.5,6,s>0?(t>0?pi:pi/2):(t>0?-pi/2:0),pi/2,26)
      arc(s*22,t*14,.39,s>0?(t>0?pi/2:pi):(t>0?0:-pi/2),pi/2,9)
    }
    const side=s>0?'E':'W'
    part('goal'+side,[s*22,grass,0],()=>{
      // 后撑式球网。门框明暗相间，两端网色与主客队配色呼应。
      const net=(a,b)=>rod('e6f2d9',a,b,.011,4)
      const g=(x,y,z)=>[s*(22+x),grass+y,z]
      for(const t of S){
        const z=t*1.55
        rod(white,g(0,0,z),g(0,2.06,z),.057,9)
        for(let i=0;i<5;i++)rod(s>0?orange:deep,g(0,.131+i*.41,z),g(0,.327+i*.41,z),.061,9)
        rod(cream,g(0,2.046,z),g(.713,2.046,z),.037)
        rod(cream,g(.713,2.046,z),g(1.106,.037,z),.033)
        rod(cream,g(1.106,.037,z),g(0,.037,z),.037)
        for(let j=1;j<5;j++)net(g(.713*j/5,2.036,z),g(1.106*j/5,.041,z))
      }
      rod(white,g(0,2.04,-1.604),g(0,2.04,1.604),.061,10)
      for(let i=-8;i<=8;i++){
        const z=i*1.55/8
        net(g(0,2.04,z),g(.713,2.04,z))
        net(g(.713,2.04,z),g(1.106,.041,z))
      }
      for(let i=0;i<=10;i++){
        const y=.041+i*.2,u=1.106-i*.0393
        net(g(u,y,-1.55),g(u,y,1.55))
        for(const t of S)net(g(0,y,t*1.55),g(u,y,t*1.55))
      }
    })
    for(const u of [5,10])stripe(s*u,14,.103,.681)
    part('bench'+side,[s*9.93,grass,15.18],()=>{
      // 技术区在侧边步梯之间，避免横穿看台入口。
      box(ink,s*9.93,grass+.232,15.18,4.29,.438,.438)
      for(let i=-3;i<=3;i++){
        const x=s*9.93+i*.599,c=s<0?deep:orange
        box(c,x,grass+.481,15.11,.542,.064,.516)
        box(c,x,grass+.666,15.356,.541,.423,.089)
      }
      box(white,s*12.319,grass+.239,15.155,.397,.452,.406)
      box(lake,s*12.319,grass+.447,15.155,.431,.071,.444)
    })
  }

  const strip=(c,a,b,t,u,h,k=h)=>quad(c,row(a,t,h),row(a,u,k),row(b,u,k),row(b,t,h))
  function stand(a,b,step,isAisle){
    const n=isAisle?seats.steps:5,t=step/n,u=(step+1)/n,y=deck+seats.height*u
    const prev=deck+seats.height*t
    strip(isAisle?stone:'acb9ac',a,b,t,u,y)
    strip(isAisle?cream:step?steel:deep,a,b,t,t,prev,y)
    if(isAisle){
      strip(amber,a,b,t,t+.021,y+.015)
      return
    }
    // 以分块连续折板画出每排坐垫和椅背，弯道处与踏步同心。
    const mid=(a+b)/2,wave=Math.cos(mid*pi/13)+.44*Math.cos(mid*pi/5)
    const c=step===Math.round(2+wave)&&Math.abs(wave)>.19?
      (Math.abs(wave)>1?gold:cream):[aqua,jade,lake,deep,'12485c'][step]
    strip(ink,a,b,t+.111,t+.111,y,y+.316)
    strip(c,a,b,t+.063,t+.148,y+.329,y+.309)
    strip(c,a,b,t+.148,t+.172,y+.309,y+.742)
    strip(c,a,b,t+.172,t+.187,y+.742,y+.726)
    strip(iron,a,b,t+.187,t+.189,y+.726,y+.324)
  }

  const {sections,fans,waves}=JinghuForm
  for(const {lo,a,b,m} of sections){
    const parts=Math.ceil(b-a)
    for(let i=0;i<parts;i++){
      const u=a+(b-a)*i/parts,v=a+(b-a)*(i+1)/parts
      for(let k=0;k<5;k++)stand(u,v,k,false)
    }
    for(const e of [a,b])for(let k=0;k<5;k++){
      const y=deck+(k+1)*seats.height/5
      quad(steel,row(e,k/5,deck),row(e,k/5,y),row(e,(k+1)/5,y),row(e,(k+1)/5,deck))
    }
    for(let k=0;k<seats.steps;k++)stand(lo-m,lo+m,k,true)
    if(lo%96===0){
      for(const e of [lo-m,lo+m]){
        rib(iron,row(e,0,deck+1.02),row(e,1,deck+seats.height+1.02),.043)
        for(let k=0;k<=seats.steps;k+=2){
          const t=k/seats.steps,y=deck+seats.height*t
          rib(iron,row(e,t,y),row(e,t,y+1.02),.035)
        }
      }
    }
  }
  for(let j=0;j<N;j++){
    strip(j>=135&&j<153?deep:steel,j,j+1,1,1,deck,deck+seats.height)
    rib(iron,row(j,1,deck+2.922),row(j+1,1,deck+2.922),.036)
    if(j%2===0)rib(iron,row(j,1,deck+1.99),row(j,1,deck+2.922),.031)
  }
  flush()
  // 街景只提交分批入场的远景。进入球场楼层后让位给原座位上的市民。
  const head=new T.IcosahedronGeometry(.144,0)
  const shirts=[orange,cream,'3978a5','e6ae46','1a6793','ff941c','8cbbae',cream]
  for(let i=0;i<waves;i++)part('crowd'+i,null,()=>{
    for(const {q,t,rise,seed,wave} of fans){
      if(wave!==i)continue
      const y=deck+rise
      const [x,,z]=row(q,t,y),[xx,,zz]=row(q,t+.1,y)
      const a=Math.atan2(x-xx,z-zz),s=Math.sin(a),c=Math.cos(a)
      const at=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c]
      const skin=['e1ae89','bf8967','dc9e70'][seed%3],shirt=shirts[seed%shirts.length]
      const h=.905+.037*(seed%4)
      rod(shirt,at(0,.454,0),at(0,h-.069,.089),.174,6)
      mesh(head,skin,...at(0,h+.096,.109))
      mesh(head,seed%5===0?shirt:ink,...at(0,h+.169,.062))
      for(const k of S){
        const cheer=seed%5===0||k===1&&seed%7===0
        const knee=at(k*.095,.389,.249),elbow=at(k*.237,cheer?h+.019:.582,.169)
        rib(ink,at(k*.089,.408,.01),knee,.098)
        rib(ink,knee,at(k*.093,.084,.28),.077)
        rib(shirt,at(k*.137,h-.099,.08),elbow,.083)
        rib(skin,elbow,at(k*(cheer?.259:.129),cheer?h+.282:.479,.275),.055)
      }
    }
    flush()
  })
  jinghuStadiumBoard(kit)
}

// 两组独立的七段数字和队名共用西看台悬挂框。比分变化只更新数码管，
// 毁坏整块记分牌时由父组控制屏幕和全部字符的显隐。
function jinghuStadiumBoard({part,box,sign,parts}){
  const ink='143946',gold='d4994a',led='ffda90',white='fffef0',y=15.752
  // 吊点落在西檐的内梁，屏幕正面越过两处楼梯间外护板。
  const x=-24.81
  for(const s of [-1,1]){
    box('295463',x-.31,16.89,s*2.84,.111,2.82,.138)
    for(const h of [-.43,.43])box('295463',x-.21,y+h,s*2.84,.39,.116,.17)
  }
  part('score',null,()=>{
    box(ink,x,y,0,.266,2.076,7.032)
    for(const s of [-1,1])box(gold,x+.02,y+s*1.024,0,.301,.057,7.11)
    part('scoreReadout',null,()=>{
      for(const s of [-1,1]){
        const team=JinghuForm.squads[s>0?0:1]
        box(led,x+.148,y+s*.183,0,.042,.112,.102)
        box(team.shirt,x+.142,y-.474,s*2.538,.037,.109,1.52)
        sign(team.name,x+.163,y+.13,s*2.538,1.61,.881,Math.PI/2,ink,white)
      }
      // 数字从左至右，左边是本地主队。下半场双方易边，队名保持原位。
      const segments=[[0,.56],[1,.28],[1,-.28],[0,-.56],[-1,-.28],[-1,.28],[0,0]]
      for(const [n,z] of [1.196,.492,-.492,-1.196].entries()){
        segments.forEach(([dx,h],j)=>{
          const p=[x+.153,y+h,z-.242*dx]
          part('led'+(n*7+j),p,()=>box(led,...p,.039,dx?.457:.09,dx?.087:.414))
        })
      }
    })
    for(const [id,title] of Object.entries({warmup:'热 身 中',training:'镜 湖 队    /    场 地 训 练',
      first:'上半场',half:'中场休息',second:'下半场',depart:'全场结束',paused:'暂停比赛'})){
      const full=id==='warmup'||id==='training'
      part('scoreText'+id,null,()=>{
        sign(title,x+.162,full?y:y+.798,0,full?6.2:2.56,full?.73:.32,Math.PI/2,ink,led)
      })
      parts['scoreText'+id].visible=false
    }
  })
  jinghuStadiumScore(parts,0,0,'empty')
}

function jinghuStadiumScore(parts,home,away,phase='first'){
  const board=parts.score
  if(!board)return
  if(board.userData.phase!==phase){
    const prev=parts['scoreText'+board.userData.phase],next=parts['scoreText'+phase]
    if(prev)prev.visible=false
    if(next)next.visible=true
    parts.scoreReadout.visible=phase!=='warmup'&&phase!=='training'&&phase!=='empty'
    board.userData.phase=phase
  }
  const score=v=>Math.max(0,Math.min(99,v|0)),a=score(home),b=score(away)
  if(board.userData.points===a*100+b)return
  board.userData.points=a*100+b
  const mask=[63,6,91,79,102,109,125,7,127,111]
  const digits=[Math.floor(a/10),a%10,Math.floor(b/10),b%10]
  for(let i=0;i<28;i++)parts['led'+i].visible=!!(mask[digits[Math.floor(i/7)]]&(1<<(i%7)))
}

// 场内近景球交给 Jolt。场外镜头和本地刚体岛以外沿用同一球径和色带。
function jinghuStadiumSquads({T,part,mesh,parts}){
  part('matchBall',[0,0,0],()=>{
    mesh(new T.SphereGeometry(.11,16,12),'27798e',0,0,0)
    for(const angle of [.95,Math.PI-1.18])
      mesh(new T.SphereGeometry(.111,16,3,0,2*Math.PI,angle,.23),'f5dd9d',0,0,0)
  })
  part('matchSquad',null,()=>{})
  parts.matchBall.visible=parts.matchSquad.visible=false
}

// 与场内真实市民共用球衣和骨架。ActorModels 已接管的 34 米内只显示它的那一份。
function jinghuStadiumVisitors(parts,players,dt,budget){
  const root=parts.matchSquad
  const models=root._matchViews??=[]
  root.visible=players.some(p=>p.inShot)
  if(!root.visible)return
  for(const p of players){
    let view=models[p.id]
    if(!p.inShot||!p.actor){
      if(view)view.node.visible=false
      continue
    }
    const n=p.actor,x=n.x/TILE,z=n.y/TILE
    if(!view){
      if(budget--<=0)continue
      view=models[p.id]={actor:n,yaw:Math.PI/2-n.ang,elapsed:.1}
      mountVenueVisitor(view,root,x,JinghuForm.grass,z)
      view.node.name='镜湖足球场 / '+n.kindName
    }
    view.node.visible=true
    view.node.position.set(x,JinghuForm.grass,z)
    view.node.rotation.y=Math.PI/2-n.ang
    view.elapsed+=dt
    if(view.elapsed>.07){
      view.model.update(n,view.elapsed)
      view.model._poseVer=(view.model._poseVer||0)+1
      view.elapsed=0
    }
  }
}
