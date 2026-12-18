// node tools/verify_wildlife.cjs tools/check_cars.js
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
      inBuilding:null,inHole:false,inPipe:false,fall:null,hitStop:0,shake:0,shakeT:0,
      cars:[],poops:[],npcs:[],cats:[],owners:[],items:[],foods:[],
      weather:{rain:0,type:'clear',grip:1,wetness:0,snow:0}});
    PURSUIT.reset();Casebook.reset();Evidence.reset();CITYDAMAGE.reset();
    Object.assign(rat,{
      hero,x:baseX*TILE,y:baseZ*TILE,vx:0,vy:0,ang:0,cd:0,inv:0,hidden:0,
      stamina:CFG.staminaMax,gut:CFG.gutStart,gutTypes:['cheese'],
      dashT:0,dashCd:0,sprinting:false,charging:false,charge:0,spray:null,
      slipT:0,dazed:0,smashCool:0,deck:null,stairway:null,pushed:null,siteY:null,
      jumpY:0,jumpVy:0,jumpBuf:0,coyoteT:0,glideT:0,landSquash:0,airPoops:0,
      onCar:false,rideCar:null,carTopY:0,underCar:null,
      carFling:null,carBatteredUntil:0,carHitGraceUntil:0,carHitSameFrameUntil:0,carHitBy:null
    });
    CONTACT3.beginCars();
  }

  const sedanMesh={
    len:A3.fleet.sedan.len,
    wid:A3.fleet.sedan.wid,
    roof:A3.carHeight('sedan',A3.fleet.sedan.wid),
    wheel:{axles:[-A3.fleet.sedan.len*.307,A3.fleet.sedan.len*.309],
      R:A3.fleet.sedan.wid*.171,tire:A3.fleet.sedan.wid*.119,
      track:A3.fleet.sedan.wid*.5-A3.fleet.sedan.wid*.119*.552}
  };
  function makeTrafficCar(x,z,speed,yaw=0,type='sedan'){
    return {active:true,type,x,y:0,z,yaw,speed,cruise:Math.max(speed,7),scale:1,grace:0,highway:false,effect:null};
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
    // 1. 静止/低速车绝不碾死任何主角
    // ---------------------------------------------------------
    for(const hero of ['rat','hamster','capybara']){
      resetState(hero);
      const car=makeTrafficCar(baseX,baseZ,1.8,0);
      activeTraffic=[{car,mesh:sedanMesh}];
      // 放在车轮正中，低速不应碾死
      rat.x=(baseX+sedanMesh.wheel.track)*TILE;
      rat.y=(baseZ+sedanMesh.wheel.axles[1])*TILE;
      CITYPLAY.traffic(car,sedanMesh,1/60);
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
      CONTACT3.beginCars();
      CONTACT3.car(car,sedanMesh,0);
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
      CITYPLAY.traffic(fastCar,sedanMesh,1/60);
      assert.equal(G.over,false,hero+' centered between wheels should survive fast car');

      // 移到高速车辆前轮轨迹正中 -> 被轮子碾死！
      rat.x=(baseX+sedanMesh.wheel.track)*TILE;
      rat.y=(baseZ+sedanMesh.wheel.axles[1])*TILE;
      CITYPLAY.traffic(fastCar,sedanMesh,1/60);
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
      const offer1=CITYPLAY.underCarOffer();
      assert.ok(offer1 && offer1.kind==='carSabotage' && offer1.label.includes('刹车'),
        'rat under stopped traffic car should get brake-cut offer');
      assert.equal(CITYPLAY.sabotageUnderCar(offer1.ref),true,'1st under-car sabotage succeeds');
      assert.ok(car.effect && car.effect.sabotageRev>0 && car.effect.sabotagePending,
        'stopped sabotaged car gives rev warning before lurching');
      // 推进 0.65s 后刹车失灵冲出打滑
      for(let i=0;i<42;i++){
        G.t+=1/60;
        CITYPLAY.traffic(car,sedanMesh,1/60);
      }
      assert.ok(car.effect.brakeFailed && car.effect.slipT>0 && car.speed>5,
        'sabotaged car loses brakes and lurches into runaway skid');
      // 二次破坏 -> 咬破油箱漏油（不直接自燃），拉辣椒屎后才引燃
      G.t+=0.6;
      car.speed=0;
      assert.equal(CITYPLAY.sabotageUnderCar(),true,'2nd under-car sabotage punctures fuel tank');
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
        const pOffer=CITYPLAY.underCarOffer();
        assert.ok(pOffer && pOffer.kind==='carSabotage','hamster under parked car gets sabotage offer');
        assert.equal(CITYPLAY.sabotageUnderCar(pOffer.ref),true,'1st parked-car sabotage succeeds');
        assert.equal(parkedObj._sabotageCount,1,'parked car 1st sabotage cuts wiring');
        assert.equal(parkedObj.broken,false,'1st sabotage does not blow up parked car');
        G.t+=0.6;
        assert.equal(CITYPLAY.sabotageUnderCar(),true,'2nd parked-car sabotage punctures fuel tank');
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
        CITYPLAY.traffic(car,sedanMesh,1/60);
      }
      assert.equal(G.over,false,hero+' jumping onto moving car must NOT die');
      assert.equal(rat.onCar,true,hero+' should land on car hood');
      assert.equal(rat.rideCar,car,hero+' should attach rideCar to moving car');
      assert.ok(Math.abs(rat.jumpY-hoodH)<0.05,hero+' jumpY should match hood height '+hoodH+' got '+rat.jumpY);

      // 车向前移动 + 转向，玩家应随车一起移动
      const beforeX=rat.x,beforeY=rat.y;
      const oldX=car.x,oldZ=car.z,oldYaw=car.yaw;
      car.z+=1.2; car.yaw+=0.15;
      CITYPLAY.carryRider(car,oldX,oldZ,oldYaw,sedanMesh);
      assert.ok(rat.y>beforeY+30,hero+' should be carried forward with moving car');

      // 在车顶上方 clearance 必须为 Infinity（不能被车底净空误压低）
      CONTACT3.beginCars();
      CONTACT3.car(car,sedanMesh,car.yaw);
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
      CONTACT3.beginCars();
      CONTACT3.car(parkedCar,sedanMesh,0);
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

      // 端到端测试：从地面主动跳上正在行驶的车（每帧同步执行 CITYPLAY.traffic，绝不能误判被碾死！）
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
        CITYPLAY.traffic(movingCar,sedanMesh,1/60);
        if(rat.onCar) break;
      }
      assert.equal(G.over,false,hero+' jumping onto moving car from ground must NOT be judged crushed');
      assert.equal(rat.onCar,true,hero+' jumping onto moving car from ground lands on car');
      assert.equal(rat.rideCar,movingCar,hero+' riding moving car attaches rideCar');
    }

    // ---------------------------------------------------------
    // 5. 卡皮巴拉：不能钻车底；首撞撞飞且距离随车速递增；短时再撞必死；恢复后再撞继续撞飞
    // ---------------------------------------------------------
    {
      resetState('capybara');
      const stopped=makeTrafficCar(baseX,baseZ,0,0);
      activeTraffic=[{car:stopped,mesh:sedanMesh}];
      CONTACT3.beginCars();
      CONTACT3.car(stopped,sedanMesh,0);
      // 卡皮巴拉不能钻车底，也不能触发车底破坏
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      assert.equal(CITYPLAY.underCar(),null,'capybara cannot underCar');
      assert.equal(CITYPLAY.underCarOffer(),null,'capybara gets no under-car sabotage offer');
      assert.equal(CITYPLAY.sabotageUnderCar(),false,'capybara cannot sabotageUnderCar');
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
        CITYPLAY.traffic(car,sedanMesh,1/60);
        assert.equal(G.over,false,'capybara survives 1st hit at speed '+speed);
        assert.ok(rat.carFling && rat.jumpVy>0,'capybara is launched into air on 1st hit');
        assert.ok(rat.carBatteredUntil>G.t,'capybara enters battered window');
        const distSpec=rat.carFling.dist;
        // 同一辆车 0.1s 后不会因同一帧/同一次接触重复秒杀
        G.t+=0.1;
        CITYPLAY.traffic(car,sedanMesh,1/60);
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
      CITYPLAY.traffic(car1,sedanMesh,1/60);
      assert.equal(G.over,false,'capybara survives 1st hit from car1');
      // 0.3s 后被 car2 撞到（仍在 battered 窗口内）
      G.t+=0.3;
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0; rat.jumpVy=0;
      CITYPLAY.traffic(car2,sedanMesh,1/60);
      assert.equal(G.deathBy,'car','capybara hit again immediately must die');

      // 超过 battered 恢复时间后再次被撞 -> 重新判定为首撞（撞飞不死）
      resetState('capybara');
      const car3=makeTrafficCar(baseX,baseZ,6.5,0);
      activeTraffic=[{car:car3,mesh:sedanMesh}];
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      CITYPLAY.traffic(car3,sedanMesh,1/60);
      assert.equal(G.over,false,'capybara survives initial hit');
      G.t=rat.carBatteredUntil+0.5;
      car3.speed=6.5;
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0; rat.jumpVy=0;
      CITYPLAY.traffic(car3,sedanMesh,1/60);
      assert.equal(G.over,false,'capybara recovers after battered window and survives new 1st hit');
    }

    // ---------------------------------------------------------
    // 6. 旧版 G.cars (carHitRat) 同步一致行为校验
    // ---------------------------------------------------------
    {
      resetState('rat');
      activeTraffic=[];
      const legacyCar={x:baseX*TILE,y:baseZ*TILE,w:58,h:27,dir:0,speed:300,kind:'sedan',crashed:false};
      G.cars=[legacyCar];
      // 跳在车顶上方 -> 安全
      rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0.95;
      carHitRat();
      assert.equal(G.over,false,'legacy car: rat jumped onto car survives');
      // 低速车 -> 安全
      legacyCar.speed=60; rat.jumpY=0;
      carHitRat();
      assert.equal(G.over,false,'legacy car: low-speed car does not kill');
      // 高速车但处于底盘中心（两轮之间）-> 安全
      legacyCar.speed=300; rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0;
      carHitRat();
      assert.equal(G.over,false,'legacy car: rat centered between wheels survives');
      // 卡皮巴拉首撞撞飞、紧接着再撞死
      resetState('capybara');
      const lc1={x:baseX*TILE,y:baseZ*TILE,w:58,h:27,dir:0,speed:260,kind:'sedan',crashed:false};
      const lc2={x:baseX*TILE,y:baseZ*TILE,w:58,h:27,dir:0,speed:260,kind:'sedan',crashed:false};
      G.cars=[lc1];
      rat.x=baseX*TILE; rat.y=baseZ*TILE;
      carHitRat();
      assert.equal(G.over,false,'legacy car: capybara survives 1st hit');
      assert.ok(rat.carFling && rat.carBatteredUntil>G.t,'legacy car: capybara gets flung on 1st hit');
      G.t+=0.3; G.cars=[lc2]; rat.x=baseX*TILE; rat.y=baseZ*TILE; rat.jumpY=0;
      carHitRat();
      assert.equal(G.deathBy,'car','legacy car: capybara dies on immediate 2nd hit');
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
  } finally {
    CL3.nearCars=origNearCars;
  }
})();
