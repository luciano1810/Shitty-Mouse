// 每次主动迈步都从上一个有效位置解算接触，网格和场景共用 resolveTile。
function stepPedestrian(n,dx,dy,r){
  const x=n.x,y=n.y;
  n.x+=dx;n.y+=dy;
  resolveTile(n,r,x,y);
}

function pedestrianMotion(query){
  /* =========================================================
     过马路用的几个小工具
     ========================================================= */

  /* 离他最近的一块非路面地砖中心（人行道 / 车道之间的安全区） */
  function npcNearestSidewalk(n){
    const cx = Math.floor(n.x/TILE), cy = Math.floor(n.y/TILE);
    let best=null,dist2=Infinity;
    for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
      const x=(cx+dx+.5)*TILE,y=(cy+dy+.5)*TILE;
      const d=(x-n.x)**2+(y-n.y)**2;
      if(d<dist2 && npcPassable(x,y)){best={x,y};dist2=d;}
    }
    return best;
  }

  function npcPassable(x,y,r=11,self=null){
    return !isRoadPoint(x,y)&&npcGroundClear(x,y,r,self);
  }
  function npcGroundClear(x,y,r,self=null){
    if(!query.allowed(x/TILE,y/TILE))return false;
    return contactWorld.ready?
      !contactWorld.blocked(x,y,r,0,1.42,self):!isBlockedAt(x,y,r);
  }
  function npcClearPath(a,b){
    const dx=b.x-a.x,dy=b.y-a.y,count=Math.ceil(Math.hypot(dx,dy)/10);
    for(let i=1;i<=count;i++)if(!npcPassable(a.x+dx*i/count,a.y+dy*i/count))return false;
    return true;
  }

  function npcMakeRoom(n,dx,dy,speed){
    const cell=Math.floor(n.x/80)+Math.floor(n.y/80)*4096;
    let pace=1,side=0,weight=0;
    const horizon=n.persona.oblivious?.48:n.kind==='elder'?.96:.8;
    const rightX=-dy,rightY=dx;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const bucket=npcNeighbours.get(cell+a+b*4096);
      if(!bucket)continue;
      for(const o of bucket){
        if(o===n || o.floor!==n.floor || !Number.isFinite(o.x+o.y+o.vx+o.vy))continue;
        const x=o.x-n.x,y=o.y-n.y,front=x*dx+y*dy,lat=dx*y-dy*x;
        const dNow=Math.hypot(x,y);
        const minSep=10*((n.look?.scale||1)+(o.look?.scale||1))+2;
        if(dNow>0.1 && dNow<minSep && front<=0){
          const sepSide=(lat>=0?-1:1)*clamp(1-dNow/minSep,.25,1)*.75;
          if(Math.abs(sepSide)>Math.abs(side))side=sepSide;
          continue;
        }
        if(front<=0 || front>84 || Math.abs(lat)>67)continue;
        const along=o.vx*dx+o.vy*dy,across=dx*o.vy-dy*o.vx,closing=speed-along;
        const t=clamp((front*closing-lat*across)/(closing*closing+across*across||1),0,horizon);
        const miss=lat+across*t;
        const room=10*((n.look?.scale||1)+(o.look?.scale||1))+6+(n.umb>.5||o.umb>.5?9:0);
        const gap=Math.hypot(front-closing*t,miss);
        if(gap>room+5)continue;
        if(along>12 && Math.abs(across)<.44*along && front>room*.72){
          pace=Math.min(pace,clamp((along+2.5*(front-room-7))/(speed||1),.06,1));
          continue;
        }
        if(Math.abs(across)>24 && Math.abs(across)>Math.abs(along)*1.2){
          const eta=front/(speed||1),theirEta=-lat/across;
          if(theirEta>=0 && (eta>theirEta+.09 || Math.abs(eta-theirEta)<=.09 && n.seed>o.seed)){
            pace=Math.min(pace,clamp((front-room*.88)/((theirEta+.36)*(speed||1)),0,1));
            continue;
          }
          if(front>room)continue;
        }
        const risk=clamp(1-gap/(room+6),0,1)*clamp(1.42-t/horizon,.35,1);
        if(risk>weight){
          weight=risk;
          side=(n.yieldT?n.yieldSide:lat>5?-1:1)*clamp(.26+1.12*risk,0,1);
        }
        pace=Math.min(pace,clamp((front+Math.abs(lat)-room*.62)/room,.10,1));
      }
    }
    // 眼前看得见的污迹全部主动绕行（清理者除外）；连扁平旧污迹也要避开。
    if(n.state==='walk' && !isCleaningPoop(n) && n.fear<.4 && G.poops.length){
      for(const p of G.poops){
        if(p.floor!==n.floor || p.deckY!=null || p.debris || p.expired || p.rail)continue;
        const x=p.x-n.x,y=p.y-n.y,front=x*dx+y*dy,lat=y*dx-x*dy;
        if(front<-12 || front>98 || Math.abs(lat)>46 || !lineOfSight(n.x,n.y,p.x,p.y))continue;
        side=(n.yieldT?n.yieldSide:lat>0?-1:1)*1.18;
        if(!n.attention)npcLook(n,p.x,p.y,.53,.42);
        n.stinkUntil=Math.max(n.stinkUntil||0,G.t+.65);
        n.stinkFrom={x:p.x,y:p.y};
        pace=Math.min(pace,.68);
        break;
      }
    }
    // 看见花枝鼠的人从旁边绕过去，离得越近让得越开。
    if(n.state==='walk' && !npcAdoresHero() && (n.seenT>0||n.seesRat) && !n.persona.oblivious &&
       n.floor===G.floor && rat.hidden<=0 && !G.inHole){
      const x=rat.x-n.x,y=rat.y-n.y,front=x*dx+y*dy,lat=y*dx-x*dy;
      const room=n.persona.key==='cold'?34:n.kind==='kid'?42:58;
      if(front>-12 && front<room+64 && Math.abs(lat)<room){
        side=(n.yieldT?n.yieldSide:lat>0?-1:1)*clamp(1.32-Math.abs(lat)/room,.55,1.32);
        pace=Math.min(pace,front<room*.6?.32:.72);
      }
    }
    if(n.state==='walk'&&n.stinkUntil>G.t&&n.stinkFrom&&!side){
      const x=n.stinkFrom.x-n.x,y=n.stinkFrom.y-n.y;
      if(x*dx+y*dy>-8){
        side=(n.yieldT?n.yieldSide:x*rightX+y*rightY>0?-1:1)*1.14;
        pace=Math.min(pace,.68);
      }
    }
    if(side){
      const free=s=>npcPassable(n.x+(dx*pace+rightX*s)*18,n.y+(dy*pace+rightY*s)*18);
      if(!free(side)){
        if(!n.yieldT && free(-side))side=-side;
        else{side=0;pace=Math.min(pace,.14);}
      }
      if(side){
        n.yieldSide=Math.sign(side);n.yieldT=.38;
        n.shoulder=side;
      }
    }
    const k=1/Math.max(1,Math.hypot(pace,side));
    return {x:(dx*pace+rightX*side)*k,y:(dy*pace+rightY*side)*k};
  }

  function npcFollowPath(n,dt,speed){
    while(n.path.length && dist(n.x,n.y,n.path[0].x,n.path[0].y)<(n.path.length>1?12:6))n.path.shift();
    const p=n.path[0];
    if(!p){n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);return;}
    const dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy)||1;
    let ux=dx/d,uy=dy/d;
    const next=n.path[1];
    if(!next)speed=Math.min(speed,Math.sqrt(420*d));
    else if(d<46){
      const x=next.x-p.x,y=next.y-p.y,size=Math.hypot(x,y)||1;
      const bend=Math.atan2(ux*y-uy*x,ux*x+uy*y);
      const amount=clamp(1-d/46,0,1);
      n.turnAhead=bend*amount;
      speed*=1-.48*amount*Math.min(1,Math.abs(bend));
      // 头先看向出口。只有内侧弧线也容得下身体才提前转弯。
      if(d<29 && Math.abs(bend)<2.35){
        const cut=Math.min(size,20*amount);
        const q={x:p.x+x/size*cut,y:p.y+y/size*cut};
        if(npcClearPath(n,q)){
          const r=Math.hypot(q.x-n.x,q.y-n.y)||1;
          ux=(q.x-n.x)/r;uy=(q.y-n.y)/r;
        }
      }
    }
    if((n.walkSpeed||0)<13 && n.state==='walk' && ux*Math.cos(n.ang)+uy*Math.sin(n.ang)<-.3){
      const turn=Math.atan2(uy,ux)-n.ang;
      n.ang+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-7*dt));
      speed=Math.min(speed,9);
    }
    const want=npcMakeRoom(n,ux,uy,speed);
    const k=1-Math.exp(-7.5*dt);
    n.vx+=(want.x*speed-n.vx)*k;
    n.vy+=(want.y*speed-n.vy)*k;
  }

  /* 先找确实存在的对侧落脚点。马路过宽、前方是围墙或水面就沿街继续走。 */
  function npcCrossDir(n){
    if(isRoadPoint(n.x,n.y) || Math.random()>.43)return null;
    const cx=Math.floor(n.x/TILE),cy=Math.floor(n.y/TILE);
    for(const [x,y] of DIRV){
      if(!isRoadCell(cx+x,cy+y))continue;
      for(let i=1;i<=9;i++){
        const a=cx+i*x,b=cy+i*y,tx=(a+.5)*TILE,ty=(b+.5)*TILE;
        if(isBlockedAt(tx,ty,12))break;
        if(isRoadCell(a,b))continue;
        if(!['y','c','z','a','g'].includes(tileFloorKindStatic(a,b)) || !npcPassable(tx,ty))break;
        return {x,y,tx,ty,committed:false};
      }
    }
    return null;
  }

  // 预测人车在同一时段的最近距离，旧城和弯道车辆使用相同单位。桥面与
  // 桥下互不干扰。过街前等待空档，已经进入车道后继续走到对面。
  function npcCrossingBusy(x,y,tx,ty,speed,height=0){
    const duration=Math.hypot(tx-x,ty-y)/speed;
    if(!duration)return false;
    const vx=(tx-x)/duration,vy=(ty-y)/duration;
    function conflict(cx,cy,ux,uy,v,w,h){
      const rx=x-cx,ry=y-cy,dx=vx-ux*v,dy=vy-uy*v;
      if(Math.abs(rx)>v*duration+w+400 || Math.abs(ry)>v*duration+w+400)return false;
      const t=clamp(-(rx*dx+ry*dy)/(dx*dx+dy*dy||1),0,duration);
      const a=rx+dx*t,b=ry+dy*t;
      return Math.abs(a*ux+b*uy)<w*.5+17+v*.32 && Math.abs(a*uy-b*ux)<h*.5+21;
    }
    for(const c of G.cars){
      if(c.tow||c.towed||Math.abs((c.deckY||0)+(c.launched?.z||0)-height)>1.25)continue;
      const yaw=carYaw(c),ux=Math.sin(yaw),uy=Math.cos(yaw);
      if(conflict(c.x,c.y,ux,uy,c.crashed?0:c.speed,c.w,c.h))return true;
    }
    const searchRad=Math.hypot(tx-x,ty-y)/TILE+Math.max(22,duration*13);
    return !!query.crossingBusy(conflict, x/TILE, y/TILE, searchRad, height);
  }
  function npcCrossDanger(n){
    for(const c of G.cars){
      if(c.crashed || !(c.speed>95))continue;
      const yaw=carYaw(c),ux=Math.sin(yaw),uy=Math.cos(yaw);
      const rx=n.x-c.x,ry=n.y-c.y,along=rx*ux+ry*uy,lat=Math.abs(rx*uy-ry*ux);
      if((c.skid>0 || c.speed>130) && along>-20 && along<Math.max(150,c.speed*1.35) && lat<(c.h||24)*.6+44)return true;
    }
    if(!G.inBuilding){
      let danger=false;
      const nh=n.deckY ?? query.walkHeight(n.x/TILE,n.y/TILE) ?? 0;
      query.eachCarNear(n.x/TILE,n.y/TILE,9,p=>{
        if(danger || p.crashed || !(p.speed>95) || Math.abs((p.ref?.y||0)-nh)>1.25)return;
        const yaw=p.ref?.yaw||0,ux=Math.sin(yaw),uy=Math.cos(yaw);
        const rx=n.x-p.x,ry=n.y-p.y,along=rx*ux+ry*uy,lat=Math.abs(rx*uy-ry*ux);
        if(((p.ref?.effect?.skid||0)>0 || p.speed>130) && along>-20 && along<Math.max(150,p.speed*1.35) && lat<64)danger=true;
      });
      if(danger)return true;
    }
    return false;
  }
  function npcCross(n,dt){
    const d=n.crossDir;
    if(!d){n.state='walk';n.t=0;return;}
    let speed=Math.max(59,n.def.speed*1.13*(n.persona.speedK||1));
    const dx=d.tx-n.x,dy=d.ty-n.y,remaining=Math.hypot(dx,dy);
    if(!d.committed){
      n.crossWait+=dt;
      n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
      n.lookBoth=Math.sin(n.crossWait*5);
      const nh=n.deckY ?? query.walkHeight(n.x/TILE,n.y/TILE) ?? 0;
      if(n.crossWait>.53 && !npcCrossingBusy(n.x,n.y,d.tx,d.ty,speed,nh))d.committed=true;
    }else{
      n.lookBoth=0;
      if(npcCrossDanger(n)){
        n.avoidingHazard=true;
        speed=Math.min(172,Math.max(speed*1.65,155));
        if(!d.warned){
          d.warned=true;
          const txt=pick(['小心车！','快闪开！','哇，慢点开！']);
          n.bubble={txt,life:1.5,max:1.5};
          query.speak(n,txt,'panic');
        }
      }
      const pace=Math.min(speed,Math.sqrt(650*remaining))/(remaining||1);
      const k=1-Math.exp(-10*dt);
      n.vx+=(dx*pace-n.vx)*k;n.vy+=(dy*pace-n.vy)*k;
    }
    if(remaining<10 || (!d.committed && n.crossWait>5) || n.t>14 || n.fear>1){
      n.state=n.fear>1?'flee':'walk';n.t=0;n.crossDir=null;n.lookBoth=0;n.path=[];n.pathT=0;
    }
  }

  // 维修、清场与复骑沿任务指定的方向走，速度和步幅按碰撞后的实际位移计算。
  function steerNpcToward(n, tx, ty, speed, dt, radius=12, base) {
    const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d < 4) { n.vx=n.vy=n.walkSpeed=0;return d; }
    const step = Math.min(d, speed * dt);
    if(!query.safety.canApproach(n,n.x+dx/d*step,n.y+dy/d*step,base)){
      n.vx=n.vy=n.walkSpeed=0;
      return Infinity;
    }
    const vx = (dx / d) * speed, vy = (dy / d) * speed;
    n.vx = vx; n.vy = vy;
    n.ang = Math.atan2(dy, dx);
    const x=n.x,y=n.y;
    stepPedestrian(n,dx/d*step,dy/d*step,radius);
    query.safety.finishStep(n,x,y);
    const travelled=Math.hypot(n.x-x,n.y-y);
    n.walkSpeed=dt>0?travelled/dt:0;
    humanStride(n,travelled/TILE,dt);
    return Math.hypot(tx-n.x,ty-n.y);
  }

  function integrateWalk(n,dt,stepPX,stepPY){
    /* ---- 平时不上马路，但过马路 / 慌张 / 被打滑的车撞飞时不管 ----
       注意：这里以前用 nearestFreeSpot，而它可能返回路面本身，
       于是人被"顶"在原地不动，看起来就是一道空气墙。 */
    const onRoadNow = isRoadPoint(n.x, n.y);
    const allowRoad = (onRoadNow&&n.avoidingHazard || n.state === 'cross' || n.fear >= 1.0 ||
                       (n.state === 'flee' && n.fear >= 0.5) ||
                       n.state === 'slip' || n.state === 'rage' ||
                       n.state === 'burn' || n.state === 'shelter' ||
                       n.culpritT > 0);
    if(onRoadNow && !allowRoad){
      const safe=npcNearestSidewalk(n);
      if(safe){
        const dx=safe.x-n.x,dy=safe.y-n.y,k=n.def.speed/(Math.hypot(dx,dy)||1);
        n.vx=dx*k;n.vy=dy*k;
      }
      n.path=[];n.pathT=0;
    }

    if(n.seatMix>0 && n.state!=='walk' && n.state!=='notice' && n.state!=='curious'){
      if(n.state==='downed' || n.state==='slip' || n.state==='poopBuried' || n.state==='poopFaint')n.seatMix=0;
      else{n.seatMix=Math.max(0,n.seatMix-2.5*dt);n.vx=n.vy=0;}
    }
    // 行走、过街、追击、躲雨、清理和着火奔跑已经自行控制速度，避免再额外阻尼刹车。
    if(n.state!=='walk' && n.state!=='cross' && n.state!=='flee' && n.state!=='curious' && n.state!=='petgo' &&
       n.state!=='rage' && n.state!=='mop' && n.state!=='shelter' && n.state!=='burn'){
      n.vx*=Math.pow(.02,dt);n.vy*=Math.pow(.02,dt);
    }
    const sp2=Math.hypot(n.vx,n.vy);
    const panicK=n.fear>1?2.3:n.fear>.4?1.6:1;
    const pace=n.def.speed*(n.persona.speedK||1);
    let maxSp=n.state==='cross'?Math.max(59,pace*1.13):pace*panicK*(n.state==='walk'?Math.max(1,n.routine?.speed||1):1);
    if(n.avoidingPoop)maxSp=Math.max(maxSp,165);
    if(n.avoidingHazard)maxSp=Math.max(maxSp,180);
    if(n.fleeGoal)maxSp=Math.max(maxSp,CFG.runSpeed*1.06);
    if(sp2>maxSp){n.vx*=maxSp/sp2;n.vy*=maxSp/sp2;}
    if(!allowRoad && !onRoadNow && isRoadPoint(n.x+n.vx*dt,n.y+n.vy*dt)){
      n.vx=n.vy=0;n.path=[];n.pathT=0;
    }
    stepPedestrian(n,n.vx*dt,n.vy*dt,11);
    n.x = clamp(n.x, minWorldX()+12, W-TILE-12);
    n.y = clamp(n.y, minWorldY()+12, H-TILE-12);
    query.safety.finishStep(n,stepPX,stepPY);
    const mx=n.x-stepPX,my=n.y-stepPY;
    n.walkSpeed=dt>0?Math.hypot(mx,my)/dt:0;
    humanStride(n,n.state==='slip'||n.state==='downed'?0:Math.hypot(mx,my)/TILE,dt);
    if(n.state!=='cross')n.lookBoth=0;
    if(n.state==='walk' && n.path.length && !n.meeting && !(n.restT>0) && !n.yieldT){
      n.stalled=n.walkSpeed<5?(n.stalled||0)+dt:0;
      if(n.stalled>.72){n.path=[];n.pathT=0;n.restT=.28;}
    }
    let facing=n.ang;
    if(n.state==='cross' && n.crossDir && !n.crossDir.committed)facing=Math.atan2(n.crossDir.ty-n.y,n.crossDir.tx-n.x);
    else if(n.state==='watch' && n.watchLook!=null && (n.walkSpeed<10||n.backUntil>G.t))facing=n.watchLook;
    else if(n.state==='walk' && n.post && !n.post.points && !n.meeting && n.walkSpeed<5)
      facing=n.post.type==='sit'?n.post.ang:n.attention?n.lookAngle:n.post.ang;
    else if(n.state==='walk' && (n.meeting || n.restT>0 && n.attention))facing=n.lookAngle;
    else if(n.state==='mop' && n.mopTarget && n.walkSpeed<10)facing=Math.atan2(n.mopTarget.y-n.y,n.mopTarget.x-n.x);
    else if(n.walkSpeed>8 && !['slip','notice','curious'].includes(n.state))facing=Math.atan2(my,mx);
    n.ang+=Math.atan2(Math.sin(facing-n.ang),Math.cos(facing-n.ang))*(1-Math.exp(-dt*9));
  }
  return {steerNpcToward,integrateWalk,npcClearPath,npcCross,npcCrossDir,npcFollowPath,npcMakeRoom,npcNearestSidewalk,npcGroundClear,npcPassable};
}
