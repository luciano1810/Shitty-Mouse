// 室内有旋转的办公岛和一米宽的房门。整米格会把门心记成墙，
// 因此沿实际接触面按 20 厘米取样。布岗、换班、受惊后回座使用同一组通道。
const SkylineWalk=(()=>{
  const cache=new WeakMap(),maps=new WeakMap();
  // 休眠名单只保留位置与可见性回调，不能经由闭包留住整层碰撞数据。
  function shiftGate(x,y,base){
    const u=x/TILE,v=y/TILE,bounds={x0:u-.4,x1:u+.4,z0:v-.4,z1:v+.4,top:2};
    return {x,y,fixedEntry:true,shiftVisible:()=>SpawnView.visible(bounds,base)};
  }
  function create(p){
    const step=.2,w=p.w*5+1,h=p.h*5+1,size=w*h;
    const x=i=>p.x0+(i%w)*step,z=i=>p.y0+Math.floor(i/w)*step;
    const index=(u,v)=>Math.round((u-p.x0)/step)+w*Math.round((v-p.y0)/step);
    const point=i=>({x:x(i)*TILE,y:z(i)*TILE});
    const open=new Uint8Array(size),wing=new Uint8Array(size),queue=new Int32Array(size);
    const {site,design}=p;
    // 初次布岗早于 Jolt 的首帧，必须提前为该层库存留出通道。房间再次加载时，
    // 优先使用物理系统保留的实际位置，不能把已推开的纸箱仍算在原来的格子里。
    const scope=p.buildingId+':'+p.level;
    const stock=()=>TideDynamics.nearProps(site.x,p.floorY,site.z,p.w+p.h,scope);
    const loaded=stock();
    const inventory=loaded.length?loaded:G.inBuilding.building.floors[p.level].loose||[];
    const cargo=inventory.map(o=>({x:o.x,z:o.z,
      r:.32+(o.size?Math.hypot(o.size[0],o.size[2])/2:o.kind==='carton'?.25:.18)}));
    const reserved=(u,v)=>cargo.some(o=>(u-o.x)**2+(v-o.z)**2<o.r*o.r);
    // 先扫描楼板真实多边形。双塔之间的挑空不能当作从一翼去另一翼的捷径。
    for(const loop of [...design.parts.map(t=>t.loop),...design.decks]){
      for(let j=1;j<h-1;j++){
        const v=z(j*w)-site.z,cuts=[];
        for(let a=0,b=loop.length-1;a<loop.length;b=a++){
          const [ax,az]=loop[a],[bx,bz]=loop[b];
          if((az>v)!==(bz>v))cuts.push(ax+(bx-ax)*(v-az)/(bz-az));
        }
        cuts.sort((a,b)=>a-b);
        for(let t=1;t<cuts.length;t+=2){
          const start=Math.ceil((site.x+cuts[t-1]-p.x0)/step),end=Math.floor((site.x+cuts[t]-p.x0)/step);
          for(let i=Math.max(1,start);i<=Math.min(end,w-2);i++)open[j*w+i]=1;
        }
      }
    }
    for(let i=0;i<size;i++)if(open[i]){
      const u=x(i),v=z(i);
      if(design.cores.some(o=>{
        const a=u-site.x-o.x,b=v-site.z-o.z;
        return Math.abs(a*o.c+b*o.s)<o.w/2+.29&&Math.abs(b*o.c-a*o.s)<o.d/2+.29;
      })||reserved(u,v)||p.loss?.gap(Math.floor(u),Math.floor(v))||CONTACT3.blocked(u*TILE,v*TILE,.31*TILE,0,1.7))open[i]=0;
    }
    // 共用行人的通道采样只到 1.42 米。此处要核实头顶的吊柜、斜墙边和楼板缺口，
    // 以更小步长扫完整个身高，禁止只因两个转角都能站人就斜穿家具。
    function clearLeg(a,b){
      const dx=b.x-a.x,dy=b.y-a.y,count=Math.ceil(Math.hypot(dx,dy)/(.09*TILE));
      for(let i=1;i<=count;i++){
        const px=a.x+dx*i/count,py=a.y+dy*i/count,u=px/TILE,v=py/TILE;
        if(reserved(u,v)||p.loss?.gap(Math.floor(u),Math.floor(v))||
          CONTACT3.blocked(px,py,.306*TILE,0,1.7))return false;
      }
      return true;
    }
    function near(u,v,r,accept){
      const k=Math.ceil(r/step),base=index(u,v);
      let best=r*r,id=-1;
      for(let j=-k;j<=k;j++)for(let a=-k;a<=k;a++){
        const i=base+w*j+a;
        if(!open[i])continue;
        const d=(x(i)-u)**2+(z(i)-v)**2;
        if(d<=best&&(!accept||accept(i))){best=d;id=i;}
      }
      return id;
    }
    const gates=[];
    function gate(px,py){
      const id=near(px/TILE,py/TILE,.93);
      if(id<0)return;
      // 不在镜头中切换人群。等入口空出再进门，真实走到交班点后才退场。
      gates.push(shiftGate(x(id)*TILE,z(id)*TILE,p.floorY));
      queue[gates.length-1]=id;
      wing[id]=gates.length;
    }
    if(p.exit)gate(p.exit.wx,p.exit.wz);
    if(!gates.length)for(const lift of p.skyElevators)gate(lift.approach.x,lift.approach.y);
    const steps=[-1,1,-w,w];
    let count=gates.length;
    for(let head=0;head<count;head++){
      const a=queue[head];
      for(const d of steps){
        const b=a+d;
        if(!open[b]||wing[b])continue;
        wing[b]=wing[a];queue[count++]=b;
      }
    }
    // 按需寻路，避免每个房间保存一份可达矩阵。明火、缺口仍受通用安全系统过滤。
    function route(n,gx,gy,excluded,budget=16000){
      const seat=n.post?.seat;
      // 碰撞系统只允许入座人自己经过椅面。起身先沿入座路径退出，再转向门口。
      const from=seat&&Math.hypot(n.x-seat.x,n.y-seat.y)<.65*TILE?n.post.home:n;
      const moved=stock().filter(o=>o.mass>=.58&&!cargo.some(a=>Math.hypot(a.x-o.x,a.z-o.z)<.01))
        .map(o=>({x:o.x,z:o.z,r:.32+Math.hypot(...o.size)/2}));
      const pass=i=>wing[i]&&(!excluded||!excluded(x(i),z(i)))&&
        !moved.some(o=>(x(i)-o.x)**2+(z(i)-o.z)**2<o.r*o.r);
      const start=near(from.x/TILE,from.y/TILE,.62,i=>wing[i]);
      if(start<0)return [];
      const end=near(gx/TILE,gy/TILE,.48,pass);
      if(end<0)return [];
      const prev=new Int32Array(size);
      queue[0]=start;prev[start]=-1;
      let tail=1;
      for(let head=0;head<tail&&head<budget&&!prev[end];head++){
        const a=queue[head];
        for(const d of steps){
          const b=a+d;
          if(prev[b]||!pass(b))continue;
          prev[b]=a;queue[tail++]=b;
        }
      }
      if(!prev[end])return [];
      const raw=[];
      let last=0;
      for(let i=end;i!==start;i=prev[i]){
        const d=prev[i]-i;
        if(!last||d!==last)raw.push(point(i));
        last=d;
      }
      if(!raw.length)raw.push(point(start));
      const path=from===n?[]:[point(start)];
      // 路径折点只在穿行全段通过实体检测时才合并，避免在斜墙转角切入隔壁房间。
      for(let i=raw.length-1;i>=0;){
        const a=path.at(-1)||from;
        let j=i;
        if(!excluded)for(let t=Math.max(0,i-8);t<i;t++)if(clearLeg(a,raw[t])){j=t;break;}
        path.push(raw[j]);i=j-1;
      }
      return path;
    }
    return {point,x,z,near,wing,gates,route,clearLeg,reserved};
  }
  function floor(plan){
    let nav=cache.get(plan);
    if(!nav){nav=create(plan);cache.set(plan,nav);}
    maps.set(MAP[0],nav);
    return nav;
  }
  function active(){
    const plan=CITYGAME.current()?.plan;
    // 相邻层预览暂时切换了 MAP[0]，玩家仍在原楼层。
    return plan?.skyline&&plan.level===G.inBuilding.level&&plan.skyline===G.inBuilding.building.skyline?
      floor(plan):maps.get(MAP[0]);
  }
  return {floor,active};
})();

