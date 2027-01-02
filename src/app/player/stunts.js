// 按真实时间收尾，命中顿帧单独消耗。连爆不能无限续时。
const AccidentTime=(()=>{
  const duration=.83;
  let focus=null;
  function start(p,range=20){
    if(!G.running||G.over||G3.paused||Tide.reducedMotion||G.slowLock>0||
       !Number.isFinite(p.x)||!Number.isFinite(p.z)||p.scope!==WorldManager.layer()||
       Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)>range||
       Math.abs((p.base??0)-WorldManager.playerBase())>3)return;
    // 固定撞击瞬间的位置，车身、碎片和后续爆炸都不改变取景点。
    const base=p.base??WorldManager.layerHeight();
    focus={x:p.x,y:CityMath.finite(p.y,base+.8),z:p.z,scope:p.scope,mix:0,elapsed:0};
    G.slowLeft=duration;
    G.slowLock=5;
  }
  function interrupted(){
    return !focus||G.over||Tide.reducedMotion||Capture.active()||TIDE_RUNAWAY.active()||
      TIDE_CAPSIZE.active()||focus.scope!==WorldManager.layer();
  }
  function step(seconds){
    G.slowLock=Math.max(0,(G.slowLock||0)-seconds);
    if(!G.slowLeft||interrupted()){
      G.slowLeft=0;focus=null;
      return 1;
    }
    if(G.hitStop>0&&G.slowLock>4.84)return 1;
    G.slowLeft=Math.max(0,G.slowLeft-seconds);
    // 转入、停留、回到跟拍均按真实时间计时，暂停重绘不推进镜头。
    focus.elapsed=duration-G.slowLeft;
    focus.mix=CityMath.smooth01(Math.min(focus.elapsed/.25,G.slowLeft/.27));
    return 1-.68*CityMath.smooth01(G.slowLeft/.34);
  }
  function shot(){
    if(!G.slowLeft||interrupted()||G.inBuilding?.roofView||G.fall?.launch||
       TIDE_ISLES.locked()||BAYRAIL.active()||BusRide.active()||TideSewer.active())return null;
    return focus;
  }
  return {start,step,shot};
})();

