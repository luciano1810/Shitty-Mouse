/* 街面执勤。岗位使用米，移动、足迹、预警与原追捕系统统一使用像素。
   同一岗位整局只发出一名成员，离岗期间保留其真实位置和回程。 */
const PATROL3=(()=>{
  'use strict';
  const {roles,stand}=PursuitRules;
  const capacity=p=>PursuitRules.capacity(p,G.t);
  const {member,initPoliceFields,scent,sniff,ground,distance,onDuty,evade,recoil,chase,pounce}=patrolTeam({
    walkable:PATROL_POSTS.walkable,flyable:PATROL_POSTS.flyable,
    route:NpcSafety.route,move:NpcSafety.move,spot:PursuitRegions.spot
  });
  function disengage(u){
    u.attack=null;u.engaged=false;u.localResponse=false;u.borderUntil=null;
    NpcRoster.remove(G.pursuit.units,u);
  }
  function respawn(u){
    if(actorInView(u.x,u.y)||!u.reserve && (actorInView(u.home.x,u.home.y)||!NpcSafety.canStand(u.home))){
      u.deadT=Math.max(u.deadT||0,.8);
      return;
    }
    disengage(u);
    const w=G.pursuit.watch;
    if(u.reserve){
      w.members.delete(u.duty.id);
      NpcRoster.remove(w.local,u);
      return;
    }
    stand(u);
    u.x=u.home.x;u.y=u.home.y;
    u.waypoint=1;u.direction=1;u.stuck=0;u.slipT=0;u.cooldown=0;
    u.provokedUntil=u.recoilUntil=u.stinkUntil=0;
    u.last=null;u.sweep=null;u.memory=null;u.restUntil=G.t+1.8;
    initPoliceFields(u);
    u.state='patrol';
  }
  function policeList(){
    const p=G.pursuit;
    if(!p || rat.bayTunnel || G.inBuilding || G.floor)return [];
    return visible(p).filter(u=>u.role==='police');
  }
  function release(u){
    stand(u);
    u.localResponse=false;u.borderUntil=null;u.last=null;u.sweep=null;
    u.waypoint=0;u.direction=1;
    u.provokedUntil=u.recoilUntil=u.stinkUntil=0;
    u.engaged=false;u.attack=u.memory=null;u.stuck=0;
    if(!NpcRoster.incapacitated(u))u.state=u.slipT>0?'slip':'idle';
    u.restUntil=G.t+1.8;
    u.cooldown=Math.max(u.cooldown,.8);
  }
  function recall(p,changed=false){
    for(let i=p.units.length-1;i>=0;i--)if(p.units[i].duty){
      release(p.units[i]);p.units.splice(i,1);
    }
    if(p.watch){
      p.watch.trail.length=0;
      if(changed)p.watch.origin=null;
      p.watch.alert=null;p.markUntil=0;
    }
  }
  function nearby(p){
    const w=p.watch;
    const alert=p.region?.alert>G.t;
    if(w.origin && distance(w.origin,rat)<4*TILE && alert===w.alerted)return;
    w.alerted=alert;
    w.origin={x:rat.x,y:rat.y};
    for(const post of PATROL_POSTS.near(rat.x/TILE,rat.y/TILE)){
      if(!w.members.has(post.id))w.members.set(post.id,member(post));
      // 戒备时从既有巡逻路线另一端增派一名警员，避开镜头。
      if(alert&&post.role==='police'&&post.route.length>=5){
        const id='reserve:'+post.id,end=post.route.at(-1);
        if(!w.members.has(id)&&!actorInView(end.x,end.y)&&NpcSafety.canStand(end)){
          const extra=member({...post,id,x:end.x/TILE,z:end.y/TILE,route:post.route.slice().reverse()});
          extra.reserve=true;
          w.members.set(id,extra);
        }
      }
    }
    // 看过的岗位可能已空，按在岗者的现坐标唤醒，避免返回后有两个同伴。
    w.local=[];
    for(const u of w.members.values()){
      if(u.reserve&&!alert&&!u.engaged&&!actorInView(u.x,u.y)){
        w.members.delete(u.duty.id);
        continue;
      }
      if((!u.dead || u.role==='police') && (u.engaged || distance(rat,u)<42*TILE))w.local.push(u);
    }
  }
  function visible(p){
    if(rat.bayTunnel)return [];
    const units=p.map===MAP[G.floor]?p.units:[];
    if(!p.watch || G.inBuilding || G.floor)return units;
    return units.filter(u=>!u.duty).concat(p.watch.local);
  }
  // 咬住时立即检查，拖拽期间随街面巡逻更新，包含已经倒地的路人。
  function witnessBite(){
    const victim=rat.bite?.n;
    if(victim && !G.inBuilding && !G.floor && G.npcs.includes(victim))provoke();
  }
  // 巡警看主角，警犬只对脚边的排便有反应。只动用在场的执勤者。
  function provoke(atFeet){
    const p=G.pursuit;
    if(!p?.watch || G.inHole || rat.hidden>0 || rat.deck || rat.siteY!=null || TideSewer.active() || Capture.active())return;
    for(const u of p.watch.local){
      if(u.altitude || NpcRoster.incapacitated(u) || u.jetLift || u.slipT>0)continue;
      const police=u.role==='police';
      const inRange=police ? distance(u,rat)<=3*TILE : atFeet?.(u);
      if(!inRange || !sees(u))continue;
      const continuing=!atFeet && u.engaged && u.provokedUntil>G.t;
      u.provokedUntil=Math.max(u.provokedUntil||0,G.t+7);
      if(continuing)continue;
      if(police){
        u.memory={x:rat.x,y:rat.y,until:u.provokedUntil};
        if(!u.engaged)engageLocal(u,p);
      }
      if(u.attack || u.grossCd>G.t)continue;
      u.grossCd=G.t+2;
      if(!police)u.recoilUntil=G.t+.48;
      popText(u.x,u.y-24,!police?'汪汪！':atFeet?'站住！':'松口！站住！','#ffe69a',18);
    }
  }
  function offDuty(u,dt){
    if(PURSUIT.checkSlip(u,dt)){
      u.waypoint=0;u.direction=1;
      return;
    }
    if(recoil(u,dt))return;
    u.cooldown=Math.max(0,u.cooldown-dt);
    if(!u.altitude && npcAvoidFire(u,dt))evade(u,dt);
    else onDuty(u,dt);
  }
  function sees(u){
    if(rat.bayTunnel)return false;
    if(!u.altitude || !CONTACT3.ready)return actorSeesRat(u);
    return CONTACT3.overheadClear(u.x/TILE,u.y/TILE,u.altitude,rat.x/TILE,rat.y/TILE,(rat.jumpY||0)+.16);
  }
  function detect(u,p,d){
    const def=roles[u.role];
    if(d>(def.sight+3)*TILE && !(p.markUntil>G.t && !u.altitude && d<23*TILE))return false;
    if(!u.altitude && p.markUntil>G.t)return true;
    const inFov=d<3.4*TILE || u.altitude || ((rat.x-u.x)*Math.cos(u.ang||0)+(rat.y-u.y)*Math.sin(u.ang||0))>=d*-.35;
    return d<def.sight*TILE && inFov && sees(u) || u.role==='dog' && sniff(u,p.watch);
  }
  function update(p,dt,street,hidden){
    if(!street)return;
    const w=p.watch??={members:new Map(),local:[],trail:[],scanAt:0};
    nearby(p);
    if(!dt || Capture.active())return;
    const exposed=!hidden && !rat.jetLift && rat.siteY==null && !TideSewer.active() && ground(rat.x,rat.y);
    if(!exposed)recall(p);
    else{
      scent(w);
      witnessBite();
    }
    for(let i=w.local.length-1;i>=0;i--){
      const u=w.local[i];
      if(u.role==='police' && npcStepPolice(u,dt))continue;
      if(u.engaged)continue;
      if(Bite.stepOther(u,dt))continue;
      if(!exposed)u.provokedUntil=u.recoilUntil=0;
      if(u.provokedUntil>G.t && !u.slipT && !NpcRoster.incapacitated(u) && !p.units.some(v=>v.role===u.role)){
        engageLocal(u,p);
      }else offDuty(u,dt);
    }
    if(exposed&&p.level===1&&p.region?.memory>G.t&&G.t>=w.scanAt){
      w.scanAt=G.t+.22;
      if(w.local.some(u=>!NpcRoster.incapacitated(u)&&!u.slipT&&!u.altitude&&distance(u,rat)<roles[u.role].sight*TILE&&sees(u)))
        PursuitRegions.spot(p);
    }
    if(!exposed || p.level<2 || G.t<w.scanAt || p.spawnIn>0 || p.units.length>=capacity(p))return;
    w.scanAt=G.t+.22;
    const occupied=new Set(p.units.map(u=>u.role));
    let best=null,score=Infinity;
    for(const u of w.local){
      if(u.engaged || rat.bite?.n===u || NpcRoster.incapacitated(u) || u.slipT>0 || u.restUntil>G.t || occupied.has(u.role) || !PURSUIT.unlocked(u.role))continue;
      const d=distance(u,rat);
      if(d>=score || distance(u.home,rat)>23*TILE || !detect(u,p,d))continue;
      best=u;score=d;
    }
    if(!best)return;
    // 选中前已经按岗位行进过。追捕本帧只接管目标，下帧才有新的移动时间。
    engage(best,p);
    return best;
  }
  function engageLocal(u,p){
    u.localResponse=p.units.length>=capacity(p);
    engage(u,p);
  }
  function engage(best,p){
    stand(best);
    best.stuck=0;best.engaged=true;best.state='chase';best.cooldown=Math.max(.75,best.cooldown);
    best.memory=best.memory?.until>G.t?best.memory:null;best.sniffed=-1;
    p.units.push(best);p.spawnIn=.85;
    if(best.role!=='drone'&&distance(best,rat)<roles[best.role].sight*TILE&&sees(best))p.watch.alert={role:best.role,until:G.t+1.6};
  }
  function investigate(p,target,vehicle){
    const w=p.watch;
    if(!w||!PURSUIT.unlocked('police')||p.units.some(u=>u.role==='police'&&!u.borderUntil))return;
    let officer=w.local.filter(u=>u.role==='police'&&!u.engaged&&!NpcRoster.incapacitated(u)&&!u.slipT&&
      !(u.restUntil>G.t)&&distance(u,target)<21*TILE).sort((a,b)=>distance(a,target)-distance(b,target))[0];
    if(!officer&&vehicle){
      // 无可接应的近岗时，只从已停稳的警车车门下人。保留原有警力上限和搜寻时限。
      const id='cruiser:'+vehicle.number;
      if(w.members.has(id))return;
      for(const side of [1,-1]){
        const x=vehicle.x/TILE+side*Math.cos(vehicle.yaw)*1.49;
        const z=vehicle.y/TILE-side*Math.sin(vehicle.yaw)*1.49;
        const door={x:x*TILE,y:z*TILE};
        if(!PATROL_POSTS.walkable(x,z)||!NpcSafety.canStand(door)||isBlockedAt(door.x,door.y,12))continue;
        // 车门只决定下车位置。撤警后步行到路旁巡逻，报案点也不加入巡线。
        const post=PATROL_POSTS.roadside(id,x,z);
        if(!post||!NpcSafety.canStand(post.route[0]))continue;
        officer=member(post);
        officer.x=door.x;officer.y=door.y;
        officer.cruiser=vehicle.number;
        officer.reserve=true;
        w.members.set(id,officer);w.local.push(officer);
        break;
      }
      if(!officer)return;
    }
    if(!officer){
      // 站口等没有近岗的位置，从可行走的街道进入，调查固定报案点。
      for(let i=0;i<32;i++){
        const a=i*2.4,r=7+i%7;
        const x=Math.floor(target.x/TILE+Math.cos(a)*r)+.5,z=Math.floor(target.y/TILE+Math.sin(a)*r)+.5;
        if(!PATROL_POSTS.allowed('police',x,z)||actorInView(x*TILE,z*TILE)||isBlockedAt(x*TILE,z*TILE,12))continue;
        const id='response:'+p.region.id;
        if(w.members.has(id))return;
        const home={x:x*TILE,y:z*TILE};
        if(!NpcSafety.canStand(home))continue;
        officer=member({id,role:'police',x,z,route:[home,{x:target.x,y:target.y}]});
        officer.reserve=true;
        w.members.set(id,officer);w.local.push(officer);
        break;
      }
    }
    if(!officer)return;
    engage(officer,p);
    officer.memory={x:target.x,y:target.y,until:G.t+8};
    officer.state='search';
  }
  // 目击路人/保安向附近巡逻警员或警犬指认玩家位置，引导其赶往核查。
  function witnessTip(x,y,teller){
    const p=G.pursuit;
    if(!p?.watch || rat.bayTunnel || G.inBuilding || G.floor!==0 || G.inHole || rat.hidden>0 || Capture.active())return false;
    let best=null,bd=16*TILE;
    for(const u of p.watch.local){
      if(u.altitude || NpcRoster.incapacitated(u) || u.jetLift || u.slipT>0)continue;
      const d=teller?distance(u,teller):distance(u,{x,y});
      if(d<bd){bd=d;best=u;}
    }
    if(!best)return false;
    best.memory={x,y,until:G.t+4.5};
    best.ang=Math.atan2(y-best.y,x-best.x);
    if(p.level>=2 || (teller?.kind==='guard' && p.loss>0)){
      best.provokedUntil=Math.max(best.provokedUntil||0,G.t+5.5);
    }
    if((best._tipCd||0)<G.t){
      best._tipCd=G.t+6;
      addText(best.x,best.y-30,'收到！往那边追！','#9fd0ff',12);
    }
    return true;
  }
  return {roles,investigate,provoke,witnessBite,recoil,evade,update,visible,recall,release,disengage,respawn,policeList,capacity,sees,chase,pounce,witnessTip};
})();
