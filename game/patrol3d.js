/* 街面执勤。岗位使用米，移动、足迹、预警与原追捕系统统一使用像素。
   同一岗位整局只发出一名成员，离岗期间保留其真实位置和回程。 */
const PATROL3=(()=>{
  'use strict';
  const roles={
    police:{level:2,name:'巡逻警察',short:'警察',warning:'警察伸手抓捕',hint:'绕到身后，避开扇形区域',sight:14,speed:235,
      range:51,halfAngle:.93,windup:.42,active:.23,cooldown:1.85},
    dog:{level:3,name:'警犬',short:'警犬',warning:'警犬准备扑击',hint:'侧闪避开扑击，冲水能洗掉气味',sight:11,speed:328,
      range:136,radius:34,windup:.54,active:.31,cooldown:2.4},
    drone:{level:4,name:'巡查无人机',short:'无人机',warning:'无人机正在扫描',hint:'离开光圈，别让它通报位置',sight:15,speed:224,
      range:154,radius:83,windup:.87,active:.68,cooldown:3.8}
  };
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const ground=(x,y)=>PATROL_POSTS.walkable(x/TILE,y/TILE);
  function stand(u){
    u.vx=u.vy=u.walkSpeed=u.stepWeight=u.runMix=0;
    u.path.length=0;u.pathT=0;
  }
  function release(u){
    stand(u);
    u.localResponse=false;
    u.waypoint=0;u.direction=1;
    u.provokedUntil=u.recoilUntil=u.stinkUntil=0;
    u.engaged=false;u.attack=u.memory=null;u.stuck=0;
    u.state=u.slipT>0?'slip':'idle';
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
  function member(post){
    const {role}=post,seed=npcHash32('patrol:'+post.id);
    const x=post.x*TILE,y=post.z*TILE;
    return {role,name:roles[role].name,seed,duty:post,home:{x,y},x,y,floor:0,waypoint:1,direction:1,
      altitude:role==='drone'?3.15:0,ang:npcRng(seed)()*TAU,vx:0,vy:0,bob:0,walkSpeed:0,
      state:'idle',engaged:false,path:[],pathT:0,stuck:0,slipT:0,cooldown:0,attack:null};
  }
  function nearby(p){
    const w=p.watch;
    if(w.origin && distance(w.origin,rat)<4*TILE)return;
    w.origin={x:rat.x,y:rat.y};
    for(const post of PATROL_POSTS.near(rat.x/TILE,rat.y/TILE)){
      if(!w.members.has(post.id))w.members.set(post.id,member(post));
    }
    // 看过的岗位可能已空，按在岗者的现坐标唤醒，避免返回后有两个同伴。
    w.local=[];
    for(const u of w.members.values()){
      if(!u.dead && (u.engaged || distance(rat,u)<42*TILE))w.local.push(u);
    }
  }
  function visible(p){
    const units=p.map===MAP[G.floor]?p.units:[];
    if(!p.watch || G.inBuilding || G.floor)return units;
    return units.filter(u=>!u.duty).concat(p.watch.local);
  }

  // 仅记录玩家实际走过的地面。断层、冲水和过期都会中断气味线。
  function scent(w){
    const t=w.trail;
    if(G.washT>0){t.length=0;return;}
    while(t.length && G.t-t[0].time>5)t.shift();
    if(t.length && distance(t.at(-1),rat)>2*TILE)t.length=0;
    if(!t.length || distance(t.at(-1),rat)>.52*TILE){
      t.push({x:rat.x,y:rat.y,time:G.t});
      if(t.length>72)t.shift();
    }
  }
  function sniff(u,w){
    for(let i=w.trail.length-1;i>=0;i--){
      const q=w.trail[i];
      if(G.t-q.time>5 || q.time<=(u.sniffed??-1) || distance(q,u)>3.6*TILE)continue;
      if(!lineOfSight(u.x,u.y,q.x,q.y))continue;
      if(distance(q,u)<12){u.sniffed=q.time;return null;}
      return q;
    }
    return null;
  }

  // 无人机只能沿全段可飞的路线接近和折返。地面警员和犬仍须过实体碰撞。
  function openLine(u,q){
    const air=!!u.altitude;
    if(!air && !lineOfSight(u.x,u.y,q.x,q.y))return false;
    const steps=Math.max(1,Math.ceil(distance(u,q)/(.38*TILE)));
    const check=air?PATROL_POSTS.flyable:PATROL_POSTS.walkable;
    for(let i=1;i<=steps;i++){
      if(!check((u.x+(q.x-u.x)*i/steps)/TILE,(u.y+(q.y-u.y)*i/steps)/TILE))return false;
    }
    return true;
  }
  function move(u,q,speed,dt){
    const x=u.x,y=u.y,dx=q.x-x,dy=q.y-y,dist=Math.hypot(dx,dy);
    const k=Math.min(1,speed*dt/(dist||1));
    if(u.altitude){
      if(PATROL_POSTS.flyable((x+dx*k)/TILE,(y+dy*k)/TILE)){
        u.x+=dx*k;u.y+=dy*k;
      }
    }else{
      // 碰撞解算前按本帧意图写入速度，避免警犬复用上帧反推速度而反复翻转朝向。
      if(u.role==='dog' && dist>1e-4){
        u.vx=dx*k/dt;u.vy=dy*k/dt;
      }
      u.x+=dx*k;u.y+=dy*k;
      resolveTile(u,u.role==='dog'?9:12,x,y);
      if(!ground(u.x,u.y)){u.x=x;u.y=y;}
    }
    const mx=u.x-x,my=u.y-y;
    const progress=dist>1e-4?(mx*dx+my*dy)/dist:0;
    const expected=Math.min(dist,speed*dt);
    if(progress<=0 && expected>1e-4){
      u.vx=u.vy=u.walkSpeed=0;
    }else{
      u.vx=mx/dt;u.vy=my/dt;
      u.walkSpeed=Math.hypot(u.vx,u.vy);
      if(u.walkSpeed>.5 && (expected<=1e-4 || progress>expected*.15))u.ang=Math.atan2(u.vy,u.vx);
    }
    if(u.role==='police'){
      humanStride(u,u.walkSpeed*dt/TILE,dt);
      u.bob=u.stepPhase||0;
    }
    u.stuck=expected>1e-4 && progress<expected*.15?u.stuck+dt:0;
  }
  function steer(u,goal,speed,dt){
    if(distance(u,goal)<7){stand(u);return;}
    u.pathT-=dt;
    if(u.pathT<=0){
      u.pathT=u.engaged ? .26 : .72;
      u.path=[];
      if((u.altitude || u.stuck<.18) && openLine(u,goal)){
        u.direct=true;
      }else{
        u.direct=false;
        if(!u.altitude){
          // 目标和岗亭相距最多一个街区，限制搜索范围，避免隔水追人。
          const avoid=(x,z)=>Math.abs(x-u.home.x/TILE)>27 || Math.abs(z-u.home.y/TILE)>27 ||
            !PATROL_POSTS.walkable(x,z);
          u.path=findPath(u.x,u.y,goal.x,goal.y,0,false,avoid)||[];
        }
      }
    }
    while(u.path.length && distance(u,u.path[0])<9)u.path.shift();
    const q=u.direct?goal:u.path[0];
    if(q)move(u,q,speed,dt);
    else {u.vx=u.vy=u.walkSpeed=0;u.stuck+=dt;}
  }
  // 只惊动脚边的执勤者，不改变全城等级，也不派出增援。
  function provoke(atFeet){
    const p=G.pursuit;
    if(!p?.watch || G.inPipe || G.inHole || rat.hidden>0 || rat.deck || rat.siteY!=null || (typeof TideSewer!=='undefined' && TideSewer.active()) || G3.catchState())return;
    for(const u of p.watch.local){
      if(u.altitude || u.dead || u.jetLift || u.slipT>0 || !atFeet(u) || !sees(u))continue;
      u.provokedUntil=G.t+7;
      if(u.attack || u.grossCd>G.t)continue;
      u.grossCd=G.t+2;
      u.recoilUntil=G.t+.48;
      if(u.role==='police')u.stinkUntil=u.recoilUntil;
      popText(u.x,u.y-24,u.role==='dog'?'汪汪！':'呕！站住！','#ffe69a',18);
    }
  }
  function recoil(u,dt){
    if(!(u.recoilUntil>G.t))return false;
    const a=Math.atan2(rat.y-u.y,rat.x-u.x);
    stand(u);
    move(u,{x:u.x-18*Math.cos(a),y:u.y-18*Math.sin(a)},36,dt);
    u.ang=a;u.stuck=0;
    return true;
  }
  function patrol(u,dt){
    const route=u.duty.route,speed=u.role==='dog'?78:55;
    u.state='patrol';
    // 追逐或滑倒后先寻路回岗，正常巡逻逐段走，避免抄近路切过街角。
    if(u.waypoint===0 && u.direction===1 && distance(u,u.home)>7){
      steer(u,u.home,speed,dt);
      return;
    }
    if(distance(u,route[u.waypoint])<1){
      if(u.waypoint===route.length-1)u.direction=-1;
      if(u.waypoint===0)u.direction=1;
      u.waypoint+=u.direction;
      u.stuck=0;
    }
    move(u,route[u.waypoint],speed,dt);
    // 临时障碍挡住前路时原路折返。
    if(u.stuck>.65){
      u.direction=-u.direction;
      u.waypoint=clamp(u.waypoint+u.direction,0,route.length-1);
      u.stuck=0;
    }
  }
  function offDuty(u,dt){
    if(!u.altitude && PURSUIT.checkSlip(u,dt)){
      u.waypoint=0;u.direction=1;
      return;
    }
    if(recoil(u,dt))return;
    u.cooldown=Math.max(0,u.cooldown-dt);
    if(!u.altitude)return patrol(u,dt);
    u.state='idle';
    if(distance(u,u.home)>7){
      steer(u,u.home,105,dt);
    }else{
      stand(u);
      // 无人机留在原岗位上空观察。
      u.ang+=(.22+.14*Math.sin(u.seed))*Math.sin(G.t*.64+u.seed)*dt;
    }
  }
  function sees(u){
    if(!u.altitude || !CONTACT3.ready)return lineOfSight(u.x,u.y,rat.x,rat.y);
    return CONTACT3.overheadClear(u.x/TILE,u.y/TILE,u.altitude,rat.x/TILE,rat.y/TILE);
  }
  function detect(u,p,d){
    const def=roles[u.role];
    if(d>(def.sight+3)*TILE && !(p.markUntil>G.t && !u.altitude && d<23*TILE))return false;
    if(!u.altitude && p.markUntil>G.t)return true;
    return d<def.sight*TILE && sees(u) || u.role==='dog' && sniff(u,p.watch);
  }
  function update(p,dt,street,hidden){
    if(!street)return;
    const w=p.watch??={members:new Map(),local:[],trail:[],scanAt:0};
    nearby(p);
    if(!dt || G3.catchState())return;
    const exposed=!hidden && !rat.jetLift && rat.siteY==null && !(typeof TideSewer!=='undefined' && TideSewer.active()) && ground(rat.x,rat.y);
    if(!exposed)recall(p);
    else scent(w);
    for(const u of w.local){
      if(u.engaged)continue;
      if(!exposed)u.provokedUntil=u.recoilUntil=0;
      if(u.provokedUntil>G.t && !u.slipT && !p.units.some(v=>v.role===u.role)){
        u.localResponse=p.units.length>=capacity(p);
        engage(u,p);
      }else offDuty(u,dt);
    }
    if(!exposed || p.level<2 || G.t<w.scanAt || p.spawnIn>0 || p.units.length>=capacity(p))return;
    w.scanAt=G.t+.22;
    const occupied=new Set(p.units.map(u=>u.role));
    let best=null,score=Infinity;
    for(const u of w.local){
      if(u.engaged || u.slipT>0 || u.restUntil>G.t || occupied.has(u.role) || !PURSUIT.unlocked(u.role))continue;
      const d=distance(u,rat);
      if(d>=score || distance(u.home,rat)>23*TILE || !detect(u,p,d))continue;
      best=u;score=d;
    }
    if(!best)return;
    engage(best,p);
  }
  function engage(best,p){
    stand(best);
    best.stuck=0;best.engaged=true;best.state='chase';best.cooldown=Math.max(.75,best.cooldown);
    best.memory=null;best.sniffed=-1;
    p.units.push(best);p.spawnIn=.85;
    p.watch.alert={role:best.role,until:G.t+1.6};
  }
  function capacity(p){
    const normal=p.level===PURSUIT.tiers.length?p.level:p.level-1;
    // 额外名额随当事者离开而消失，不能用于普通增援。
    return normal+p.units.filter(u=>u.localResponse).length;
  }

  // 警员看见玩家时绕到去向前方。视线中断时，只去最后一次看见的位置。
  function intercept(u){
    const ahead=Math.min(.34,2.25*TILE/(Math.hypot(rat.vx,rat.vy)||1),distance(u,rat)/480);
    const q={x:rat.x+rat.vx*ahead,y:rat.y+rat.vy*ahead};
    return ground(q.x,q.y) && !isBlockedAt(q.x,q.y,11) && lineOfSight(rat.x,rat.y,q.x,q.y)?q:rat;
  }
  function chase(u,p,dt,clear,d){
    const marked=!u.altitude && p.markUntil>G.t;
    if(u.stuck>1.85 || d>24*TILE || distance(u.home,rat)>25*TILE)return false;
    let q;
    if(clear || marked){
      u.memory={x:rat.x,y:rat.y,until:G.t+1.8};
      q=clear && u.role==='police' && d>2*TILE?intercept(u):rat;
    }else{
      if(u.role==='dog')q=sniff(u,p.watch);
      if(!q && G.t<u.memory?.until)q=u.memory;
      if(!q || distance(u,q)<8)return false;
    }
    u.state=clear?'chase':'search';
    const def=roles[u.role];
    if(clear && d<def.range*(u.altitude ? .79 : .61)){
      stand(u);u.ang=Math.atan2(rat.y-u.y,rat.x-u.x);
    }else if(u.altitude){
      // 每次只规划约一米，保留直线返航路径。移动时仍逐帧检查临时障碍物。
      u.pathT-=dt;
      if(u.pathT<=0){
        u.pathT=.2;
        const k=Math.min(1,def.speed*u.pathT/(distance(u,q)||1));
        const end={x:u.x+(q.x-u.x)*k,y:u.y+(q.y-u.y)*k};
        u.leg=openLine(u,end) && openLine({...u.home,altitude:u.altitude},end)?end:null;
      }
      if(u.leg)move(u,u.leg,def.speed,dt);
      else {u.stuck+=dt;u.vx=u.vy=u.walkSpeed=0;}
    }else steer(u,q,def.speed,dt);
    return true;
  }
  function pounce(u,a,dt){
    const d=distance(u,a);
    if(d>.39*TILE)move(u,a,Math.min(495,(d-.39*TILE)/dt),dt);
    else stand(u);
  }
  // 目击路人/保安向附近巡逻警员或警犬指认玩家位置，引导其赶往核查。
  function witnessTip(x,y,teller){
    const p=G.pursuit;
    if(!p?.watch || G.inBuilding || G.floor!==0 || G.inHole || G.inPipe || rat.hidden>0 || G3.catchState())return false;
    let best=null,bd=16*TILE;
    for(const u of p.watch.local){
      if(u.altitude || u.dead || u.jetLift || u.slipT>0)continue;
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
      if(typeof addText==='function')addText(best.x,best.y-30,'收到！往那边追！','#9fd0ff',12);
    }
    return true;
  }
  return {roles,provoke,recoil,update,visible,recall,release,capacity,sees,chase,pounce,witnessTip};
})();