// 物件始终属于原来的 Jolt 刚体和楼层。按住时宿主施加弹簧力，松口只推一次。
const Bite=(()=>{
  const names={ball:'弹力球',can:'汽水罐',apple:'苹果',orange:'橘子',bottle:'玻璃瓶',
    bucket:'水桶',cone:'路锥',carton:'纸箱',crate:'木箱',drum:'油桶',trolley:'手推车',shopping:'购物车'};
  function free(){
    return G3.started&&G.running&&!G.over&&!G3.paused&&!CITYUI.isOpen()&&!Capture.active()&&
      !G.inHole&&!G.fall&&!rat.deck&&!rat.stairway&&!rat.ride&&!rat.carFling&&!rat.jetLift&&
      !G.inBuilding?.riding&&!TIDE_RUNAWAY.active()&&!TIDE_ISLES.locked()&&!BAYRAIL.active()&&
      !TideSewer.active()&&!TIDE_FERRY.riding()&&!BusRide.active()&&!onPassage();
  }
  function clear(o){
    const from=HERO3.active.body.height*.63+rat.jumpY,to=o.y-o.base;
    return contactWorld.ready?contactWorld.sight(rat.x,rat.y,o.x*TILE,o.z*TILE,o,from,to):
      lineOfSight(rat.x,rat.y,o.x*TILE,o.z*TILE,from,to);
  }
  function valid(o){
    return !o.gone&&!o.broken&&o.scope===WorldManager.layer()&&free()&&
      Math.abs(o.base-WorldManager.playerBase())<.56&&
      Math.hypot(o.x-rat.x/TILE,o.z-rat.y/TILE,o.y-o.base-rat.jumpY)<1.65&&clear(o);
  }
  // 轻点保留推物、顺走食物，长按才接管同一个目标，不重新搜索。
  function pursuers(){
    if(!G.pursuit)return [];
    return PATROL3.visible(G.pursuit).filter(n=>['police','broom','vacuum','thrower','agent','army'].includes(n.role));
  }
  function present(n){
    return G.npcs.includes(n)||G.owners.includes(n)||pursuers().includes(n);
  }
  function eligible(n){
    return !n.dead&&!n.launched&&!n.rail&&!n.vehicleSeat&&!n.seatMix&&!n.floorRole&&
      !n.burning&&!n.onFire&&!n.jetLift&&!n.eventNpc&&!n.airportStaff&&n.post?.type!=='patient'&&
      !['poopBuried','poopFaint','sleep','wake'].includes(n.state);
  }
  function reach(n){
    return (HERO3.active.body.front+(['downed','slip'].includes(n.state)?.88:.44))*TILE;
  }
  function reachable(n){
    return eligible(n)&&present(n)&&NpcSafety.sameLevel(n,WorldManager.playerSurface(),.55)&&
      rat.jumpY<.26&&dist(rat.x,rat.y,n.x,n.y)<reach(n)+3&&lineOfSight(rat.x,rat.y,n.x,n.y);
  }
  function pressDoor(source,tap){
    if(source==='click'||!free())return false;
    if(I3.state()?.door!=null)I3.cancel();
    const door=DoorPull.find();
    if(!door)return false;
    rat.bitePending={source,door,tap,at:Tide.time};
    return true;
  }
  function press(t,source){
    if(!free()||rat.bite||rat.bitePending||I3.busy())return;
    const n=t.kind==='npc'?t.ref:null;
    if(n ? !reachable(n) : !valid(t.ref))return;
    if(source!=='click'&&(!n||n.carries&&!n.dropped)){
      rat.bitePending={t,source,at:Tide.time};
    }else begin(t,source);
  }
  function begin(t,source){
    if(!free()||I3.busy())return;
    const o=t.ref;
    if(t.kind==='npc'){
      if(!reachable(o))return;
      if(o.meeting)npcEndMeeting(o);
      npcRemember(o,rat.x,rat.y);
      const down=o.state==='downed'||o.state==='slip';
      const dx=rat.x-o.x,dy=rat.y-o.y;
      rat.ang=Math.atan2(-dy,-dx);
      rat.dashT=0;
      rat.vx*=.14;rat.vy*=.14;
      rat.bite={n:o,name:'裤脚',mass:down?23:13,source,scope:WorldManager.layer(),
        leg:dx*Math.sin(o.ang)-dy*Math.cos(o.ang)>0?1:0,down,age:0,effort:0,tension:0,
        startX:o.x,startY:o.y,balanceLoss:0};
      PATROL3.witnessBite();
      if(!G.npcs.includes(o)&&!G.owners.includes(o)){
        o.attack=null;
        o.provokedUntil=G.t+7;
        o.last={x:rat.x,y:rat.y};
        o.cooldown=Math.max(o.cooldown||0,.48);
      }
      if(down)return;
      o.vx=(o.vx||0)*.12;o.vy=(o.vy||0)*.12;
      o.state='notice';o.t=0;o.path=[];o.fear=.7;o.reactCd=.5;
      o.culpritT=9;o.ratIncidentUntil=G.t+1.65;
      if(o.role==='police')o.bubble={txt:'松口！站住！',life:1.1,max:1.1};
      else if(o.persona)npcSay(o,'notice',true);
      if(!(o.bittenUntil>G.t)){
        G.npcStartles=(G.npcStartles||0)+1;
        o.bittenUntil=G.t+3;
        Evidence.begin('bite','咬住裤脚',o,{x:o.x/TILE,z:o.y/TILE});
        bookIncident('npcStartles',null,{source:o});
      }
      return;
    }
    if(!valid(o))return;
    const name=o.airportCart?'行李车':names[o.kind];
    const root=Evidence.begin('bite','咬住'+name,o);
    root.heavy=o.mass>1;root.airportCart=!!o.airportCart;
    o.charged=G.t+1;o.secondary=false;o.thrownAt=null;
    rat.bite={o,name,mass:o.mass,source};
    AU.emit('clank',{x:rat.x,y:rat.y,gain:.32});
  }
  function drop(){
    const n=rat.bite?.n;
    rat.bite=rat.bitePending=null;
    if(n&&!n.dead&&n.state==='notice'&&!n.launched&&!n.burning){
      if(G.owners.includes(n)){
        n.state='chase';n.anger=1;n.caughtCd=.38;
      }else if(n.role&&!G.npcs.includes(n)){
        n.state=n.duty&&!n.engaged?'patrol':'chase';
        n.cooldown=Math.max(n.cooldown||0,.24);
      }else n.state=n.persona?.chase?'rage':'flee';
      n.t=0;n.fear=1.1;n.grudge=Math.min(3,(n.grudge||0)+1);
    }
  }
  function tick(){
    const p=rat.bitePending;
    if(p?.door&&(!free()||!DoorPull.valid(p.door))){drop();return;}
    if(p&&Tide.time-p.at>=.16){
      rat.bitePending=null;
      if(p.door){
        rat.bite={source:p.source,door:p.door,mass:12};
        rat.dashT=rat.vx=rat.vy=0;
        DoorPull.face(p.door);
      }else begin(p.t,p.source);
    }
    const b=rat.bite;
    if(b?.door&&(!free()||!DoorPull.valid(b.door)))drop();
    if(b?.n&&(!free()||b.scope!==WorldManager.layer()||!reachable(b.n)||
       (b.down?!['slip','downed'].includes(b.n.state)||b.n.getUp>0:b.n.state!=='notice')))drop();
  }
  // 咬住一只裤脚时主角倒退用力。让行人自己落脚，不能把躯干锁死在嘴前。
  function resist(n,dt){
    const b=rat.bite;
    if(b?.n!==n||b.down||n.state!=='notice')return false;
    const dx=rat.x-n.x,dy=rat.y-n.y,d=Math.hypot(dx,dy)||1;
    const turn=Math.atan2(dy,dx)-n.ang;
    n.ang+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-12*dt));
    const stretch=d/TILE-HERO3.active.body.front;
    const outward=(rat.vx*dx+rat.vy*dy)/d;
    const canTrip=rat.hero==='capybara';
    b.age+=dt;
    b.tension=clamp((stretch-.12)/.22,0,1);
    // 小型主角只牵动裤脚，人跨一小步就能稳住。只有卡皮巴拉能持续拉偏重心。
    const force=b.tension*clamp(outward/43,0,1)*1.45;
    b.effort=canTrip?Math.max(0,b.effort+dt*(force*(rat.sprinting?1.95:1)-.23)):0;
    const step=clamp((stretch-.17)*310,-15,canTrip?64:9);
    const k=1-Math.exp(-dt*19);
    n.vx+=(dx/d*step-n.vx)*k;n.vy+=(dy/d*step-n.vy)*k;
    const braced=n.persona?.chase||n.role==='police'||G.owners.includes(n);
    const threshold=n.kind==='elder'?.31:braced?.68:.52;
    b.balanceLoss=clamp(b.effort/threshold,0,1);
    if(canTrip&&b.effort>threshold){
      // 只让髋部继承踉跄时的速度。脚踝的加速由嘴部牵引产生。
      const speed=clamp((n.vx*dx+n.vy*dy)/d,0,42);
      beginHumanSlip(n,1.65,dx/d*speed,dy/d*speed);
      Evidence.hop(n,'扯得失去平衡');
      n.ratIncidentUntil=G.t+1.65;
      b.down=true;b.mass=23;b.tripUntil=G.t+.12;
      sfx.npcSlip();
    }else if(b.age>(braced?.88:1.42)){
      drop();if(n.persona)npcSay(n,'panic',true);
    }
    return true;
  }
  // 住户和追捕成员不走行人的 integrateWalk，每次只交由当前拥有者推进。
  function stepOther(n,dt){
    if(!resist(n,dt))return false;
    const px=n.x,py=n.y;
    n.x+=n.vx*dt;n.y+=n.vy*dt;
    resolveTile(n,12,px,py);
    const distance=Math.hypot(n.x-px,n.y-py);
    n.walkSpeed=dt?distance/dt:0;
    humanStride(n,distance/TILE,dt);
    return true;
  }
  function release(source){
    const p=rat.bitePending;
    if(p&&p.source===source){
      if(Tide.time-p.at>=.16)tick();
      else{
        drop();
        const {t}=p;
        if(!free())return;
        if(p.door){
          if(DoorPull.valid(p.door))p.tap?.();
          return;
        }
        if(t.kind==='loose'&&valid(t.ref))TideDynamics.kick(t.ref);
        if(t.kind==='npc'&&reachable(t.ref)&&t.ref.carries&&!t.ref.dropped)npcSteal(t.ref);
        return;
      }
    }
    const hold=rat.bite;
    if(!hold||hold.source!==source)return;
    drop();
    if(!hold.o)return;
    const {o,name}=hold;
    const x=Math.cos(rat.ang),z=Math.sin(rat.ang);
    if(!valid(o))return;
    const power=(rat.hero==='capybara'?1.22:rat.hero==='hamster'?.87:1)/Math.sqrt(1+.95*o.mass);
    const speed=(10+Math.min(5,Math.hypot(rat.vx,rat.vy)/TILE*.48))*power;
    const [vx,vy,vz]=o.velocity;
    // 消掉拖行惯性，再向面朝方向甩。继承少量横向速度，允许甩弯球。
    TideDynamics.impulse(o,x*speed-.85*vx,4.4*power-vy,z*speed-.85*vz,9*power);
    o.thrownAt=G.t;o.pushed=o.dashHit=G.t;
    Assignments.tick('kick');
    Evidence.hop(o,'甩出'+name);
    sfx.dash();addNoise(8,rat.x,rat.y);
    ring(o.x*TILE,o.z*TILE,'#89ffce',5,21,.16);
  }
  function spring(){
    if(!rat.bite?.o)return;
    const {o}=rat.bite;
    if(!valid(o)){drop();return;}
    o.charged=G.t+1;
    const h=HERO3.active.body,d=h.front+.012;
    const y=WorldManager.playerBase()+h.height*.55+rat.jumpY;
    return [o.id,rat.x/TILE+Math.cos(rat.ang)*d,y,rat.y/TILE+Math.sin(rat.ang)*d,
      rat.vx/TILE,rat.vy/TILE,...o.size];
  }
  // 用上次回传到本次回传的线段找第一次命中，避免飞过瘦小的目标。
  function strike(o,row){
    if(o.thrownAt==null)return;
    if(G.t-o.thrownAt>1.25||o.broken||o.gone||o.scope!==WorldManager.layer()){
      o.thrownAt=null;return;
    }
    const dx=row[1]-o.x,dz=row[3]-o.z,len=dx*dx+dz*dz;
    const speed=Math.hypot(row[8],row[10]);
    if(len<1e-8||speed<2.6)return;
    let hit,first=2;
    for(const list of [G.npcs,G.owners,pursuers()]){
      for(const n of list){
        if(n.dead||n.launched||n.vehicleSeat||n.seatMix||n.state==='slip'||n.state==='downed'||
           n.state==='sleep'||n.rail||n.post?.type==='patient'||(n.floor??0)!==G.floor)continue;
        const x=n.x/TILE-o.x,z=n.y/TILE-o.z,t=clamp((x*dx+z*dz)/len,0,1);
        if(t>=first||Math.hypot(x-t*dx,z-t*dz)>.22+o.size[0]*.5||!NpcSafety.sameLevel(n,o,.55))continue;
        const y=o.y+(row[2]-o.y)*t-NpcSafety.heightAt(n);
        if(y<-.04||y>1.77*(n.look?.scale||1)||!lineOfSight(o.x*TILE,o.z*TILE,n.x,n.y,y,y))continue;
        hit=n;first=t;
      }
    }
    if(!hit)return;
    o.thrownAt=null;
    const owner=G.owners.includes(hit),a=Math.atan2(dz,dx);
    const v=clamp(speed*(22+17*o.mass),165,440);
    if(!owner&&hit.meeting)npcEndMeeting(hit);
    if(hit.role){hit.attack=null;hit.provokedUntil=G.t+7;}
    beginHumanSlip(hit,1.85,Math.cos(a)*v,Math.sin(a)*v);
    hit.path=[];hit.ratIncidentUntil=G.t+1.85;
    if(owner)hit.torch=.2;
    Evidence.attach(hit,o);
    Mischief.beginSlide(hit,o);
    Evidence.hop(o,owner?'砸中住户':'砸中路人');
    const fee=bookIncident(owner?'ownerSlips':'npcSlips',null,{source:hit,at:{x:hit.x/TILE,z:hit.y/TILE,base:o.base,scope:o.scope}});
    popText(hit.x,hit.y-34,'命中！ '+(fee||''),'#ffd166',21);
    TideDynamics.impulse(o,-row[8]*.75,.7,-row[10]*.75,3,true,true);
    sfx.npcHit();G.hitStop=Math.max(G.hitStop,.045);
  }
  return {press,pressDoor,release,drop,spring,strike,free,eligible,tick,reach,resist,present,pursuers,stepOther};
})();

// 翻滚与车辆抛飞共用水平碰撞、跳跃重力和落地摩擦。没有额外无敌时间。
function tumblePlayer(a,speed,up){
  if(!Bite.free()||rat.onCar||rat.spray||rat.slam?.diving||I3.busy())return;
  Bite.drop();
  playerSupport();
  rat.dashT=rat.jumpBuf=rat.glideT=0;
  rat.pushed=null;
  rat.jumpY=Math.max(.02,rat.jumpY);rat.jumpVy=Math.max(rat.jumpVy,up);
  rat.carFling={vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,t:Math.max(.55,2*rat.jumpVy/16.2+.31)};
}