// 坐席姿态以设计图的椅面、朝向和桌缘为准。每把椅子还必须有一条现实可走的
// 进出线。只排除这把椅子，不能忽略同排邻座、隔断或面前的办公桌。
function skylineChairClear(obj,seat,home,scale){
  const startX=home.x*TILE,startY=home.z*TILE;
  const actor={x:startX,y:startY,vx:0,vy:0,look:{scale},post:{seat:{obj}}};
  const count=seat===home?1:8;
  for(let i=1;i<=count;i++){
    const x=startX+(seat.x*TILE-startX)*i/count,y=startY+(seat.z*TILE-startY)*i/count;
    CONTACT3.move(actor,x-actor.x,y-actor.y,11);
    if(Math.hypot(actor.x-x,actor.y-y)>.08)return false;
  }
  if(seat===home)return true;
  CONTACT3.move(actor,startX-actor.x,startY-actor.y,11);
  return Math.hypot(actor.x-startX,actor.y-startY)<.08;
}

// 每次重建都只给当前楼层的实物登记联动，模板中不保存物件引用。
function skylineChairSetup(p){
  const hosts=new Map();
  for(const o of p.slots)if(o.skyItem!=null&&!o.seat&&!hosts.has(o.skyItem))hosts.set(o.skyItem,o);
  for(const s of p.skySeats){
    const o=p.slots[s.slot],host=hosts.get(o.skyItem);
    if(o.kind==='sofa'){
      // 沙发中心距前缘近 45 厘米，比坐姿的大腿更深。先沿家具朝向量到真实包边，
      // 再留出短腿住客所需的坐深。移动入座点而不是模型，碰撞和起身也沿着同一条线。
      const c=Math.cos(s.ang),b=Math.sin(s.ang);
      let front=0;
      for(const f of p.fittings){
        if(f.slot!==s.slot||f.low>.42||f.h<.27)continue;
        const a=s.ang+f.yaw;
        const span=(Math.abs(Math.cos(a))*f.w+Math.abs(Math.sin(a))*f.d)/2;
        front=Math.max(front,(f.x-o.centerX)*c+(f.z-o.centerZ)*b+span);
      }
      s.cushionFront=front;
      s.x=o.centerX+Math.max(0,front-.213)*c;
      s.z=o.centerZ+Math.max(0,front-.213)*b;
    }
    o.seatX=s.x;o.seatZ=s.z;
    // 圆餐桌和接待台是整件木作，没有单独的 desk 子件。
    if(s.tableSlot==null&&host&&['dine','counter','lounge','booth'].includes(s.type))
      o.tableSlot=host.roomSlot;
    const table=p.slots[o.tableSlot];
    if(o.kind!=='chair'||!table||table.kind!=='desk')continue;
    const m=p.design.items[o.skyItem];
    if(['studio','lab','work','bridgeDesk','console'].includes(s.type)||
      (s.type==='watch'||s.type==='chief')&&Math.sin(s.ang-m.a*Math.PI/180)>.99){
      o.desk=table.seed;
    }
  }
}

