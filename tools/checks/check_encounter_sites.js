// 指定要抽到的内容，不指定现场坐标。分别检查正式选址、实际模型和离场归属。
(()=>{
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  CityTime.setHour(10);
  function released(ev,cast){
    assert.ok(ev._removed&&!ev.mesh.parent,ev.id+' 未撤销现场');
    assert.ok(ev.npcs.every(n=>!cast.includes(n)),ev.id+' 残留角色');
    assert.ok(!ev.part||!CITYPARTS.dynamicSolids().includes(ev.part),ev.id+' 残留碰撞');
    assert.ok(!Interactions.valid({kind:'worldEncounter',ref:ev}),ev.id+' 残留交互');
  }

  // 观察点来自实际可行走街区，每个品种都必须至少找到一个整组可放的位置。
  const samples=new Map(Object.keys(DistrictEvents).map(id=>[id,[]]));
  const area=(x,z)=>TIDE_SITE.plantZone(x,z)?'sail-energy':CITY3D.districtAt(x,z)?.id;
  for(let z=4;z<MAP[0].grid.length;z+=12)for(let x=4;x<MAP[0].grid[z].length;x+=12){
    if(SurfaceTiles.street.has(tileFloorKind(x,z)))samples.get(area(x,z))?.push([x+.5,z+.5]);
  }
  let prior;
  for(const [district,choices] of Object.entries(DistrictEvents)){
    const stops=samples.get(district);
    for(const {id} of choices){
      let ev;
      for(let i=0;i<Math.min(64,stops.length)&&!ev;i++){
        const [x,z]=stops[Math.floor(i*stops.length/Math.min(64,stops.length))];
        rat.x=x*TILE;rat.y=z*TILE;
        C3.snap();
        SpawnView.syncCamera(R3.camera);
        ev=DistrictPlay.debugSpawn(district,id);
      }
      assert.ok(ev&&ev.id===id,district+'/'+id+' 在 '+stops.length+' 处观察点附近未找到合法位置');
      if(prior)released(prior,G.npcs);
      prior=ev;
      assert.equal(area(ev.x/TILE,ev.y/TILE),district);
      const box=new THREE.Box3().setFromObject(ev.mesh);
      assert.ok(box.distanceToPoint(new THREE.Vector3(rat.x/TILE,ev.baseY,rat.y/TILE))>=14,id+' 突然贴近');
      for(let i=Math.floor(box.min.x);i<=box.max.x;i++)for(let j=Math.floor(box.min.z);j<=box.max.z;j++){
        assert.ok(!isRoadCell(i,j)&&!CITY3D.isSea(i+.5,j+.5),id+' 占道或入水');
      }
      for(const n of ev.npcs)assert.ok(!onRoad(n.x,n.y),id+' 人物在车道上');
    }
  }
  DistrictPlay.reset();
  released(prior,G.npcs);

  const rooms=[];
  for(const building of CITY3D.allBuildings){
    if(!building.floors||(building.production!=='standard'&&!building.hospital)||building.enterable===false||StoryRoutes.reserved(building))continue;
    for(let level=0;level<building.floors.length;level++){
      const kind=indoorRoomKind({building,level});
      if(kind&&building.floors[level].enterable!==false)rooms.push({building,level,kind});
    }
  }
  rooms.sort((a,b)=>b.building.w*b.building.d-a.building.w*a.building.d);
  for(const [kind,ids] of Object.entries(RoomEncounters)){
    const remaining=new Set(ids);
    for(const r of rooms){
      if(r.kind!==kind||!remaining.size)continue;
      if(!CITYGAME.enterBuilding(r.building.id,r.level))continue;
      C3.snap();
      SpawnView.syncCamera(R3.camera);
      const cast=G.npcs;
      let current;
      for(const id of remaining){
        const ev=WorldEncounters.debugSpawn(id);
        if(!ev)continue;
        if(current)released(current,cast);
        current=ev;
        assert.ok(ev.npcs.every(n=>cast.includes(n)),id+' 演员未进入本房间');
        const b=new THREE.Box3().setFromObject(ev.mesh);
        assert.ok(b.distanceToPoint(new THREE.Vector3(rat.x/TILE,ev.baseY,rat.y/TILE))>=3,id+' 与玩家重叠');
        remaining.delete(id);
      }
      CITYGAME.leaveBuilding();
      if(current)released(current,cast);
    }
    assert.ok(!remaining.size,kind+' 没有可以承载整组现场的房间 '+[...remaining].join(','));
  }
})();
