// 分区警戒与行动调度，按原有顺序先更新岗位，再更新已接管的追兵。
const PURSUIT=(()=>{
  const {tiers,speed,info,label,stand:stop}=PursuitRules;
  const {updateTurret,stepShell,tankSees,chaseTank}=PursuitTank;
  const {attack,windup}=PursuitCombat;
  const {dispatch}=Reinforcements;
  const unlocked=role=>PursuitRules.unlocked(G.pursuit,role);
  const walking=createPursuitWalk({
    npcClearPath:(actor,target)=>npcClearPath(actor,target),move:(u,dx,dy,r)=>NpcSafety.move(u,dx,dy,r),
    route:u=>CITYCATS.humanRoute(u),
    forbidden:(x,z)=>CITY3D.isSea(x,z)||CITY3D.railBedAt(x,z)
  });
  function reset(){G.pursuit=PursuitRules.fresh();}
  function slip(u){
    const poo=stepOnPoop(u);
    if(!poo)return false;
    Evidence.attach(u,poo);
    const angle=Math.hypot(u.vx,u.vy)>30?Math.atan2(u.vy,u.vx):u.ang||0;
    Antics.humanSlip(u,poo);
    stop(u);
    const speed=poo.fromRat&&u.role!=='dog'?260+(poo.runny||0)*140:0;
    beginHumanSlip(u,POO[poo.type]?.sticky?2.75:2,Math.cos(angle)*speed,Math.sin(angle)*speed);
    u.attack=null;u.cooldown=2.6;
    if(speed){
      u.ratIncidentUntil=G.t+u.slipT;
      Mischief.beginSlide(u,poo);
    }
    Comedy.slip(u,poo);
    G.ownerSlips++;
    Claims.record('ownerSlips',null,{source:poo});
    Assignments.tick('ownerslip',1);
    sfx.slip();
    popText(u.x,u.y-22,'滑倒！','#ffe69a',18);
    return true;
  }

  function eligible(u){
    if(rat.bayTunnel)return false;
    if(u.borderUntil!=null)return u.borderUntil>G.t;
    return unlocked(u.role) || !!u.duty && u.provokedUntil>G.t;
  }

  function checkSlip(u,dt){
    if (u.slipT>0){
      const rising = u.slipT < 0.66 && !(u.poopStruggleUntil > G.t);
      if(rising){
        const k=Math.exp(-18*dt);
        u.slipVx=(u.slipVx||0)*k;u.slipVy=(u.slipVy||0)*k;
      }
      if(u.ratIncidentUntil>G.t&&Math.hypot(u.slipVx,u.slipVy)>1){
        const px=u.x,py=u.y;
        slideImpulse(u,dt,.03);
        resolveTile(u,12,px,py);
        Mischief.slideHuman(u,px,py);
      }
      u.slipT=Math.max(0,u.slipT-dt);
      u.getUp=(u.slipT>0&&u.slipT<0.66&&!(u.poopStruggleUntil>G.t))?clamp(1-u.slipT/0.66,0,1):0;
      return true;
    }
    u.getUp=0;
    return !u.altitude && u.role!=='tank' && slip(u);
  }
  function update(dt, walkable){
    const p=G.pursuit;
    if (!p || G.over || !G.running || !dt) return;
    PursuitRegions.begin(p);
    const call=p.response;
    updateUnits(p,dt,walkable);
    PrecinctFleet.update(p,dt,walkable,call);
    if(Capture.active()&&p.level>1)PursuitRegions.spot(p);
    PursuitRegions.advance(p,dt);
  }
  function updateUnits(p,dt,walkable){
    // The road below the plaza shares street coordinates but has no patrol
    // routes. Retire any pending street strike at the ramp, like a map change.
    const map=walkable&&!rat.bayTunnel ? MAP[G.floor] : null;
    if (p.map!==map){
      if(map&&p.map&&p.region.lastSeen>=G.t-dt-.001&&p.level>1)PursuitRegions.respond(p);
      PATROL3.recall(p,true);
      p.map=map; p.units.length=0; p.spawnIn=1; p.nextAttack=0;
    }
    const hidden=rat.bayTunnel || G.inHole || rat.hidden>0 || TideSewer.active();
    if(hidden)p.response=null;
    if(map && !hidden && !Capture.active())p.spawnIn=Math.max(0,p.spawnIn-dt);
    const handedOver=PATROL3.update(p,dt,!!map && !G.inBuilding && !G.floor,hidden);
    if (!map || Capture.active() || TideSewer.active()){
      for (const u of p.units){
        if (u.slipT>0 || NpcRoster.incapacitated(u) || u.attack?.hit && Capture.active()) continue;
        stop(u); u.state='idle'; u.attack=null;
        if (!map || TideSewer.active()) u.shell=null;
        u.routine=DAILY3.at('guard',u.seed);
        u.activity=u.routine.id==='report'?'listen':u.routine.id==='watch'?'lookAround':'survey';
        u.activityPhase=((CityTime.elapsed+(u.slot??u.seed))%4)/4;
        u.cooldown=Math.max(.55,u.cooldown);
      }
      return;
    }
    p.nextAttack-=dt;
    for (let i=p.units.length-1;i>=0;i--){
      const u=p.units[i], def=speed[u.role], d=dist(u.x,u.y,rat.x,rat.y);
      if(u.jetLift||u===handedOver)continue;
      if(u.dead || (u.role==='police' && NpcRoster.incapacitated(u))){
        u.attack=null;u.engaged=false;
        p.units.splice(i,1);
        continue;
      }
      if(u.launched){
        u.attack=null;
        continue;
      }
      const isTank=u.role==='tank';
      if(isTank){
        updateTurret(u,dt);
        if(u.shell)stepShell(u,dt);
        if(G.over)return;
        // 近处落弹可能当场炸毁发射车，不能继续碾压和移动。
        if(u.dead){p.units.splice(i,1);continue;}
      }
      if (!eligible(u) || d>(isTank?36:26)*TILE || u.stuck>(isTank?7:3)){
        if(u.duty)PATROL3.release(u);
        p.units.splice(i,1); p.spawnIn=Math.max(p.spawnIn,1.55);
        continue;
      }
      u.cooldown-=dt;
      if(Bite.stepOther(u,dt)||checkSlip(u,dt))continue;
      if(u.duty && PATROL3.recoil(u,dt))continue;
      u.activity=null;
      if(G.inHole||rat.hidden>0)u.attack=null;
      if(!u.attack && !u.altitude && !isTank && npcAvoidFire(u,dt)){
        if(u.duty)PATROL3.evade(u,dt);
        else walking.evade(u,dt,def);
        continue;
      }
      if(!u.attack && Antics.inspect(u,dt))continue;
      const clear=u.duty?!hidden&&d<def.sight*TILE&&PATROL3.sees(u):
        isTank?tankSees(u,d):u.attack?Senses.sees(u,d,true):Senses.human(u,d,dt);
      if(clear){
        u.last={x:rat.x,y:rat.y};
        if(!u.altitude)PursuitRegions.spot(p);
      }
      if (u.attack){
        attack(u,def,dt);
        if (Capture.active()) return;
        continue;
      }
      const aimed=!isTank || PursuitTank.aimed(u);
      const reachable=u.role==='drone' || isTank || !((rat.jumpY||0)>.48 || rat.ride);
      const inRange=d<def.range && (!def.minRange || d>def.minRange);
      if (clear && reachable && inRange && aimed && u.cooldown<=0 && !u.shell && (isTank || p.nextAttack<=0) && rat.inv<=0){
        windup(u,def,p);
      } else if(u.duty){
        if(!PATROL3.chase(u,p,dt,clear,d)){
          PATROL3.release(u);p.units.splice(i,1);
        }
      } else if(isTank){
        chaseTank(u,def,dt,clear,d);
      } else {
        walking.chase(u,def,dt,clear,d);
        if (clear && d<def.range) u.ang=Math.atan2(rat.y-u.y,rat.x-u.x);
      }
    }
    const call=p.response;
    if(!hidden&&p.spawnIn<=0&&p.level>1&&(p.region.seen||call?.map===map&&call.until>G.t)){
      dispatch(p,p.region.seen?rat:call);
      p.response=null;
    }
  }

  return {tiers, rates:VALUATION3.rates, reset, record:Claims.record, info, label, unlocked, eligible, checkSlip, update};
})();
