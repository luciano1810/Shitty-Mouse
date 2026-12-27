// 作息和班表使用同一个本地分钟。角色交接时沿用原始种子、班次与归属。
function dailyRoutines(world){
  const minute=CityTime.minute;
  const plans={
    walker:   [0,'home', 370,'walk', 465,'commute', 580,'errand', 705,'eat', 810,'walk', 1040,'errand', 1140,'walk', 1290,'home'],
    commuter: [0,'home', 400,'commute', 580,'business', 695,'eat', 795,'business', 1030,'commute', 1170,'errand', 1260,'home'],
    courier:  [0,'home', 365,'collect', 470,'deliver', 690,'rush', 810,'break', 865,'deliver', 1040,'rush', 1210,'collect', 1320,'home'],
    shopper:  [0,'home', 480,'market', 690,'eat', 785,'market', 1020,'checkout', 1110,'eat', 1190,'market', 1260,'home'],
    staff:    [0,'home', 425,'stock', 540,'serve', 705,'break', 780,'stock', 960,'serve', 1230,'close', 1300,'home'],
    chef:     [0,'home', 360,'prep', 460,'cook', 570,'prep', 660,'cook', 835,'break', 940,'prep', 1030,'cook', 1215,'clean', 1310,'home'],
    guard:    [0,'rounds', 400,'report', 465,'watch', 640,'rounds', 730,'report', 790,'watch', 1000,'rounds', 1160,'watch', 1320,'report', 1350,'rounds'],
    elder:    [0,'home', 345,'stretch', 445,'market', 580,'walk', 690,'eat', 760,'break', 870,'walk', 1050,'eat', 1130,'walk', 1220,'home'],
    kid:      [0,'home', 425,'commute', 495,'study', 695,'eat', 790,'study', 950,'play', 1090,'eat', 1160,'study', 1255,'home'],
    jogger:   [0,'home', 335,'stretch', 375,'run', 510,'break', 600,'walk', 720,'eat', 820,'walk', 1010,'stretch', 1060,'run', 1180,'break', 1250,'home'],
    tourist:  [0,'home', 440,'orient', 540,'visit', 705,'eat', 800,'visit', 1050,'sunset', 1150,'eat', 1240,'orient', 1330,'home'],
    drunk:    [0,'taxi', 150,'home', 630,'break', 730,'eat', 835,'walk', 1060,'eat', 1180,'social', 1380,'taxi'],
    crew:     [0,'standby', 390,'report', 440,'work', 700,'break', 790,'work', 1035,'inspect', 1130,'standby'],
    dock:     [0,'standby', 285,'collect', 405,'work', 660,'break', 745,'work', 995,'collect', 1100,'standby'],
    resident: [0,'sleep', 395,'wash', 440,'breakfast', 515,'chores', 675,'prep', 720,'eat', 780,'break', 870,'chores', 1035,'prep', 1100,'eat', 1160,'tv', 1315,'wash', 1365,'sleep'],
    guest:    [0,'sleep', 445,'wash', 495,'pack', 560,'business', 715,'eat', 780,'break', 885,'business', 1110,'tv', 1300,'wash', 1370,'sleep'],
    teacher:  [0,'standby', 440,'prepare', 490,'teach', 705,'eat', 795,'teach', 980,'prepare', 1090,'standby'],
    medic:    [0,'rounds', 390,'report', 475,'rounds', 575,'consult', 740,'report', 815,'consult', 995,'rounds', 1170,'report', 1260,'rounds'],
    patient:  [0,'break', 420,'wash', 490,'wait', 700,'eat', 775,'break', 860,'wait', 1050,'eat', 1150,'tv', 1270,'break'],
    host:     [0,'standby', 395,'prepare', 485,'welcome', 690,'report', 770,'welcome', 1060,'report', 1130,'welcome', 1280,'close', 1340,'standby'],
    technician:[0,'standby', 405,'inspect', 490,'work', 710,'break', 790,'inspect', 990,'work', 1080,'report', 1170,'standby'],
    passenger:[0,'late', 360,'orient', 430,'rush', 575,'wait', 695,'break', 790,'orient', 1010,'rush', 1160,'wait', 1280,'late']
  };
  // 用同一份动作参数驱动近处骨架和远景简模。最后两列分别是室内家具与室外设施。
  const tasks={};
  function task(id,label,action,speed,pause,inside='',outside=''){
    tasks[id]={id,label,action,speed,pause,inside:inside.split(' ').filter(Boolean),outside:outside.split(' ').filter(Boolean)};
  }
  task('home','回家','yawnStretch',.91,5,'bed wardrobe luggage','taxiStand busStop');
  task('walk','散步','lookAround',.84,2,'planter bench','bench sculpture');
  task('commute','赶车','survey',1.18,.9,'reception','busStop taxiStand');
  task('business','办事','phoneCheck',1,3,'desk counter meeting','wayfinding phoneBooth');
  task('errand','采购','browse',.94,3,'shelf fridge counter','bikeRack cafeTable');
  task('collect','取件','browse',.91,3,'crate boxes pallet luggage','bikeRack');
  task('deliver','送件','greet',1.08,1.6,'counter reception','bikeRack');
  task('rush','赶时间','survey',1.17,1,'reception','busStop wayfinding');
  task('market','选购','browse',.78,4.4,'shelf fridge freezer','cafeTable');
  task('checkout','结账','phoneCheck',.95,3.4,'counter counter2 hoststand');
  task('stock','补货','browse',.87,5,'shelf fridge boxes crate');
  task('serve','接待','greet',.93,4.5,'counter counter2 hoststand');
  task('prep','备餐','browse',.92,5,'fridge freezer sink shelf','cafeTable');
  task('cook','出餐','browse',1.09,3,'counter island stove hoststand');
  task('clean','收拾餐具','browse',.86,5,'sink table counter');
  task('close','盘点','survey',.81,4,'counter shelf locker');
  task('watch','值守','survey',.73,6,'reception counter','wayfinding');
  task('rounds','巡查','survey',1.04,2.3,'bed rack car locker','parkingMeter wayfinding');
  task('report','交接班','phoneCheck',.88,5,'counter desk reception');
  task('inspect','巡检','survey',.9,3,'rack tank server pipe car');
  task('work','作业','browse',1,3,'server rack crate pallet boxes');
  task('standby','值班','lookAround',.7,7,'desk counter locker');
  task('break','休息','phoneCheck',.74,6,'sofa bench chair','bench cafeTable');
  task('stretch','热身','yawnStretch',.7,4,'locker bench','bench playground');
  task('run','锻炼','lookAround',1.1,.5,'treadmill weights');
  task('play','玩耍','wave',1.07,1.7,'toy rug tv','playground');
  task('study','学习','listen',.78,6,'desk whiteboard shelf','wayfinding');
  task('teach','讲课','explain',.85,6,'whiteboard desk');
  task('prepare','整理资料','browse',.88,4,'desk shelf reception');
  task('consult','接诊','explain',.82,4,'desk counter bed');
  task('welcome','迎宾','greet',.91,5,'reception counter hoststand');
  task('orient','看路线','survey',.93,3,'reception','wayfinding busStop');
  task('visit','观光','photo',.83,4,'telescope planter','sculpture wayfinding');
  task('sunset','看风景','photo',.74,6,'telescope bench','sculpture bench');
  task('taxi','等车','wave',.88,5,'reception','taxiStand busStop');
  task('social','聊天','greet',.87,4,'barstool table','cafeTable');
  task('sleep','睡觉',null,1,0,'bed');
  task('wash','洗漱','browse',.85,5,'sink tub');
  task('breakfast','准备早餐','browse',.9,4,'fridge table counter');
  task('eat','用餐','meal',.86,6,'table diningtable coffee minibar','cafeTable bench');
  task('chores','整理房间','browse',.82,4,'wardrobe shelf desk planter');
  task('tv','看电视','listen',.71,9,'tv sofa');
  task('pack','收拾行李','browse',.93,5,'luggage wardrobe');
  task('wait','等候','phoneCheck',.92,4,'bench chair');
  task('late','夜间乘车','yawnStretch',.89,5);

  function at(role,seed,m=minute()){
    const list=plans[role]||plans.walker;
    // 每人提前或推迟最多十二分钟，跨午夜按同一时钟回绕。
    const local=(m+1440+(seed%25)-12)%1440;
    let i=list.length-2;
    while(i>0 && local<list[i])i-=2;
    return tasks[list[i+1]];
  }
  const identities={office:'commuter',worker:'crew',fisher:'dock',resident:'walker',child:'kid',runner:'jogger'};
  function role(n){
    if(n.dailyRole)return n.dailyRole;
    if(n.siteWorker)return 'crew';
    if(n.post?.type==='vendor')return 'staff';
    return n.kind;
  }
  function assign(n){
    const m=minute();
    if(n.dayMinute===m)return;
    const next=at(role(n),n.daySeed??n.seed,m),before=n.routine;
    n.dayMinute=m;n.routine=next;
    if(!before||next===before||n.state!=='walk'||n.meeting||n.post||n.shiftExit)return;
    n.path=[];n.pathT=0;n.restT=0;n.interest=null;n.activity=null;
  }
  function rail(n){
    const m=minute();
    if(n.dayMinute!==m){n.dayMinute=m;n.routine=at('passenger',n.seed,m);}
    return n.routine;
  }

  // 只在需要新路线时找目标，目标损坏或离开当前地图后不再使用。
  function furniture(a,task){
    let best=null,min=Infinity;
    for(const o of MAP[a.floor].objs){
      if(!task.inside.includes(o.kind)||o.broken||o.thrown||o.destroyed||o._hidden)continue;
      const x=(o.x+(o.w||1)/2)*TILE,y=(o.y+(o.h||1)/2)*TILE;
      if(a.box && !G.inBuilding && (x<a.box.x0*TILE||y<a.box.y0*TILE||
          x>(a.box.x1+1)*TILE||y>(a.box.y1+1)*TILE))continue;
      const d=Math.hypot(x-a.x,y-a.y);
      const cost=d+task.inside.indexOf(o.kind)*TILE*.74+(a.lastStop===o?4*TILE:0);
      if(cost<min){best={x,y,ref:o,id:o,action:task.action};min=cost;}
    }
    return best;
  }
  const destinations={
    study:['school'],home:['house','apartment','hotel'],business:['office','tower','civic'],
    collect:['warehouse','factory'],deliver:['apartment','office','shop','tower'],run:['school'],
    eat:['shop','mall'],market:['shop','mall'],errand:['shop','mall'],checkout:['shop','mall']
  };
  function goal(n,radius){
    const t=n.routine;
    if(G.inBuilding)return furniture(n,t);
    if(t.outside.length){
      const place=world.landmark(n,radius*TILE,t.outside,t.action);
      if(place)return place;
    }
    const kinds=destinations[t.id];
    if(kinds && n.cityHome){
      const e=world.entrances(n.x,n.y,(radius+4)*TILE).find(e=>
        kinds.includes(e.kind) && e.id!==n.lastStop && !BuildingDamage.ruined(e.buildingId));
      if(e)return {x:e.wx,y:e.wz,id:e.id,action:t.action};
    }
    if(t.id==='home'||t.id==='standby'||t.id==='study'){
      const home=n.cityHome||n.home;
      return {x:(home.x+.5)*TILE,y:(home.y+.5)*TILE,action:t.action};
    }
    return null;
  }
  function atPost(n){
    const p=n.post,t=n.routine;
    if(!t || n.seesRat || n.alarm || n.attention)return false;
    const u=p.clock%(t.pause+2.4);
    if((p.type==='parent' && t.id==='walk')||(p.type==='play'&&t.id==='play'))return false;
    if(p.type==='sit' && p.phone && t.id!=='home' && t.id!=='eat'){
      if(u<3.7){n.activity='phoneCheck';n.activityPhase=u/3.7;}
      return true;
    }
    if(u<t.pause){
      n.activity=n.look.prop==='crate'?'survey':t.action;n.activityPhase=u/t.pause;
    }
    return true;
  }

  // 每层自己的名单。下班先走到楼梯、电梯或门口；在别处过了换班时间，重进时直接恢复当班名单。
  const ownerRoles={apartment:'resident',hotel:'guest',school:'teacher',medical:'medic',
    restaurant:'chef',retail:'staff',lobby:'host',industrial:'technician',mechanical:'technician',
    parking:'guard',gym:'host',club:'host',data:'technician',office:'host'};
  const visitors={
    restaurant:['chef','staff','shopper','tourist'],retail:['staff','shopper','shopper','guard'],
    school:['kid','staff','kid'],medical:['staff','elder','walker'],gym:['jogger','staff','jogger'],
    industrial:['staff','courier','guard'],mechanical:['staff','guard'],data:['staff','guard'],
    parking:['guard','commuter'],hotel:['tourist','staff'],lobby:['staff','commuter','guard'],
    apartment:['kid','elder'],office:['commuter','staff'],roof:['tourist','guard']
  };
  function roomKind(program,i,fallback){
    const list=visitors[program]||fallback;
    return list[i%list.length];
  }
  function register(plan){
    const area=plan.program,door=RoomShifts.arrival(plan);
    const members=G.npcs.slice();
    for(const o of G.owners){
      o.dailyRole=ownerRoles[area]||'guard';
      if(o.dailyRole==='resident'||o.dailyRole==='guest'){
        const bed=world.restPlace(o);
        if(bed){
          const spot=standNear(o,{x:bed.x*TILE,y:bed.z*TILE});
          if(spot){o.home={x:spot.x,y:spot.y};o.x=spot.x;o.y=spot.y;}
        }
      }
    }
    for(const n of members){
      if(plan.hospital&&n.dutyHours)continue;
      if((plan.newBay||plan.hours)&&n.post&&n.floorRole)continue;
      n.dailyRole=n.kind;
      if(area==='school')n.dailyRole=n.kind==='staff'?'teacher':'kid';
      if(area==='medical')n.dailyRole=n.kind==='staff'?'medic':'patient';
      if(area==='lobby' && n.kind==='staff')n.dailyRole='host';
      if(['mechanical','data','industrial'].includes(area) && n.kind==='staff')n.dailyRole='technician';
      if(area==='hotel' && n.kind==='tourist')n.dailyRole='guest';
      if(area==='gym' && n.kind==='staff')n.kindName='教练';
      if(area==='apartment' && n.kind!=='kid')n.dailyRole='resident';
      if(n.dailyRole==='teacher')n.kindName='教师';
      if(n.dailyRole==='medic')n.kindName='医护人员';
      if(n.dailyRole==='patient')n.kindName='就诊者';
      if(n.dailyRole==='technician')n.kindName='技术员';
      if(n.post && n.floorRole && area!=='lobby')n.post=null;
      if(n.kind==='guard')n.dailyRole='guard';
    }
    RoomShifts.register({members,area,door:{x:door.x,y:door.y}},syncRoom);
  }
  function offShift(n,area,m){
    const id=n.routine.id;
    if(n.dutyHours)return !RoomShifts.during(n.dutyHours,m);
    if(n.dailyRole==='guard'||n.dailyRole==='medic'||n.dailyRole==='host')return false;
    if(area==='school')return m<430||m>=1080;
    if(area==='gym')return m<360||m>=1350;
    if(area==='retail' && n.kind!=='staff')return m<480||m>=1280;
    if(area==='restaurant' && n.kind!=='chef' && n.kind!=='staff')return m<410||m>=1300;
    if(area==='roof')return m<360||m>=1320;
    return id==='home'||id==='sleep';
  }
  function syncRoom(group,dt,enter){
    if(enter){
      for(const o of G.owners){
        o.goal=null;
        if(o.state==='routine')o.path=[];
        ownerTime(o);
      }
      for(const n of group.members)if(n.interest){n.interest=null;n.restT=0;}
    }
    const m=minute(),newDay=enter&&group.day!=null&&group.day!==CityTime.days;
    for(const n of group.members){
      if(!enter && group.day===CityTime.days && group.minute===m && !n.shiftDone && !n.deferShift)continue;
      // 跨日重开休眠楼层，先结束昨日的临时反应，再按当日班次落位。
      // 否则受惊离队者会被 onDuty 跳过，滞留在已结束的场次中。
      if(newDay && typeof n.dutyHours==='function' && NpcRoster.mobile(n) && NpcRoster.remove(G.npcs,n)){
        world.resetWalk(n);
        n.shiftExit=null;n.shiftDone=false;n.bubble=null;
      }
      if(!RoomShifts.onDuty(n)){n.deferShift=true;continue;}
      n.deferShift=false;
      assign(n);
      const index=G.npcs.indexOf(n);
      if(offShift(n,group.area,m)){
        if(index<0)continue;
        if(n.meeting)world.endMeeting(n);
        if(enter || n.shiftDone&&!n.shiftExit?.shiftVisible?.()){
          G.npcs.splice(index,1);n.shiftDone=false;n.shiftExit=null;
        }else if(!n.shiftExit){
          if(n.post?.seat)n.post.docked=false;
          n.shiftExit={...(n.shiftDoor||group.door),clock:0};n.path=[];n.restT=0;n.activity=null;
        }
      }else{
        if(index<0){
          // 同批换班时，门线让给刚进来的人。其余人使用本层已分配的落脚点。
          const point=p=>({x:(p.x+.5)*TILE,y:(p.y+.5)*TILE});
          const home=point(n.cityHome||n.home);
          const vacant=p=>{
            const near=o=>!o.dead && Math.hypot(p.x-o.x,p.y-o.y)<.72*TILE;
            if(near(rat) || G.npcs.some(near) || G.owners.some(near))return false;
            return !(world.blocked(p.x,p.y,11,0,1.65));
          };
          const door=n.shiftDoor?.arrival||n.shiftDoor||group.door;
          // 初次布置和唤醒休眠层照常到岗。电视塔营业中换班只经可用、看不见的门点。
          const useDoor=!enter&&vacant(door);
          if(!enter&&(n.shiftDoor?.arrival&&!useDoor||door.shiftVisible&&(!useDoor||door.shiftVisible()))){
            n.deferShift=true;
            continue;
          }
          let q=useDoor?door:home;
          if(!vacant(q)){
            // 有独立入口和出口的岗位只能在指定门口或自己的岗位出现。
            if(n.shiftDoor?.arrival||n.shiftDoor?.fixedEntry){n.deferShift=true;continue;}
            const free=MAP[0].free.find(cell=>{
              const p=point(cell);
              return vacant(p);
            });
            if(!free){n.deferShift=true;continue;}
            q=point(free);
          }
          if(n.post?.seat){n.post.docked=false;n.seatMix=0;}
          n.x=q.x;n.y=q.y;n.vx=n.vy=0;
          G.npcs.push(n);
        }
        if(index<0||n.shiftExit){
          n.shiftExit=null;n.shiftDone=false;n.path=[];n.restT=0;n.activity=null;
        }
      }
    }
    group.minute=m;group.day=CityTime.days;
  }

  // 住户在家具旁的可达地面活动。老城只在自家范围选点，楼内使用由入口连通的格子。
  function standNear(o,goal){
    const best=[];
    const cx=Math.floor(goal.x/TILE),cy=Math.floor(goal.y/TILE);
    const b=o.box;
    for(let y=cy-3;y<=cy+3;y++)for(let x=cx-3;x<=cx+3;x++){
      if(!G.inBuilding && b && (x<=b.x0||x>=b.x1||y<=b.y0||y>=b.y1))continue;
      const ch=MAP[o.floor].grid[y]?.[x];
      if(!ch||BLOCK.has(ch)||isRoadCell(x,y))continue;
      const px=(x+.5)*TILE,py=(y+.5)*TILE;
      if(world.blocked(px,py,14,o.floor,1.7))continue;
      const d=Math.hypot(px-goal.x,py-goal.y);
      best.push({x:px,y:py,d:d+.13*Math.hypot(px-o.x,py-o.y)});
    }
    best.sort((a,b)=>a.d-b.d);
    for(const q of best.slice(0,6)){
      if(Math.hypot(q.x-o.x,q.y-o.y)<8)return q;
      q.path=world.route(o,q.x,q.y);
      if(q.path.length)return q;
    }
    return null;
  }
  function ownerTime(o){
    const m=minute();
    if(o.dayMinute!==m){
      let next=at(o.dailyRole||'resident',o.seed,m);
      if(next.id==='home')next=tasks.standby;
      if(next!==o.routine && o.state==='routine'){
        o.path=[];o.goal=null;o.activity=null;o.t=0;
      }
      o.routine=next;o.dayMinute=m;
    }
    // 没卧室的楼层或床已损毁时，改在起居区休息，不能在寻路终点铺被子。
    if(o.routine.id==='sleep' && !world.restPlace(o))o.routine=tasks.break;
    const asleep=o.routine.id==='sleep';
    if(asleep && o.state==='routine')world.state(o,'return');
    if(!asleep && (o.state==='sleep'||o.state==='return')){
      world.state(o,'routine');o.awakeT=0;
    }
  }
  function ownerStep(o,dt){
    const t=o.routine;
    if(world.seesRat(o)){world.state(o,'chase');world.alert();return;}
    if(o.heard>=1){world.state(o,'patrol');return;}
    if(o.roomNoise>.5 && G.poops.length){world.state(o,'mop');return;}
    if(o.goal?.ref&&(o.goal.ref.broken||o.goal.ref.thrown||o.goal.ref._hidden||o.goal.ref.destroyed)){o.goal=null;o.path=[];}
    if(!o.goal){
      const g=furniture(o,t)||o.home;
      const q=standNear(o,g)||o.home;
      o.goal={x:g.x,y:g.y,sx:q.x,sy:q.y,ref:g.ref};
      o.lastStop=g.ref;
      o.path=q.path||world.route(o,q.x,q.y);
      o.t=0;
    }
    if(o.path.length){
      o.activity=null;
      world.walk(o,dt,CFG.owner.patrolSpeed*t.speed);
    }else{
      o.vx=o.vy=0;
      o.t+=dt;
      const nearGoal=Math.hypot(o.x-(o.goal.sx??o.goal.x),o.y-(o.goal.sy??o.goal.y))<48;
      if(!nearGoal){
        o.activity=null;
        if(o.t>1.2)o.goal=null;
      }else{
        const a=Math.atan2(o.goal.y-o.y,o.goal.x-o.x)-o.ang;
        o.ang+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*6));
        const dur=Math.max(.5,t.pause||0);
        o.activity=t.pause>0 && o.t<t.pause?t.action:null;
        o.activityPhase=Math.min(1,o.t/dur);
        if(o.t>(t.pause||0)+1.8)o.goal=null;
      }
    }
    world.slip(o);
  }
  return {at,minute,assign,goal,atPost,rail,roomKind,register,ownerTime,ownerStep,identities};
}
