/* 只有追到坡脚的街猫能上桥。每段保留实际进出点，猫跑到接缝才切换里程。
   u、v 用米，x、y 用像素，deckY 是脚下的世界高度。 */
function bridgeCats(territory,station,query,models){
  'use strict';
  const cats=[];
  let last=null,run=null,elapsed=0;

  function leave(i,street=false){
    const [c]=cats.splice(i,1);
    models.release(c);
    delete c.bridgeRoute;delete c.bridgeBack;
    delete c.deck;
    c.deckY=undefined;
    if(run!==G.pursuit)return;
    if(street && !c.dead)territory.arrive(c);
  }
  function clear(){
    while(cats.length)leave(cats.length-1);
    last=run=null;elapsed=0;
  }
  function place(c,u,v,p){
    c.u=u;c.v=v;c.x=p.x*TILE;c.y=p.z*TILE;c.deckY=p.y;
  }
  const low=p=>p.y<.35 && (p.h.access || p.h.landing);
  function board(p){
    if(!low(p))return;
    for(const c of territory.take(6,c=>Math.abs((query.ground(c.x/TILE,c.y/TILE)||0)-p.y)<.35 &&
        lineOfSight(c.x,c.y,p.x*TILE,p.z*TILE))){
      c.bridgeRoute=[{from:p,to:p}];
      c.deckY=query.ground(c.x/TILE,c.y/TILE)||0;
      c.detour=0;c.path=[];c.bridgeBack=[];remember(c);
      cats.push(c);
    }
  }
  // 街面到坡脚、相邻桥段的接缝都按实际距离走，不把猫投影到玩家的新路段。
  function remember(c){
    const x=c.x/TILE,z=c.y/TILE,prev=c.bridgeBack.at(-1);
    if(prev && prev.h===c.deck && Math.hypot(prev.x-x,prev.z-z)<.36)return;
    c.bridgeBack.push({x,z,y:c.deckY,s:c.u,lateral:c.v,h:c.deck});
  }
  function approach(c,p,dt){
    const dx=p.x*TILE-c.x,dy=p.z*TILE-c.y,dh=(p.y-c.deckY)*TILE;
    const d=Math.hypot(dx,dy,dh),t=d?Math.min(1,c.def.speed*dt/d):1;
    if(!query.canStep(c,c.x+dx*t,c.y+dy*t,c.deckY+dh*t/TILE)){
      // 换段途中不能把悬空点记作落脚点。中止追逐后按原步速退回最后的安全位置。
      if(c.deck!==p.h)c.bridgeRoute.length=0;
      return false;
    }
    c.vx=dx*t/dt;c.vy=dy*t/dt;
    if(dx || dy)c.ang=Math.atan2(dy,dx);
    c.x+=dx*t;c.y+=dy*t;c.deckY+=dh*t/TILE;
    if(t===1){
      place(c,p.s,p.lateral,p);
      c.deck=p.h;c.detour=0;
    }
    return t===1;
  }
  function walk(c,z,dt){
    const du=z.u-c.u,dv=z.v-c.v,d=Math.hypot(du,dv);
    if(d<.01)return;
    const step=Math.min(d,dt*c.def.speed/TILE);
    function move(x,y){
      const u=c.u+x*step,v=c.v+y*step,p=z.point(u,v);
      if(!p||!query.canStep(c,p.x*TILE,p.z*TILE,p.y))return false;
      if(cats.some(a=>a!==c && !a.dead && a.deck===c.deck &&
        Math.hypot(a.u-u,a.v-v)<Math.min(.45,Math.hypot(a.u-c.u,a.v-c.v))))return true;
      c.vx=(p.x*TILE-c.x)/dt;c.vy=(p.z*TILE-c.y)/dt;
      c.ang=Math.atan2(c.vy,c.vx);
      place(c,u,v,p);return true;
    }
    if(c.detour>0){
      c.detour-=step;
      if(move(c.along,c.side))return;
    }
    if(move(du/d,dv/d))return;
    // 路肩收窄时先向内绕行。
    const wall=!z.point(c.u+du/d*step,c.v);
    c.side=wall?(Math.sign(z.aisle-c.v)||1):0;
    c.along=wall?0:(Math.sign(du)||1);
    c.detour=.65;
    if(!move(c.along,c.side)){
      c.along*=-1;c.side*=-1;move(c.along,c.side);
    }
  }

  function evade(c,dt){
    const velocity=catEscape(c,query);
    if(!velocity)return false;
    const {vx,vy}=velocity;
    if(!(vx||vy))return true;
    if(c.deck){
      const p=query.deckPoint(c,c.x+vx*dt,c.y+vy*dt);
      if(!p)return true;
      place(c,p.s,p.lateral,p);
    }else query.walk(c,vx*dt,vy*dt);
    c.vx=vx;c.vy=vy;c.ang=Math.atan2(vy,vx);
    return true;
  }

  function update(dt){
    const rail=query.inRail();
    if(run!==G.pursuit){clear();run=G.pursuit;}
    // 跳上屋顶也属于离开高架。和追丢目标一样，按原来的足迹回到坡脚。
    const deck=rat.deck?.roof?null:rat.deck;
    if(rat.deck?.roof)last=null;
    if(rail || G.inBuilding || G.floor){
      // 街景暂停时保留猫的世界位置。再回街面后从这里继续走下坡。
      last=null;
      for(const c of cats)c.bridgeRoute.length=0;
      if(rail && run)return station.update(dt);
    }
    station.leave();
    if(!run || G.inBuilding || G.floor)return 0;
    if(!deck && !cats.length){last=null;return 0;}
    if(deck && !last)board(deck);
    const p=deck || last;
    const continuous=p && (deck || low(p)) && (!last || Math.hypot(p.x-last.x,p.z-last.z,p.y-last.y)<2);
    last=p;
    elapsed+=dt;
    let near=0,held=!!query.capturing();
    for(let i=cats.length-1;i>=0;i--){
      const c=cats[i],route=c.bridgeRoute,tail=route.at(-1);
      if(c.dead){leave(i);continue;}
      c.vx=c.vy=0;
      c.inv=Math.max(0,c.inv-dt);
      tickTransitCat(c,dt);
      const distance=Math.hypot(c.x-rat.x,c.y-rat.y,(c.deckY-(p?.y||0))*TILE)/TILE;
      if(!continuous || route.length>12 || distance>15)route.length=0;
      if(route.length&&c.deck!==route[0].from.h){
        const goal=route[0].from;
        if(!query.canStep(c,goal.x*TILE,goal.z*TILE,goal.y))route.length=0;
      }
      if(!route.length){
        // 追丢、切场或玩家跳下高架时，沿自己的足迹回到原来的坡脚。
        c.hunt=false;c.state='patrol';c.alert=0;
        const back=c.bridgeBack.at(-1);
        if(!back){leave(i,true);continue;}
        if(dt&&!c.stun&&(!evade(c,dt)||(!c.vx&&!c.vy&&query.canStep(c,back.x*TILE,back.z*TILE,back.y)))){
          const ox=c.x,oy=c.y;
          if(approach(c,back,dt)){
            c.bridgeBack.pop();
            if(!c.bridgeBack.length)leave(i,true);
          }else if(c.x===ox&&c.y===oy&&!query.deckPoint(c,c.x,c.y)){
            const gy=query.ground(c.x/TILE,c.y/TILE)||0;
            if(Math.abs(gy-c.deckY)<.35&&query.canStep(c,c.x,c.y,gy)&&!territory.forbidden(c.x/TILE,c.y/TILE)){
              c.deckY=gy;leave(i,true);continue;
            }
          }
        }
        continue;
      }
      if(!deck && c.deckY<.35 && !territory.forbidden(c.x/TILE,c.y/TILE)){
        leave(i,true);continue;
      }
      if(c.deck===route[0].from.h)remember(c);
      if(tail.to.h===p.h)tail.to=p;
      else route.push({from:p,to:p});
      if(distance<=16)near++;
      contactWorld.remember(c,c.x,c.y);
      if(!dt || held || rat.hidden>0)continue;
      const leg=route[0],z=query.deckZone(leg.to);
      if(c.slideT>0){
        if(c.deck===leg.to.h){
          const step=dt*c.slideT*11,u=c.u+c.slideU*step,v=c.v+c.slideV*step,q=z.point(u,v);
          if(q&&query.canStep(c,q.x*TILE,q.z*TILE,q.y))place(c,u,v,q);
          else c.slideT=0;
        }else{
          c.slideT=0;
        }
        continue;
      }
      if(c.stun || evade(c,dt) || rat.inv>0)continue;
      c.state='chase';c.alert=1;
      if(c.deck!==leg.from.h){approach(c,leg.from,dt);continue;}
      walk(c,z,dt);
      if(query.slip(c)){
        const d=Math.hypot(z.u-c.u,z.v-c.v)||1;
        c.slideU=(z.u-c.u)/d;c.slideV=(z.v-c.v)/d;
        continue;
      }
      if(route.length>1){
        if(Math.hypot(c.u-z.u,c.v-z.v)<.15)route.shift();
        continue;
      }
      if(deck && rat.dashT<=0 && (rat.jumpY||0)<=.48 && Math.abs(c.deckY-p.y)<.35 && Math.hypot(c.x-rat.x,c.y-rat.y)<query.range(c)){
        held=query.capture(c);
      }
    }
    if(!deck && !cats.some(c=>c.bridgeRoute.length))last=null;
    return near;
  }
  // 车身检测还会核对猫脚下的高度，避免桥上桥下串层。
  function hitCar(body,hit){
    if((!rat.deck && !cats.length) || run!==G.pursuit)return;
    for(const c of cats){
      if(c.dead || !c.deck || c.inv>0 || !hit(c,8))continue;
      if(!query.trafficImpact(body,c) && !query.playerSkid(body) && c.bridgeBack.length===0)continue;
      query.hit(c,body);
      break;
    }
  }
  function sync(){
    if(run!==G.pursuit){clear();return;}
    models.sync(cats,elapsed);
    elapsed=0;
  }
  return {update,sync,hitCar,hitTrain:()=>station.hitTrain()};
}
