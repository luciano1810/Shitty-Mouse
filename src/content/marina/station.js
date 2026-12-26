function stationVisitors(root,visitors,deck,level,actors,uniform){
  let hadVisitors=false;
  function update(visible,occupied){
    if(!visible)return;
    const X=rat.x/TILE,Z=rat.y/TILE;
    const close=occupied||G.inBuilding?.id===TIDE_MARINA_FORM.id&&G.inBuilding.level===level;
    const near=close||Math.hypot(X-1296,Z-623)<48;
    if(!near&&!hadVisitors)return;
    hadVisitors=near;
    // 航站楼和主城看不见站厅内的人。接近枢纽时分帧加载角色骨架，
    // 玩家从商场或电梯直接抵达时仍要看到完整的人群。
    let budget=close?(Tide.strictVerify?visitors.length:2):1;
    const now=G.t||0;
    for(const p of visitors){
      if(!near){if(p.node)p.node.visible=false;continue;}
      if(!p.node&&budget--<=0)continue;
      if(!p.node){
        const actor=actors.create(p,npcHash32('marina/3F/'+p.phase),p.accessory,
          p.accessory==='none'&&p.kind!=='chef');
        if(p.kind==='chef')Object.assign(actor.look,uniform);
        actor.state='idle';actor.ang=Math.PI/2-p.yaw;actor.vx=actor.vy=0;
        actor.x=p.X*TILE;actor.y=p.Z*TILE;actor.deckY=deck;
        mountVenueVisitor(p,root,p.X,deck,p.Z);
        actor.seatMix=actors.intact(p.seat)?1:0;
        p.model.update(actor,.016);
        p.model._poseVer=1;
        p.last=now;
      }
      p.node.visible=true;
      const actor=p.actor,dx=X-p.X,dz=Z-p.Z,d2=dx*dx+dz*dz;
      if(p.last>now)p.last=now;
      const dt=Math.min(.06,now-p.last);
      if(dt<=0||dt<(close&&d2<132?0:.05))continue;
      p.last=now;
      actors.waitAtStation(p,occupied,now,dt);
      p.model.update(actor,dt);
      p.model._poseVer++;
    }
  }
  return update;
}
