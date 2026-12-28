// node tools/checks/verify_wildlife.cjs tools/checks/check_cars.js
(()=>{
  'use strict';
  let activeTraffic=[];
  const {baseX,baseZ,resetState,makeTrafficCar,sedanMesh,restore}=vehicleScene(()=>activeTraffic);
  try {
    // ---------------------------------------------------------
    // 车心与车头均未越界，转向中的后角仍会扫到窄墙。上下两层分别校验。
    {
      const wall=ContactMath.shape(null,-1.45,-1.43,.08,.68,0,2.8,.12,false);
      const a={x:0,y:.04,z:0,yaw:0},b={...a,yaw:Math.PI/2};
      const progress=sweepVehicle([wall],a,b,4,1.6,1.45);
      assert.ok(progress>0&&progress<1,'转向途中的车尾必须截停');
      function depth(yaw){return ContactMath.boxDepth(0,0,4,1.6,yaw,wall.x,wall.z,wall.hd*2,wall.hw*2,.12);}
      assert.ok(depth(b.yaw)<=1e-6&&depth(b.yaw+.002)>0,'应停在实际接触处');
      const pressed={...a,yaw:1.4};
      sweepVehicle([wall],b,pressed,4,1.6,1.45);
      assert.ok(pressed.yaw<=b.yaw+.001,'持续挤压不得把目标姿态直接提交');
      const bridge={...a,y:6},exit={...bridge,yaw:Math.PI/2};
      assert.equal(sweepVehicle([wall],bridge,exit,4,1.6,1.45),1,'桥下窄墙不阻挡桥面');
      const across={...a,x:-4};
      assert.ok(sweepVehicle([wall],a,across,4,1.6,1.45)<1&&across.x>wall.x,'大步长侧滑也不能越过薄墙');
    }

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

    // 用实际 Z4 模型的轮距和轴距，分别从车尾追上后轮、被后轮追上。
    {
      const mesh=RoadModels.carGeometry('z4',undefined,undefined,true);
      const yaw=.83,s=Math.sin(yaw),c=Math.cos(yaw),scale=1.15;
      const rear=mesh.wheel.axles[0]*scale,track=mesh.wheel.track*scale;
      for(const hero of ['rat','hamster','capybara']){
        resetState(hero);
        const car=makeTrafficCar(baseX,baseZ,5,yaw,'z4');
        car.scale=scale;
        activeTraffic=[{car,mesh}];
        rat.ang=Math.PI/2-yaw;
        function place(z,x=track){
          rat.x=(baseX+c*x+s*(rear+z))*TILE;
          rat.y=(baseZ-s*x+c*(rear+z))*TILE;
        }
        function step(before,after,travel){
          place(before-travel);
          CONTACT3.remember(rat,rat.x,rat.y);
          CONTACT3.remember(car,(baseX-s*travel)*TILE,(baseZ-c*travel)*TILE,yaw);
          place(after);
          G.t+=1/30;
          if(hero==='capybara')rat.carBatteredUntil=G.t+1;
          TrafficContact.traffic(car,mesh,1/30);
        }
        if(hero!=='capybara'){
          const body=CONTACT3.mouse;
          place(.05,track-mesh.wheel.tire*scale*.5-Math.max(body.waist,body.rump)-.004);
          TrafficContact.traffic(car,mesh,1/30);
          assert.equal(G.over,false,hero+' 擦过 Z4 轮胎内侧但没有接触');
          place(.04);
          rat.vx=s*9*TILE;rat.vy=c*9*TILE;
          TrafficContact.traffic(car,mesh,1/30);
          assert.equal(G.over,false,hero+' 首帧追上 Z4 时按速度排除追尾');
          rat.vx=rat.vy=0;
        }
        step(-.82,.04,.16);
        assert.equal(G.over,false,hero+' 从后方冲入 Z4 后轮范围不算被碾');
        if(hero==='capybara')continue;
        step(.04,.04,.16);
        assert.equal(G.over,false,hero+' 与 Z4 同速移动不算被碾');
        step(-.33,-.49,.16);
        assert.equal(G.over,false,hero+' 停下时 Z4 后轮正在远离玩家');
        car.speed=39;
        step(.62,-.68,1.3);
        assert.equal(G.deathBy,'car',hero+' Z4 后轮从玩家身上扫过仍会致死');
      }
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

      car.speed=4.2;
      rat.x+=10*TILE;
      for(let i=0;i<200;i++){
        G.t+=1/30;
        TrafficContact.traffic(car,sedanMesh,1/30);
        assert.ok(car.effect.brakeFailed&&car.effect.slipT>0&&car.effect.fuelLeaking&&!car.effect.burning&&!car.effect.crashed);
      }
      assert.ok(Math.abs(car.effect.skid)>.5&&!car.effect.park,'咬破油箱后超过三轮普通打滑时长仍然失控');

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
      const beforeY=rat.y;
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
    // 5. 卡皮巴拉：不能钻车底；首撞撞飞且距离随车速递增；受伤期间只有车轮碾压致死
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

      // 受伤期间再次碰到车身仍然只会撞飞，真正被轮胎压到才致死。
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
      assert.equal(G.over,false,'受伤的卡皮巴拉碰到两轴之间的车身不会死亡');
      assert.equal(rat.carHitBy,car2,'第二次车身撞击仍会撞飞');
      G.t+=.5;
      rat.x=(baseX+sedanMesh.wheel.track)*TILE;
      rat.y=(baseZ+sedanMesh.wheel.axles[1])*TILE;
      rat.jumpY=0;rat.jumpVy=0;
      TrafficContact.traffic(car1,sedanMesh,1/60);
      assert.equal(G.deathBy,'car','受伤的卡皮巴拉被高速前轮压到会死亡');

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

    // 一次高速甩尾扫过两车和薄墙的候选位置。交换登记次序并从相反方向再撞一次。
    for(const sign of [-1,1]){
      resetState();
      Response3.reset();
      const y=36,z=baseZ+5,at=(dx,speed=0)=>Object.assign(makeTrafficCar(baseX+sign*dx,z,speed),{y});
      const car=at(0,23),front=at(sedanMesh.wid+.32),back=at(2*sedanMesh.wid+.56);
      activeTraffic=(sign>0?[car,back,front]:[front,back,car]).map(car=>({car,mesh:sedanMesh}));
      const wall=baseX+sign*(3*sedanMesh.wid+.9);
      CONTACT3.cityPart(wall,z,.07,8,y,3,0,false,{family:'site'});
      assert.ok(TrafficContact.skidTraffic(car,sedanMesh,true));
      car.effect.brakeCut=car.effect.brakeFailed=true;
      car.effect.skid=sign*2.6;
      car.x=wall+sign*1.5;
      TrafficContact.finishSlide(car,sedanMesh,baseX,y,z,0);
      assert.ok(car.effect.crashed&&front.effect?.crashed&&!back.effect?.crashed,'侧滑先撞最近车辆');
      const depth=ContactMath.boxDepth(car.x,z,sedanMesh.len,sedanMesh.wid,car.yaw,
        front.x,z,sedanMesh.len,sedanMesh.wid,0);
      assert.ok(depth<=1e-6&&depth>-.002,'停止在前车接触面 '+depth);
      // 后车从另一侧撞向同一堆积点，中车不得被重复推入原车。
      assert.ok(TrafficContact.skidTraffic(Object.assign(back,{speed:16}),sedanMesh,true));
      const start=back.x;
      back.x=baseX;back.effect.skid=-sign*1.55;
      TrafficContact.finishSlide(back,sedanMesh,start,y,z,0);
      assert.ok(back.effect.crashed&&ContactMath.boxDepth(back.x,z,sedanMesh.len,sedanMesh.wid,back.yaw,
        front.x,z,sedanMesh.len,sedanMesh.wid,0)<=1e-6);
    }
    // 同一条侧滑轨迹穿过上层车的投影、两辆同层车及护栏。夹缝另一侧的车只允许脱离。
    {
      resetState('rat');
      const a={x:baseX,y:18,z:baseZ,yaw:0},end={...a,x:baseX+12};
      const wall={family:'guardrail'};
      CONTACT3.cityPart(baseX+8,baseZ,.12,9,a.y,2.5,0,false,wall);
      const row=offset=>{
        const car=makeTrafficCar(baseX+offset,baseZ,0);
        car.y=a.y;
        return {car,mesh:sedanMesh};
      };
      const behind=row(-sedanMesh.wid),front=row(3),far=row(6),above=row(1.5);
      above.car.y+=4;
      const slide=to=>TrafficContact.travel(null,a,to,sedanMesh.len,sedanMesh.wid,sedanMesh.roof);
      for(const order of [[behind,above,front,far],[far,front,above,behind]]){
        activeTraffic=order;
        const to={...end},hit=slide(to);
        assert.equal(hit.first,front.car,'近车必须先于远车和墙截停，异层车不得截停');
        assert.ok(Math.abs(to.x-baseX-3+sedanMesh.wid)<.001,'夹击仍然保留最早接触点');
      }
      activeTraffic=[above,behind];
      const obstacle={x:(baseX+4)*TILE,y:baseZ*TILE,baseY:a.y,yaw:0};
      CONTACT3.vehicles.attach(obstacle,{wid:1.5,len:4,roof:1.6});
      const to={...end};
      assert.ok(slide(to)&&to.x<baseX+4,'独立控制的车体不能被车流扫掠忽略');
      CONTACT3.vehicles.detach(obstacle);
      const barrier={...end};
      assert.ok(slide(barrier)&&Math.abs(barrier.x-baseX-8+.06+sedanMesh.wid/2)<.001,'前车清场后由护栏截停');
      CONTACT3.remove(wall);
      activeTraffic=[];
    }

    // 穿过一整面薄墙的目标姿态，在生成事故和派车之前必须被截断。
    resetState();
    Response3.reset();
    const z0=baseZ+7,wx=baseX+1.19;
    const skid=makeTrafficCar(baseX,z0,6);
    activeTraffic=[{car:skid,mesh:sedanMesh}];
    CONTACT3.cityPart(wx,z0-.85,.06,1.66,0,2.1);
    assert.ok(TrafficContact.skidTraffic(skid,sedanMesh,true));
    skid.x+=4;skid.effect.skid=-.71;
    TrafficContact.finishSlide(skid,sedanMesh,baseX,0,z0,0);
    const body=skid.effect;
    assert.ok(body.crashed&&body.responding&&skid.x<wx);
    assert.ok(Math.abs(body.x/TILE-skid.x)<1e-6&&body.yaw===skid.yaw);
    assert.ok(ContactMath.boxDepth(skid.x,skid.z,sedanMesh.len,sedanMesh.wid,skid.yaw,
      wx,z0-.85,1.66,.06,0)<=1e-6,'事故车不得停在墙内');
    Response3.reset();
  } finally {
    restore();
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
    // 消防车接入 CL3 普通车辆行驶逻辑：沿马路正向进场、不倒车、不穿墙、灭火后正向/掉头驶离、压屎走普通车打滑逻辑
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

    // 高速旋转、墙角、斜撞与撞停后状态清理。
    {
      const wallBox=ContactMath.shape(null,12,0,2,10,0,3,0,false);
      const cornerA=ContactMath.shape(null,12,6,2,8,0,3,0,false);
      const cornerB=ContactMath.shape(null,7,10,10,2,0,3,0,false);
      const angled=ContactMath.shape(null,11,0,1.5,10,0,3,Math.PI/4,false);
      for(const [name,boxes,from,to] of [
        ['flat-wall',[wallBox],{x:9.2,y:0,z:0,yaw:0},{x:13.2,y:0,z:0,yaw:.9}],
        ['corner',[cornerA,cornerB],{x:8.6,y:0,z:6.6,yaw:.3},{x:13,y:0,z:11,yaw:1.4}],
        ['oblique',[angled],{x:7.6,y:0,z:0,yaw:.6},{x:12.5,y:0,z:.4,yaw:1.3}]
      ]){
        const lim=sweepVehicle(boxes,from,to,4,1.6,1.45);
        assert.ok(lim<1,name+' 高速打滑必须被挡停');
        for(const b of boxes){
          const d=ContactMath.boxDepth(to.x,to.z,4,1.6,to.yaw,b.x,b.z,b.hd*2,b.hw*2,Math.atan2(b.s,b.c));
          assert.ok(d<=.01,name+' 停止姿态穿墙深度应 <= 0.01m，实得 '+d);
        }
      }
      // finishSlide 撞墙后必须清零 latOff、slipT、skid
      resetState('rat');
      let wrX=null,wrZ=null;
      findW:for(let j=8;j<MAP[0].grid.length-8;j++)for(let i=8;i<MAP[0].grid[j].length-8;i++){
        if(MAP[0].grid[j][i]==='='&&MAP[0].grid[j][i+2]==='#'){wrX=i+.5;wrZ=j+.5;break findW;}
      }
      assert.ok(wrX!=null);
      const sc=makeTrafficCar(wrX+2.4,wrZ,14,Math.PI/2);
      sc.effect={generation:0,kind:'sedan',slipT:.9,spinout:true,latOff:2.1,skid:.65,ratCrash:true,ratIncidentUntil:G.t+2};
      activeTraffic=[{car:sc,mesh:sedanMesh}];
      TrafficContact.finishSlide(sc,sedanMesh,wrX,0,wrZ,Math.PI/2);
      assert.equal(sc.effect.latOff,0,'撞墙后 latOff 应清零');
      assert.equal(sc.effect.slipT,0,'撞墙后 slipT 应清零');
      assert.equal(sc.effect.skid,0,'撞墙后 skid 应清零');
      assert.equal(sc.speed,0,'撞墙后速度应归零');
    }
  }finally{
    CL3.dispose();
  }
})();
