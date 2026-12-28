// 在进入新楼层、完成 RoomShifts.update 和 StoryKit.prepareRoom 后调用。
// 使用存档会保留的全班名单，避免凌晨验收时把尚未到班的职员误报为缺失。
function checkSkylinePeople(p,check){
  const people=RoomShifts.current()?.members||[],active=G.npcs;
  const tag=p.skyline+' F'+(p.level+1)+' ';
  const expect=(ok,label)=>check(!!ok,tag+label);
  const seated=people.filter(n=>n.post?.seat),working=people.filter(n=>n.post?.task==='edit');
  expect(people.length&&new Set(people).size===people.length,'NPC roster');
  expect(new Set(active).size===active.length&&active.every(n=>people.includes(n)||n.eventNpc?.roster===active),
    'single live roster including chapter actors');
  expect(people.every(n=>n.skyline===p.skyline&&n.def&&n.persona&&n.look?.sig&&n.dailyRole&&n.dutyHours&&
    n.shiftDoor?.fixedEntry&&n.shiftDoor.shiftVisible&&n.cityHome&&n.post),'identity, job and shifts');
  expect(people.every(n=>active.includes(n)===RoomShifts.during(n.dutyHours)||n.deferShift||n.shiftExit),
    'duty schedule');
  if(!p.level)expect(people.filter(n=>n.skyGuide&&n.floorRole).length===1,'one reception guide');
  if(p.design.story){
    const type={gate:'board',iron:'seats',bay:'dine'}[p.skyline];
    expect(seated.filter(n=>n.post.seat.type===type).length>=2,'regular audience at '+type);
  }
  if(p.program==='hotel')expect(people.some(n=>n.dailyRole==='guest'),'hotel guests');
  expect(new Set(seated.map(n=>n.post.seat.obj)).size===seated.length,'unique seats');
  const nav=SkylineWalk.floor(p);
  if(p.level)expect(nav.gates.length===p.design.cores.length,'one shift landing per core');
  if(p.design.parts.length===2&&p.design.cores.length===2){
    for(const q of [-1,1])expect(people.some(n=>
      Math.sign(n.cityHome.y+.5-p.site.z)===q&&Math.sign(n.shiftDoor.y/TILE-p.site.z)===q),
      'assigned wing '+q);
  }
  const homes=[],poses=[];
  for(const n of people){
    const {post,shiftDoor:door,cityHome}=n,name=n.kindName+' '+n.seed;
    if(!post||!door||!cityHome)continue;
    const home={x:(cityHome.x+.5)*TILE,y:(cityHome.y+.5)*TILE};
    expect(!CONTACT3.blocked(home.x,home.y,11,0,1.65)&&!CONTACT3.blocked(door.x,door.y,11,0,1.65),
      'clear post and arrival '+name);
    expect(homes.every(q=>Math.hypot(home.x-q.x,home.y-q.y)>.95*TILE),'separate posts '+name);
    homes.push(home);
    // 沿引擎真正的碰撞体逐段复核路线，不只判断格子是否标为可走。
    const points=nav.route(home,door.x,door.y);
    let from=home,valid=points.length>0;
    for(const to of points){
      const dx=to.x-from.x,dy=to.y-from.y,steps=Math.ceil(Math.hypot(dx,dy)/6);
      for(let i=1;i<=steps;i++){
        const x=from.x+dx*i/steps,y=from.y+dy*i/steps;
        if(CONTACT3.blocked(x,y,11,0,1.65)||p.loss?.gap(Math.floor(x/TILE),Math.floor(y/TILE)))valid=false;
      }
      from=to;
    }
    expect(valid&&Math.hypot(from.x-door.x,from.y-door.y)<1,'walk to shift gate '+name);
    const {seat,table,fixture}=post;
    const pose=seat||home;
    expect(poses.every(q=>Math.hypot(pose.x-q.x,pose.y-q.y)>.69*TILE),'separate occupants '+name);
    poses.push(pose);
    if(fixture)expect(p.slots[fixture.roomSlot]===fixture,'counter instance '+name);
    if(!seat)continue;
    const {obj}=seat,entry=p.skySeats.find(s=>s.slot===obj?.roomSlot);
    expect(obj&&p.slots[obj.roomSlot]===obj&&obj.wreckKey===seat.wreckKey&&
      (!table||p.slots[table.roomSlot]===table)&&!npcSeatBroken(n),'live chair and desk '+name);
    expect(entry&&entry.type===seat.type&&entry.area===seat.area&&
      Math.hypot(seat.x/TILE-entry.x,seat.y/TILE-entry.z)<.1&&Math.cos(post.ang-entry.ang)>.999,
      'chair position, orientation and room '+name);
    if(obj.kind==='sofa'){
      const scale=n.look.scale,hip=(seat.x/TILE-obj.centerX)*Math.cos(post.ang)+
        (seat.y/TILE-obj.centerZ)*Math.sin(post.ang);
      const legs=[0,1].map(i=>HumanMotion.seatedLeg({},scale,i));
      expect(entry.cushionFront>hip+.18&&legs.every(q=>
        hip+Math.min(-.384*Math.sin(q.thigh),q.z)*scale>entry.cushionFront+.05*scale),
        'knees and ankles clear sofa front '+name);
    }
    if(obj?.tableSlot!=null)expect(table&&table===p.slots[obj.tableSlot],'assigned table '+name);
    expect(post.office&&post.home&&Math.hypot(post.home.x-home.x,post.home.y-home.y)<1,
      'assigned seat approach '+name);
    // 按该角色的真实身形从地面试走到椅面，再退出到原地。检测对象与实际 NPC 共用碰撞体。
    const actor={...home,vx:0,vy:0,look:n.look,post};
    CONTACT3.move(actor,seat.x-home.x,seat.y-home.y,11);
    expect(Math.hypot(actor.x-seat.x,actor.y-seat.y)<.04*TILE,'physical sit '+name);
    CONTACT3.move(actor,home.x-actor.x,home.y-actor.y,11);
    expect(Math.hypot(actor.x-home.x,actor.y-home.y)<.04*TILE,'physical stand '+name);
    // 不改动游戏物件，仅将同一岗位放入故障场景，验证座椅失效走共用离座逻辑。
    const probe={post:{...post,seat:{...seat,obj:{_hidden:true}}},seatMix:1};
    expect(npcSeatBroken(probe),'damaged chair detected '+name);
    npcLoseSeat(probe,true);
    expect(!probe.seatMix&&!probe.post?.seat,'release damaged seat '+name);
  }
  // 每层抽一把在岗办公椅，用同一动画入口同时校验渲染、物理和脚下承载面。
  const chair=working.map(n=>n.post.seat.obj).find(o=>o.desk!=null);
  if(chair){
    const frag=chair.fragments?.find(f=>f.normal),box=CONTACT3.bounds(chair);
    const fitting=()=>p.fittings.find(f=>f.slot===chair.roomSlot);
    expect(frag&&box&&fitting(),'movable office chair');
    if(frag&&box&&fitting()){
      const x=chair.seatX,z=chair.seatZ,a=Math.PI/2-chair.ang;
      const vertex=placedBuffer(frag),x0=vertex[0],z0=vertex[2],minX=box.x0,minZ=box.z0;
      const ranges=chair.fragments.map(f=>{const v=placedBuffer(f);return {v,x:v[0],z:v[2]};});
      const surface=fitting(),motion=moveRoomFurniture(p,chair,x,z,a);
      const close=(a,b)=>Math.abs(a-b)<.001;
      try{
        motion.move(x+.32,z+.24,a);
        expect(ranges.every(r=>close(r.v[0],r.x+.32)&&close(r.v[2],r.z+.24)),
          'chair and contact shadow move together');
        expect(close(vertex[0],x0+.32)&&close(vertex[2],z0+.24)&&
          close(box.x0,minX+.32)&&close(box.z0,minZ+.24)&&
          close(fitting().x,surface.x+.32)&&close(fitting().z,surface.z+.24),'chair movement');
        motion.move(x,z,a+Math.PI/2);
        expect(close(vertex[0],x+z0-z)&&close(vertex[2],z-x0+x),'chair rotation');
      }finally{motion.release();}
      expect(vertex[0]===x0&&vertex[2]===z0&&close(box.x0,minX)&&close(box.z0,minZ)&&
        fitting().x===surface.x&&fitting().z===surface.z&&!frag.held,'chair restored');
    }
  }
  return {people:people.length,seated:seated.length,working:working.length,active:active.length};
}
