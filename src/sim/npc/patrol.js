// 既有岗位上的人和警犬在原地接管任务，速度与步态采用碰撞后的实际位移。
function patrolTeam({walkable,flyable,route:planRoute,move:stepOnFoot,spot}){
  const {roles,stand}=PursuitRules;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const ground=(x,y)=>walkable(x/TILE,y/TILE);
  function initPoliceFields(u){
    const def=NPC_KINDS.guard,persona=NPC_PERSONAS.hothead;
    return Object.assign(u,{
      kind:'guard',kindName:roles.police.name,def,persona,
      ...humanCondition(),_fatalLaunch:0,t:0,downT:0,stun:0,flash:0,
      look:{scale:1,hasUmb:false,prop:'none'},carries:false,dropped:true,
      poopHits:0,poopCoat:0,poopBuriedT:0,poopBuriedPhase:0,headPoopHits:0,headBuried:false,
      poopFaintT:0,poopWillFaint:false,poopShameUntil:0,poopStruggleUntil:0,_buriedExtraDone:false
    });
  }
  function member(post){
    const {role}=post,seed=npcHash32('patrol:'+post.id);
    const x=post.x*TILE,y=post.z*TILE;
    const u={role,name:roles[role].name,seed,duty:post,home:{x,y},x,y,floor:0,waypoint:1,direction:1,
      altitude:role==='drone'?3.15:0,ang:npcRng(seed)()*TAU,vx:0,vy:0,bob:0,walkSpeed:0,
      state:'idle',engaged:false,path:[],pathT:0,stuck:0,slipT:0,cooldown:0,attack:null};
    return role==='police'?initPoliceFields(u):u;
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
    const check=air?flyable:walkable;
    for(let i=1;i<=steps;i++){
      if(!check((u.x+(q.x-u.x)*i/steps)/TILE,(u.y+(q.y-u.y)*i/steps)/TILE))return false;
    }
    return true;
  }
  function move(u,q,speed,dt){
    const x=u.x,y=u.y,dx=q.x-x,dy=q.y-y,dist=Math.hypot(dx,dy);
    const k=Math.min(1,speed*dt/(dist||1));
    if(u.altitude){
      drone.advance(u,dx*k,dy*k);
    }else{
      // 碰撞解算前按本帧意图写入速度，避免警犬复用上帧反推速度而反复翻转朝向。
      if(u.role==='dog' && dist>1e-4){
        u.vx=dx*k/dt;u.vy=dy*k/dt;
      }
      stepOnFoot(u,dx*k,dy*k,u.role==='dog'?9:12);
      if(!ground(u.x,u.y)){
        // 若此前已因滑倒/燃烧被推到 publicGround 外，允许往更靠近岗亭的方向脱困，避免永久锁死。
        const wasOff=!ground(x,y);
        const closerHome=wasOff && u.home && Math.hypot(u.x-u.home.x,u.y-u.home.y)<Math.hypot(x-u.home.x,y-u.home.y)-.5;
        if(!closerHome){u.x=x;u.y=y;}
      }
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
            !walkable(x,z);
          u.path=planRoute(u,goal.x,goal.y,0,false,avoid);
        }else{
          u.path=drone.detour(u,goal);
        }
      }
    }
    while(u.path.length && distance(u,u.path[0])<9)u.path.shift();
    const q=u.direct?goal:u.path[0];
    if(q)move(u,q,speed,dt);
    else {u.vx=u.vy=u.walkSpeed=0;u.stuck+=dt;}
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
    // 随车警员离开车道后，和街面警岗一样逐段走完人行道上的短巡线。
    if(u.reserve&&!u.cruiser)steer(u,route[u.waypoint],speed,dt);
    else move(u,route[u.waypoint],speed,dt);
    // 临时障碍挡住前路时原路折返。
    if(u.stuck>.65){
      u.direction=-u.direction;
      u.waypoint=clamp(u.waypoint+u.direction,0,route.length-1);
      u.stuck=0;
    }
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
      u.memory={x:rat.x,y:rat.y,until:G.t+8};u.sweep=null;
      q=clear && u.role==='police' && d>2*TILE?intercept(u):rat;
    }else{
      if(u.role==='dog'){
        q=sniff(u,p.watch);
        if(q&&G.t-q.time<.55&&distance(q,rat)<.6*TILE)spot(p);
      }
      if(!q&&G.t<u.memory?.until){
        const m=u.memory;
        if(!u.sweep&&distance(u,m)>12&&m.until-G.t>3)q=m;
        else {
          if(!u.sweep||distance(u,u.sweep)<9){
            const radius=(m.until-G.t>3?1.6:3.2)*TILE;
            for(let i=0;i<6;i++){
              const a=u.ang+1.3+i;
              const x=m.x+radius*Math.cos(a),y=m.y+radius*Math.sin(a);
              if(ground(x,y)&&lineOfSight(u.x,u.y,x,y)){u.sweep={x,y};break;}
            }
          }
          q=u.sweep;
        }
      }
      if(!q)return false;
    }
    u.state=clear?'chase':'search';
    const def=roles[u.role];
    const elevated=clear && !u.altitude && (rat.onCar || (rat.jumpY||0)>.48) && d<3*TILE;
    if(clear && (d<def.range*(u.altitude ? .79 : .61) || elevated && u.stuck>.35)){
      stand(u);u.ang=Math.atan2(rat.y-u.y,rat.x-u.x);
      if(elevated)u.stuck=0;
    }else if(u.altitude){
      drone.chase(u,q,dt,def);
    }else steer(u,q,def.speed,dt);
    return true;
  }
  function pounce(u,a,dt){
    const d=distance(u,a);
    if(d>.39*TILE)move(u,a,Math.min(495,(d-.39*TILE)/dt),dt);
    else stand(u);
  }
  const drone=patrolDrone({flyable,distance,openLine,move,steer});
  function onDuty(u,dt){
    if(u.altitude)drone.returnHome(u,dt);
    else patrol(u,dt);
  }
  function evade(u,dt){
    move(u,{x:u.x+u.vx*dt,y:u.y+u.vy*dt},Math.hypot(u.vx,u.vy),dt);
    u.waypoint=0;u.direction=1;
  }
  return {member,initPoliceFields,scent,sniff,ground,distance,onDuty,evade,recoil,chase,pounce};
}
