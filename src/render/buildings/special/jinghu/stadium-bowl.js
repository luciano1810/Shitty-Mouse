// 同一张连续表面承载草叶和喷漆。局部坐标以中圈为原点，UV 记录场地的半长与半宽。
// 保留局部米制坐标，不随外壳的世界空间合批改变纹向。
const jinghuTurf=(()=>{
  let material;
  return function(parent,x,y,z,yaw,length,width,outline){
    if(!material){
      material=SURFACE3.apply(new THREE.MeshStandardMaterial({roughness:.93}),'sportsTurf',true);
      material.color.setHex(0x578d4d).convertSRGBToLinear();
      material.__keep=true;
    }
    const polygon=new THREE.Shape(outline.map(([u,v])=>new THREE.Vector2(u,-v)));
    const geo=new THREE.ShapeGeometry(polygon).rotateX(-Math.PI/2),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,length,width);
    const pitch=new THREE.Mesh(geo,material);
    pitch.position.set(x,y,z);pitch.rotation.y=yaw;
    pitch.name='足球场草皮';pitch._kitBaked=true;
    pitch.castShadow=false;pitch.receiveShadow=true;
    parent.add(pitch);
  };
})();

// 屋顶五人制球场，净场线 44 × 24 米。实跑球员及比赛用球由比赛状态驱动。
function jinghuStadiumBowl(kit){
  const {T,layer,part,box,mesh,rod}=kit
  const {row,halfWidth:SIDE,benchZ,stand:seats,bowl,local,stairs,lift}=JinghuForm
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
  // 四个角厅从观众层直接进场。梯井开在草皮边界之外，踏面、侧墙和栏杆跨层常驻。
  for(const g of [...JinghuForm.gates,...JinghuForm.teamFlights]){
    const hole=new T.Path(polygon(g.ends))
    hole.closePath()
    slab.holes.push(hole)
    const {rail:r,run,steps,yaw}=g,base=6.412,rise=deck-base
    const at=(s,w,h)=>{
      const [x,z]=local(...g.point(s,w))
      return [x,h,z]
    }
    const bar=(c,s,w,h,width,height,depth)=>box(c,...at(s,w,h),width,height,depth,yaw-JinghuForm.angle)
    const tread=run/steps
    for(let i=0;i<steps;i++){
      const h=(i+1)*rise/steps,s=(i+.5)*tread
      bar(stone,s,0,base+h/2,2*r,h,tread)
      bar(i%3?cream:amber,s-.105,0,base+h+.005,2*r-.09,.012,.039)
    }
    for(const side of S){
      const w=side*r
      bar(deep,run/2,w,base+rise/2,.082,rise,run)
      if(g.team==null){
        bar(g.tint,run/2,w,deck+.158,.102,.316,run)
        bar(iron,run/2,w,deck+.624,.043,.053,run)
        bar(gold,run/2,w,deck+1.045,.083,.08,run)
        for(let j=0;j<=8;j++)bar(iron,run*j/8,w,deck+.658,.056,.762,.058)
      }
      rib(gold,at(.04,w*.89,base+1.04),at(run,w*.89,deck+1.04),.042)
      for(let i=0;i<steps;i+=3){
        const s=(i+.5)*tread,h=base+(i+1)*rise/steps
        rib(iron,at(s,w*.89,h),at(s,w*.89,h+.98),.037)
        bar('ffda90',s,w*.94,h+.155,.045,.048,.116)
      }
    }
    const team=g.team==null?null:JinghuForm.squads[g.team]
    if(!team){
      bar(ink,0,0,deck+.51,2*r,1.02,.066)
      bar(gold,0,0,deck+1.045,2*r+.08,.08,.081)
    }else{
      // 井沿的栏杆由下方统一装配。队色雨篷只覆盖梯井末段，不伸到转弯平台。
      bar(team.shirt,run-1.19,0,deck+2.78,2*r+.14,.084,2.38)
      for(const t of S){
        bar(ink,run-1.19,t*r,deck+2.67,.081,.178,2.38)
        bar('ffda90',run-1.19,t*(r-.09),deck+2.723,.044,.039,2.18)
        bar(iron,run-2.34,t*r,deck+1.33,.074,2.66,.074)
      }
    }
    for(const up of [false,true]){
      const s=up?0:run,h=(up?base:deck)+2.43
      for(const side of S)bar(iron,s,side*r,h-1.21,.063,2.42,.068)
      bar(ink,s,0,h,2*r+.21,.445,.09)
      bar(team?.shirt??g.tint,s,0,h-.215,2*r+.21,.034,.099)
      const way=g.team==null?(up?g.name+'  ↑':g.code+'   环廊  ↓'):(up?g.name+'  ↑':(g.team?'客':'主')+'队更衣室  ↓')
      kit.sign(way,...at(s+(up?-.051:.051),0,h),2*r+.06,.378,
        yaw-JinghuForm.angle+(up?pi:0),ink,cream)
      if(team&&!up)kit.sign('球员出口  ↑',...at(s-.051,0,h),2*r+.06,.378,
        yaw-JinghuForm.angle+pi,ink,cream)
    }
  }
  mesh(new T.ExtrudeGeometry(slab,{bevelEnabled:false,depth:.32}).rotateX(-pi/2),'d8c9ad',0,deck-.32,0)
  const [cx,cz]=JinghuForm.world(0,0)
  jinghuTurf(kit.parts.bowl,cx,grass,cz,JinghuForm.angle,22,SIDE,JinghuForm.field)
  // 区名置于楼梯上方的后壁，站在场边也能辨认对应看台。
  for(const {name,east,south,tint} of JinghuForm.gates){
    box(tint,14.58*east,14.16,19.48*south,6.43,1.07,.101)
    box(gold,14.58*east,13.62,19.48*south,6.44,.049,.12)
    kit.sign(name,14.58*east,14.16,19.412*south,5.21,.78,south>0?pi:0,tint,cream)
  }
  // 场边踢脚板与两根横杆连续分区。长边使用奇数跨，避开中线过道和球门轴线。
  for(const [[x,z],[u,v],height=JinghuForm.fenceHeight] of JinghuForm.fence){
    const dx=u-x,dz=v-z,length=Math.hypot(dx,dz)
    let n=Math.ceil(length/2.65)
    if(n%2===0&&length>16)++n
    const at=(t,h)=>[x+dx*t,deck+h,z+dz*t]
    quad(deep,at(0,0),at(0,.121),at(1,.121),at(1,0))
    rib(gold,at(0,.12),at(1,.12),.012)
    rib(iron,at(0,height*.53),at(1,height*.53),.014)
    rib(iron,at(0,height-.029),at(1,height-.029),.029)
    for(let j=0;j<=n;j++)rib(iron,at(j/n,.041),at(j/n,height-.029),.025)
  }
  // 场边连续挡板朝内印场名，靠看台的一面按门号着色，栏杆以上保持通透。
  for(const g of JinghuForm.gates){
    const s=g.south,e=g.east,yaw=s<0?0:pi
    for(let i=0;i<5;i++){
      const x=e*(2.105+4.21*i),z=13.58*s,c=i%2?ink:g.tint
      box(c,x,deck+.273,z,4.18,.485,.073)
      box(cream,x,deck+.51,z,4.18,.023,.082)
      if(i%2===0)kit.sign(i===2?'镜 湖 足 球 场':'潮 湾 联 赛',x,deck+.292,z-s*.045,3.14,.331,yaw,c,cream)
      else for(const d of [-1,0,1])box(gold,x+d*.42,deck+.277,z-s*.043,.25,.25,.01)
    }
  }
  // 门楣跨接两根门柱。场内看清离场方向，梯厅一侧显示对应入口。
  function arch([[x,z],[a,b]],name,back,color){
    const u=(x+a)/2,v=(z+b)/2,w=Math.hypot(a-x,b-z)+.06
    const yaw=pi/2+Math.atan((a-x)/(b-z))
    for(const [p,q] of [[x,z],[a,b]])rib(iron,[p,deck,q],[p,deck+2.88,q],.039)
    const y=deck+2.88
    box(ink,u,y,v,w,.42,.094,yaw)
    box(color,u,y-.209,v,w,.047,.102,yaw)
    for(const side of S)kit.sign(side>0?name:back,u+side*.054*Math.sin(yaw),y,v+side*.054*Math.cos(yaw),
      w-.052,.352,yaw+(side>0?0:pi),ink,cream)
  }
  arch(JinghuForm.visitPosts,'参观出口  ↑','参观入口  ↑',gold)
  for(const g of JinghuForm.teamFlights)arch(g.mouth,g.team?'客队专用  ↓':'主队专用  ↓','比赛场地  ↑',JinghuForm.squads[g.team].shirt)
  // 西端把两座交通核包入同一条转播窗带。中间悬挂比分，侧边分列双方队名。
  box(ink,-27.28,15.51,0,4.09,2.16,16.72)
  for(const y of [14.51,16.59]){
    box(deep,-27.22,y,0,4.33,.183,16.91)
    box(gold,-25.033,y,0,.056,.072,16.93)
  }
  for(const s of S){
    const team=JinghuForm.squads[s>0?1:0]
    for(let j=0;j<6;j++){
      const z=(j+.5)*1.376*s
      box(j%2?'497382':'396374',-25.218,15.75,z,.058,1.32,1.33)
      box(iron,-25.16,15.71,z-s*.664,.146,1.38,.071)
      box('a2c4bc',-25.181,16.22,z,.019,.067,1.3)
    }
    box(team.shirt,-25.155,14.82,s*5.95,.15,.446,4.69)
    kit.sign(team.name+'  /  '+(s>0?'客队':'主队'),-25.065,14.82,s*5.95,3.46,.374,pi/2,team.shirt,cream)
  }
  for(const s of S){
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
    part('bench'+side,[s*9.93,grass,benchZ+.06],()=>{
      // 技术区在侧边步梯之间，避免横穿看台入口。
      box(ink,s*9.93,grass+.232,benchZ+.06,4.29,.438,.438)
      for(let i=-3;i<=3;i++){
        const x=s*9.93+i*.599,c=s<0?deep:orange
        box(c,x,grass+.481,benchZ-.01,.542,.064,.516)
        box(c,x,grass+.666,benchZ+.236,.541,.423,.089)
      }
      box(white,s*12.319,grass+.239,benchZ+.035,.397,.452,.406)
      box(lake,s*12.319,grass+.447,benchZ+.035,.431,.071,.444)
    })
  }

  const strip=(c,a,b,t,u,h,k=h)=>quad(c,row(a,t,h),row(a,u,k),row(b,u,k),row(b,t,h))
  function stand({a,b,steps,rows,height,treads},step,isAisle){
    const n=isAisle?steps:rows,t=treads?treads[step]:step/n,u=treads?treads[step+1]:(step+1)/n
    const y=deck+height*(step+1)/n
    const prev=deck+height*step/n
    strip(isAisle?stone:'acb9ac',a,b,t,u,y)
    strip(isAisle?cream:step?steel:deep,a,b,t,t,prev,y)
    if(isAisle){
      strip(amber,a,b,t,t+.021,y+.015)
    }
  }

  // 注塑椅从前唇、凹座到靠背卷边的截面。内、外皮共用节点，手孔贯穿两层。
  const shell=[
    // 半宽、高、纵深、侧翼上抬和前弯、外皮的高差和进深
    [.204,.393,-.236,.011,.024,-.033,.015],
    [.236,.441,-.195,.015,.013,-.061,.009],
    [.233,.435,.092,.019,-.012,-.055,.019],
    [.222,.502,.159,.009,-.033,-.013,.042],
    [.232,.738,.193,0,-.041,-.003,.039],
    [.225,.788,.201,0,-.035,-.005,.039],
    [.192,seats.back,.214,-.032,-.026,-.011,.036]
  ].map(([w,h,d,dy,dz,ey,ez])=>[-1,-.36,.36,1].map(t=>{
    const y=h+dy*t*t,z=d+dz*t*t
    return [[t*w,y,z],[t*w,y+ey,z+ez]]
  }))
  const paints=[aqua,jade,lake,deep,'12485c',ink]
  function seatRow(line,yaw,tint){
    const c=Math.cos(yaw),s=Math.sin(yaw),first=line[0],y=deck+first.rise
    const at=(x,h,z)=>[first.u+c*x+s*z,y+h,first.v-s*x+c*z]
    const end=(line.length-1)*seats.pitch
    // 一根贯通钢梁落在地脚上，邻座共用扶手。零件全部写入现有空间分批。
    rib(ink,at(-.272,.317,0),at(end+.272,.317,0),.051)
    for(const {k,u,v,r} of line){
      const x=k*seats.pitch
      if(k%3===0||k===line.length-1){
        rib(iron,at(x,.018,0),at(x,.317,0),.063)
        rib(steel,at(x,.031,-.131),at(x,.031,.13),.043)
      }
      rib(ink,at(x,.327,0),at(x,.402,.044),.064)
      const wave=Math.cos((u+v)*.45)+.42*Math.cos((u-v)*.92)
      const color=r===Math.round(2+wave)?(Math.abs(wave)>1.1?gold:cream):r===0||r===4?tint:paints[r]
      const rings=shell.map(set=>set.map(pair=>pair.map(([u,h,z])=>at(x+u,h,z))))
      for(let i=0;i<rings.length-1;i++){
        const A=rings[i],B=rings[i+1]
        for(let j=0;j<3;j++){
          if(i===4&&j===1){
            for(const [p,t] of [[A[1],A[2]],[A[2],B[2]],[B[2],B[1]],[B[1],A[1]]])
              quad(iron,p[0],p[1],t[1],t[0],false)
            continue
          }
          quad(color,A[j][0],B[j][0],B[j+1][0],A[j+1][0],false)
          quad(i<3?iron:color,A[j][1],A[j+1][1],B[j+1][1],B[j][1],false)
        }
        quad(color,A[0][0],A[0][1],B[0][1],B[0][0],false)
        quad(color,A[3][0],B[3][0],B[3][1],A[3][1],false)
      }
      const front=rings[0],top=rings.at(-1)
      for(let j=0;j<3;j++){
        quad(color,front[j][0],front[j+1][0],front[j+1][1],front[j][1],false)
        quad(color,top[j][0],top[j][1],top[j+1][1],top[j+1][0],false)
      }
    }
    for(let i=0;i<=line.length;i++){
      const x=(i-.5)*seats.pitch,outer=i===0||i===line.length
      rib(iron,at(x,.304,0),at(x,.585,-.021),.031)
      rib(outer?gold:ink,at(x,.584,-.154),at(x,.597,.101),.036)
    }
  }

  const {sections,aisles}=JinghuForm
  for(const sector of sections){
    const {a,b,chairs,yaw,gate,rows,height}=sector
    for(let k=0;k<rows;k++){
      stand(sector,k,false)
      seatRow(chairs[k],yaw-JinghuForm.angle,gate.tint)
    }
    for(const e of [a,b])for(let k=0;k<rows;k++){
      const t=k/rows,u=(k+1)/rows,y=deck+u*height
      quad(steel,row(e,t,deck),row(e,t,y),row(e,u,y),row(e,u,deck))
    }
    strip(steel,a,b,1,1,deck,deck+height)
    // 低排区号嵌在首排踏面，避开后方梯井。高排另有正对球场的区号和色带。
    const [u,v]=sector.point(sector.w/2,-.016),front=yaw-JinghuForm.angle+pi
    kit.sign(sector.id,u,deck+.19,v,.76,.286,front,deep,cream)
    if(rows>=3){
      const [x,z]=sector.point(sector.w/2,1),ang=yaw-JinghuForm.angle+pi
      const at=(d,h)=>[x+d*Math.sin(ang),deck+height+h,z+d*Math.cos(ang)]
      box(ink,...at(-.04,.52),sector.w,1.04,.09,ang)
      box(gate.tint,...at(.012,.88),sector.w,.27,.024,ang)
      for(const t of [-.38,.38]){
        const u=t*sector.w
        const [a,y,b]=at(.018,.51)
        kit.sign(sector.id,a+u*Math.cos(ang),y,b-u*Math.sin(ang),.79,.43,ang,ink,cream)
      }
    }
  }
  for(const aisle of aisles){
    const {a,b,rails,steps,height,treads}=aisle
    for(let k=0;k<steps;k++){
      stand(aisle,k,true)
      const t=treads[k],u=treads[k+1],y=deck+height*(k+1)/steps
      for(const e of [a,b])quad(steel,row(e,t,deck),row(e,t,y),row(e,u,y),row(e,u,deck))
    }
    strip(steel,a,b,1,1,deck,deck+height)
    for(const e of rails){
      const last=treads[steps-1],at=(t,h)=>row(e,t,deck+h+seats.handrail)
      rib(iron,at(0,0),at(last,height),.029)
      rib(iron,at(last,height),at(1,height),.029)
      for(let k=0;k<=steps;k+=2){
        const t=treads[k],h=height*Math.min(t/last,1)
        rib(iron,row(e,t,deck+height*k/steps),at(t,h),.024)
      }
    }
    rib(iron,row(a,1,deck+height+.82),row(b,1,deck+height+.82),.033)
  }
  flush()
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
function jinghuStadiumBall({part,mesh,parts}){
  part('matchBall',[0,0,0],()=>{
    const {ball,bands}=FORM3.football()
    mesh(ball,'27798e',0,0,0)
    for(const g of bands)mesh(g,'f5dd9d',0,0,0)
  })
  parts.matchBall.visible=false
}
