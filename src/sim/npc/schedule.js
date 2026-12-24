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
  return {register,current,update,release,arrival,onDuty};
})();
