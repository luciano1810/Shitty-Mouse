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

  const market=CITY3D.stationIndex.levels.get('market'),green=CITY3D.stationIndex.lineOf(market);
  function startAt(p){
    BAYRAIL.reset();PlayInput.clear();C3.yaw=0;playerSupport();
    Object.assign(rat,{x:p.x*TILE,y:p.z*TILE,vx:0,vy:0,deck:null,stamina:100,
      jumpY:0,jumpVy:0,jumpBuf:0,glideT:0});
  }
  function landed(track){
    const s=Tide.railState();
    assert.ok(BAYRAIL.onTrack()&&s.track===track&&!rat.deck&&!rat.onCar,'落地后应由所在轨道接管');
    assert.equal(rat.jumpY,0);
    assert.equal(rat.jumpVy,0);
    const p=track.at(s.mileage,s.offset);
    assert.ok(Math.abs(playerGround()-p.y-RailSection.footing(s.offset))<.001,'脚底应落在轨枕或钢轨上');
    assert.ok(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<.001,'轨道里程和实际坐标一致');
    return s.mileage;
  }
  // 骑楼站南端，两侧正常起跳均不够越过高护墙，空中加速后可翻入。
  for(const side of [-1,1]){
    const outside=green.at(market.s+20,side*4.1),key=side<0?'KeyA':'KeyD';
    startAt(outside);
    walk(key,26,true);walk(null,30);
    assert.ok(!BAYRAIL.active()&&Math.abs(rat.x/TILE-market.x)>3,'低跳不能穿越地面站护墙');
    startAt(outside);
    walk(key,14,true);boostInAir(1);walk(key,12);
    assert.ok(BAYRAIL.onTrack()&&rat.jumpY>0&&rat.jumpVy>0,'翻入后保留上升速度');
    walk(null,80);
    const d=landed(green);
    walk('KeyS',22);
    assert.ok(landed(green)>d+2,'落地后可以沿坡道走出站场');
  }
  // 离开屋顶后的飞行使用独立的移动路径，落点在检修梯旁的站场占位格内。
  const start=green.at(market.s+17,-8.5);
  startAt(start);
  rat.deck={roof:{},air:true,x:start.x,z:start.z,y:0};
  rat.jumpY=5.6;
  walk('KeyA',48);walk(null,22);
  const d=landed(green);
  assert.ok(Math.abs(d-market.s-17)<.01,'落在骑楼站南侧检修梯旁');
  walk('KeyS',22);
  assert.ok(landed(green)>d+2,'落轨后可以离开站场占位格');

  startAt(green.at(market.s+17,-1.36));
  walk(null,1);
  landed(green);
  walk('KeyD',23);
  assert.equal(Tide.railState()?.mode,'platform','已经卡进道床也能从检修梯走回站台');
  startAt(green.at(market.s+30,0));
  walk(null,50,true);
  assert.ok(!BAYRAIL.active()&&rat.jumpY===0,'在引道梁下起跳不能吸到轨道上');
  startAt(line.at(cut.end+1,1.36));
  rat.jumpY=2;rat.jumpVy=-1;
  walk(null,60);
  landed(line);
})();