function skylinePeople(p,place,seatGuest){
  const {design,site,skyline:key,program,level}=p,{story,items,cores}=design;
  const nav=SkylineWalk.floor(p),here=CITYGAME.current()?.plan===p;
  const day=program==='office'?p.hours:[480,1200],all=[0,1440],visits=[510,1190];
  const hours=story?all:program==='hotel'?all:program==='gym'?[360,1340]:
    program==='restaurant'?[410,1310]:program==='roof'?[420,1280]:program==='office'?day:visits;
  const lobby=!level,hotel=program==='hotel',roof=program==='roof';
  const plant=program==='mechanical'||program==='data';
  const marine=key==='marine',service=['gate','bay','moon'].includes(key);
  const intro={
    exchange:'投资洽谈在前厅登记，来访请报预约的部门和姓名。',
    dawn:'先在这里登记，楼上观景区可以看到港湾。',
    galaxy:'共享会客厅可以等人，开会请先确认楼层。',
    gate:'这里办理入住。客房分南北两翼，请按房号走对应的电梯。',
    iron:'请先登记。投资者路演在二楼，入场后请走中间的过道。',
    civic:'办事请先取号，材料齐了再到综合窗口。',
    bay:'二楼婚宴从梯厅往里走。需要寄存行李可以来找我。',
    marine:'这里可以查船期，港区海图上标了各条航道。',
    moon:'欢迎入住。餐厅在二楼，客房请按房卡上的楼层走。'
  };
  const local=(o,u,v)=>({x:site.x+o.x+u*o.c-v*o.s,z:site.z+o.z+u*o.s+v*o.c});
  const at=i=>({x:nav.x(i),z:nav.z(i)});
  const clear=(x,z,pad=.87)=>!(here&&Math.hypot(x-rat.x/TILE,z-rat.y/TILE)<.91||
    G.npcs.some(o=>Math.hypot(x-o.x/TILE,z-o.y/TILE)<.8)||
    G.cats.some(o=>!o.dead&&Math.hypot(x-o.x/TILE,z-o.y/TILE)<1.1)||
    p.skyStoryPosts?.some(q=>Math.hypot(x-q.x,z-q.z)<.89)||
    p.activities?.some(a=>Math.hypot(x-p.x0-a.cx,z-p.y0-a.cy)<pad));
  function available(i){
    if(!nav.wing[i])return false;
    const {x,z}=at(i);
    if(!clear(x,z))return false;
    if(design.access.some(o=>{
      const a=x-site.x-o.x,b=z-site.z-o.z;
      return Math.abs(a*o.c+b*o.s)<o.w/2+.17&&Math.abs(b*o.c-a*o.s)<o.d/2+.19;
    }))return false;
    return true;
  }
  function post(i,ang,kind,title,line,duty=hours,role=kind){
    const {x,z}=at(i);
    const n=place(x-p.x0,z-p.y0,ang,kind,title,line,role,0,true);
    if(!n)return;
    n.skyline=key;n.dutyHours=duty;n.shiftDoor=nav.gates[nav.wing[i]-1];
    if(kind==='staff'){
      Object.assign(n.look,{shirt:'#'+design.theme[0].toString(16).padStart(6,'0'),
        accent:'#e7c185',phone:false,hat:null,hatKind:null});
      n.look.sig=npcLookKey(n.look);
    }
    return n;
  }
  // 从同一件家具或设备前的几个落脚点选择一处。只为有真实净空的岗位排班。
  function stand(o,kind,title,line,duty,role,wing){
    const candidates=o?[
      [0,o.d/2+.59],[-o.w*.35,o.d/2+.62],[o.w*.35,o.d/2+.62],
      [-o.w/2-.57,0],[o.w/2+.57,0],[0,-o.d/2-.59]
    ]:[[0,2.98],[-3.37,1.65],[3.37,1.65],[0,-3.01]];
    if(o?.type==='bar')candidates.unshift([0,-.67]);
    const m=o||cores[(wing||1)-1];
    for(const [u,v] of candidates){
      const q=local(m,u,v);
      const id=nav.near(q.x,q.z,o?.type==='bar'?.54:o?1.07:v<0?6.5:2.26,
        i=>(!wing||nav.wing[i]===wing)&&available(i));
      if(id<0)continue;
      const n=post(id,Math.atan2(site.z+m.z-nav.z(id),site.x+m.x-nav.x(id)),kind,title,line,duty,role);
      if(!n)continue;
      if(['bar','chart','server','hvac','model','scope','files','climb','gym'].includes(m.type)){
        const index=items.indexOf(m);
        const fixture=p.objs.find(o=>o.skyItem===index&&!o.seat&&!o.core&&o.kind!=='chair');
        if(fixture)n.post.fixture=fixture;
      }
      return n;
    }
  }
  function patrol(n,action='survey'){
    if(!n)return;
    const start={x:n.x,y:n.y,ang:n.ang,wait:4+n.seed%5,action};
    for(let k=0;k<12;k++){
      const ang=(k*5+n.seed%12)*Math.PI/6;
      const id=nav.near(n.x/TILE+2.57*Math.cos(ang),n.y/TILE+2.57*Math.sin(ang),.57,available);
      if(id<0)continue;
      const stop=nav.point(id);
      if(!nav.clearLeg(start,stop))continue;
      Object.assign(stop,{wait:4+n.seed%4,action,ang:ang+Math.PI/2});
      Object.assign(n.post,{type:'stroll',points:[start,stop],index:1,pace:35+n.seed%9});
      return;
    }
  }
  const used=new Set();
  function sit(s,kind,title,line,duty,task='rest',role=kind){
    const obj=p.slots[s.slot],table=p.slots[s.tableSlot??obj?.tableSlot];
    if(!obj||obj.thrown||npcObjGone(obj)||used.has(obj)||table?.thrown||npcObjGone(table)||!clear(s.x,s.z,.58))return;
    const ang=Math.atan2(Math.sin(s.ang),Math.cos(s.ang)),c=Math.cos(ang),b=Math.sin(ang);
    const scale=NPC_KINDS[kind].scale[1];
    // 餐桌外圈距椅心只有 23 厘米，落座点略向椅背退，让腰部留在桌板之外。
    for(const back of obj.kind==='sofa'?[0]:[0,.082]){
      const seat={x:s.x-back*c,z:s.z-back*b};
      if(!skylineChairClear(obj,seat,seat,scale))continue;
      for(const [u,v] of [[-.76,0],[0,.77],[0,-.77],[-.65,.59],[-.65,-.59],[.8,0],[.49,.66],[.49,-.66]]){
        const id=nav.near(seat.x+u*c-v*b,seat.z+u*b+v*c,.27,i=>nav.wing[i]&&clear(nav.x(i),nav.z(i)));
        if(id<0||!skylineChairClear(obj,seat,at(id),scale))continue;
        const home=at(id);
        let clearSeat=true;
        for(let j=1;j<=8;j++){
          if(nav.reserved(home.x+(seat.x-home.x)*j/8,home.z+(seat.z-home.z)*j/8)){clearSeat=false;break;}
        }
        if(!clearSeat)continue;
        const n=post(id,ang,kind,title,line,duty,role);
        if(!n)continue;
        if(obj.kind==='sofa'){
          // 大个子坐得稍靠后，让双膝越过前缘并保持脚掌落地。
          const inset=clamp(.43*(n.look.scale-.88),0,.08);
          const pose={x:seat.x-inset*c,z:seat.z-inset*b};
          if(skylineChairClear(obj,pose,home,n.look.scale))Object.assign(seat,pose);
        }
        used.add(obj);
        seatGuest(n,{x:seat.x*TILE,y:seat.z*TILE,obj,wreckKey:obj.wreckKey,area:s.area,type:s.type,
          occupied:true,dining:task==='meal',sip:task==='tea'});
        if(table)n.post.table=table;
        if(task==='edit'||task==='briefing'||task==='listen'||task==='welcome'){
          n.post.seat.publicSeat=false;n.post.task=task;
          if(task==='edit'){
            const [keyY,keyReach]=s.type==='bridgeDesk'?[.88,.7]:['chief','watch'].includes(s.type)?[.851,.58]:
              s.type==='studio'||s.type==='lab'?[.834,.55]:[.85,.51];
            Object.assign(n.post.seat,{keyY,keyReach:keyReach+back});
          }
        }
        Object.assign(n.look,{phone:task==='rest',prop:'none',bag:false,takeaway:false,hasUmb:false});
        if(task==='tea')n.look.cupStyle='tea';
        if(task==='meal'||task==='tea'){
          n.post.clock=(s.tableSlot??n.seed)%11;
          n.carry=['rice','banana','rainbow','cheese'][n.seed%4];
        }
        n.look.sig=npcLookKey(n.look);
        return n;
      }
    }
  }
  // 同桌有交谈对象，办公室先覆盖不同的工作组。楼层之间轮换桌次，同一间房
  // 重新进出则由 RoomShifts 保留原人、原椅和上次离开的状态。
  const seats=p.skySeats;
  function fill(types,limit,assign){
    const groups=new Map();
    for(const s of seats){
      if(!types.includes(s.type))continue;
      const id=p.slots[s.slot].tableSlot??s.area;
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(s);
    }
    const rows=[...groups.values()];
    let done=0;
    for(let offset=0;done<limit&&rows.some(row=>row.length>offset);offset+=2){
      for(let i=0;i<rows.length&&done<limit;i++){
        const row=rows[(level+i)%rows.length];
        for(let j=offset;j<Math.min(row.length,offset+2)&&done<limit;j++){
          if(assign(row[(j+level*2)%row.length]))done++;
        }
      }
    }
    return done;
  }
  const first=(...types)=>items.find(o=>types.includes(o.type));
  const guest=(s,duty=hours)=>sit(s,'tourist',hotel?'住客':roof?'观景游客':'来访者',null,duty);
  const tea=s=>sit(s,'shopper','茶客',null,hours,'tea');
  const diner=s=>sit(s,'shopper',story?'婚宴宾客':'食客',null,hours,'meal');
  const meeting=s=>sit(s,'commuter',story?'董事':'与会人员',null,hours,'briefing');
  const desk=s=>{
    const title=s.type==='lab'?'编目员':s.type==='bridgeDesk'?'船期调度员':
      s.type==='console'?'通信员':key==='civic'?'办事员':marine?'航务专员':'业务专员';
    const text=s.type==='bridgeDesk'?'靠泊顺序有调整，我在重新核对船期。':
      s.type==='console'?'请保持频道畅通，港区还在调度。':
      s.type==='lab'?'扫描后要核对卷号，原件归档才能借阅。':'这里是'+s.area+'，我得先把手上的记录核对完。';
    return sit(s,'commuter',title,text,marine&&s.type!=='work'?all:hours,'edit');
  };
  const bar=first('bar');
  // 值班室和主管室靠后墙的办公椅对着显示器，桌子对面另有访客席。
  for(const m of items.filter(o=>o.type==='watch'||o.type==='chief')){
    const q=local(m,m.w>5.46?-m.w*.165:0,-m.d/2+(m.d<3.2?1.38:1.85)-.75);
    const seat=seats.find(s=>s.type===m.type&&Math.hypot(s.x-q.x,s.z-q.z)<.1);
    if(!seat)continue;
    const chief=m.type==='chief';
    sit(seat,chief?'commuter':'staff',chief?'部门主管':'值班员',
      chief?'我还在复核本部门的材料。':'这里是'+m.name+'，请先登记。',chief?day:all,'edit');
  }
  if(lobby){
    const title=service?'酒店礼宾员':marine?'船期咨询员':key==='civic'?'导办员':'前台接待员';
    const guide=stand(first('counter')||first('model','chart'),'staff',title,intro[key],all,'host')||
      stand(null,'staff',title,intro[key],all,'host');
    if(guide){
      guide.skyGuide=true;
      guide.post.ang=guide.ang=Math.atan2(guide.shiftDoor.y-guide.y,guide.shiftDoor.x-guide.x);
    }
    fill(['counter'],2,s=>sit(s,'staff',s.area+'专员','请在柜台前稍候，我来查一下登记信息。',visits,'welcome','host'));
    fill(['lounge','salon','seats','bench'],4,s=>guest(s,visits));
    const exhibit=first('model','chart');
    if(exhibit)patrol(stand(exhibit,'tourist','参观者',null,visits),'photo');
    patrol(stand(first('watch'),'guard','大堂保安','请别在电梯门口堆放行李。',all));
  }else if(story){
    // 章节会读这些真实坐席的乘员。场景里不另放一层用于演出的替身。
    if(key==='iron')fill(['seats'],10,s=>sit(s,'commuter','路演听众',null,all,'listen'));
    if(key==='gate'){
      fill(['board'],8,meeting);
      fill(['dine'],4,s=>sit(s,'shopper','火锅店食客',null,all,'meal'));
    }
    if(key==='bay')fill(['dine'],12,diner);
  }else if(hotel){
    fill(['suite'],Math.max(2,Math.ceil(items.filter(o=>o.type==='suite').length*.55)),s=>guest(s,all));
    fill(['bench','salon','lounge'],1,s=>guest(s,visits));
    for(let j=0;j<cores.length;j++){
      const linen=items.find(o=>(o.type==='supply'||o.type==='credenza')&&
        (cores.length===1||Math.sign(o.z)===Math.sign(cores[j].z)));
      const n=stand(linen,'staff','客房服务员','需要换毛巾或补洗漱用品的话，请告诉我房号。',[440,1250],'staff',j+1);
      patrol(n);
    }
  }else if(roof){
    patrol(stand(first('watch','chart','scope'),'guard','观景区值班员','观景时请留在栏杆内。',all));
    fill(['bench','lounge','salon'],3,s=>guest(s));
    for(const o of items.filter(o=>o.type==='scope').slice(0,2))patrol(stand(o,'tourist','观景游客',null,hours),'photo');
  }else if(plant){
    const data=program==='data';
    patrol(stand(first('server','hvac'),'staff',data?'机房工程师':'机电技师',
      data?'机柜之间要留出散热通道。':'我在巡检风机和配电柜，请别碰开关。',all,'technician'),'browse');
    fill(['studio','lab','work'],2,desk);
  }else if(program==='restaurant'){
    fill(['dine'],10,diner);
    patrol(stand(first('kitchen','bar'),'staff','领位员','稍等，我去看看还有哪张桌子空着。',hours,'host'));
  }else if(program==='gym'){
    patrol(stand(first('gym','climb'),'staff','教练','先做几组热身，再去器械区。',hours,'host'));
    for(const o of items.filter(o=>['gym','climb','yoga'].includes(o.type)))
      patrol(stand(o,'jogger','健身会员',null,hours));
    fill(['lounge','bench'],2,s=>guest(s));
  }else{
    const archive=design.name.includes('档案'),cafe=design.name.includes('茶水');
    fill(['counter'],2,s=>sit(s,'staff','窗口专员','请把申请材料放在窗口前。',day,'welcome','host'));
    const jobs=fill(['studio','lab','bridgeDesk','console','work'],6,desk);
    fill(['board','review'],cafe?3:jobs>3?2:5,cafe?tea:meeting);
    fill(['salon','lounge','bench','seats','booth'],cafe?4:2,s=>cafe?tea(s):guest(s));
    if(archive||first('files','vault'))stand(first('vault','files'),'staff','档案管理员','查阅后请把资料送回登记处。',day);
    if(cafe)stand(first('kitchen'),'staff','茶水间服务员','刚煮好的茶在备餐台上。',day);
    if(marine&&first('chart'))stand(first('chart'),'commuter','航线专员','沿岸航道和进港方向都标在图上。',day);
  }
  if(bar){
    const food=/料理|火锅|厨房/.test(bar.name);
    stand(bar,food?'chef':'staff',food?'厨师':bar.name+'服务员',
      food?'刚开火，请离操作台远一点。':'请在台前稍等。',story?all:lobby?visits:hours);
  }
  // 值班岗位覆盖每一个独立梯厅，尤其是白帆之门没有连廊的客房层。
  for(const [j,door] of nav.gates.entries()){
    const staff=G.npcs.filter(n=>n.shiftDoor===door);
    if(staff.some(n=>n.floorRole)&&(!hotel||staff.some(n=>n.dailyRole==='guest'||n.kind==='tourist')))continue;
    if(hotel&&!staff.some(n=>n.kind==='tourist')){
      const suite=items.find(o=>o.type==='suite'&&(cores.length===1||Math.sign(o.z)===Math.sign(cores[j].z)));
      if(!suite||!stand(suite,'tourist','住客',null,all,'guest',j+1))
        stand(null,'tourist','住客',null,all,'guest',j+1);
    }
    if(!staff.some(n=>n.floorRole)){
      const n=stand(null,'guard','楼层值班员','这里是'+design.name+'，请保持梯厅畅通。',all,'guard',j+1);
      if(!level&&n&&!G.npcs.some(o=>o.skyGuide))n.skyGuide=true;
      if(!story)patrol(n);
    }
  }
}
