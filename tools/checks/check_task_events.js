// 用实际玩法结算短任务。专门覆盖连续剧情和通勤回放没有触发的分支。
(()=>{
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  const accept=id=>{
    G3.paused=true;
    assert.ok(Assignments.offers().has(id),'当前位置应可接取 '+id);
    Assignments.accept(id);
    G3.paused=false;
    assert.equal(G.quest.id,id);
  };
  const completed=id=>assert.ok(G.quest.id===id&&G.quest.done,'玩法未结算 '+id);
  accept('recipe');
  const mix=BLENDS[0];
  for(const item of RECIPES[mix])eatIngredient(item,CFG.eatGain);
  assert.equal(G.quest.stage,1);
  assert.equal(releasePile(0).type,mix);
  completed('recipe');

  switchFloor(1);
  const ledge=MAP.attic.free.find(c=>c.y===TERRACE.r0&&c.x>=TERRACE.x0&&c.x<=TERRACE.x1);
  assert.ok(ledge,'露台应能走到外沿');
  Object.assign(rat,{x:(ledge.x+.5)*TILE,y:(ledge.y+.68)*TILE,cd:0});
  accept('terrace');
  const drop=releasePile(0);
  assert.ok(drop.floor===0&&isRoadPoint(drop.x,drop.y),'落点在街面');
  completed('terrace');
  switchFloor(0);

  const owner=G.owners.find(o=>o.homeLandlord);
  Object.assign(rat,{x:owner.x,y:owner.y+TILE,hidden:5});
  accept('escape');
  setOwnerState(owner,'chase');
  Object.assign(owner,{lastX:owner.x,lastY:owner.y,lostT:3.15});
  updateOwner(.1,owner);
  assert.equal(owner.state,'patrol');
  completed('escape');

  rat.hidden=0;
  accept('ownercar');
  const row=MAP[0].grid.findIndex((r,y)=>y>=4&&y<88&&r.slice(4,88).includes('='));
  const x=MAP[0].grid[row].indexOf('=',4)+.5,z=row+.5;
  assert.ok(onRoad(x*TILE,z*TILE));
  setOwnerState(owner,'chase');
  Object.assign(owner,{x:x*TILE,y:z*TILE,ratIncidentUntil:G.t+2});
  rat.x=owner.x+5*TILE;rat.y=owner.y;
  const car={x,z,y:0,yaw:0,scale:1,type:'sedan',active:true,speed:7};
  TrafficContact.traffic(car,RoadFleet.fleet.sedan,.016);
  assert.equal(owner.state,'downed');
  completed('ownercar');

  const benches=CP3.interactables().filter(a=>a.type==='bench'&&a.x>120&&!a.destroyed);
  for(let i=0;i<2;i++){
    const a=benches[i];
    CITYGAME.goto(a.wx/TILE-.5,a.wz/TILE-.5);
    if(i===0)accept('cityact');
    const target=CityFixtures.nearby().find(t=>t.ref===a);
    assert.ok(target&&CityFixtures.use(target)&&!CityFixtures.use(target),'同一设施冷却中不能重复计数');
    if(!i)assert.ok(!G.quest.done&&G.quest.progress===1);
  }
  completed('cityact');
  assert.equal(G.questsDone,5);
})();
