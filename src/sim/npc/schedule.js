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
    const interval=!inView(n.x/TILE,n.y/TILE,0)||d2>(60*TILE)**2 ? 6 : d2>(32*TILE)**2 ? 3 : 1;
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
    if(shift)shift.sync(shift,dt,enter);
  }
  function release(n){
    const shift=current();
    if(shift)NpcRoster.remove(shift.members,n);
  }
  // 人物和排班跨缓存淘汰保留。休眠时卸下本层模型引用，再进门时只重绑实例。
  function park(){
    const links=[];
    function detach(target,key){
      const slot=target?.[key]?.roomSlot;
      if(slot==null)return;
      links.push({target,key,slot});
      target[key]=null;
    }
    function sleep(n){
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
  function resume(links,plan){
    for(const {target,key,slot} of links)target[key]=plan.slots[slot];
    if(plan.airport)for(const n of G.npcs){
      const seat=n.vehicleSeat?.seat;
      if(n.tripT1&&seat&&!seat.broken)seat.occupied=true;
    }
  }
  return {register,current,update,release,arrival,onDuty,park,resume};
})();
