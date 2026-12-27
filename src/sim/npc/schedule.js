// 返回本帧实际推进的步长。null 代表休眠，保留零步长帧触发的状态切换。
function pedestrianStep(n,dt,tick,inView){
  if(n.jetLift)return null;
  const d2=(n.x-rat.x)**2+(n.y-rat.y)**2;
  const walking=!n.dead&&!n.launched&&!n.burning&&n.state==='walk'&&!n.alarm&&!n.seesRat&&!n.evidence;
  if(d2>((walking?130:180)*TILE)**2){
    n._bgDt=0;
    return null;
  }
  if(walking && d2>(20*TILE)**2){
    const stride=d2>(60*TILE)**2||!inView(n.x/TILE,n.y/TILE,0) ? 6 : d2>(32*TILE)**2 ? 3 : 1;
    // 低频预览下，分段上岗和离岗路线的累计步长不能反复超过 .16 秒上限。
    const interval=G.inBuilding&&(n.shiftExit?.points||n.post?.points)?
      Math.min(stride,Math.max(1,Math.floor(.16/dt))):stride;
    if(interval>1){
      n._bgDt=(n._bgDt||0)+dt;
      if((((n.seed|0)&255)+tick)%interval)return null;
      dt=Math.min(.16,n._bgDt);
      n._bgDt=0;
      return dt;
    }
  }
  if(n._bgDt){
    dt=Math.min(.16,dt+n._bgDt);
    n._bgDt=0;
  }
  return dt;
}

function tickNpcBubble(n,dt){
  if(n.bubble&&(n.bubble.life-=dt)<=0)n.bubble=null;
}

// 排班包括未到岗者，实到人员仍由楼层持有。跨楼层离岗时解除排班，换班不会再把同一人召回。
const RoomShifts=(()=>{
  const shifts=new WeakMap();
  // 二层小楼的上层直接用楼梯平台，首层走街门。特殊建筑沿用设计的交通核。
  const arrival=plan=>plan.elevator?.approach||plan.spawn;
  function during(hours,m=CityTime.minute()){
    // 每日变化的排班与固定班次共用门口、离场和房间休眠恢复。
    if(typeof hours==='function')hours=hours(m,CityTime.days);
    return m>=hours[0]&&m<hours[1];
  }
  function onDuty(n){
    return n.state==='walk'&&!n.dead&&!n.launched&&!n.onFire&&!n.burning;
  }
  function register(team,sync){
    const shift={minute:-1,...team,sync};
    shifts.set(G.npcs,shift);
    return shift;
  }
  const current=()=>shifts.get(G.npcs);
  function update(dt,enter=false){
    const shift=current();
    if(shift?.resumeRoster)shift.lastActive=G.t;
    if(shift)shift.sync(shift,dt,enter);
  }
  function release(n,state){
    const shift=shifts.get(state.npcs);
    if(shift)NpcRoster.remove(shift.members,n);
    if(state.links)state.links=state.links.filter(link=>link.actor!==n);
  }
  // 人物和排班跨缓存淘汰保留。休眠时卸下本层模型引用，再进门时只重绑实例。
  function park(){
    const links=[];
    function sleep(n){
      function detach(target,key){
        const slot=target?.[key]?.roomSlot;
        if(slot==null)return;
        links.push({actor:n,target,key,slot});
        target[key]=null;
      }
      const p=n.post;
      detach(n,'terminalDesk');
      if(p){
        detach(p,'fixture');detach(p,'table');detach(p,'ref');
        detach(p.home,'ref');detach(p.second,'ref');
        detach(p.seat,'obj');detach(p,'seat');
      }
      if(n.tripT1){
        detach(n.tripT1,'desk');detach(n.tripT1,'reader');detach(n.tripT1,'seat');
        detach(n.vehicleSeat,'seat');
      }
    }
    const shift=current();
    const people=shift?new Set([...shift.members,...G.npcs]):G.npcs;
    for(const n of people)sleep(n);
    return links;
  }
  function resume(links,plan,onLeave){
    for(const {target,key,slot} of links)target[key]=plan.slots[slot];
    const seen=new Set();
    const shift=current();
    if(shift?.resumeRoster)shift.resumeRoster(plan);
    const people=shift?[...shift.members,...G.npcs]:G.npcs;
    for(const n of people){
      if(!n||seen.has(n))continue;
      seen.add(n);
      const seat=n.vehicleSeat?.seat||n.post?.seat;
      const seatObj=seat?.obj||seat;
      if(seatObj&&(seatObj.broken||seatObj._hidden||seatObj.destroyed||seatObj.thrown||n.post?.table?.broken)){
        if(n.tripT1&&onLeave)onLeave(n);
        else{
          if(seat)seat.occupied=false;
          // 公共座位失效后，访客恢复自由走动，办公人员仍保留自己的岗位。
          if(n.post?.seat?.sip)n.cup=false;
          if(n.post?.seat?.publicSeat)n.post=null;
          else if(n.post?.seat){n.post.seat=null;n.post.table=null;n.post.type='work';n.post.docked=false;}
          n.seatMix=0;
        }
      }else if(seat&&!seat.broken&&!seat._hidden){
        seat.occupied=true;
      }
      if(n.tripT1&&((n.tripT1.desk&&(n.tripT1.desk.broken||n.tripT1.desk._hidden))||
         (n.tripT1.reader&&(n.tripT1.reader.broken||n.tripT1.reader._hidden)))){
        if(n.tripT1.index<2&&onLeave)onLeave(n);
      }
    }
  }
  return {register,current,update,release,arrival,onDuty,during,park,resume};
})();
