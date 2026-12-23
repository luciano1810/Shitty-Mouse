/* 只有追到坡脚的街猫能上桥。每段保留实际进出点，猫跑到接缝才切换里程。
   u、v 用米，x、y 用像素，deckY 是脚下的世界高度。 */
const TRANSIT_CATS=(function(){
  'use strict';
  const cats=[];
  let last=null,run=null,elapsed=0;

  function leave(i,street=false){
    const [c]=cats.splice(i,1),m=c.transitModel;
    if(m){R3.remove(m.group);m.dispose?.();delete c.transitModel;}
    delete c.bridgeRoute;delete c.bridgeBack;
    delete c.deck;
    c.deckY=undefined;
    if(run!==G.pursuit)return;
    if(street && !c.dead)CITYCATS.arrive(c);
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
    for(const c of CITYCATS.take(6,c=>Math.abs((CITY3D.walkHeightAt(c.x/TILE,c.y/TILE)||0)-p.y)<.35 &&
        lineOfSight(c.x,c.y,p.x*TILE,p.z*TILE))){
      c.bridgeRoute=[{from:p,to:p}];
      c.deckY=CITY3D.walkHeightAt(c.x/TILE,c.y/TILE)||0;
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
      if(!p)return false;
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

  function slip(c,z){
    for(const p of G.poops){
      if(p.deckY==null || Math.abs(c.deckY-p.deckY)>.35 || p.debris || p.grip<=0)continue;
      if(!Stains.contact(p,c,9,false))continue;
      if(p.cool?.[c.idx]>G.t)continue;
      startSlide(c,p,c.ang);
      const d=Math.hypot(z.u-c.u,z.v-c.v)||1;
      c.slideU=(z.u-c.u)/d;c.slideV=(z.v-c.v)/d;
      c.stun=transitSlipTime(p);
      break;
    }
  }
  function update(dt){
    const rail=BAYRAIL.active();
    if(run!==G.pursuit){clear();run=G.pursuit;}
    if(rat.deck?.roof){
      last=null;
      // 玩家跳上屋顶时，桥面上仍在撤退的猫继续走完下坡，不再全部冻结在高架上。
      for(let i=cats.length-1;i>=0;i--){
        const c=cats[i];
        c.bridgeRoute.length=0;c.hunt=false;c.state='patrol';c.alert=0;
        if(dt && !c.dead && c.bridgeBack.length && approach(c,c.bridgeBack.at(-1),dt)){
          c.bridgeBack.pop();
          if(!c.bridgeBack.length)leave(i,true);
        }
      }
      return 0;
    }
    if(rail || G.inBuilding || G.floor){
      // 街景暂停时保留猫的世界位置。再回街面后从这里继续走下坡。
      last=null;
      for(const c of cats)c.bridgeRoute.length=0;
      if(rail && run)return METRO_CATS.update(dt);
    }
    METRO_CATS.leave();
    if(!run || G.inBuilding || G.floor)return 0;
    if(!rat.deck && !cats.length){last=null;return 0;}
    if(rat.deck && !last)board(rat.deck);
    const p=rat.deck || last;
    const continuous=p && (rat.deck || low(p)) && (!last || Math.hypot(p.x-last.x,p.z-last.z,p.y-last.y)<2);
    last=p;
    elapsed+=dt;
    let near=0,held=!!G3.catchState();
    for(let i=cats.length-1;i>=0;i--){
      const c=cats[i],route=c.bridgeRoute,tail=route.at(-1);
      if(c.dead){leave(i);continue;}
      c.vx=c.vy=0;
      c.inv=Math.max(0,c.inv-dt);
      c.stun=Math.max(0,c.stun-dt);c.slideT=Math.max(0,c.slideT-dt);
      const distance=Math.hypot(c.x-rat.x,c.y-rat.y,(c.deckY-(p?.y||0))*TILE)/TILE;
      if(!continuous || route.length>12 || distance>15)route.length=0;
      if(!route.length){
        // 追丢、切场或玩家跳下高架时，沿自己的足迹回到原来的坡脚。
        c.hunt=false;c.state='patrol';c.alert=0;
        if(dt && !c.stun && approach(c,c.bridgeBack.at(-1),dt)){
          c.bridgeBack.pop();
          if(!c.bridgeBack.length)leave(i,true);
        }
        continue;
      }
      if(!rat.deck && c.deckY<.35 && !CITYCATS.forbidden(c.x/TILE,c.y/TILE)){
        leave(i,true);continue;
      }
      remember(c);
      if(tail.to.h===p.h)tail.to=p;
      else route.push({from:p,to:p});
      if(distance<=16)near++;
      CONTACT3.remember(c,c.x,c.y);
      if(!dt || held || rat.hidden>0)continue;
      const leg=route[0],z=CITYDECK.catZone(leg.to);
      if(c.slideT>0){
        if(c.deck===leg.to.h){
          const step=dt*c.slideT*11,u=c.u+c.slideU*step,v=c.v+c.slideV*step,q=z.point(u,v);
          if(q)place(c,u,v,q);
          else c.slideT=0;
        }else{
          c.slideT=0;
        }
        continue;
      }
      if(c.stun || rat.inv>0)continue;
      c.state='chase';c.alert=1;
      if(c.deck!==leg.from.h){approach(c,leg.from,dt);continue;}
      walk(c,z,dt);
      slip(c,z);
      if(c.stun)continue;
      if(route.length>1){
        if(Math.hypot(c.u-z.u,c.v-z.v)<.15)route.shift();
        continue;
      }
      if(rat.deck && rat.dashT<=0 && (rat.jumpY||0)<=.48 && Math.abs(c.deckY-p.y)<.35 && Math.hypot(c.x-rat.x,c.y-rat.y)<HERO3.catchRange(c,19)){
        held=G3.catchCat(c);
      }
    }
    if(!rat.deck && !cats.some(c=>c.bridgeRoute.length))last=null;
    return near;
  }
  // 车身检测还会核对猫脚下的高度，避免桥上桥下串层。
  function hitCar(body,hit){
    if((!rat.deck && !cats.length) || run!==G.pursuit)return;
    for(const c of cats){
      if(c.dead || !c.deck || c.inv>0 || !hit(c,8))continue;
      if(!trafficImpact(body,c) && !playerSkid(body) && c.bridgeBack.length===0)continue;
      catGetHit(c,body);
      break;
    }
  }
  function sync(){
    if(run!==G.pursuit){clear();return;}
    for(const c of cats){
      if(c.dead || G.inBuilding || G.floor){if(c.transitModel)c.transitModel.group.visible=false;continue;}
      if(!c.transitModel){
        c.transitModel=A3.createCat(c);
        R3.add(c.transitModel.group);
      }
      const m=c.transitModel,g=m.group;
      m.update(c,elapsed);
      g.visible=true;g.position.set(c.x/TILE,c.deckY,c.y/TILE);g.rotation.y=Math.PI/2-c.ang;
    }
    elapsed=0;
  }
  return {update,sync,hitCar,hitTrain:()=>METRO_CATS.hitTrain()};
})();
