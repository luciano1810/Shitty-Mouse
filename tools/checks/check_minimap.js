// 旧城和车站不会加载 CITYGAME 楼层。小地图仍须换层并在回到街上时清空。
(()=>{
  const tick=(...commands)=>JSON.parse(tideTick(0,JSON.stringify(commands))).city;
  tideBoot();
  tick(['start_world','home']);
  tick(['start_ai']);
  const snapshot=()=>JSON.parse(tideSnapshot()).city;
  const home=tick();
  assert.equal(home.miniPlan.label,'1F');
  assert.ok(home.miniPlan.shapes.some(([kind])=>kind==='stairs'));
  assert.ok(!('miniPlan' in tick()),'同层移动不重传图纸');
  switchFloor(1);
  assert.equal(snapshot().miniPlan.label,'2F');
  switchFloor(0);
  CITYGAME.goto(634,195);
  assert.equal(tick().miniPlan,null);

  const put=(x,z)=>{rat.x=x*TILE;rat.y=z*TILE;rat.vx=rat.vy=0;};
  const {levels,lineOf}=CITY3D.stationIndex;
  for(const [id,level,floor,hall,platform] of [['central',6,'5F','5F','4F'],['central-b',0,'B2','B3','B4']]){
    assert.ok(CITYGAME.enterBuilding('xinwancheng',level));
    const gate=StationEntry.bayDoor(id);
    put(gate.x,gate.z+.3);
    assert.equal(snapshot().room.displayFloor,floor);
    put(gate.x,gate.z+.02);
    rat.vy=-2*TILE;
    assert.ok(BAYRAIL.move(rat,.025));
    const s=Tide.railState();
    assert.equal(s?.mode,'hall');
    assert.equal(s.st,levels.get(id));
    const atLift=mode=>{
      s.mode=mode;s.u=s.st.bayU;s.v=0;
      const p=lineOf(s.st).at(s.st.s+s.u,0);
      s.y=mode==='hall'?s.st.hallHeight:p.y+RailSection.station.platformY;
      put(p.x,p.z);
      const city=snapshot();
      const map=city.miniPlan;
      assert.ok(map.label.startsWith(mode==='hall'?hall:platform));
      assert.ok(map.shapes.some(([kind])=>kind==='lift'));
      assert.ok(map.shapes.some(([kind])=>kind==='stairs'));
      assert.equal(map.shapes.some(([kind])=>kind==='track'),mode==='platform');
      assert.ok(!('miniPlan' in snapshot()));
      return city;
    };
    assert.equal(atLift('hall').room,null);
    atLift('platform');
    atLift('hall');
    CITYGAME.goto(634,195);
    assert.equal(tick().miniPlan,null);
  }
})();
