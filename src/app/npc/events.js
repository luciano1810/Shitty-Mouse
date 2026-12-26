// 章节和奇遇持有现场角色。离场只从生成时的名单和班次中移除本人。
const EventNPCs=(()=>{
  const {act,roles,walkToward}=eventBehaviors({passable,speak:npcSpeak,npcKickRat});
  function passable(n,x,y){
    if(n.rail)return railGuestStep(n,x,y);
    if(!G.inBuilding&&!G.floor&&(SpawnSites.road(x/TILE,y/TILE)||CITY3D.isSea(x/TILE,y/TILE)))return false;
    return NpcSafety.canApproach(n,x,y)&&StreetScene.openSpot(x,y,10,null,1.65);
  }
  let seq=0;
  const byOwner=new Map();
  const railList=new Set();
  function activeListFor(isIndoor,isRail){
    if(isRail)return BAYRAIL.actors().people;
    return isIndoor?G.npcs:WorldManager.streetActors().npcs;
  }
  function detachNpc(n){
    // 换层时 G.npcs 已指向下一层，清理时仍须从原列表移除。
    const {roster}=n.eventNpc;
    leavePlatform(n,n.eventNpc);
    NpcRoster.remove(roster,n);
    if(n.rail){
      railList.delete(n);
      if(Passengers.riding(n))Passengers.leave(n);
    }
    n.eventNpc=null;
  }
  function spawn(owner,opts={}){
    const isIndoor=!!(opts.indoor??G.inBuilding);
    const isRail=!!opts.rail;
    const wx=opts.x??owner.x, wy=opts.y??owner.y;
    const seed=opts.seed??(71000+(++seq)*137);
    const baseKind=opts.baseKind||(opts.role==='cleaner'?'cleaner':'commuter');
    const n=spawnNPC(baseKind,Math.floor(wx/TILE),Math.floor(wy/TILE),{seed});
    n.x=wx;n.y=wy;
    n.floor=isRail?0:(opts.floor??G.floor);
    if(isRail){
      n.deckY=opts.deckY??owner.baseY;
      n.railCanSee=true;
    }
    n.ang=opts.ang??Math.random()*TAU;
    n.eventTemp=true;
    if(opts.name)n.name=opts.name;
    n.kindName=opts.kindName||opts.name||'现场市民';
    const preset=EncounterLooks[opts.look]||EncounterLooks.worker;
    Object.assign(n.look,preset,opts.lookOverrides||{});
    if(opts.shirt)n.look.shirt=opts.shirt;
    if(opts.hasUmb!=null)n.look.hasUmb=!!opts.hasUmb;
    n.look.sig=npcLookKey(n.look);

    const rec={
      owner,
      ai:opts.ai||'queue_mob',
      tag:opts.tag||'',
      homeX:wx,homeY:wy,homeAng:n.ang,
      seated:!!opts.seated,
      idleLines:opts.idleLines||[],
      disruptLines:opts.disruptLines||[],
      idleActivity:opts.idleActivity||null,
      disrupted:false,disruptAt:0,
      phase:Math.random()*TAU,
      nextTalk:G.t+2.5+Math.random()*5,
      targetNpc:null,
      followOffset:opts.followOffset||null, // {dx,dz} 相对流动载具同步
      deckY:opts.deckY??null,
      aggroR:opts.aggroR||null,
      persistentChase:!!opts.persistentChase
    };
    if(rec.seated)n.seatMix=1;
    if(rec.idleActivity)n.activity=rec.idleActivity;
    n.eventNpc=rec;

    if(isRail){
      rec.passenger=boardRailGuest(n,owner,rec.followOffset);
      if(opts.railAction)rec.railAction=(actor,dt)=>opts.railAction(actor,dt,walkToward);
      railList.add(n);
    }else if(rec.followOffset)follow(n,rec);
    rec.roster=activeListFor(isIndoor,isRail);
    rec.roster.push(n);
    let arr=byOwner.get(owner);
    if(!arr){arr=[];byOwner.set(owner,arr);}
    arr.push(n);
    return n;
  }

  function spawnGroup(owner,specs){
    const out=specs.map(sp=>spawn(owner,sp));
    // 只追同一现场的人，保留对原对象的引用。
    const scammer=out.find(n=>n.eventNpc.ai==='fleeing_scammer');
    const giant=out.find(n=>n.eventNpc.tag==='giant');
    for(const n of out){
      const r=n.eventNpc;
      if(r.ai==='protester')r.targetNpc=scammer;
      if(r.ai==='medical_chase'&&r.tag==='nurse')r.targetNpc=giant;
    }
    return out;
  }
  function disrupt(owner){
    const arr=byOwner.get(owner);
    if(!arr)return;
    const t=G.t;
    for(let i=0;i<arr.length;i++){
      const n=arr[i],r=n.eventNpc;
      leavePlatform(n,r);
      if(n.dead)continue;
      r.disrupted=true;
      r.disruptAt=t;
      if(r.followOffset&&!owner.car&&!owner._storyCar)n.deckY=null;
      if(r.seated&&r.ai!=='mover_slacker'){n.seatMix=0;}
      if(r.disruptLines.length){
        npcSpeak(n,r.disruptLines[i%r.disruptLines.length],3.0,'panic');
      }
      if(r.ai==='mover_slacker'&&r.tag==='sitter'){
        n.seatMix=1;
      }
    }
  }

  function clear(owner){
    const arr=byOwner.get(owner);
    if(!arr)return;
    for(const n of arr)detachNpc(n);
    byOwner.delete(owner);
  }

  function clearAll(){
    for(const arr of byOwner.values()){
      for(const n of arr)detachNpc(n);
    }
    byOwner.clear();seq=0;
  }
  // 在车辆完成本帧转向和位移之后更新乘员，避免人物落后一个车身步长。
  function follow(n,r){
    const ev=r.owner,yaw=ev.heading??ev.yaw??0;
    const {dx,dz}=r.followOffset;
    const sy=Math.sin(yaw),cy=Math.cos(yaw);
    n.x=ev.x+(cy*dx+sy*dz)*TILE;
    n.y=ev.y+(-sy*dx+cy*dz)*TILE;
    n.ang=Math.PI/2-yaw;
    if(r.deckY!=null){
      n.deckY=typeof r.deckY==='function'?r.deckY(ev):r.deckY;
      if(ev._storyCar){
        const p=VehicleSupport.story(ev);
        const q=RigidSupport.point(p,dx,n.deckY-ev.deckY,dz);
        n.x=q.x*TILE;n.y=q.z*TILE;n.ang=Math.PI/2-p.yaw;
        r.platformY=n.deckY=q.y;
      }
    }
    n.vx=n.vy=n.walkSpeed=0;
    if(r.seated)n.seatMix=1;
    if(r.idleActivity){n.activity=r.idleActivity;n.activityPhase=(G.t*.65)%1;}
  }
  // 只撤销本次随车设置的支撑。恐慌、滑倒和抛飞可以先于剧情的翻车回调。
  function leavePlatform(n,r){
    if(r.platformY==null)return;
    if(n.deckY===r.platformY){
      n.deckY=null;
      n._yOfAt=0;
    }
    r.platformY=null;
    r.disrupted=true;
    r.disruptAt=G.t;
  }
  function syncVehicle(owner){
    const group=byOwner.get(owner);
    if(!group)return;
    for(const n of group){
      const r=n.eventNpc;
      if(!r?.followOffset||r.disrupted)continue;
      if(!NpcRoster.mobile(n)||released(n,r)||owner._storyCar&&
         (owner.crashed||owner.exploded||owner.lost||owner.towed||owner.tow))leavePlatform(n,r);
      else follow(n,r);
    }
  }
  function released(n,r){
    return r.ai==='native'||n.fleeGoal||n.state==='flee'||n.state==='rage';
  }
  function move(n,dt,background){
    const r=n.eventNpc,ev=r.owner;
    if(ev._removed){clear(ev);return false;}
    if(released(n,r)){
      leavePlatform(n,r);
      return false;
    }
    if(n.stun>0){n.vx=0;n.vy=0;n.walkSpeed=0;return true;}
    if(r.followOffset&&!r.disrupted)return true;
    if(r.followOffset && r.disrupted && !r._unstuckAfterDrop){
      r._unstuckAfterDrop=true;
      if(!ev._storyCar)n.deckY=null;
      unstick(n,11);
    }
    if(!background&&(npcAvoidFire(n,dt)||npcAvoidPursuit(n,dt))){
      const ox=n.x,oy=n.y;
      NpcSafety.move(n,n.vx*dt,n.vy*dt);
      const moved=Math.hypot(n.x-ox,n.y-oy);
      n.walkSpeed=dt?moved/dt:0;
      if(moved>.1)n.ang=Math.atan2(n.y-oy,n.x-ox);
      humanStride(n,moved/TILE,dt);
      return true;
    }
    act(n,dt,background);
    return true;
  }
  function syncRail(dt,targetPeople){
    for(const n of railList){
      const r=n.eventNpc;
      if(r.owner._removed||r.passenger.car?.derailed||r.passenger.st?._ruined)continue;
      updateRailGuest(r.passenger,dt,r.railAction||act);
      // 离站后工单继续推进，只有附近的检修员需要完整角色模型。
      if(n.eventNpc&&(!r.railAction||r.passenger.st?._near))NpcRoster.join(targetPeople,n);
    }
  }
  // 奇遇只给出持续时间、推力和台词。状态更改集中在对应角色系统。
  function reactions({district,slip,push},tell){
    function knockPerson(n,src,msg,dur=slip){
      if(NpcRoster.incapacitated(n))return;
      const a=Math.atan2(n.y-src.y,n.x-src.x);
      beginHumanSlip(n,Math.max(n.slipT||0,dur),Math.cos(a)*push,Math.sin(a)*push);
      if(msg)tell(n,msg,'#ffd582',14);
    }
    function stunCat(c,dur,msg){
      if(c.dead)return;
      stunNPC(c,dur);
      c.hunt=false;
      if(district){
        c.state='patrol';
        Antics.hit(c,false);
      }else c.alert=0;
      if(msg)tell(c,msg,district?'#a9e8ff':'#8fe8ff',14);
    }
    function slowPursuer(u,dur,msg){
      if(u.dead)return;
      PursuitRules.delay(u,dur,district?1:0);
      if(msg)tell(u,msg,district?'#ffb699':'#ffba75',14);
    }
    return {knockPerson,stunCat,slowPursuer};
  }
  return {reactions,spawn,spawnGroup,actors:owner=>byOwner.get(owner)??[],disrupt,clear,clearAll,move,speak:npcSpeak,syncRail,syncVehicle,
    aiModes:()=>[...Object.keys(roles),'native']};
})();
