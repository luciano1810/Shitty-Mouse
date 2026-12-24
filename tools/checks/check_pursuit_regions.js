// node tools/checks/verify_wildlife.cjs tools/checks/check_pursuit_regions.js
(()=>{
  'use strict';
  const regions=PursuitRegions;
  const home={x:49,z:40};
  const downtown=CITY3D.districts.find(d=>d.id==='downtown');
  const away={x:downtown.labelX,z:downtown.labelY};
  const move=({x,z})=>{rat.x=x*TILE;rat.y=z*TILE;};
  function start(){
    Object.assign(G,{running:true,over:false,t:10,floor:0,inHole:false,inBuilding:null,
      cats:[],owners:[],npcs:[],poops:[],lives:1});
    Object.assign(rat,{hidden:0,inv:0,deck:null,siteY:null,jetLift:0});
    G3.started=true;
    move(home);
    PURSUIT.reset();
    const p=G.pursuit;
    regions.sync(p);
    assert.equal(p.region.id,'oldtown');
    return p;
  }
  function tick(dt){
    G.t+=dt;
    PURSUIT.update(dt,false);
  }
  function heat(p,n){regions.record(p,PURSUIT.tiers[n-1].min,null,false,'broken');}
  const areas=regions.mapAreas();
  const contains=(id,x,z)=>areas[id].some(([a,b,c,d])=>x>=a&&x<c&&z>=b&&z<d);
  assert.equal(Object.keys(areas).length,16);
  assert.ok(!areas['sail-energy']);
  assert.deepEqual(CITY3D.landforms.slice(0,3).map(d=>d.name),['主城','白帆岛','清岬岛']);
  assert.equal(CITY3D.districts.find(d=>d.id==='cape-park').name,'清岬');
  assert.equal(CITY3D.districts.find(d=>d.id==='civic-park').name,'镜湖');
  assert.equal(CITY3D.districts.find(d=>d.id==='sail-north').name,'白帆北');
  assert.equal(CITY3D.districts.find(d=>d.id==='sail-city').name,'白帆中心');
  for(const d of CITY3D.districts)assert.ok(contains(d.id,d.labelX,d.labelY),d.name+'标记应落在本区内');
  const walk=start();
  for(const [x,z,id] of [
    [100,120,'oldtown'],[100,150,'residential-west'],[230,120,'commercial'],
    [345,350,'residential-mid'],[464,219,'commercial'],[490,219,'downtown'],
    [650,320,'downtown'],[650,340,'civic-park'],[855,275,'downtown'],[875,275,'waterfront'],
    [250,505,'industrial'],[325,505,'residential-mid'],[1490,126,'sail-north'],
    [1250,250,'sail-north'],[1250,300,'sail-city'],[1300,461,'sail-quay'],
    [1462,475,'airport'],[1264,685,'sail-quay'],
    [554,800,'cape-village'],[612,800,'cape-park'],[900,800,'cape-strand']
  ]){
    move({x:x+.5,z:z+.5});
    assert.equal(regions.sync(walk).id,id,'地面 '+x+','+z);
    assert.ok(contains(id,x,z),'地图 '+x+','+z);
  }
  // 建筑历史地籍与地面分区不同，入室也应沿用所在街区。
  G.inBuilding={building:{x0:607,y0:795,w:10,d:10,district:'cape-village'}};
  assert.equal(regions.sync(walk).name,'清岬');
  G.inBuilding=null;
  assert.ok(contains('oldtown',home.x,home.z));
  assert.ok(!contains('oldtown',away.x,away.z));
  assert.ok(contains('downtown',away.x,away.z));
  assert.ok(contains('airport',...TIDE_SITE.world(34,21)));
  for(const [id,runs] of Object.entries(areas)){
    for(const [a,b,c,d] of runs){
      assert.ok(a<c&&b<d);
      for(const [x,z] of [[a,b],[c-1,d-1]]){
        const district=CITY3D.districtAt(x,z);
        assert.ok(district,'水面不应着色');
        assert.equal(TIDE_SITE.airfield(x+.5,z+.5)?'airport':district.id,id);
      }
    }
  }
  function expectLevels(p,ids,level){
    const marks=regions.hotspots(p);
    assert.deepEqual(marks.map(m=>m[5]).sort(),[...ids].sort());
    for(const mark of marks){
      const r=p.regions.get(mark[5]);
      assert.equal(mark[3],level,r.name);
      assert.equal(r.level,level,r.name);
      assert.ok(r.heat>=PURSUIT.tiers[level-1].min,r.name);
    }
  }
  const city=Object.keys(areas);
  let p=start();
  heat(p,4);
  expectLevels(p,['oldtown'],4);
  regions.record(p,350000,null,true,'broken');
  expectLevels(p,['oldtown','commercial','residential-west'],5);
  move({x:230,z:120});regions.sync(p);
  assert.equal(p.level,5);
  assert.ok(PURSUIT.unlocked('agent'));
  assert.ok(!p.region.seen&&!p.response,'联动不泄露位置');
  regions.record(p,800000,null,true,'broken');
  expectLevels(p,city,6);
  assert.ok(PURSUIT.unlocked('tank'));
  // 远处事故反向联动到玩家所在区，立即更新本地等级且不重复计损。
  p=start();
  regions.record(p,800000,{x:230,z:120},true,'broken');
  expectLevels(p,['commercial','oldtown','residential-west','residential-mid','downtown'],5);
  assert.equal(p.level,5);assert.equal(p.loss,0);assert.ok(!p.response);
  regions.record(p,1600000,away,true,'broken');
  expectLevels(p,city,6);
  assert.equal(p.level,6);assert.equal(p.next,null);assert.ok(!p.response);
  p=start();
  move({x:1300,z:461});heat(p,5);
  expectLevels(p,['sail-quay','sail-city','cape-strand','airport'],5);
  p=start();
  Casebook.reset();Evidence.reset();
  for(let i=0;i<3;i++)PURSUIT.record('broken','building',{asset:{b:{w:50,d:50,floorCount:35}}});
  assert.equal(p.level,6);
  const loss=p.loss;
  expectLevels(p,city,6);
  G.inHole=true;
  tick(0);
  for(const [level,seconds] of [[6,35],[5,30],[4,25],[3,20],[2,15]]){
    tick(seconds-.1);assert.equal(p.level,level);
    tick(.1);assert.equal(p.level,level-1);
    assert.equal(p.region.heat,p.tier.min);
  }
  assert.equal(REPORT3.compute().level,6);
  assert.equal(p.loss,loss);
  expectLevels(p,city.filter(id=>id!=='oldtown'),3);
  tick(42); // 其余辖区以 75% 速度独立降级。
  assert.deepEqual(regions.hotspots(p),[]);
  G.inHole=false;
  PURSUIT.record('poops');
  assert.equal(p.level,1,'小额报案不得按历史总额复升');
  p=start();heat(p,4);tick(24);
  p.markUntil=G.t+4;
  tick(.1);assert.equal(p.region.quiet,0);
  tick(4);tick(21);
  assert.equal(p.level,3);
  regions.spot(p);regions.spot(p);
  assert.equal(p.level,4);
  tick(25);tick(20);tick(15);tick(31);regions.spot(p);
  assert.equal(p.level,1,'过期记忆不得重新通缉');
  p=start();heat(p,5);
  const origin=p.region;
  move(away);tick(20);
  assert.equal(p.region.id,'downtown');
  assert.equal(p.level,1);
  assert.equal(origin.quiet,15);
  regions.record(p,50000,home,true,'broken');
  assert.equal(p.level,1);
  assert.equal(origin.heat,850000);
  tick(20);assert.equal(origin.level,4);
  assert.ok(regions.hotspots(p).some(m=>m[2]===origin.name&&m[3]===4&&m[5]===origin.id));
  move(home);tick(.1);assert.equal(p.level,4);
  regions.spot(p);
  assert.equal(p.level,5,'原区短期记忆先恢复一级');
  expectLevels(p,['oldtown','commercial','residential-west'],5);
  const unit={role:'agent'};p.units.push(unit);
  move(away);regions.sync(p);
  assert.equal(p.level,4,'目击跨区传递恢复后的等级减一');
  assert.ok(PURSUIT.eligible(unit));
  G.t+=4;move(home);regions.sync(p);
  G.t+=6;assert.ok(!PURSUIT.eligible(unit),'反复过界不续期');
  p=start();heat(p,6);p.markUntil=G.t+3;move(away);tick(.1);
  assert.equal(p.level,6);
  p=start();heat(p,5);regions.spot(p);
  const active=TideSewer.active;
  try{
    TideSewer.active=()=>true;
    tick(5);move(away);
  }finally{TideSewer.active=active;}
  tick(.1);
  assert.equal(p.level,1);
  p=start();regions.record(p,20000,null,false,'broken');
  regions.record(p,20000,null,false,'broken');
  assert.equal(p.region.heat,50000);
  const saved=[BAYRAIL.active,Tide.railState];
  try{
    let rail=null;
    BAYRAIL.active=()=>!!rail;Tide.railState=()=>rail;
    for(const exposed of [false,true]){
      p=start();heat(p,4);
      if(exposed)regions.spot(p);
      rail={mode:'platform',st:{id:'test'}};tick(.1);
      rail={mode:'train',train:{line:{id:'A'},phase:1,cars:[null,{position:away}]}};
      tick(.1);move(away);tick(8);
      assert.equal(p.travel,'train');
      rail={mode:'platform',st:{id:'test'}};tick(.1);
      rail=null;tick(.1);
      assert.equal(p.region.id,'downtown');
      assert.equal(p.level,exposed?2:1);
      assert.equal(!!p.response,exposed);
    }
  }finally{[BAYRAIL.active,Tide.railState]=saved;}
  p=start();assert.equal(p.peak,1);assert.deepEqual(regions.hotspots(p),[]);
})();
