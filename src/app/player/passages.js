// 楼梯只响应脚步。跨层时角色已经在另一端的真实坐标上。
function switchFloor(to){
  if (to === G.floor) return;
  const from = G.floor;
  G.floor = to;
  AU.emit('floor', { from, to });

  // 楼梯仅带走跟到身后的追击猫。
  if (G.pursuit) CITYCATS.changeFloor(from,to);
  if(!to)StructuralFalls.arrive(OldTownBuildings.home.id,0);
}

// 支撑物坍塌时保留脚下的世界坐标，直到落在同一位置的地面。
function updateFall(dt){
  const f=G.fall;
  const y=playerGround();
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
