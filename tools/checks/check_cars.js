// node tools/checks/verify_wildlife.cjs tools/checks/check_cars.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  WRECK3.build(R3.scene);
  if(!CONTACT3.ready && typeof W3!=='undefined' && W3.build)W3.build(R3.scene);

  Object.assign(G3,{started:true,paused:false});
  // 找一个真实路面格，确保 onRoad / isRoadPoint 全部命中真实道路。
  let baseX=46,baseZ=47;
  outer: for(let j=4;j<MAP[0].grid.length-4;j++){
    for(let i=4;i<MAP[0].grid[j].length-4;i++){
      if(MAP[0].grid[j][i]==='=' && MAP[0].grid[j][i+1]==='=' && MAP[0].grid[j+1][i]==='='){
        baseX=i+0.5; baseZ=j+0.5; break outer;
      }
    }
  }
  function resetState(hero='rat'){
    Object.assign(G,{running:true,over:false,deathBy:null,t:20,livedTime:20,floor:0,
      inBuilding:null,inHole:false,fall:null,hitStop:0,shake:0,shakeT:0,
      cars:[],poops:[],npcs:[],cats:[],owners:[],items:[],foods:[],fires:[],
      weather:{rain:0,type:'clear',grip:1,wetness:0,snow:0}});
    PURSUIT.reset();Casebook.reset();Evidence.reset();CITYDAMAGE.reset();
    Object.assign(rat,{
      hero,x:baseX*TILE,y:baseZ*TILE,vx:0,vy:0,ang:0,cd:0,inv:0,hidden:0,
      stamina:CFG.staminaMax,gut:CFG.gutStart,gutTypes:['cheese'],
      dashT:0,dashCd:0,sprinting:false,charging:false,charge:0,spray:null,
      slipT:0,dazed:0,smashCool:0,deck:null,stairway:null,pushed:null,siteY:null,
      jumpY:0,jumpVy:0,jumpBuf:0,coyoteT:0,glideT:0,landSquash:0,airPoops:0,
      onCar:false,ride:null,carTopY:0,underCar:null,
      carFling:null,carBatteredUntil:0,carHitGraceUntil:0,carHitSameFrameUntil:0,carHitBy:null
    });
    CONTACT3.vehicles.beginCars();
  }

  const sedanMesh={
    len:RoadFleet.fleet.sedan.len,
    wid:RoadFleet.fleet.sedan.wid,
    roof:RoadFleet.carHeight('sedan',RoadFleet.fleet.sedan.wid),
    wheel:{axles:[-RoadFleet.fleet.sedan.len*.307,RoadFleet.fleet.sedan.len*.309],
      R:RoadFleet.fleet.sedan.wid*.171,tire:RoadFleet.fleet.sedan.wid*.119,
      track:RoadFleet.fleet.sedan.wid*.5-RoadFleet.fleet.sedan.wid*.119*.552}
  };
  function makeTrafficCar(x,z,speed,yaw=0,type='sedan'){
    return {active:true,type,x,y:0,z,yaw,speed,cruise:Math.max(speed,7),scale:1,grace:0,highway:false,effect:null,color:new THREE.Color(0x888888)};
  }
  // Inject a mock CL3.nearCars backed by an array for deterministic unit simulation
  let activeTraffic=[];
  const origNearCars=CL3.nearCars;
  CL3.nearCars=function(x,z,r,fn){
    const r2=r*r;
    for(const item of activeTraffic){
      const c=item.car;
      if(!c.active)continue;
      const dx=c.x-x,dz=c.z-z;
      if(dx*dx+dz*dz<=r2)fn(c,item.mesh);
    }
  };

  try {
    // ---------------------------------------------------------
    // 同时转弯、爬坡和侧倾。独立使用模型矩阵计算车底、车顶和站立点。
    {
      resetState('rat');
      const c=Object.assign(makeTrafficCar(baseX,baseZ,0,.81),{y:.36,slope:.17,roll:-.094});
      activeTraffic=[{car:c,mesh:sedanMesh}];
      const model=(x,y,z)=>new THREE.Vector3(x,y,z).applyEuler(new THREE.Euler(-c.slope,c.yaw,c.roll,'YXZ'))
        .add(new THREE.Vector3(c.x,c.y,c.z));
      CONTACT3.vehicles.car(c,sedanMesh,c.yaw);
      const boxes=[];
      CONTACT3.vehicles.collect(boxes,[],baseX-3,baseZ-3,baseX+3,baseZ+3,-1,4);
      const chassis=boxes[0],bottom=CONTACT3.carUnderClearance(sedanMesh.wid);
      for(const end of [-1,1]){
        const p=model(.29*end,bottom,1.17*end);
        assert.ok(Math.abs(ContactMath.underside(chassis,p.x,p.z)-p.y)<1e-6,'斜坡两端的车底净空');
        const t=ContactMath.ray(chassis,p.x,-1,p.z,0,3,0,0);
        assert.ok(Math.abs(t*3-1-p.y)<1e-6,'自下向上的射线与底盘相交');
      }
      const roof=()=>model(.29,sedanMesh.roof,-.37);
      let q=roof();
      const sup=TrafficContact.carSupportAt(q.x,q.z,0,q.y,0);
      assert.ok(sup?.car===c&&Math.abs(sup.absTop-q.y)<1e-5,'倾斜车顶实际落脚点');
      rat.x=q.x*TILE;rat.y=q.z*TILE;rat.jumpY=q.y-playerGround();
      playerSupport(sup);
      c.yaw+=.16;c.z+=.4;c.slope=-.11;c.roll=.073;
      TrafficContact.carryRider('traffic');
      q=roof();
      assert.ok(Math.hypot(rat.x/TILE-q.x,rat.y/TILE-q.z,rat.jumpY+playerGround()-q.y)<1e-5,
        '乘客与车身同帧转弯并跨过坡顶');
    }
    // 出租车直接在路网控制下打滑，检查全程净空与停车后的二次碰撞。
    {
      resetState();
      const mesh=RoadFleet.fleet.taxi;
      const car=makeTrafficCar(0,0,4.5,Math.PI/2,'taxi');
      car.mode='drive';
      activeTraffic=[{car,mesh}];
      const body={speed:car.speed*TILE*1.15,w:mesh.len*TILE,h:mesh.wid*TILE};
      outer:for(const [first] of CITY.roadsY){
        body.y=laneY(first,1);
        for(let i=7;i<91;i++){
          body.x=i*TILE;
          if(isRoadPoint(body.x,body.y)&&TaxiParking.enter(car,body))break outer;
        }
      }
      const q=body.park;
      assert.ok(q,'有足够净空的真实街道');
      car.x=q.x/TILE;car.z=q.y/TILE;
      body.park=null;
      rat.x=q.x+q.dx;rat.y=q.y+q.dy;
      assert.ok(!TaxiParking.enter(car,body),'玩家所在的车位不可用');
      rat.x=q.x-6*TILE;rat.y=q.y;
      const obstruction=makeTrafficCar((q.x+q.dx*.75)/TILE,(q.y+q.dy*.75)/TILE,0);
      activeTraffic.push({car:obstruction,mesh:sedanMesh});
      assert.ok(!TaxiParking.enter(car,body),'不穿过邻车入库');
      activeTraffic.pop();
      const p={x:q.x,y:q.y,floor:0,type:'cheese',r:15,grip:1,slipChance:1,fromRat:true};
      G.poops=[p];
      for(let i=0;i<60;i++){
        G.t+=1/60;
        CONTACT3.vehicles.beginCars();CONTACT3.vehicles.car(car,mesh,car.yaw);
        assert.ok(TrafficContact.traffic(car,mesh,1/60),'入库时车道驾驶不能接管位置');
      }
      assert.ok(car.effect.park.arrived&&car.speed===0&&p.flat&&!SpawnSites.road(car.x,car.z));
      assert.ok(Math.hypot(car.x*TILE-q.x-q.dx,car.z*TILE-q.y-q.dy)<.001);
      TrafficContact.crashTraffic(car,mesh,true);
      assert.ok(car.effect.crashed&&!car.effect.park,'停车后仍能在原位撞毁');
    }

    // 1. 静止/低速车绝不碾死任何主角
    // ---------------------------------------------------------
    for(const hero of ['rat','hamster','capybara']){
      resetState(hero);
      const car=makeTrafficCar(baseX,baseZ,1.8,0);
      activeTraffic=[{car,mesh:sedanMesh}];
      // 放在车轮正中，低速不应碾死
      rat.x=(baseX+sedanMesh.wheel.track)*TILE;
      rat.y=(baseZ+sedanMesh.wheel.axles[1])*TILE;
      TrafficContact.traffic(car,sedanMesh,1/60);
      assert.equal(G.over,false,hero+' should survive low-speed car');
      assert.equal(G.deathBy,null,hero+' should not have deathBy on low-speed car');
    }

    // ---------------------------------------------------------
    // 2. 花枝鼠与金丝熊：可钻到车下、只有高速轮子会碾死
    // ---------------------------------------------------------
    for(const hero of ['rat','hamster']){
      resetState(hero);
      const car=makeTrafficCar(baseX,baseZ,0,0);
      activeTraffic=[{car,mesh:sedanMesh}];
      CONTACT3.vehicles.beginCars();
      CONTACT3.vehicles.car(car,sedanMesh,0);
      // 从车底两轴正中穿过：CONTACT3.resolve 不应把花枝鼠/金丝熊推出车底
      const startX=baseX*TILE,startY=(baseZ-0.1)*TILE;
      rat.x=baseX*TILE; rat.y=(baseZ+0.1)*TILE;
      CONTACT3.resolve(rat,11,startX,startY);
      assert.ok(Math.hypot(rat.x-baseX*TILE,rat.y-(baseZ+0.1)*TILE)<4,
        hero+' should crawl freely under stopped car chassis');
      // 车底净空应能正确识别车底高度（<0.4m），压低镜头且不顶穿车底
      if(CONTACT3.ready){
        const clr=CONTACT3.clearance(baseX,baseZ);
        assert.ok(clr>=0.26 && clr<=0.36, hero+' under-car clearance should be ~0.28-0.34, got '+clr);
      }

      // 高速行驶车辆从头顶轴间正中开过：不碰轮子 -> 存活！
      const fastCar=makeTrafficCar(baseX,baseZ,8.5,0);
      activeTraffic=[{car:fastCar,mesh:sedanMesh}];
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0;
      TrafficContact.traffic(fastCar,sedanMesh,1/60);
      assert.equal(G.over,false,hero+' centered between wheels should survive fast car');

      // 移到高速车辆前轮轨迹正中 -> 被轮子碾死！
      rat.x=(baseX+sedanMesh.wheel.track)*TILE;
      rat.y=(baseZ+sedanMesh.wheel.axles[1])*TILE;
      TrafficContact.traffic(fastCar,sedanMesh,1/60);
      assert.equal(G.deathBy,'car',hero+' under fast moving wheel should be crushed');
    }

    // ---------------------------------------------------------
    // 3. 花枝鼠与金丝熊：车底搞破坏（交通车断刹车失控 -> 二次咬破油箱起火；停放车破坏）
    // ---------------------------------------------------------
    {
      resetState('rat');
      const car=makeTrafficCar(baseX,baseZ,0,0);
      activeTraffic=[{car,mesh:sedanMesh}];
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      const offer1=TrafficContact.underCarOffer();
      assert.ok(offer1 && offer1.kind==='carSabotage' && offer1.label.includes('刹车'),
        'rat under stopped traffic car should get brake-cut offer');
      assert.equal(TrafficContact.sabotageUnderCar(offer1.ref),true,'1st under-car sabotage succeeds');
      assert.ok(car.effect && car.effect.brakeCut && !car.effect.brakeFailed && !(car.effect.slipT>0),
        'cutting brake line on stopped car arms brakeCut without immediately skidding');
      // 车辆仍静止或低速蠕行时不应凭空冲出或打滑
      for(let i=0;i<45;i++){
        G.t+=1/60;
        TrafficContact.traffic(car,sedanMesh,1/60);
      }
      assert.equal(car.speed,0,'stopped car with cut brake line stays stopped until it starts driving');
      assert.ok(!car.effect.brakeFailed && !(car.effect.slipT>0),
        'stopped car with cut brake line does not skid before accelerating');
      car.speed=1.8;
      TrafficContact.traffic(car,sedanMesh,1/60);
      assert.ok(!car.effect.brakeFailed && !(car.effect.slipT>0),
        'slow creeping car (<3.2 m/s) with cut brake line does not skid yet');
      // 等车真正跑起来（加速到 >= 3.2 m/s）后，立刻刹车失灵打滑失控！
      car.speed=4.2;
      TrafficContact.traffic(car,sedanMesh,1/60);
      assert.ok(car.effect.brakeFailed && car.effect.slipT>0,
        'once car with cut brake line gets moving, it immediately loses brakes and skids');
      // 正在跑的车被咬断刹车线则当场打滑
      const movingCutCar=makeTrafficCar(baseX,baseZ,5.5,0);
      activeTraffic=[{car:movingCutCar,mesh:sedanMesh}];
      assert.equal(TrafficContact.sabotageUnderCar(),true,'cutting brake line on already-moving car succeeds');
      assert.ok(movingCutCar.effect.brakeFailed && movingCutCar.effect.slipT>0,
        'already-moving car skids immediately when brake line is cut');
      activeTraffic=[{car,mesh:sedanMesh}];
      // 二次破坏 -> 咬破油箱漏油（不直接自燃），拉辣椒屎后才引燃
      G.t+=0.6;
      car.speed=0;
      assert.equal(TrafficContact.sabotageUnderCar(),true,'2nd under-car sabotage punctures fuel tank');
      assert.equal(car.effect.fuelLeaking,true,'2nd sabotage marks traffic car fuelLeaking');
      assert.equal(car.effect.burning||0,0,'2nd sabotage does not auto-ignite car without fire/chili poop');

      // 车底冲刺撞击 (CONTACT3.smash) 也应触发车底破坏
      resetState('hamster');
      const dashCar=makeTrafficCar(baseX,baseZ,0,0);
      activeTraffic=[{car:dashCar,mesh:sedanMesh}];
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.dashT=0.2;
      CONTACT3.smash();
      assert.ok(dashCar.effect && dashCar.effect.sabotageCount===1,
        'hamster dashing under car triggers under-car sabotage via CONTACT3.smash');

      // 停放车辆 (_carPose) 车底破坏
      resetState('hamster');
      activeTraffic=[];
      const parkedObj={kind:'parkedcar',x:baseX-2,y:baseZ-1,w:4,h:2,solid:false,breakable:true,hp:9,maxHp:9,broken:false,
        _carPose:{x:baseX,y:0,z:baseZ,yaw:0,wid:1.3,len:3.1,kind:'sedan'}};
      MAP[0].objs.push(parkedObj);
      try {
        rat.x=baseX*TILE; rat.y=baseZ*TILE;
        const pOffer=TrafficContact.underCarOffer();
        assert.ok(pOffer && pOffer.kind==='carSabotage','hamster under parked car gets sabotage offer');
        assert.equal(TrafficContact.sabotageUnderCar(pOffer.ref),true,'1st parked-car sabotage succeeds');
        assert.equal(parkedObj._sabotageCount,1,'parked car 1st sabotage cuts wiring');
        assert.equal(parkedObj.broken,false,'1st sabotage does not blow up parked car');
        G.t+=0.6;
        assert.equal(TrafficContact.sabotageUnderCar(),true,'2nd parked-car sabotage punctures fuel tank');
        assert.equal(parkedObj._fuelPunctured,true,'2nd sabotage punctures parked car fuel tank');
        assert.equal(parkedObj.broken,false,'puncturing parked car tank does not auto-explode without chili poop/fire');
      } finally {
        const ix=MAP[0].objs.indexOf(parkedObj);
        if(ix>=0)MAP[0].objs.splice(ix,1);
      }
    }

    // ---------------------------------------------------------
    // 4. 主动跳到车上：不会判碾死，真正落到引擎盖/车顶，并随车移动 + 可再起跳
    // ---------------------------------------------------------
    for(const hero of ['rat','hamster','capybara']){
      resetState(hero);
      const car=makeTrafficCar(baseX,baseZ,7.5,0);
      activeTraffic=[{car,mesh:sedanMesh}];
      // 跳到行驶中的引擎盖上方并下落
      const hoodZ=baseZ+sedanMesh.len*0.36;
      const hoodH=CONTACT3.carSurfaceHeight('sedan',sedanMesh.len,sedanMesh.wid,sedanMesh.roof,1,0,sedanMesh.len*0.36,false);
      rat.x=baseX*TILE; rat.y=hoodZ*TILE;
      rat.jumpY=hoodH+0.18; rat.jumpVy=-1.2;
      for(let i=0;i<20;i++){
        G.t+=1/60;
        updateJump(1/60);
        TrafficContact.traffic(car,sedanMesh,1/60);
      }
      assert.equal(G.over,false,hero+' jumping onto moving car must NOT die');
      assert.equal(rat.onCar,true,hero+' should land on car hood');
      assert.equal(rat.ride?.car,car,hero+' should ride moving car');
      assert.ok(Math.abs(rat.jumpY-hoodH)<0.05,hero+' jumpY should match hood height '+hoodH+' got '+rat.jumpY);

      // 车向前移动 + 转向，玩家应随车一起移动
      const beforeX=rat.x,beforeY=rat.y;
      car.z+=1.2; car.yaw+=0.15;
      TrafficContact.carryRider('traffic');
      assert.ok(rat.y>beforeY+30,hero+' should be carried forward with moving car');

      // 在车顶上方 clearance 必须为 Infinity（不能被车底净空误压低）
      CONTACT3.vehicles.beginCars();
      CONTACT3.vehicles.car(car,sedanMesh,car.yaw);
      if(CONTACT3.ready){
        assert.equal(CONTACT3.clearance(rat.x/TILE,rat.y/TILE),Infinity,
          hero+' on top of car must have Infinity clearance');
      }

      // 在引擎盖上按起跳 -> 可以从车上二次起跳到更高处（车顶）
      tryJump();
      updateJump(1/60);
      assert.ok(rat.jumpVy>4.0 && rat.jumpY>hoodH,hero+' can jump again from car hood');

      // 端到端测试：站在静止车旁地面，助跑 + 起跳，通过真实 moveRat / CONTACT3.resolve 真正跳到引擎盖上！
      resetState(hero);
      const parkedCar=makeTrafficCar(baseX,baseZ,0,0);
      activeTraffic=[{car:parkedCar,mesh:sedanMesh}];
      CONTACT3.vehicles.beginCars();
      CONTACT3.vehicles.car(parkedCar,sedanMesh,0);
      // 放在车头前方地面上，朝车头（-Z 方向，即 sim -Y）助跑起跳
      rat.x=baseX*TILE;
      rat.y=(baseZ+sedanMesh.len*0.5+0.42)*TILE;
      rat.ang=-Math.PI/2;
      tryJump();
      for(let i=0;i<36;i++){
        G.t+=1/60;
        rat.vx=0; rat.vy=-220;
        const ox=rat.x,oy=rat.y;
        updateJump(1/60);
        rat.x+=rat.vx*(1/60); rat.y+=rat.vy*(1/60);
        resolveTile(rat,11,ox,oy);
        syncCarSupportAfterMove();
        if(rat.onCar) break;
      }
      assert.equal(rat.onCar,true,hero+' must be able to jump from ground onto car hood through real collision');
      assert.ok(rat.jumpY>0.5,hero+' jumpY on car hood should be >0.5m, got '+rat.jumpY);

      // 从车顶边缘走下车 -> 平稳落回地面
      rat.x=(baseX+sedanMesh.wid*1.2)*TILE;
      syncCarSupportAfterMove();
      assert.equal(rat.onCar,false,hero+' walking off car edge clears onCar');
      for(let i=0;i<60;i++){ G.t+=1/60; updateJump(1/60); }
      assert.equal(rat.jumpY,0,hero+' falls cleanly back to ground after leaving car');

      // 端到端测试：从地面主动跳上正在行驶的车（每帧同步执行 TrafficContact.traffic，绝不能误判被碾死！）
      resetState(hero);
      const movingCar=makeTrafficCar(baseX,baseZ,6.5,0);
      activeTraffic=[{car:movingCar,mesh:sedanMesh}];
      rat.x=(baseX+sedanMesh.wid*0.5+0.35)*TILE;
      rat.y=(baseZ+sedanMesh.len*0.35)*TILE;
      rat.ang=Math.PI;
      tryJump();
      for(let i=0;i<50;i++){
        G.t+=1/60;
        rat.vx=rat.x>baseX*TILE+4 ? -180 : 0; rat.vy=0;
        const ox=rat.x,oy=rat.y;
        updateJump(1/60);
        rat.x+=rat.vx*(1/60); rat.y+=rat.vy*(1/60);
        resolveTile(rat,11,ox,oy);
        syncCarSupportAfterMove();
        TrafficContact.traffic(movingCar,sedanMesh,1/60);
        if(rat.onCar) break;
      }
      assert.equal(G.over,false,hero+' jumping onto moving car from ground must NOT be judged crushed');
      assert.equal(rat.onCar,true,hero+' jumping onto moving car from ground lands on car');
      assert.equal(rat.ride?.car,movingCar,hero+' stays on moving car');
    }

    // ---------------------------------------------------------
    // 5. 卡皮巴拉：不能钻车底；首撞撞飞且距离随车速递增；短时再撞必死；恢复后再撞继续撞飞
    // ---------------------------------------------------------
    {
      resetState('capybara');
      const stopped=makeTrafficCar(baseX,baseZ,0,0);
      activeTraffic=[{car:stopped,mesh:sedanMesh}];
      CONTACT3.vehicles.beginCars();
      CONTACT3.vehicles.car(stopped,sedanMesh,0);
      // 卡皮巴拉不能钻车底，也不能触发车底破坏
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      assert.equal(TrafficContact.underCar(),null,'capybara cannot underCar');
      assert.equal(TrafficContact.underCarOffer(),null,'capybara gets no under-car sabotage offer');
      assert.equal(TrafficContact.sabotageUnderCar(),false,'capybara cannot sabotageUnderCar');
      // 尝试往停靠车底盘里走会被 CONTACT3.resolve 推出车外
      const outsideZ=(baseZ-sedanMesh.len*0.5-0.4)*TILE;
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      CONTACT3.resolve(rat,11,baseX*TILE,outsideZ);
      assert.ok(rat.y<baseZ*TILE-sedanMesh.len*0.35*TILE,
        'capybara must be blocked by car chassis and cannot walk underneath');

      // 测低中速撞飞 vs 高速撞飞的距离对比
      function measureFling(speed){
        resetState('capybara');
        // 放到空旷道路上避免撞墙影响飞行距离测量
        const ox=baseX*TILE,oy=baseZ*TILE;
        rat.x=ox; rat.y=oy+10;
        const car=makeTrafficCar(baseX,baseZ,speed,0);
        activeTraffic=[{car,mesh:sedanMesh}];
        TrafficContact.traffic(car,sedanMesh,1/60);
        assert.equal(G.over,false,'capybara survives 1st hit at speed '+speed);
        assert.ok(rat.carFling && rat.jumpVy>0,'capybara is launched into air on 1st hit');
        assert.ok(rat.carBatteredUntil>G.t,'capybara enters battered window');
        const distSpec=rat.carFling.dist;
        // 同一辆车 0.1s 后不会因同一帧/同一次接触重复秒杀
        G.t+=0.1;
        TrafficContact.traffic(car,sedanMesh,1/60);
        assert.equal(G.over,false,'same car debounce prevents instant double-hit kill');
        // 真实推进整个撞飞抛物线落地过程，测量实际飞行距离
        const sx=rat.x,sy=rat.y;
        for(let i=0;i<90;i++){
          G.t+=1/60;
          if(rat.carFling){
            const f=rat.carFling;
            f.t=Math.max(0,f.t-1/60);
            const air=(rat.jumpY||0)>0.02 || (rat.jumpVy||0)>0;
            const drag=Math.exp((air?-0.35:-11.5)*(1/60));
            f.vx*=drag; f.vy*=drag;
            rat.x+=f.vx*(1/60); rat.y+=f.vy*(1/60);
            if(f.t<=0 || (!air && Math.hypot(f.vx,f.vy)<45)) rat.carFling=null;
          }
          updateJump(1/60);
          if(!rat.carFling && rat.jumpY<=0) break;
        }
        const realDist=Math.hypot(rat.x-sx,rat.y-sy)/TILE;
        return {distSpec,realDist};
      }
      const slowRes=measureFling(3.5);
      const fastRes=measureFling(12.0);
      assert.ok(fastRes.distSpec>slowRes.distSpec*1.8,'faster car target fling distance must scale with speed');
      assert.ok(fastRes.realDist>slowRes.realDist*1.6,
        'faster car actual simulated fling distance must scale with speed: slow='+slowRes.realDist.toFixed(2)+' fast='+fastRes.realDist.toFixed(2));

      // 短时间内被另一辆车再次撞击 -> 立即死亡！
      resetState('capybara');
      const car1=makeTrafficCar(baseX,baseZ,6.5,0);
      const car2=makeTrafficCar(baseX,baseZ,7.0,0);
      activeTraffic=[{car:car1,mesh:sedanMesh},{car:car2,mesh:sedanMesh}];
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      TrafficContact.traffic(car1,sedanMesh,1/60);
      assert.equal(G.over,false,'capybara survives 1st hit from car1');
      // 0.3s 后被 car2 撞到（仍在 battered 窗口内）
      G.t+=0.3;
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0; rat.jumpVy=0;
      TrafficContact.traffic(car2,sedanMesh,1/60);
      assert.equal(G.deathBy,'car','capybara hit again immediately must die');

      // 超过 battered 恢复时间后再次被撞 -> 重新判定为首撞（撞飞不死）
      resetState('capybara');
      const car3=makeTrafficCar(baseX,baseZ,6.5,0);
      activeTraffic=[{car:car3,mesh:sedanMesh}];
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      TrafficContact.traffic(car3,sedanMesh,1/60);
      assert.equal(G.over,false,'capybara survives initial hit');
      G.t=rat.carBatteredUntil+0.5;
      car3.speed=6.5;
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0; rat.jumpVy=0;
      TrafficContact.traffic(car3,sedanMesh,1/60);
      assert.equal(G.over,false,'capybara recovers after battered window and survives new 1st hit');
    }

    // ---------------------------------------------------------
    // 7. 板车打滑碰撞检测：撞墙/撞车/撞残骸时立刻碰撞停住，绝不穿模
    // ---------------------------------------------------------
    {
      // 7a. 板车打滑撞到旁边行驶/停靠的交通车 -> 碰撞停住且撞毁对方，不直接穿过去
      resetState('rat');
      Response3.reset();
      const origRandom=Math.random;
      try {
        Math.random=()=>0.75; // 固定 side = +1，确保往 +X 侧甩尾
        const wreck={kind:'sedan',x:baseX*TILE,y:baseZ*TILE,w:58,h:27,deckY:0,yaw:0,vx:0,vy:10,crashed:true,burning:0,exploded:false};
        Response3.crash(wreck);
        assert.equal(Response3.stats().flatbedJobs,1,'无火事故应派出板车');
        // 在板车进场路径 (z = baseZ + 12) 放一坨屎，并在其侧方 (+X 约 2.4m) 放一辆交通车
        const poopZ=baseZ+12;
        G.poops=[{x:baseX*TILE,y:poopZ*TILE,floor:0,r:24,grip:2,fromRat:true,type:'normal',fresh:1}];
        const blockerCar=makeTrafficCar(baseX+2.4,poopZ-1.2,0,0);
        activeTraffic=[{car:blockerCar,mesh:sedanMesh}];
        rat.x=(baseX-4)*TILE; rat.y=poopZ*TILE;
        let stoppedState=null;
        for(let i=0;i<220;i++){
          G.t+=1/30;
          Response3.update(1/30);
          const st=Response3.stats().skidStates[0]?.truck;
          if(st && st.stopped){ stoppedState=st; break; }
        }
        assert.equal(Response3.stats().truckSkids,1,'板车压屎应触发打滑');
        assert.ok(stoppedState && stoppedState.stopped && stoppedState.hitObstacle,
          '板车打滑撞到旁车应立刻判定碰撞停下而非穿模: '+JSON.stringify(stoppedState));
        assert.ok(stoppedState.hitKind==='car'||stoppedState.hitKind==='wall',
          '撞击类型应为 car 或 wall，实得 '+stoppedState.hitKind);
        assert.ok(Math.abs(stoppedState.curLx)<3.55,
          '撞停后横向位移应小于原本无碰撞穿模的 3.6m，实得 '+stoppedState.curLx);
        if(stoppedState.hitKind==='car'){
          assert.ok(blockerCar.effect && blockerCar.effect.crashed,'被板车打滑撞到的交通车应被撞毁');
        }
        // 撞停后继续推进若干帧，位置和偏航角必须保持冻结（不再穿模滑动）
        const frozenLx=stoppedState.curLx,frozenLz=stoppedState.curLz,frozenYaw=stoppedState.curYaw;
        for(let i=0;i<15;i++){
          G.t+=1/60;
          Response3.update(1/60);
        }
        const afterSt=Response3.stats().skidStates[0]?.truck;
        assert.equal(afterSt.curLx,frozenLx,'板车撞停后 curLx 不得继续漂移穿模');
        assert.equal(afterSt.curLz,frozenLz,'板车撞停后 curLz 不得继续漂移穿模');
        assert.equal(afterSt.curYaw,frozenYaw,'板车撞停后 curYaw 不得继续旋转穿模');
        // Response3.blocks 应将打滑停住的板车也纳入交通阻挡
        const blk=[];
        Response3.blocks(blk);
        assert.ok(blk.length>=2,'Response3.blocks 应包含打滑板车的实际阻挡位置');
        rat.x=(baseX+18)*TILE;
        for(let i=0;i<90;i++){G.t+=1/30;Response3.update(1/30);}
        const flatbed=CITYDAMAGE.parkedWrecks().find(w=>w.kind==='flatbed');
        assert.ok(flatbed?.exploded && flatbed.responding && !flatbed.towed,'爆炸的板车须留下残骸并派车清理');
        assert.equal(flatbed.len,7);
        assert.ok(Number.isFinite(flatbed.yaw));
      } finally {
        Math.random=origRandom;
        Response3.reset();
      }

      // 7b. 板车打滑撞到街道旁建筑/墙体 -> 在墙前撞停，不穿入墙体
      resetState('rat');
      Response3.reset();
      activeTraffic=[];
      // 找一条紧邻实心墙 '#' 的路面，让板车朝墙侧甩尾
      let wallRoadX=null,wallRoadZ=null,wallSide=1;
      findWall: for(let j=8;j<MAP[0].grid.length-18;j++){
        for(let i=8;i<MAP[0].grid[j].length-8;i++){
          if(MAP[0].grid[j][i]==='=' && MAP[0].grid[j+10][i]==='=' && MAP[0].grid[j+10][i+2]==='#'){
            wallRoadX=i+0.5; wallRoadZ=j+0.5; wallSide=1; break findWall;
          }
          if(MAP[0].grid[j][i]==='=' && MAP[0].grid[j+10][i]==='=' && MAP[0].grid[j+10][i-2]==='#'){
            wallRoadX=i+0.5; wallRoadZ=j+0.5; wallSide=-1; break findWall;
          }
        }
      }
      assert.ok(wallRoadX!=null,'must locate a road beside wall to test flatbed wall collision');
      {
        const origRand2=Math.random;
        try {
          Math.random=()=>wallSide>0?0.75:0.25;
          const wreck2={kind:'sedan',x:wallRoadX*TILE,y:wallRoadZ*TILE,w:58,h:27,deckY:0,yaw:0,vx:0,vy:10,crashed:true,burning:0,exploded:false};
          Response3.crash(wreck2);
          const pZ=wallRoadZ+10;
          G.poops=[{x:wallRoadX*TILE,y:pZ*TILE,floor:0,r:24,grip:2,fromRat:true,type:'normal',fresh:1}];
          rat.x=wallRoadX*TILE; rat.y=pZ*TILE;
          let wallStop=null;
          for(let i=0;i<220;i++){
            G.t+=1/30;
            Response3.update(1/30);
            const st=Response3.stats().skidStates[0]?.truck;
            if(st && st.stopped){ wallStop=st; break; }
          }
          assert.ok(wallStop && wallStop.stopped && wallStop.hitObstacle,
            '板车朝墙侧打滑必须被墙体挡停而不是穿墙: '+JSON.stringify(wallStop));
          assert.ok(Math.abs(wallStop.curLx)<3.55,
            '撞墙后横向距离必须被截停在墙前，实得 '+wallStop.curLx);
          // 验证撞停后的板车对主角也具备实体碰撞，不会让主角直接穿模走进去
          const ep=wallStop.endPos;
          assert.ok(CONTACT3.blocked(ep.x*TILE,ep.z*TILE,10,0,1.2),
            '撞停后的板车应在 CONTACT3 中登记实体碰撞盒');
        } finally {
          Math.random=origRand2;
          Response3.reset();
        }
      }
    }

    // ---------------------------------------------------------
    // 8. 洒水车等所有车辆出事故均统一接入板车拖走机制
    // ---------------------------------------------------------
    {
      // 8a. CL3 洒水车 (waterTruck) / 水泥罐车 (concreteMixer) / 巴士 (bus) / 救护车 (ambulance) 出事故均由板车拖走
      for(const vType of ['waterTruck','concreteMixer','bus','fuelTruck','ambulance']){
        resetState('rat');
        rat.x=(baseX+14)*TILE; rat.y=baseZ*TILE; // 远离爆炸半径避免主角被炸死中断局内模拟
        Response3.reset();
        const mesh={
          len:(RoadFleet.fleet[vType]?.len)||4.2,
          wid:(RoadFleet.fleet[vType]?.wid)||1.35,
          roof:RoadFleet.carHeight(vType,(RoadFleet.fleet[vType]?.wid)||1.35),
          wheel:sedanMesh.wheel
        };
        const c=makeTrafficCar(baseX,baseZ,6.5,0,vType);
        activeTraffic=[{car:c,mesh}];
        assert.equal(TrafficContact.crashTraffic(c,mesh,true,'wall'),true,vType+' crashTraffic succeeds');
        assert.ok(c.effect && c.effect.crashed && c.effect.responding,vType+' should dispatch Response3');
        // 推进时间：若是起火车辆先消防灭火再板车拖走，无火车辆（如洒水车）直接板车拖走
        let sawLift=false;
        for(let i=0;i<48;i++){
          G.t+=1;
          TrafficContact.traffic(c,mesh,1);
          Response3.update(1);
          if(c.effect?.tow && c.effect.tow.align===1&&c.effect.tow.y>c.effect.deckY+.1) sawLift=true;
          if(!c.active) break;
        }
        assert.ok(sawLift,vType+' must be lifted onto flatbed tow truck');
        assert.equal(c.active,false,vType+' must be towed away and cleared after flatbed leaves');
        Response3.reset();
      }

      // 车流的焦黑车身单独渲染，保留至板车运走。
      for(const kind of ['sedan','fireTruck','ambulance','fuelTruck','concreteMixer','waterTruck','bus','container']){
        resetState();
        Response3.reset();
        rat.x=(baseX+18)*TILE;
        const mesh=RoadFleet.fleet[kind]||{len:5.15,wid:1.08};
        const car=makeTrafficCar(baseX,baseZ,6,0,kind);
        activeTraffic=[{car,mesh}];
        TrafficContact.crashTraffic(car,mesh,true,'boom');
        const body=car.effect;
        explodeCar(body);
        WRECK3.update(1);
        assert.ok(car.active && body.responding && !body.towed,kind);
        assert.equal(WRECK3.carWreckCount(),1,kind+' should leave exactly one burned body');
        const shell=R3.scene.children.find(m=>m.name?.startsWith('wreck:cars-') && m.visible && m.count>0);
        assert.ok(shell,kind+' must render after blast');
        const pose=new THREE.Matrix4();
        shell.getMatrixAt(0,pose);
        assert.ok(pose.elements.every(Number.isFinite),kind+' wreck pose must be finite');
        // Inspect the actual fire sprite data sent to Godot, including deck isolation.
        const fire={id:10000,scope:'street',x:body.x,y:body.y,base:body.deckY,r:42,born:G.t-1,life:8};
        G.fires=[fire,{...fire,id:10001,base:fire.base+4}];
        const [local,upper]=TideFire.nearby();
        assert.ok(local[4]<.6 && upper[4]>2,kind+' fire must leave the wreck visible only on its own deck');
        assert.equal(fire.r,42,'visual adjustment must preserve the damage radius');
        G.fires=[];
        let lifted=false;
        for(let i=0;i<65 && car.active;i++){
          G.t++;
          Response3.update(1);
          TrafficContact.traffic(car,mesh,1);
          WRECK3.update(1);
          if(body.tow?.align===1 && !body.towed){
            shell.getMatrixAt(0,pose);
            assert.ok(Math.abs(pose.elements[13]-body.tow.y)<.001&&body.tow.y>body.deckY+.1,kind+' shell must ride on the flatbed');
            lifted=true;
          }
          if(!body.towed)assert.ok(shell.visible && car.active,kind+' disappeared before cleanup');
        }
        assert.ok(lifted && body.towed && !car.active && !shell.visible,kind+' must leave on flatbed');
      }
      Response3.reset();
      activeTraffic=[];

      // 轮轴跨坑进出，已绑好的残骸相对板面不得滑动或悬空。读取实际提交的
      // 胎面、烧毁的车壳和防滑筋矩阵，避免只检查作业计时器。
      resetState();
      Response3.reset();
      rat.x=(baseX+7)*TILE;
      const vehicle=makeTrafficCar(baseX,baseZ,6);
      activeTraffic=[{car:vehicle,mesh:sedanMesh}];
      TrafficContact.crashTraffic(vehicle,sedanMesh,true,'boom');
      const wreck=vehicle.effect;
      explodeCar(wreck);G.fires=[];
      RoadDamage.reset();
      for(const dz of [0,10])RoadCuts.insert(RoadCuts.crater(baseX,0,baseZ+dz,2.6,.75));
      RoadCuts.settle(1);
      const matrix=new THREE.Matrix4(),v=new THREE.Vector3(),anchor=new THREE.Matrix4();
      let lowest=1,worst=0,carried=0,travel=0,crossed=0,boardY,contactGap;
      let rampLow=1,press=0,air=0,loading=0;
      let pile,ridden=0;
      const top=wreck.chassis.roof;
      function rideWreck(){
        const pose=wreck.tow;
        if(!pile){
          const p=RigidSupport.point(pose,.14,top,-.18),tail=RigidSupport.point(pose,-.11,top,-.28);
          rat.x=p.x*TILE;rat.y=p.z*TILE;rat.jumpY=p.y-playerGround();
          syncCarSupportAfterMove();
          assert.equal(rat.ride?.car,wreck,'牵引时可以落在残骸顶面');
          pile={x:tail.x*TILE,y:tail.z*TILE,floor:0};
          landOnSupport(pile);
        }
        followPileSupport(pile);
        const boxes=[];
        CONTACT3.vehicles.collect(boxes,[],pose.x-1,pose.z-1,pose.x+1,pose.z+1,-2,6);
        const shell=boxes.find(b=>b.carRef===wreck);
        assert.ok(shell,'装载中的残骸保留独立碰撞');
        function attached(x,y,z,u,v){
          const {lx,h,lz}=RigidSupport.local(pose,x,y,z);
          assert.ok(Math.hypot(lx-u,h-top,lz-v)<.001,'承载点相对车架发生漂移');
          assert.ok(Math.abs(ContactMath.upperSide(shell,x,z)-y)<.001,'落脚面和碰撞面必须重合');
        }
        attached(pile.x/TILE,pile.deckY,pile.y/TILE,-.11,-.28);
        if(!rat.ride)return;
        ridden++;
        attached(rat.x/TILE,rat.jumpY+playerGround(),rat.y/TILE,.14,-.18);
        syncCarSupportAfterMove();
        assert.equal(rat.ride?.car,wreck,'绞盘、斜板和过坑阶段应维持支撑');
        if(travel>11){
          playerSupport();
          rat.x=(baseX+7)*TILE;rat.y=baseZ*TILE;rat.jumpY=0;
        }
      }
      const local=new THREE.Vector3(),toBed=new THREE.Matrix4(),toRamp=new THREE.Matrix4();
      for(let f=0;f<1500&&!wreck.towed;f++){
        const dt=1/30;
        G.t+=dt;Response3.update(dt);WRECK3.update(dt);
        const truck=R3.scene.getObjectByName('service:flatbed');
        if(!truck?.visible||!truck.parent.visible)continue;
        truck.updateWorldMatrix(true,true);
        const wheels=truck.getObjectByName('service:tires');
        for(let k=0;k<wheels.count;k++){
          wheels.getMatrixAt(k,matrix);
          matrix.premultiply(wheels.matrixWorld);
          v.setFromMatrixPosition(matrix);
          const radius=Math.hypot(...matrix.elements.slice(4,7));
          const ground=CITYGAME.groundYAt(v.x*TILE,v.z*TILE);
          lowest=Math.min(lowest,v.y-radius-ground);
          if(ground<-.45&&wreck.tow?.align===1)crossed++;
        }
        const ramp=truck.getObjectByName('service:ramp'),rampPos=ramp.geometry.attributes.position;
        for(let i=0;i<rampPos.count;i++){
          v.fromBufferAttribute(rampPos,i).applyMatrix4(ramp.matrixWorld);
          if(v.y<0)rampLow=Math.min(rampLow,v.y-CITYGAME.groundYAt(v.x*TILE,v.z*TILE));
        }
        if(!wreck.tow||wreck.towed)continue;
        rideWreck();
        if(wreck.tow.align<1){
          // 绞盘阶段允许悬臂，至少有一个实际车壳顶点必须贴住路面、斜板或装载面。
          toBed.copy(truck.matrixWorld).invert();
          toRamp.copy(ramp.matrixWorld).invert();
          let gap=Infinity;
          for(const part of R3.scene.children){
            if(!part.name?.startsWith('wreck:cars-sedan-')||!part.count)continue;
            const pos=part.geometry.attributes.position;
            part.getMatrixAt(0,matrix);
            for(let i=0;i<pos.count;i++){
              v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
              if(v.y<.05)gap=Math.min(gap,v.y-CITYGAME.groundYAt(v.x*TILE,v.z*TILE));
              local.copy(v).applyMatrix4(toBed);
              if(local.z>=-3.51&&local.z<=1.07&&Math.abs(local.x)<=1.07)gap=Math.min(gap,local.y-.713);
              local.copy(v).applyMatrix4(toRamp);
              if(local.z>=-1&&local.z<=0&&Math.abs(local.x)<=1.07)gap=Math.min(gap,local.y);
            }
          }
          loading++;press=Math.min(press,gap);air=Math.max(air,gap);
          continue;
        }
        const shell=R3.scene.children.find(m=>m.name?.startsWith('wreck:cars-sedan-trim')&&m.count);
        shell.getMatrixAt(0,matrix);
        matrix.premultiply(new THREE.Matrix4().copy(truck.matrixWorld).invert());
        if(!carried++){
          anchor.copy(matrix);
          const deck=truck.children[1].geometry.attributes.position;
          boardY=-Infinity;
          for(let i=0;i<deck.count;i++){
            v.fromBufferAttribute(deck,i);
            if(v.z< -1&&v.z> -2&&Math.abs(v.x)<.86)boardY=Math.max(boardY,v.y);
          }
          contactGap=Infinity;
          for(const part of R3.scene.children){
            if(!part.name?.startsWith('wreck:cars-sedan-')||!part.count)continue;
            const pos=part.geometry.attributes.position;
            for(let i=0;i<pos.count;i++){
              v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
              if(v.z>=-3.51&&v.z<=1.07&&Math.abs(v.x)<1.07)contactGap=Math.min(contactGap,v.y-boardY);
            }
          }
        }
        for(let k=0;k<16;k++)worst=Math.max(worst,Math.abs(matrix.elements[k]-anchor.elements[k]));
        travel=Math.max(travel,Math.hypot(wreck.tow.x-baseX,wreck.tow.z-baseZ));
      }
      assert.ok(wreck.towed&&carried>90&&travel>12&&crossed>0,'载重车辆必须实际穿过受损路段并离场');
      followPileSupport(pile);
      assert.ok(ridden>loading+30&&!pile.onSupport&&pile.deckY==null,'随车过坑后，离场载荷不再提供支撑');
      assert.ok(lowest>=-.002,'轮胎穿过仍完整的路面 '+lowest);
      assert.ok(rampLow>=-.004,'展开或收回时的斜板穿过了路面 '+rampLow);
      assert.ok(loading>=115&&press>=-.01&&air<.01,'牵引时车壳穿入或离开全部支撑面 '+[loading,press,air]);
      assert.ok(Math.abs(contactGap)<.004&&worst<.001,'装载后车壳必须贴在板上并保持相对姿态 '+[boardY,contactGap,worst]);
      activeTraffic=[];
      Response3.reset();
      // 已离开原地后板车打滑。车壳不能跳回出事点，也不能悬停在空中。
      resetState();
      RoadDamage.reset();
      rat.x=(baseX+9)*TILE;
      const lostCar=makeTrafficCar(baseX,baseZ,3);
      activeTraffic=[{car:lostCar,mesh:sedanMesh}];
      TrafficContact.crashTraffic(lostCar,sedanMesh,true,'boom');
      const lostLoad=lostCar.effect;
      explodeCar(lostLoad);G.fires=[];
      let released=null,dropY,landed=false;
      for(let i=0;i<1500&&!landed;i++){
        G.t+=1/30;
        Response3.update(1/30);WRECK3.update(1/30);
        const p=lostLoad.tow;
        if(!G.poops.length&&p?.align===1&&Math.hypot(p.x-baseX,p.z-baseZ)>10){
          G.poops.push({x:p.x*TILE,y:(p.z+1.3)*TILE,r:24,grip:2,fresh:1,floor:0,fromRat:true,type:'normal'});
        }
        if(!released&&p&&Response3.stats().truckSkids){
          released={x:p.x,z:p.z};dropY=p.y;
        }
        if(!released)continue;
        const current=p||lostLoad.rest;
        assert.ok(Math.hypot(current.x-released.x,current.z-released.z)<.1,'打滑时车壳跳回了出事点');
        if(!p){
          assert.ok(current.y<dropY-.4,'板车离开后残骸应落地');
          assert.ok(Math.hypot(current.x-lostCar.x,current.z-lostCar.z)<.01,'路网与车壳必须使用同一落点');
          landed=true;
        }
      }
      assert.ok(landed&&!lostLoad.towed,'打滑后应在新落点重新等待救援');
      activeTraffic=[];
      Response3.reset();
      // If traffic blocks the approach, the load timer alone must not move the wreck.
      resetState();
      const stranded={x:baseX*TILE,y:baseZ*TILE,crashed:true,exploded:true,w:120,h:50,yaw:0};
      Response3.crash(stranded);
      const near=CL3.nearCars,previousView=CL3.inView;
      try{
        CL3.inView=()=>true;
        CL3.nearCars=(x,z,r,fn)=>fn(makeTrafficCar(x,z,0),sedanMesh);
        let stopped;
        for(let i=0;i<42;i++){
          G.t++;Response3.update(1);
          const blocks=[];
          Response3.blocks(blocks);
          if(!stopped && blocks.length>=3)stopped=blocks.slice(1);
          if(stopped)assert.deepEqual(blocks.slice(1),stopped,'visible blocked truck must remain in place');
        }
        assert.ok(stopped,'truck must reach the blocked approach');
        assert.ok(!stranded.tow && !stranded.towed,'blocked flatbed must not teleport or clear a wreck');
      }finally{CL3.nearCars=near;CL3.inView=previousView;}
      for(let i=0;i<50&&!stranded.towed;i++){G.t++;Response3.update(1);}
      assert.ok(stranded.towed,'flatbed must retry when the route clears');
      Response3.reset();

      // Hold the view on the departing crew: boarding precedes departure, and
      // neither the flatbed nor its load is recycled while still on camera.
      resetState();
      const pickup={x:baseX*TILE,y:baseZ*TILE,crashed:true,w:120,h:50,yaw:0};
      Response3.crash(pickup);
      const inView=CL3.inView;
      let walking=false,boarding=false,boarded=false;
      try{
        CL3.inView=()=>true;
        for(let i=0;i<320;i++){
          G.t+=.1;
          Response3.update(.1);
          const st=Response3.stats();
          walking ||= st.workers>0;
          boarding ||= st.boarding>0;
          boarded ||= st.boarded>0;
          if(pickup.tow && Math.hypot(pickup.tow.x-baseX,pickup.tow.z-baseZ)>6)assert.ok(boarded,'driver must board before departure');
        }
        assert.ok(walking && boarding && boarded && !pickup.towed,'crew and tow must leave together');
        CL3.inView=()=>false;
        G.t+=.2;Response3.update(.2);
        assert.ok(pickup.towed,'off-camera tow completed');
      }finally{CL3.inView=inView;Response3.reset();}

      // 同一车队每件残骸都有独立落点。直接读取装车后的轮胎/车身顶点，排除水雾。
      for(const evId of ['roving_sprinkler','roving_street_sweeper','roving_wedding_convoy']){
        resetState('rat');
        Response3.reset();
        WorldEncounters.reset();
        const ev=WorldEncounters.debugSpawn(evId,{x:baseX*TILE,y:baseZ*TILE,yaw:0});
        rat.x=ev.x;rat.y=ev.y;
        assert.equal(WorldEncounters.use({ref:ev}),true,'should disrupt '+evId);
        const units=ev.convoy||[ev],lifted=new Set();
        assert.equal(units.length,evId==='roving_wedding_convoy'?3:1);
        for(let i=0;i<600*units.length;i++){
          G.t+=.1;
          WorldEncounters.update(.1);
          Response3.update(.1);
          const cargo=units.filter(v=>v.towWreck?.tow&&!v.towWreck.towed);
          assert.ok(cargo.length<=1,'the same pileup must not stack vehicles');
          const unit=cargo[0];
          if(unit?.towWreck.tow.align===1&&!lifted.has(unit)){
            const truck=R3.scene.getObjectByName('service:flatbed');
            truck.updateWorldMatrix(true,true);
            unit.mesh.updateWorldMatrix(true,true);
            const inv=new THREE.Matrix4().copy(truck.matrixWorld).invert(),vertex=new THREE.Vector3();
            let gap=Infinity;
            function measure(part){
              if(!part.visible||part.userData.effect)return;
              if(part.isMesh){
                const pos=part.geometry.attributes.position;
                const base=new THREE.Matrix4().multiplyMatrices(inv,part.matrixWorld),rel=new THREE.Matrix4();
                for(let k=0;k<(part.isInstancedMesh?part.count:1);k++){
                  if(part.isInstancedMesh){part.getMatrixAt(k,rel);rel.premultiply(base);}
                  else rel.copy(base);
                  for(let i=0;i<pos.count;i++){
                    vertex.fromBufferAttribute(pos,i).applyMatrix4(rel);
                    if(vertex.z>=-3.51&&vertex.z<=1.07&&Math.abs(vertex.x)<1.07)gap=Math.min(gap,vertex.y-.713);
                  }
                }
              }
              part.children.forEach(measure);
            }
            measure(unit.mesh);
            assert.ok(Math.abs(gap)<.004,evId+' bed gap '+gap);
            lifted.add(unit);
          }
          if(units.every(v=>v.towWreck?.towed))break;
        }
        assert.equal(lifted.size,units.length,evId+' must carry each vehicle separately');
        assert.ok(units.every(v=>v.towWreck.towed),evId+' must be cleared');
        G.t+=.1;WorldEncounters.update(.1);
        assert.equal(WorldEncounters.activeList().includes(ev),false,evId+' must be removed once towed away');
        WorldEncounters.reset();
        Response3.reset();
      }

      // 8c. 停放重型车/巴士/洒水车 (CITYDAMAGE) 损毁后也生成可拖残骸并被板车拖走
      resetState('rat');
      Response3.reset();
      const parkedWater=CITYPARTS.asset('waterTruck','works');
      parkedWater.scope='street';
      CITYPARTS.bounds(parkedWater,baseX,0,baseZ,1.7,2.0,4.2);
      CITYPARTS.commit();
      assert.equal(CITYDAMAGE.damage(parkedWater,20,false,true),true,'parked waterTruck destroyed');
      const pw=CITYDAMAGE.parkedWrecks().at(-1);
      assert.ok(pw && pw.responding,'destroyed parked waterTruck must spawn towable wreck and dispatch flatbed');
      let pwLifted=false;
      for(let i=0;i<40;i++){
        G.t+=1;
        Response3.update(1);
        if(pw.tow && pw.tow.align===1&&pw.tow.y>pw.base+.1){
          if(!pwLifted)assert.ok(!CONTACT3.blocked(pw.x*TILE,pw.z*TILE,6,0,1.2),'托运后原泊位不应保留车壳碰撞');
          pwLifted=true;
        }
        if(pw.towed) break;
      }
      assert.ok(pwLifted && pw.towed,'destroyed parked waterTruck must be lifted and towed away by flatbed');
      Response3.reset();
    }
  } finally {
    CL3.nearCars=origNearCars;
  }

  // 路口：转弯车遇到横停的车，不能因优先权而穿过车身或反复回弹。
  resetState();
  CL3.build(R3.scene,CITY3D);
  try{
    const player={x:50,z:50};
    const tick=()=>CL3.update(.03,null,{player});
    tick();
    const cars=[];
    CL3.nearCars(50,50,2000,c=>{if(!c.highway&&!c._inNode)cars.push(c);});
    const [turn,cross]=cars;
    assert.ok(turn&&cross,'two street cars available');
    const laneF={pts:[{x:10,z:50},{x:90,z:50}],cum:[0,80],total:80};
    const edge={laneF,a:{edges:[]},b:{edges:[]}};
    Object.assign(cross,{mode:'drive',edge,dir:1,sign:1,s:40,x:50,y:0,z:50,yaw:Math.PI/2,
      length3:4,width3:1.6,speed:0,cruise:0,next:null,conn:null});
    Object.assign(turn,{mode:'turn',x:50,y:0,z:47.16,yaw:0,length3:4,width3:1.6,speed:4,connS:0,
      conn:{x0:50,x1:50,x2:50,x3:50,z0:47.16,z1:49.16,z2:51.16,z3:53.16,
        lut:[0,.75,1.5,2.25,3,3.75,4.5,5.25,6],total:6,maxSpeed:4,toEdge:{},toDir:1,y0:0,y1:0}});
    let prev=turn.z;
    for(let i=0;i<6;i++){
      tick();
      assert.ok(turn.z>=prev && turn.z<=cross.z-2.8,'no overlap or backwards jitter');
      prev=turn.z;
    }
    assert.equal(turn.speed,0,'blocked turn stops');
    cross.active=false;
    tick();
    assert.ok(turn.z>prev,'turn resumes after crossing clears');
    turn.active=false; turn.conn=null; turn.edge=null;

    // ---------------------------------------------------------
    // 9. 消防车接入 CL3 普通车辆行驶逻辑：沿马路正向进场、不倒车、不穿墙、灭火后正向/掉头驶离、压屎走普通车打滑逻辑
    // ---------------------------------------------------------
    {
      resetState('rat');
      Response3.reset();
      CL3.clearHazards();
      // 找一辆正在城市真实道路上行驶的普通车辆作为起火事故点，确保处于真实路网连通位置
      let roadSpot=null;
      CL3.nearCars(160,160,400,c=>{
        if(!roadSpot && c.active && !c.highway && c.edge && !c.effect && !CITY3D.buildingAt(Math.floor(c.x),Math.floor(c.z))){
          roadSpot={x:c.x,z:c.z,y:c.y||0,yaw:c.yaw||0};
        }
      });
      assert.ok(roadSpot,'must find a real CL3 road position for fire truck test');
      rat.x=(roadSpot.x+16)*TILE; rat.y=(roadSpot.z+16)*TILE;
      const pRef={x:rat.x/TILE,z:rat.y/TILE};
      const burnCar={kind:'sedan',x:roadSpot.x*TILE,y:roadSpot.z*TILE,w:58,h:27,deckY:roadSpot.y,yaw:roadSpot.yaw,vx:0,vy:10,crashed:true,burning:18,exploded:false,ratCrash:true};
      G.cars.push(burnCar);
      const siteFire=TideFire.light({x:roadSpot.x,z:roadSpot.z,base:roadSpot.y,scope:'street'},30,true,0,true);
      CL3.markHazard(roadSpot.x,roadSpot.z,5.2,roadSpot.y);
      Response3.crash(burnCar);
      assert.equal(Response3.stats().fireJobs,1,'起火事故应创建消防任务');

      let fireCar=null,sawEnroute=false,sawSpraying=false,sawDone=false,departFrames=0,departStart=null,departDist=0;
      let prevX=null,prevZ=null,prevYaw=null,reverseFrames=0,wallClipFrames=0;
      const dt=1/20;
      for(let step=0;step<700;step++){
        G.t+=dt;
        CL3.update(dt,null,{player:pRef});
        Response3.update(dt);
        if(!fireCar){
          CL3.nearCars(roadSpot.x,roadSpot.z,180,c=>{
            if(!fireCar && c.active && c.type==='fireTruck' && c.fireJob) fireCar=c;
          });
        }
        if(fireCar){
          assert.ok(fireCar.speed>=-1e-6,'消防车速度绝不得为负（不得倒车）: '+fireCar.speed);
          // 检查车体中心与四角绝不穿入建筑墙体
          const hl=(fireCar.length3||4.4)*0.42,hw=(fireCar.width3||1.4)*0.42;
          const sy=Math.sin(fireCar.yaw),cy=Math.cos(fireCar.yaw);
          const pts=[[0,0],[hw,hl],[-hw,hl],[hw,-hl],[-hw,-hl]];
          for(const [u,v] of pts){
            const wx=fireCar.x+cy*u+sy*v,wz=fireCar.z-sy*u+cy*v;
            if(CITY3D.buildingAt(Math.floor(wx),Math.floor(wz))) wallClipFrames++;
          }
          if(prevX!=null){
            const dx=fireCar.x-prevX,dz=fireCar.z-prevZ,dMove=Math.hypot(dx,dz);
            if(dMove>0.02){
              const fwdDot=dx*Math.sin(prevYaw)+dz*Math.cos(prevYaw);
              if(fwdDot<-0.01) reverseFrames++;
            }
          }
          prevX=fireCar.x; prevZ=fireCar.z; prevYaw=fireCar.yaw;
          const st=fireCar.fireJob?.state;
          if(st==='enroute') sawEnroute=true;
          if(st==='spraying') sawSpraying=true;
          if(sawSpraying && !fireCar.fireJob){
            sawDone=true;
            if(!departStart) departStart={x:fireCar.x,z:fireCar.z};
            departDist=Math.max(departDist,Math.hypot(fireCar.x-departStart.x,fireCar.z-departStart.z));
            departFrames++;
            if(departDist>=10 && departFrames>=20) break;
          }
        }
      }
      assert.ok(fireCar,'CL3 应按真实路网派出 fireTruck 消防车');
      assert.equal(fireCar.type,'fireTruck','消防车应为 CL3 fireTruck 车型');
      assert.ok(sawEnroute,'消防车应先沿真实马路 enroute 驶向火场');
      assert.ok(sawSpraying,'消防车应抵达火场并进入 spraying 喷水状态');
      assert.ok(sawDone,'消防车应完成灭火并释放 fireJob 重新并入普通车流');
      assert.equal(siteFire.life,0,'消防车喷水应扑灭现场明火');
      assert.equal(burnCar.burning,0,'消防车喷水应扑灭燃烧车辆');
      assert.equal(reverseFrames,0,'消防车全程绝不可倒车，实测倒车帧数='+reverseFrames);
      assert.equal(wallClipFrames,0,'消防车全程绝不可穿入建筑墙体，实测穿墙帧数='+wallClipFrames);
      assert.ok(departDist>=10,'消防车灭火后应沿马路正向（或正向掉头）驶离现场 >=10m，实得 '+departDist.toFixed(2));

      // 9b. 消防车接入普通车辆压屎打滑逻辑：在消防车行驶车道前方放屎，触发正常车辆打滑且影响灭火
      resetState('rat');
      Response3.reset();
      CL3.clearHazards();
      G.cars.length=0;
      const burnCar2={kind:'sedan',x:roadSpot.x*TILE,y:roadSpot.z*TILE,w:58,h:27,deckY:roadSpot.y,yaw:roadSpot.yaw,vx:0,vy:10,crashed:true,burning:22,exploded:false,ratCrash:true};
      G.cars.push(burnCar2);
      const siteFire2=TideFire.light({x:roadSpot.x,z:roadSpot.z,base:roadSpot.y,scope:'street'},30,true,0,true);
      Response3.crash(burnCar2);
      let fc2=null,poopPlaced=false,sawSlipOrCrash=false,overhead;
      const origRand3=Math.random;
      try {
        Math.random=()=>0.05; // 保证压屎必滑
        for(let step=0;step<260;step++){
          G.t+=dt;
          CL3.update(dt,null,{player:pRef});
          Response3.update(dt);
          if(!fc2){
            CL3.nearCars(roadSpot.x,roadSpot.z,180,c=>{
              if(!fc2 && c.active && c.type==='fireTruck' && c.fireJob) fc2=c;
            });
          }
          if(fc2 && !poopPlaced && fc2.speed>1.5){
            // 在消防车正前方 2.5m 的真实车道路面上放一坨辣屎
            const px=fc2.x+Math.sin(fc2.yaw)*2.5,pz=fc2.z+Math.cos(fc2.yaw)*2.5;
            const poo={x:px*TILE,y:pz*TILE,type:'chili',r:28,life:0,fresh:1,grip:2,fromRat:true,floor:0,onRoad:true};
            Evidence.begin('drop','消防车路障辣屎',poo,{x:px,z:pz});
            overhead={...poo,deckY:fc2.y+6};
            G.poops.push(overhead,poo);
            poopPlaced=true;
          }
          if(fc2 && (fc2.effect?.slipT>0 || fc2.effect?.crashed)){
            sawSlipOrCrash=true;
            break;
          }
        }
      } finally {
        Math.random=origRand3;
      }
      assert.ok(fc2 && poopPlaced,'应派出第二辆消防车并在其前方路面放置屎');
      assert.ok(sawSlipOrCrash,'CL3 消防车碾过路面屎应走普通车辆打滑逻辑');
      assert.ok(!overhead.flat,'同坐标上层路面不受地面车轮影响');
      assert.ok(Response3.stats().engineSkids>=1,'Response3 应统计到消防车打滑/事故');
      assert.ok(siteFire2.life>0,'打滑中的消防车不得扑灭现场明火');
      Response3.reset();
      CL3.clearHazards();
    }
  }finally{
    CL3.dispose();
  }
})();
