// 楼梯只响应脚步。跨层时角色已经在另一端的真实坐标上。
function switchFloor(to){
  if (to === G.floor) return;
  const from = G.floor;
  G.floor = to;
  AU.emit('floor', { from, to });

  // 管道不会搬走原层的猫。楼梯仅带走跟到身后的追击猫。
  if (G.pursuit) CITYCATS.changeFloor(from,to);
  if(!to)StructuralFalls.arrive(OldTownBuildings.home.id,0);
}

// 两个口共享同一组平面坐标，只有真实爬到楼板时才切换碰撞层。
function pipeRoute(o){
  if(!o||o.kind!=='pipe'||o.broken||o.floor!==G.floor||G.inPipe||G.inHole||
    G.inBuilding||G.fall||rat.stairway||rat.deck||BAYRAIL.active())return null;
  const to=1-G.floor;
  const exit=MAP[to].objs.find(p=>p.kind==='pipe'&&!p.broken&&p.pair===o.pair&&p.x===o.x&&p.y===o.y);
  if(!exit)return null;
  const x=(o.x+.5)*TILE,y=(o.y+.5)*TILE,d=dist(x,y,rat.x,rat.y),body=HERO3.active.body;
  if(d>TILE*.98||!lineOfSight(rat.x,rat.y,x,y))return null;
  const radius=body.waist*TILE;
  if(CONTACT3.blocked(x,y,radius,to,body.height))return null;
  const steps=Math.max(1,Math.ceil(d/(TILE*.1)));
  for(let i=1;i<=steps;i++){
    const k=i/steps;
    if(CONTACT3.blocked(rat.x+(x-rat.x)*k,rat.y+(y-rat.y)*k,radius,G.floor,body.height))return null;
  }
  return {o,from:G.floor,to,x,y,initialX:rat.x,initialY:rat.y,align:.14+d/(TILE*4.8),
    height:G.floor*FLOOR1_Y,elapsed:0,open:0};
}
function usePipe(o){
  const route=pipeRoute(o);
  if(!route||G.over||Capture.active())return false;
  G.pipe=route;G.inPipe=true;rat.pushed=null;
  if(dist(route.x,route.y,rat.x,rat.y)>.1*TILE)rat.ang=Math.atan2(route.y-rat.y,route.x-rat.x);
  rat.vx=rat.vy=rat.dashT=rat.slipT=0;
  rat.sprinting=false;
  sfx.pipeIn();
  return true;
}

/* ---------- 管道 ---------- */
function updatePipe(dt){
  const p=G.pipe;
  if(!p)return;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  p.elapsed+=dt;
  const align=smooth(p.elapsed/p.align);
  const progress=smooth((p.elapsed-p.align)/1.26);
  p.open=Math.min(align,smooth((p.align+1.46-p.elapsed)/.2));
  rat.x=p.initialX+(p.x-p.initialX)*align;
  rat.y=p.initialY+(p.y-p.initialY)*align;
  rat.vx=rat.vy=0;
  p.height=FLOOR1_Y*(p.from+(p.to-p.from)*progress);
  if(progress>=1&&G.floor!==p.to)switchFloor(p.to);
  if(p.elapsed<p.align+1.46)return;
  G.inPipe=false;G.pipe=null;
  rat.inv=Math.max(rat.inv,.7);
  sfx.pipeOut();
}

// 支撑物坍塌时保留脚下的世界坐标，直到落在同一位置的地面。
function updateFall(dt){
  const f=G.fall;
  const y=CITYGAME.groundYAt(rat.x,rat.y)||0;
  const previous=f.height;
  f.speed=Math.min(23,f.speed+18*dt);
  f.height=Math.max(y,f.height-f.speed*dt);
  rat.vx=rat.vy=0;
  if(ROOFS3.land(rat.x/TILE,rat.y/TILE,previous,f.height))return;
  const support=CONTACT3.ruins.supportAt(rat.x/TILE,rat.y/TILE,y,previous-y,-f.speed);
  if(support&&previous>=y+support.top&&f.height<=y+support.top){
    rat.jumpY=support.top;rat.jumpVy=0;
    playerSupport(support);
  }else if(f.height>y)return;
  G.fall=null;
  C3.kick(.38,.16);
}
