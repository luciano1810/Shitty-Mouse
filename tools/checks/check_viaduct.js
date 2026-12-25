// node tools/checks/verify_wildlife.cjs tools/checks/check_viaduct.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  const scene=R3.scene;
  CITYDECK.build(CITY3D);
  const roadsGroup=CR3.build(scene,CITY3D);
  if(roadsGroup)scene.add(roadsGroup);
  const bayGroup=CBAY.build(scene,CITY3D);
  if(bayGroup)scene.add(bayGroup);
  const lifeGroup=CL3.build(scene,CITY3D);
  if(lifeGroup)scene.add(lifeGroup);
  WRECK3.build(scene);
  CITYBREACH.build(scene);
  CITYPARTS.commit();

  function cleanRun(){
    G3.started=true;G3.paused=false;
    G.running=true;G.over=false;G.floor=0;G.inBuilding=null;G.fall=null;
    rat.deck=null;rat.inv=99;
    PURSUIT.reset();
    Evidence.reset();
    CITYDAMAGE.reset();
    BAYRAIL.reset(true);
  }

  function assertBalanced(tag){
    const p=G.pursuit;
    const sum=Object.values(p.ledger).reduce((a,b)=>a+b.amount,0);
    assert.equal(p.loss,sum,'ledger sum mismatch: '+tag);
    assert.equal(p.loss,Evidence.report().accounted,'evidence accounted mismatch: '+tag);
  }

  // 1. 验证高架轨道结构件与高架桥墩均已完整纳入索引
  cleanRun();
  const interchange=CITY3D.stations.find(st=>st.id==='tide');
  const panel=interchange._parts.find(o=>o.type==='platformKiosk');
  const riderView={player:{x:interchange.x,z:interchange.z},paused:false};
  BAYRAIL.update(.1,riderView);
  CITYPARTS.remove(panel);
  const [down]=BAYTRACK.stats().outages;
  assert.ok(['red','green'].includes(down));
  assert.equal(BAYTRACK.stats().outages.length,1,'单个控制柜只影响对应线路');
  const route=CITY3D.railways.find(l=>l.id===down);
  const first=BAYTRACK.fault(route);
  const undoOther=BAYTRACK.stationFault(route,route.stations[0]);
  assert.equal(BAYTRACK.stats().faults,2);
  undoOther();
  CITYPARTS.reset();
  BAYRAIL.reset(false);
  for(let i=0;i<18;i++)BAYRAIL.update(.1,riderView);
  assert.equal(BAYTRACK.stats().faults,0,'原设备恢复后清除各自的来源');
  assert.equal(BAYTRACK.fault(route),first,'清理和退站不复运，也不重置制动时刻');
  const halted=BAYRAIL.trains().filter(tr=>tr.line===down);
  assert.ok(halted.length&&halted.every(tr=>tr.halted&&!tr.open&&!tr.speed),'停运列车制动且停止上客');
  BAYRAIL.collapseStation(interchange);
  assert.deepEqual(BAYTRACK.stats().outages.sort(),['green','red'],'共站坍塌只影响上层两条线');
  assert.ok(BAYRAIL.trains().some(tr=>tr.line==='blue'&&!tr.halted&&tr.speed>0),'下层蓝线照常发车');
  cleanRun();
  assert.equal(BAYTRACK.stats().outages.length,0);
  const initTrackStats=BAYTRACK.stats();
  assert.ok(initTrackStats.structures>1500,'elevated rail girders/parapets/masts indexed: '+initTrackStats.structures);
  const counts=CITYPARTS.counts();
  assert.ok((counts['bay/viaductPier']||0)>10,'elevated rail piers indexed in CITYPARTS');
  assert.ok((counts['road/viaductPier']||0)>20,'elevated highway piers indexed in CITYPARTS');

  // 2. 轨道高架桥墩炸毁 -> 整跨轨道箱梁坍塌 -> 桥板坠落砸出街面弹坑 -> 重开完整复原
  let targetRail=null,targetSupport=null,railPier=null;
  for(const l of CITY3D.railways){
    if(l.underground)continue;
    for(const sup of l.piers){
      if(sup.marine)continue;
      const onPlat=l.stations.some(st=>Math.abs(st.s-sup.s)<22);
      const pt=l.at(sup.s,sup.offset||0);
      if(onPlat||pt.y<3.8)continue;
      const found=CITYPARTS.query(pt.x,-.3,pt.z,2.2,2.6,'street').find(o=>o.type==='viaductPier'&&o.railLine===l.id&&Math.abs(o.railS-sup.s)<.5);
      if(found){targetRail=l;targetSupport=sup;railPier=found;break;}
    }
    if(railPier)break;
  }
  assert.ok(railPier,'found destructible land elevated rail viaduct pier');
  const pierPt=targetRail.at(targetSupport.s,targetSupport.offset||0);
  rat.x=(pierPt.x+6)*TILE;rat.y=(pierPt.z+6)*TILE;

  const cause1=Evidence.begin('kick','滚动油桶');
  Evidence.within(cause1,()=>{
    const broken=CITYDAMAGE.damage(railPier,8,false,true,{x:pierPt.x,y:.4,z:pierPt.z,base:0,scope:'street'});
    assert.ok(broken,'8 damage demolishes reinforced concrete viaduct pier');
  });
  assert.ok(railPier.broken,'rail pier marked broken');
  const gap=BAYTRACK.gapAt(targetRail,targetSupport.s);
  assert.ok(gap,'collapsing rail pier creates elevated viaduct span gap');
  assert.equal(BAYTRACK.stats().viaductSpans,1);
  assert.ok(BAYTRACK.stats().fallingSpans>=6,'falling concrete box-girder & steel beam chunks spawned');

  // 推进物理时间，验证坠落箱梁落地并在下方车道/地面产生冲击
  for(let i=0;i<95;i++){
    G.t+=1/60;
    BAYRAIL.update(1/60,{player:{x:pierPt.x+6,z:pierPt.z+6},paused:false});
    CITYDAMAGE.update(1/60);
  }
  assertBalanced('after rail pier demolition and girder collapse');
  assert.ok(G.pursuit.loss>=68000,'pier & span collapse recorded on insurance claim ledger');

  // 验证重开后高架桥墩、地面占格和箱梁完整复原
  cleanRun();
  assert.equal(railPier.broken,false,'rail pier restored after reset');
  assert.equal(BAYTRACK.gapAt(targetRail,targetSupport.s),null,'rail viaduct span restored after reset');
  assert.equal(BAYTRACK.stats().viaductGaps,0);

  // 3. 列车冲向刚被炸塌的轨道高架断口 -> 紧急制动火花 -> 俯冲坠入断口 -> 三维车厢残骸保留
  BAYRAIL.update(.1,{player:{x:pierPt.x,z:pierPt.z},paused:false});
  let doomedLine=null,plungeS=null;
  for(let step=0;step<900&&!doomedLine;step++){
    G.t+=.1;
    BAYRAIL.update(.1,{player:{x:pierPt.x,z:pierPt.z},paused:false});
    for(const tr of BAYRAIL.trains()){
      const l=CITY3D.railways.find(r=>r.id===tr.line);
      if(!l||l.underground||tr.stop||tr.speed<6)continue;
      const aheadS=tr.s+tr.dir*24;
      if(aheadS<(l.portal||0)+10||aheadS>l.drawEnd-10)continue;
      if(l.stations.some(st=>Math.abs(st.s-aheadS)<24))continue;
      if(l.at(aheadS).y>=3.8){
        doomedLine=l;plungeS=aheadS;
        const p=l.at(aheadS);
        rat.x=(p.x+8)*TILE;rat.y=(p.z+8)*TILE;
        break;
      }
    }
  }
  assert.ok(doomedLine,'found running elevated train approaching open viaduct span');
  const cause2=Evidence.begin('impact','炸断高架桥');
  const createdGap=Evidence.within(cause2,()=>BAYTRACK.collapseSpan(doomedLine,plungeS,6.8,{fromRat:true}));
  assert.ok(createdGap,'collapsed viaduct span ahead of oncoming train');

  let sawPlunge=false;
  for(let i=0;i<280;i++){
    G.t+=1/60;
    BAYRAIL.update(1/60,{player:{x:rat.x/TILE,z:rat.y/TILE},paused:false});
    CITYDAMAGE.update(1/60);
    if(BAYTRACK.stats().gapPlunges>0)sawPlunge=true;
  }
  assert.ok(sawPlunge,'oncoming train failed to stop in time and plunged off the severed viaduct');
  const plungeStats=CITYIMPACT.stats();
  assert.equal(plungeStats.derailed,3,'all 3 carriages plunged into the viaduct gap');
  assert.equal(plungeStats.overEdge,3,'all 3 carriages went over the broken viaduct edge');
  assert.ok(plungeStats.landings+plungeStats.splashes>=3,'all 3 carriages completed descent to street/sea');
  const crashedCars=[];
  scene.traverse(o=>{if(o.userData?.derailed)crashedCars.push(o);});
  assert.equal(crashedCars.length,3,'exact 3 runtime carriage THREE.Group instances retained');
  if(plungeStats.landings>0){
    assert.equal(plungeStats.restingTrains,plungeStats.landings,'3D carriage models remain visible on street after crash');
    for(const c of crashedCars){
      assert.equal(c.children.length,4,'full runtime carriage mesh (body + lights + sliding doors + glass panes) preserved intact');
      assert.equal(c.visible,true,'landed runtime carriage remains visible');
    }
    assert.ok(!BAYRAIL.passengers().some(p=>p.car&&p.visible&&crashedCars.some(c=>c.name===p.car)),
      'no upright passengers clipping through tilted derailed carriage roof');
  }
  assertBalanced('after oncoming train plunges off severed viaduct');

  // 只读现场真实顶点，独立核对接地、碰撞变换和卸载，不复用模拟层的支撑点。
  function trainContacts(){
    const out=[];
    CONTACT3.vehicles.collect(out,[],-1000,-1000,1500,1500,-100,100);
    return out.filter(b=>b.carRef?.train);
  }
  function lowestGap(group){
    group.updateMatrixWorld(true);
    const v=new THREE.Vector3(),matrix=new THREE.Matrix4();
    let gap=Infinity;
    for(const mesh of group.children){
      const pos=mesh.geometry.attributes.position;
      for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
        if(mesh.isInstancedMesh){
          mesh.getMatrixAt(j,matrix);
          matrix.premultiply(mesh.matrixWorld);
        }else matrix.copy(mesh.matrixWorld);
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
          gap=Math.min(gap,v.y-CITYGAME.groundYAt(v.x*TILE,v.z*TILE));
        }
      }
    }
    return gap;
  }
  let checkedRoad=0;
  // 4. 校验全部 4 种 (lane = ±1, dir = ±1) 组合下的高架侧向冲出护栏三维姿态符号、无反重力上跳、破胸墙与车钩拖拽
  for(const laneSign of [1,-1]){
    for(const dirSign of [1,-1]){
      cleanRun();
      const rail=targetRail;
      let testS=-1;
      for(let s=(rail.portal||0)+30;s<rail.drawEnd-30;s+=8){
        if(!rail.stations.some(st=>Math.abs(st.s-s)<28)&&rail.at(s).y>=4.2&&!CITY3D.isSea(rail.at(s).x,rail.at(s).z)){
          testS=s;break;
        }
      }
      assert.ok(testS>0,'elevated test mileage found');
      const p0=rail.at(testS,1.36*laneSign);
      rat.x=(p0.x+6)*TILE;rat.y=(p0.z+6)*TILE;
      assert.equal(trainContacts().length,0,'新局不遗留脱轨车体');
      const cars=crashedCars;
      cars.forEach((g,k)=>{
        const cs=testS+(1-k)*RailSection.profile.spacing;
        const cp=rail.at(cs,1.36*laneSign);
        g.position.set(cp.x,cp.y+RailSection.carriage.carOrigin,cp.z);
        g.rotation.set(0,-Math.atan2(cp.dz,cp.dx),0,'YXZ');
      });
      const carsInService=cars.map(g=>{
        const car=TrainModels.bind(g,g.name);
        Object.assign(car.position,{x:g.position.x,y:g.position.y,z:g.position.z});
        car.rotation.y=g.rotation.y;
        return car;
      });
      const mockTrain={line:rail,dir:dirSign,s:testS,speed:14.2,cars:carsInService};
      const faultInfo={line:rail,d:testS,lane:laneSign,p:{...p0,y:p0.y+.068},entrySpeed:14.2};
      const startY=cars[0].position.y;
      const c3=Evidence.begin('drop','轨道污迹');
      Evidence.within(c3,()=>CITYIMPACT.derail(mockTrain,faultInfo));

      let checkedMidAir=false,peakY=startY,maxYawDiff=0;
      for(let step=0;step<220;step++){
        G.t+=1/60;
        CITYIMPACT.update(1/60);
        RoadDamage.update(1/60);
        cars.forEach(c=>c.updateMatrixWorld(true));
        peakY=Math.max(peakY,cars[0].position.y);
        maxYawDiff=Math.max(maxYawDiff,Math.abs(cars[0].rotation.y-cars[1].rotation.y));
        const drop=startY-cars[0].position.y;
        if(!checkedMidAir&&drop>1.1&&drop<2.6){
          checkedMidAir=true;
          // (a) 车顶法向必须朝向高架外侧 laneSign * (-dz, dx)，绝不向桥内反向翻滚
          const up=new THREE.Vector3(0,1,0).applyQuaternion(cars[0].quaternion);
          const outDot=up.x*(-p0.dz*laneSign)+up.z*(p0.dx*laneSign);
          assert.ok(outDot>.12,`outward roll verified for lane=${laneSign}, dir=${dirSign} (dot=${outDot.toFixed(3)})`);
          // (b) 车头世界高度必须低于车尾世界高度（真实俯冲，绝不翘头）
          const nose=new THREE.Vector3(dirSign*3.4,0,0).applyMatrix4(cars[0].matrixWorld);
          const tail=new THREE.Vector3(-dirSign*3.4,0,0).applyMatrix4(cars[0].matrixWorld);
          assert.ok(nose.y<tail.y-.15,`nose-down pitch verified for lane=${laneSign}, dir=${dirSign} (nose=${nose.y.toFixed(2)}, tail=${tail.y.toFixed(2)})`);
        }
      }
      assert.ok(checkedMidAir,`mid-air pose sampled for lane=${laneSign}, dir=${dirSign}`);
      assert.ok(peakY<=startY+.45,`no anti-gravity upward jump (startY=${startY.toFixed(2)}, peakY=${peakY.toFixed(2)})`);
      assert.ok(CITYIMPACT.stats().parapets>0,'concrete viaduct parapet smashed on breakout');
      assert.ok(maxYawDiff>.04,'coupler constraint created articulated angle between carriages');
      assert.equal(CITYIMPACT.stats().restingTrains,3,'all 3 derailed carriages stay visible as 3D wrecks');
      assert.ok(cars[0].visible,'lead 3D carriage remains visible at rest');
      assertBalanced(`lateral derail lane=${laneSign} dir=${dirSign}`);
      const contacts=trainContacts();
      assert.equal(contacts.length,3,'三节真实车厢各保留一个车身碰撞体');
      for(const g of cars){
        const center=new THREE.Vector3(0,(RailSection.carriage.belly+RailSection.carriage.roof)*.5,0)
          .applyMatrix4(g.matrixWorld);
        const b=contacts.find(b=>Math.hypot(b.x-center.x,b.z-center.z)<.001);
        assert.ok(b&&Math.abs((b.low+b.high)*.5-center.y)<.001,'车体碰撞与倾覆后的模型中心一致');
        if(b.low<1&&b.low>-.95){
          const gap=lowestGap(g);
          assert.ok(Math.abs(gap)<.008,'车门、轮轴、车身贴合破损路面，偏差 '+gap);
          checkedRoad++;
        }
      }
      BAYRAIL.reset(false);
      assert.equal(trainContacts().length,3,'离站不会移除倾覆车体的碰撞');
    }
  }

  assert.ok(checkedRoad>0,'至少核对一节落在街面上的完整车厢');
  // 5. 城市公路高架桥面直接炸穿 + 公路高架桥墩炸毁坍塌 + 桥面主角重力坠落
  cleanRun();
  let hwSample=null,hwDeck=null;
  for(const h of CITY3D.highways){
    if(h.id==='fy-dep'||h.oneWay)continue;
    for(const pt of h.points){
      if(pt.y>=5.2&&!CITY3D.bridgeAt(pt.x,pt.z)&&!CITY3D.isSea(pt.x,pt.z)){
        const d=CITYDECK.below(pt.x,pt.z,pt.y+1.2);
        if(d&&d.y>=5.0){hwSample=pt;hwDeck=d;break;}
      }
    }
    if(hwDeck)break;
  }
  assert.ok(hwDeck,'found inland elevated highway viaduct deck');
  rat.x=(hwSample.x+8)*TILE;rat.y=(hwSample.z+8)*TILE;
  const c4=Evidence.begin('impact','高架连环车祸');
  Evidence.within(c4,()=>{
    RoadDamage.blast({x:hwSample.x,y:hwDeck.y+.4,z:hwSample.z,base:hwDeck.y,scope:'street',fromRat:true},4.2,1.65);
  });
  const hwGap=RoadDamage.gap(hwSample.x,hwSample.z,hwDeck.y);
  assert.ok(hwGap,'elevated highway viaduct deck severed by explosion');
  assert.equal(RoadDamage.stats().elevatedGaps,1);
  assert.equal(CITYDECK.below(hwSample.x,hwSample.z,hwDeck.y+1)?.h,undefined,'CITYDECK removes support inside highway breach');

  rat.x=hwSample.x*TILE;rat.y=hwSample.z*TILE;
  rat.deck={x:hwSample.x,z:hwSample.z,y:hwDeck.y,h:hwDeck.h,s:0,tx:hwDeck.tx,tz:hwDeck.tz,lateral:0};
  CITYDECK.move(rat,1/60);
  assert.equal(rat.deck,null,'hero leaves severed deck');
  assert.ok(G.fall&&Math.abs(G.fall.height-hwDeck.y)<.01,'hero enters physical freefall G.fall from elevated viaduct height');
  G.fall=null;

  cleanRun();
  let hwPier=null,hwPierPos=null;
  for(const h of CITY3D.highways){
    if(h.id==='fy-dep'||!h.piers?.length)continue;
    for(const p of h.piers){
      if(p.y<4.8||CITY3D.isSea(p.x,p.z))continue;
      const found=CITYPARTS.query(p.x,-.1,p.z,3.2,2.5,'street').find(o=>o.type==='viaductPier'&&o.highwayId===h.id);
      if(found){hwPier=found;hwPierPos=p;break;}
    }
    if(hwPier)break;
  }
  assert.ok(hwPier,'found destructible elevated highway pier at street level');
  rat.x=(hwPierPos.x+7)*TILE;rat.y=(hwPierPos.z+7)*TILE;
  const c5=Evidence.begin('kick','引爆油桶');
  Evidence.within(c5,()=>{
    assert.ok(CITYDAMAGE.damage(hwPier,8,false,true,{x:hwPierPos.x,y:.4,z:hwPierPos.z,base:0,scope:'street'}));
  });
  assert.ok(hwPier.broken,'highway pier destroyed');
  assert.ok(RoadDamage.gap(hwPierPos.x,hwPierPos.z,hwPierPos.y),'destroying highway pier collapses the elevated highway deck above');
  assertBalanced('after highway pier demolition');

  // 6. 高架地铁车头第三人称观赏视角交互验证
  cleanRun();
  const elevHub=CITY3D.stations.find(st=>!st.underground&&st.id==='banyan')||CITY3D.stations.find(st=>!st.underground&&st.y>2);
  assert.ok(elevHub,'found elevated metro station');
  const ep=CITY3D.entryPoint(elevHub,2,0);
  rat.x=ep.x*TILE;rat.y=ep.z*TILE;
  assert.ok(BAYRAIL.enter(elevHub),'entered elevated metro station');
  const rs=Tide.railState();
  // 两侧站台及共站反向里程。跨边前后保持同一脚底高度，平走和低跳仍被挡住。
  const savedRail={...rs};
  const {trackEdge,platformEdge}=RailSection.profile;
  for(const track of CITY3D.railways)for(const stop of track.stations)for(const side of [-1,1]){
    const mileage=stop.s-4,p=track.at(mileage);
    // Side platforms face out. At Central, the two tracks flare around an island.
    const island=stop.island,edge=island?3.79:trackEdge,direction=island?-side:side;
    Object.assign(rs,{mode:'track',track,mileage,offset:side*edge});
    rat.vx=-p.dz*direction*40;rat.vy=p.dx*direction*40;
    for(const h of [0,.3,.8]){
      rat.jumpY=h;
      BAYRAIL.move(rat,.016);
      assert.equal(rs.mode,h===.8?'platform':'track',stop.id+' side '+side+' jump '+h);
    }
    const feet=p.y+RailSection.footing(edge,RailSection.spread(track,mileage))+.8;
    assert.ok(Math.abs(rs.y+rat.jumpY-feet)<.001,stop.id+' jump height');
    assert.equal(rs.v,side*stop.orient*(island?3.34:platformEdge));
    rat.vx*=-1;rat.vy*=-1;
    BAYRAIL.move(rat,island?.04:.016);
    assert.equal(rs.mode,'track');
    assert.ok(Math.abs(rs.y+rat.jumpY-feet)<.001,stop.id+' return height');
  }
  const track=CITY3D.railways.find(l=>l.id===elevHub.lineId);
  for(const [u,mode] of [[-19.5,'track'],[-12,'trackSteps']]){
    const mileage=elevHub.s+u,p=track.at(mileage);
    Object.assign(rs,{mode:'track',track,mileage,offset:trackEdge});
    rat.vx=-p.dz*40;rat.vy=p.dx*40;rat.jumpY=.8;
    BAYRAIL.move(rat,.016);
    assert.equal(rs.mode,mode);
    if(mode==='trackSteps'){
      const feet=rs.y+rat.jumpY;
      BAYRAIL.move(rat,.4);
      assert.ok(Math.abs(rs.y+rat.jumpY-feet)<.005,'stairs preserve jump height');
    }
  }
  rat.jumpY=rat.vx=rat.vy=0;
  Object.assign(rs,savedRail);
  rat.x=ep.x*TILE;rat.y=ep.z*TILE;
  // 等一班高架列车进站并定位至车厢内
  let elevTrain=null;
  for(let i=0;i<600&&!elevTrain;i++){
    G.t+=.1;
    BAYRAIL.update(.1,{player:{x:elevHub.x,z:elevHub.z},paused:false});
    const ts=BAYRAIL.trains();
    const hit=ts.find(t=>t.line===elevHub.lineId&&t.stop===elevHub.id&&t.open);
    if(hit){
      rs.mode='platform';rs.u=0;rs.v=hit.side*2.72;rs.dir=hit.side;rs.grace=0;
      const l=CITY3D.railways.find(r=>r.id===elevHub.lineId);
      const p=l.at(elevHub.s,0);
      // 朝轨道内侧（v 朝 0 的方向）走一步直接踏进车门
      rat.vx=p.dz*hit.side*60;rat.vy=-p.dx*hit.side*60;
      BAYRAIL.move(rat,.2);
      if(rs.mode==='train')elevTrain=rs.train;
    }
  }
  assert.ok(elevTrain&&rs.mode==='train','boarded elevated metro train');
  rs.entering=false;
  // 站在车厢中部时不应触发车头观赏
  rs.along=0;rs.cross=0;
  BAYRAIL.update(1/60,{player:{x:rat.x/TILE,z:rat.y/TILE},paused:false});
  assert.notEqual(BAYRAIL.target()?.label,'看看风景','mid-train does not trigger scenic front view');
  // 走到列车最前方
  rs.along=(elevTrain.dir||1)*9.6;rs.cross=0;
  BAYRAIL.update(1/60,{player:{x:rat.x/TILE,z:rat.y/TILE},paused:false});
  assert.equal(BAYRAIL.target()?.label,'看看风景','front of elevated train offers scenic viewing interaction');
  // 触发观赏交互，验证第三人称镜头顺利拉至车外并看向高架列车
  assert.ok(BAYRAIL.interact(),'interact enters scenic third-person view');
  assert.equal(BAYRAIL.state().scenic,true,'rail state reports scenic active');
  assert.equal(BAYRAIL.target()?.label,'退出看风景','scenic active shows exit prompt');
  const cam=new THREE.PerspectiveCamera(60,16/9,.1,600);
  cam.position.set(rat.x/TILE,rs.y+1,rat.y/TILE);
  for(let i=0;i<30;i++){
    G.t+=1/60;
    BAYRAIL.update(1/60,{player:{x:rat.x/TILE,z:rat.y/TILE},paused:false});
    BAYRAIL.camera(cam,1/60);
  }
  const midCar=elevTrain.cars[1];
  const camDist=cam.position.distanceTo(midCar.position);
  assert.ok(Number.isFinite(camDist)&&camDist>10&&camDist<32,'third-person scenic camera pulls smoothly outside train: '+camDist.toFixed(2));
  // 按 Esc 退出观赏视角
  assert.ok(BAYRAIL.keydown('Escape'),'Escape exits scenic view');
  assert.equal(BAYRAIL.state().scenic,false,'scenic cleared after Escape');
  // 再次进入后按移动退出
  assert.ok(BAYRAIL.interact(),'re-enter scenic view');
  assert.equal(BAYRAIL.state().scenic,true);
  rat.vx=120;rat.vy=0;
  BAYRAIL.move(rat,.1);
  assert.equal(BAYRAIL.state().scenic,false,'moving exits scenic view');
  rat.vx=0;rat.vy=0;

  cleanRun();
})();
