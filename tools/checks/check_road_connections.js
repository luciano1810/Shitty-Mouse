// 实际道路铺装、挡墙和跳跃输入同时参与。单查地图字符无法发现车道穿过明挖槽。
(()=>{
  tideBoot();
  tideTick(1/60,JSON.stringify([['start','home']]));
  const {railCut:cut}=CITY3D;
  const net=LaneGraph.buildPolyNetwork(CITY3D);
  const line=CITY3D.stationIndex.lines.get(cut.lineId);
  const crossings=new Set();
  for(const e of net.edges){
    if(!e.pts.some(p=>p.x>cut.x0-12&&p.x<cut.x1+12&&p.z>cut.z0-12&&p.z<cut.z1+12))continue;
    for(const dir of [-1,1]){
      const lane=LaneGraph.laneOf(e,dir);
      for(let s=0;s<lane.total;s+=.15){
        const {x,z,dx,dz}=LaneGraph.lanePos(e,dir,s,{});
        if(x<cut.x0-8||x>cut.x1+3||z<cut.z0-6||z>cut.z1+3)continue;
        if(z>cut.z0&&z<cut.z1)crossings.add(dir);
        for(const w of [-.52,.52]){
          const u=x-dz*w,v=z+dx*w;
          const y=CR3.pavingYAt(u,v);
          assert.ok(y!=null&&y<.08&&!CITY3D.railBedAt(u,v),
            e.name+' 轮下缺路或压上路缘 '+u+','+v);
        }
      }
    }
  }
  assert.equal(crossings.size,2,'石梯街双向都要通行');
  function walk(key,frames,jump=false){
    if(key)PlayInput.key(key,true);
    if(jump){PlayInput.key('Space',true);PlayInput.key('Space',false);}
    let feet=playerGround()+rat.jumpY;
    for(let i=0;i<frames;i++){
      G.t+=1/60;moveRat(1/60);
      const next=playerGround()+rat.jumpY;
      assert.ok(Math.abs(next-feet)<.3,'街道和轨道交接时脚底高度跳变');
      feet=next;
    }
    if(key)PlayInput.key(key,false);
  }
  for(const fromNorth of [true,false]){
    PlayInput.clear();C3.yaw=0;
    Object.assign(rat,{x:(cut.x0+8)*TILE,y:(fromNorth?cut.z0-1:cut.z1+1)*TILE,vx:0,vy:0,stamina:100});
    const enter=fromNorth?'KeyS':'KeyW',leave=fromNorth?'KeyW':'KeyS';
    walk(enter,47);
    assert.ok(!BAYRAIL.active()&&(fromNorth?rat.y/TILE<cut.z0:rat.y/TILE>cut.z1),'步行不能穿过护栏');
    walk(enter,24,true);walk(null,80);
    const state=Tide.railState();
    assert.ok(BAYRAIL.onTrack()&&state.track===line&&rat.jumpY===0&&playerGround()<-2,'跳进明挖槽并落在轨道上');
    const rail=line.at(state.mileage,state.offset);
    assert.ok(Math.abs(rail.y+RailSection.footing(state.offset)-playerGround())<.001);
    walk('KeyD',86);walk(null,12);walk(leave,54);
    assert.ok(BAYRAIL.onTrack()&&playerGround()<cut.guard,'到坡口仍受栏杆阻挡');
    walk(leave,40,true);walk(null,45);
    assert.ok(!BAYRAIL.active()&&rat.jumpY===0&&(fromNorth?rat.y/TILE<cut.z0:rat.y/TILE>cut.z1),'越过低栏回到原侧街面');
  }
})();
