// 从实际地图的两个街口步行到同一站厅，再乘各自的轿厢返回。仅在起点使用 goto。
(()=>{
  'use strict';
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  const city=CITY3D,rail=BAYRAIL,dt=.12;
  const hub=city.stationIndex.hubs.get('mirror'),line=city.stationIndex.lineOf(hub);
  const {venue}=StationEntry.jinghu,atlas=JSON.parse(tideMap());
  const state=()=>Tide.railState();
  const update=()=>rail.update(dt,{paused:false,player:{x:rat.x/TILE,z:rat.y/TILE}});
  assert.equal(atlas.stations.filter(s=>s[2]===hub.name).length,1);
  assert.equal(atlas.stationExits.length,2);
  assert.equal(hub.gates.length,2);
  assert.equal(hub.hallLeft,StationEntry.jinghu.stadium.at);
  const entrance=(h,x,z)=>{
    CITYGAME.goto(x-.5,z-.5);
    update();
    const t=CITYGAME.interactables().find(p=>p.kind==='station'&&p.ref===h);
    assert.ok(t&&Interactions.reachable(t)&&CITYGAME.useTarget(t),'地面入口不可达 '+h.name);
    assert.ok(state().st===hub&&state().mode==='lobby');
  };
  entrance(hub,hub.entrance.x+.5,hub.entrance.y+.5);
  assert.ok(!state().entry,'镜湖站南口应沿用原站房');
  for(const entry of Object.values(hub.branches)){
    const {name,route,face,accessLevels,space}=entry;
    const gate=atlas.stationExits.find(p=>p.name===name);
    const ground=accessLevels.findIndex(p=>p.id==='street'),top=accessLevels.length-1;
    const stadium=entry.branch==='stadium';
    assert.ok(gate&&gate.x===entry.entrance.x+.5&&gate.z===entry.entrance.y+.5);
    assert.equal(city.stationCuts.filter(r=>r.hub===entry.id&&r.island>=0).length,2);
    assert.ok(route.length>=4&&entry.distance>75&&ground>1);
    // 在最长一段的中点量实体侧墙，斜向摄影机和行人均不能穿越。
    const legs=route.slice(1).map(([x,z],i)=>{
      const [a,b]=route[i],d=Math.hypot(x-a,z-b);
      return {d,x:(a+x)/2,z:(b+z)/2,nx:(b-z)/d,nz:(x-a)/d};
    });
    const {x,z,nx,nz}=legs.sort((a,b)=>b.d-a.d)[0];
    assert.ok(space.fits(x,z,0));
    for(const side of [-1,1]){
      const hit=space.limit(x,z,side*nx*5,side*nz*5,1);
      assert.ok(hit>.18&&hit<.5,name+' 相机射线未触及通道墙 '+hit);
      assert.ok(space.blocked(x+side*nx*(5*hit+.10),z+side*nz*(5*hit+.10),.09,.48));
    }
    const move=(x,z,leave=false)=>{
      for(let i=0;i<360;i++){
        if(!state()&&leave)return;
        const dx=x-rat.x/TILE,dz=z-rat.y/TILE,d=Math.hypot(dx,dz);
        if(d<.018&&!leave)return;
        if(!state()||d<.001)break;
        const v=Math.min(2.9,d/dt)*TILE/d;
        rat.vx=dx*v;rat.vy=dz*v;rat.ang=Math.atan2(dz,dx);
        rail.move(rat,dt);
        rat.vx=rat.vy=0;
      }
      assert.fail(name+' 步行阻塞 '+JSON.stringify([x,z,rat.x/TILE,rat.y/TILE,rail.state()]));
    };
    const local=(a,b,out)=>{
      const p=city.entryPoint(entry,a,b);
      move(p.x,p.z,out);
    };
    const stairs=goal=>{
      while(state().level!==goal){
        const level=state().level,d=Math.sign(goal-level),a=d*.77;
        local(a,2.23);local(a,7.31);
        assert.equal(state().mode,'flight');
        local(-a,7.31);local(-a,2.23);
        assert.equal(state().mode,'lobby');
        assert.equal(state().level,level+d);
        assert.ok(Math.abs(state().y-accessLevels[level+d].y)<.015);
      }
    };
    entrance(entry,gate.x,gate.z);
    assert.ok(state().entry===entry&&state().level===ground);
    local(2.32,2.23);
    stairs(0);
    local(face*2.8,2.23);
    for(const [x,z] of [...route].reverse())move(x,z);
    const hall=line.at(hub.s-.6,-5);
    move(hall.x,hall.z);
    assert.ok(!state().entry&&state().mode==='hall'&&state().st===hub);
    assert.ok(Math.abs(rail.height()-hub.hallHeight)<.01);
    for(const [x,z] of route)move(x,z);
    assert.ok(state().entry===entry&&state().mode==='lobby');
    local(face*2.8,0);local(face*1.97,0);
    for(let i=0;i<70&&rail.state().lift.phase!=='open';i++)update();
    assert.equal(rail.state().lift.level,0);
    local(0,0);
    assert.equal(rail.target()?.label,'电梯选层');
    assert.ok(rail.interact());
    if(stadium){
      assert.ok(CITYUI.floorPicker()?.rail&&state().options.some(o=>o.key===5));
      Tide.selectRail(5);
    }
    assert.equal(state().mode,'lift');
    for(let i=0;i<80&&state().mode==='lift';i++)update();
    assert.ok(state().mode==='lobby'&&state().level===top);
    assert.ok(Math.abs(rail.height()-accessLevels[top].y)<.01);
    if(stadium){
      local(2.06,0,true);
      assert.ok(!state()&&G.inBuilding?.id===venue.id&&G.inBuilding.level===venue.level);
      assert.ok(Math.abs(CITYGAME.floorBaseY()-6.40)<.02&&rat.x/TILE<venue.x);
      assert.ok(!rail.jinghuBridge(venue.x,venue.z0-1));
      for(const dir of [-1,1]){
        rat.ang=dir>0?0:Math.PI;
        rat.vx=dir*2.4*TILE;rat.vy=0;
        for(let i=0;i<(dir<0?32:45)&&G.inBuilding;i++){
          CONTACT3.move(rat,rat.vx/60,0,11);
          JINGHU.step();
        }
        if(dir<0)assert.ok(rat.x/TILE<venue.x-1,'东厅到站门外须有足够的步行空间');
      }
      rat.vx=0;
      assert.ok(!G.inBuilding&&state()?.entry===entry&&state().level===top,'从东厅返回共享梯厅');
      local(1.62,2.23);
      stairs(ground);
      local(3.5,2.23,true);
    }else local(3.5,0,true);
    assert.ok(!rail.active()&&!G.inBuilding&&G.floor===0);
  }
})();
