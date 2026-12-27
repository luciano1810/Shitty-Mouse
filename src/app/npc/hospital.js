// 使用病床、长椅和服务台的实际位置布岗。预览和进入共用同一批市民。
function hospitalPeople(p,place,seatGuest){
  const {x0,y0,level,hospitalWest:west}=p;
  const gate=level===9?p.arrivalStairs.approach:p.elevator.approach;
  const shiftDoor=level?{x:gate.x,y:gate.y}:{x:p.exit.wx,y:p.exit.wz};
  const bounds={x0:shiftDoor.x/TILE-.5,z0:shiftDoor.y/TILE-.5,x1:shiftDoor.x/TILE+.5,z1:shiftDoor.y/TILE+.5,top:2};
  shiftDoor.shiftVisible=()=>SpawnView.visible(bounds,p.floorY);
  const messages=west?[
    '西区二楼看口腔、耳鼻喉和皮肤科，三楼做影像检查。',
    '挂号后在这里候诊。走连廊可以去东楼门诊。',
    '请带好检查单，阅片室在连廊那头。',
    '一号、二号手术室在北侧，家属可以到五楼花园等候。',
    '沿步道慢慢走，廊架下有座位。'
  ]:[
    '进门左手是急诊，住院登记和药房在大厅南侧。',
    '请留意叫号屏。西翼专科门诊在连廊那头。',
    '标本接收在南侧，做 CT 请走西侧连廊。',
    '输液区在窗边，西边的连廊通往手术层。',
    '沿西侧露台可以走到康复花园。'
  ];
  function available(x,z){
    return !p.loss?.gap(x,z)&&!p.activities.some(d=>Math.hypot(x-x0-d.cx,z-y0-d.cy)<.87)&&
      (CITYGAME.current()?.plan!==p||Math.hypot(rat.x/TILE-x,rat.y/TILE-z)>.78);
  }
  for(const {x,z,ang,staff,color} of p.workers){
    if(!available(x,z))continue;
    const title=staff?(!level?'导诊护士':level===1?'门诊医生':level===2?'医技人员':west&&level===3?'手术室护士':'责任护士'):
      level>=5?'陪护家属':west&&level===4?'康复患者':'就诊市民';
    const text=messages[level]||(level===8?'停机坪从西北角的屋面梯上去。':'病房都在南侧，有事来护士站找我。');
    const n=place(x-x0,z-y0,ang,staff?'staff':'commuter',title,staff?text:null,staff?'medic':level>=5?'passenger':'patient',0,true);
    if(!n)continue;
    n.dutyHours=p.hours;n.shiftDoor=shiftDoor;
    if(staff)Object.assign(n.look,EncounterLooks.nurse,{shirt:west&&level===3?'#5bb4ae':'#f6f6ee',accent:'#027e7e',phone:false});
    else {n.look.shirt=color;n.post=null;}
    n.look.sig=npcLookKey(n.look);
  }
  let count=0;
  for(const seat of p.seats){
    if(count>=(level<4?3:1)||seat.n<3)continue;
    const o=p.slots[seat.slot],x=seat.x+(seat.n%2?0:.31),z=seat.z;
    if(o.broken||!available(x,z)||!available(x,z+.84*seat.dir))continue;
    const n=place(x-x0,z-y0+.84*seat.dir,o.ang,'commuter',level>=5?'陪护家属':!west&&level===3?'输液患者':'候诊市民',
      null,level>=5?'passenger':'patient',0,true);
    if(!n)continue;
    n.dutyHours=p.hours;n.shiftDoor=shiftDoor;
    seatGuest(n,{seed:o.seed,obj:o,wreckKey:o.wreckKey,x:x*TILE,y:z*TILE});
    count++;
  }
}

// 收治名单与常规工作人员共用 CityPopulation 和 RoomShifts。
const HospitalAdmissions=(()=>{
  const {cases,berth}=HospitalCare;
  function register(plan,person){
    if(!plan.objs.some(o=>o.care))return;
    const group=RoomShifts.current();
    const admit=p=>populate(p,group,person,Math.random);
    admit(plan);
    group.resumeRoster=p=>{
      // 梯口折返和连廊交接可能在同一帧反复挂载。只有整层离开模拟一段时间才安排下一批。
      if(G.t-group.lastActive<90)return;
      const batch=group.members.filter(n=>n.look?.care);
      if(batch.some(n=>!RoomShifts.onDuty(n)||n.post?.leaving||n.post?.drop||
          n.alarm||n.meeting||n.culpritT>0||n.post&&Math.hypot(n.x-n.post.x,n.y-n.post.y)>8))return;
      for(const n of batch){
        NpcRoster.remove(group.members,n);
        NpcRoster.remove(G.npcs,n);
      }
      admit(p);
      group.lastActive=G.t;
    };
    group.lastActive=G.t;
  }
  function populate(p,group,person,random){
    const here=CITYGAME.current()?.plan===p;
    const free=(x,z)=>!p.loss?.gap(x,z)&&!CONTACT3.blocked(x*TILE,z*TILE,11.5,0,1.76)&&
      (!here||Math.hypot(rat.x/TILE-x,rat.y/TILE-z)>.75)&&
      !p.activities.some(a=>Math.hypot(x-p.x0-a.cx,z-p.y0-a.cy)<.74)&&
      !G.npcs.some(n=>!n.dead&&Math.hypot(x-n.x/TILE,z-n.y/TILE)<.63);
    for(const o of p.objs){
      if(!o.care||o.thrown||npcObjGone(o))continue;
      const {care,theatre}=o,op=care==='surgery',scan=care==='scan',er=care==='emergency';
      const {x,z,ang,height}=berth(o),side=theatre===0?-1:1;
      if(p.loss?.gap(x,z))continue;
      const [chance,title,line]=cases[care];
      const occupied=random()<chance;
      // 岗位和复岗点都在床外。术者站在托板的脚端，留出仪器和器械车的操作面。
      const sx=x+side*.785,ax=x-side*.785,sz=z+.426;
      const nx=x+.904,nz=z+.092;
      const landing=op?[[x,z+1.62]]:scan?[[x+.8,z-.82],[x-.8,z-.82]]:
        [[x+.935,z-.652],[x-.935,z-.66],[x,z-1.514]];
      const home=landing.find(([u,v])=>free(u,v));
      function add(type,role,reply,u,v,yaw,patient=null){
        const sick=type==='patient',kind=sick?'commuter':'staff';
        const spot=sick?home:[u,v];
        const n=person(kind,{x:spot[0]-.5,y:spot[1]-.5},random);
        n.kindName=role;n.dailyRole=sick?'patient':'medic';n.ang=yaw;
        n.floorRole=[kind,role,reply||'请帮我叫一下护士。'];n.carries=false;n.dutyHours=p.hours;
        if(!sick)n.name=n.name.slice(0,1)+role;
        n.x=u*TILE;n.y=v*TILE;
        const j=n.post={type,fixture:o,care,theatre,patient,x:n.x,y:n.y,ang:yaw,
          clock:0,duration:6,reply};
        n.activity=sick?care:type;
        const l=n.look;
        Object.assign(l,{care,duty:type,hat:null,hatKind:'none',hairStyle:l.hairStyle==='bald'?'bald':'short',
          phone:false,prop:'none',bag:false,hasUmb:false,takeaway:false,apron:false,
          glasses:false,beard:null,pattern:'solid',mask:!sick,maskColor:'#d6f3ed',
          shoe:'#dee9e9',girth:clamp(l.girth,.88,1.04),accent:'#007d83'});
        if(sick){
          Object.assign(l,{top:'shirt',shirt:op?'#78b8ae':'#b8dce6',pants:'#92b9cc',
            pattern:op?'solid':'stripe',patternColor:'#e2f0f1',scale:op?1:clamp(l.scale,.92,.98)});
          Object.assign(j,{height,asleep:op||scan,exitX:home[0]*TILE,exitY:home[1]*TILE,
            exitAng:Math.atan2(home[1]-z,home[0]-x)});
        }else if(op){
          const doctor=type==='surgeon';
          Object.assign(l,{top:'scrubs',hatKind:'surgical',hat:doctor?'#77c4c3':'#97d7d1',
            shirt:doctor?'#217a82':'#3a9896',pants:doctor?'#225765':'#2a7178',
            gloves:'#d7eef4',scale:doctor?1.04:1});
        }else Object.assign(l,EncounterLooks.nurse,{mask:true,scale:1});
        l.topLabel=sick?'病号服':op?'手术衣':'护士服';
        l.sig=npcLookKey(l);
        group.members.push(n);
        return n;
      }
      if(op){
        if(occupied&&home&&free(sx,sz)&&free(ax,sz)){
          const patient=add('patient',title,line,x,z,ang);
          add('surgeon','主刀医生','手术正在进行，请在门外等候。',sx,sz,Math.atan2(-.38,-side*.785),patient);
          add('assist','器械护士','请给器械车留出通道。',ax,sz,Math.atan2(-.26,side*.785),patient);
        }else if(free(x+side*1.21,z-.32)){
          add('prepare','手术室护士','这间手术室还在做术前准备。',x+side*1.21,z-.32,side<0?0:Math.PI);
        }
      }else{
        const patient=occupied&&home?add('patient',title,line,x,z,ang):null;
        if(scan)continue;
        if(patient&&(er||random()<(care==='ward'?.28:.57))&&free(nx,nz)){
          add('rounds',er?'急诊护士':'责任护士',er?'正在给病人做检查，请让一下。':'我在查房，有事可以按床头呼叫铃。',
            nx,nz,Math.PI,patient);
        }else if(er&&free(x+1.096,z+.827)){
          add('prepare','急诊护士','急诊先在这里分诊。',x+1.096,z+.827,Math.PI);
        }
      }
    }
  }
  return {register};
})();
