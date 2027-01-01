// node tools/checks/verify_wildlife.cjs tools/checks/check_recovery.js
(()=>{
  'use strict';
  let activeTraffic=[];
  const {baseX,baseZ,resetState,makeTrafficCar,sedanMesh,restore}=vehicleScene(()=>activeTraffic);
  try {
    // 救援车可能在道路模型加载前爆炸。没有标线可取样时仍需生成实际坑面。
    {
      resetState();
      RoadDamage.blast({x:baseX,z:baseZ,base:0,scope:'street'},2,1);
      assert.ok(RoadCuts.craterAt(baseX,baseZ,0),'老城路面应保留爆炸产生的弹坑');
      RoadDamage.reset();
    }

    // 同一辆车在行驶中接住玩家与附着物，停车时允许钻底破坏，起步后故障打断拖运。
    {
      resetState();
      const wreck={x:baseX*TILE,y:baseZ*TILE,w:120,h:50,yaw:0,crashed:true};
      Response3.crash(wreck);
      const tick=()=>{G.t+=1/30;Response3.update(1/30);};
      for(let i=0;i<75;i++)tick();
      const v=G.cars.find(c=>c.kind==='flatbed');
      assert.ok(v?.speed>0,'进场车应在行驶');
      const anchor=RigidSupport.point(v.pose,0,Flatbed.TRUCK_SPEC.bed.top,-.6);
      rat.x=anchor.x*TILE;rat.y=anchor.z*TILE;
      rat.jumpY=anchor.y-playerGround()+.05;rat.jumpVy=-1.2;
      updateJump(1/30);
      assert.equal(rat.ride?.car,v,'落在板面上应能随车移动');
      const pile={x:rat.x,y:rat.y,floor:0};
      landOnSupport(pile);
      const z=rat.ride.lz;
      for(let i=0;i<145;i++){
        tick();followPileSupport(pile);
        CONTACT3.resolve(rat,8);syncCarSupportAfterMove();
        assert.equal(rat.ride?.car,v,'倒车或停止时不把玩家挤下车板');
        const pt=RigidSupport.point(v.pose,0,Flatbed.TRUCK_SPEC.bed.top,z);
        assert.ok(Math.hypot(pt.x-rat.x/TILE,pt.z-rat.y/TILE,pt.y-playerGround()-rat.jumpY)<.003);
        assert.ok(Math.hypot(pt.x-pile.x/TILE,pt.z-pile.y/TILE,pt.y-pile.deckY)<.003);
      }
      assert.equal(v.speed,0);
      playerSupport();
      const under=RigidSupport.point(v.pose,0,0,0);
      rat.x=under.x*TILE;rat.y=under.z*TILE;rat.jumpY=rat.jumpVy=0;
      CONTACT3.resolve(rat,8);
      const offer=TrafficContact.underCarOffer();
      assert.ok(offer?.label.includes('刹车线')&&offer.ref.car===v);
      assert.ok(TrafficContact.sabotageUnderCar(offer.ref)&&v.brakeCut&&!v.brakeFailed);
      for(let i=0;i<17;i++)tick();
      const next=TrafficContact.underCarOffer();
      assert.ok(next?.label.includes('油箱')&&TrafficContact.sabotageUnderCar(next.ref));
      assert.ok(v.fuelLeaking&&v.brakeCut&&!v.burning);
      rat.x+=9*TILE;
      const slips=G.carSlips;
      for(let i=0;i<540&&!v.crashed;i++)tick();
      assert.ok(v.brakeFailed&&v.crashed&&!wreck.towed,'带着断线故障离场应失控并中断清障');
      assert.equal(G.carSlips,slips+1,'同一次刹车失灵只算一次');
      Response3.reset();
      assert.ok(v.lost&&!G.cars.includes(v),'重置时释放清障车和支撑关系');
    }

    // B03 & B04: 坡道免跳走入、驾驶室边角不滑落、且在 SpawnView 1.6s 扫视历史内延迟派车
    {
      resetState();
      Response3.reset();
      const origVis=SpawnView.visible;
      SpawnView.visible=()=>true;
      const wreck={x:baseX*TILE,y:baseZ*TILE,w:120,h:50,yaw:0,crashed:true};
      Response3.crash(wreck);
      try{
        for(let i=0;i<90;i++){G.t+=1/30;Response3.update(1/30);}
        assert.ok(!G.cars.some(c=>c.kind==='flatbed'),'镜头近期扫过的路口应延迟派发板车');
      }finally{
        SpawnView.visible=origVis;
      }
      for(let i=0;i<90&&!G.cars.some(c=>c.kind==='flatbed');i++){G.t+=1/30;Response3.update(1/30);}
      const fb=G.cars.find(c=>c.kind==='flatbed');
      assert.ok(fb,'离开扫视区后应正常派出板车');
      for(let i=0;i<420;i++){G.t+=1/30;Response3.update(1/30);if(fb.speed===0&&fb.pose.ramp.run>1.4)break;}
      assert.ok(fb.speed===0&&fb.pose.ramp.run>1.4,'板车应在 14 秒内停稳并展开斜坡');
      // 1. 免跳走上斜坡脚部（curJumpY = 0, jumpVy = 0）
      const rampPt=RigidSupport.point(fb.pose.ramp.hinge,0,0,-fb.pose.ramp.run*.92);
      const rSup=TrafficContact.carSupportAt(rampPt.x,rampPt.z,playerGround(),0,0,null);
      assert.ok(rSup?.car===fb&&rSup.hinge,'无需跳跃即可踏上展开的板车斜坡');
      // 2. 驾驶室边角（lz = bed.front, lx = ±bed.half）不应被驾驶室顶遮蔽而丢失板面支撑
      const cornerPt=RigidSupport.point(fb.pose,Flatbed.TRUCK_SPEC.bed.half-.05,Flatbed.TRUCK_SPEC.bed.top,Flatbed.TRUCK_SPEC.bed.front-.02);
      const cSup=TrafficContact.carSupportAt(cornerPt.x,cornerPt.z,playerGround(),cornerPt.y-playerGround(),0,null);
      assert.ok(cSup?.car===fb&&Math.abs(cSup.absTop-cornerPt.y)<.03,'驾驶室边角仍应稳固落在车板高度而非驾驶室顶');
      Response3.reset();
    }
    // 板车打滑碰撞检测：撞墙/撞车/撞残骸时立刻碰撞停住，绝不穿模
    // ---------------------------------------------------------
    {
      // 板车打滑撞到旁边行驶/停靠的交通车 -> 碰撞停住且撞毁对方，不直接穿过去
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
        G.poops=[{x:baseX*TILE,y:poopZ*TILE,floor:0,r:24,grip:2,slipChance:1,fromRat:true,type:'normal',fresh:1}];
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
        for(let i=0;i<120;i++){G.t+=1/30;Response3.update(1/30);}
        const flatbed=CITYDAMAGE.parkedWrecks().find(w=>w.kind==='flatbed');
        assert.ok(flatbed?.exploded && flatbed.responding && !flatbed.towed,'爆炸的板车须留下残骸并派车清理');
        assert.equal(flatbed.len,7);
        assert.ok(Number.isFinite(flatbed.yaw));
      } finally {
        Math.random=origRandom;
        Response3.reset();
      }

      // 板车打滑撞到街道旁建筑/墙体 -> 在墙前撞停，不穿入墙体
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
          G.poops=[{x:wallRoadX*TILE,y:pZ*TILE,floor:0,r:24,grip:2,slipChance:1,fromRat:true,type:'normal',fresh:1}];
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
    // 洒水车等所有车辆出事故均统一接入板车拖走机制
    // ---------------------------------------------------------
    {
      // CL3 洒水车 (waterTruck) / 水泥罐车 (concreteMixer) / 巴士 (bus) / 救护车 (ambulance) 出事故均由板车拖走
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
          // 按游戏帧顺序先推进火场，否则油罐车爆炸的外围火点会让工人持续避火。
          TideFire.tick(1);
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
            if(kind==='sedan'&&!lifted){
              const truck=R3.scene.getObjectByName('service:flatbed');
              const refresh=()=>{Response3.update(1/30);WRECK3.update(0);};
              G.inBuilding={id:'truck-check',level:0,building:{}};
              try{
                refresh();
                assert.ok(truck.visible&&truck.parent.visible&&shell.visible&&shell.count,'门内应同时看到板车和载荷');
                const inside=new THREE.Matrix4();
                shell.getMatrixAt(0,inside);
                assert.ok(inside.equals(pose),'门内观察不改变载荷姿态');
                G.inBuilding.level=1;
                refresh();
                assert.ok(!truck.parent.visible&&!shell.visible,'换层时板车与载荷一同隐藏');
                G.inBuilding.level=0;
                refresh();
                assert.ok(truck.parent.visible&&shell.visible,'回到临街层后恢复原车和载荷');
              }finally{
                G.inBuilding=null;
                Response3.update(0);
                WRECK3.update(0);
              }
            }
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
      const topAt=(x,z)=>wreck.chassis.sections.find(b=>Math.abs(x-b.x)<=b.w*.5&&Math.abs(z-b.z)<=b.d*.5).high;
      function rideWreck(){
        const pose=wreck.tow;
        if(!pile){
          const p=RigidSupport.point(pose,.14,topAt(.14,-.18),-.18),tail=RigidSupport.point(pose,-.11,topAt(-.11,-.28),-.28);
          rat.x=p.x*TILE;rat.y=p.z*TILE;rat.jumpY=p.y-playerGround();
          syncCarSupportAfterMove();
          assert.equal(rat.ride?.car,wreck,'牵引时可以落在残骸顶面');
          pile={x:tail.x*TILE,y:tail.z*TILE,floor:0};
          landOnSupport(pile);
        }
        followPileSupport(pile);
        const boxes=[];
        CONTACT3.vehicles.collect(boxes,[],pose.x-1,pose.z-1,pose.x+1,pose.z+1,-2,6);
        const shell=boxes.filter(b=>b.carRef===wreck);
        assert.ok(shell.length,'装载中的残骸保留独立碰撞');
        function attached(x,y,z,u,v){
          const {lx,h,lz}=RigidSupport.local(pose,x,y,z);
          assert.ok(Math.hypot(lx-u,h-topAt(u,v),lz-v)<.001,'承载点相对车架发生漂移');
          assert.ok(shell.some(b=>Math.abs(ContactMath.upperSide(b,x,z)-y)<.001),'落脚面和碰撞面必须重合');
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
      for(const retire of [false,true]){
        resetState();
        RoadDamage.reset();
        rat.x=(baseX+9)*TILE;
        const lostCar=makeTrafficCar(baseX,baseZ,3);
        activeTraffic=[{car:lostCar,mesh:sedanMesh}];
        TrafficContact.crashTraffic(lostCar,sedanMesh,true,'boom');
        const lostLoad=lostCar.effect;
        explodeCar(lostLoad);G.fires=[];
        let released=null,dropY,landed=false,retiredAt;
        for(let i=0;i<1500&&!landed;i++){
          G.t+=1/30;
          Response3.update(1/30);WRECK3.update(1/30);
          const p=lostLoad.tow;
          if(!G.poops.length&&p?.align===1&&Math.hypot(p.x-baseX,p.z-baseZ)>10){
            G.poops.push({x:p.x*TILE,y:(p.z+1.3)*TILE,r:24,grip:2,slipChance:1,fresh:1,floor:0,fromRat:true,type:'normal'});
          }
          if(!released&&p&&Response3.stats().truckSkids){
            released={x:p.x,z:p.z};dropY=p.y;
          }
          if(!released)continue;
          if(retire&&retiredAt==null){
            const truck=G.cars.find(v=>v.kind==='flatbed');
            if(Math.abs(truck.angle)>.05||truck.crashed){
              if(!truck.crashed)crashCar(truck,'car');
              explodeCar(truck);
              retiredAt=i;
            }
          }
          const current=p||lostLoad.rest;
          assert.ok(Math.hypot(current.x-released.x,current.z-released.z)<.1,'打滑时车壳跳回了出事点');
          if(!p){
            assert.ok(Math.hypot(current.x-lostCar.x,current.z-lostCar.z)<.01,'路网与车壳必须使用同一落点');
            landed=true;
          }
        }
        assert.ok(landed&&!lostLoad.towed,'打滑后应在新落点重新等待救援');
        // 自然打滑也可能撞墙爆炸。按现场有无承托区分落地和叠放，主动撞毁必须覆盖叠放。
        const carrier=lostLoad.underWreck;
        if(retire)assert.ok(retiredAt!=null&&carrier?.exploded,'带载转向后二次撞毁，载荷仍在承运车上方');
        if(!carrier)assert.ok(lostLoad.rest.y<dropY-.4,'板车滑出后残骸应落地');
        else{
          assert.ok(carrier.kind==='flatbed'&&carrier.rest,'承托来自实际留在现场的板车残骸');
          let contact=-Infinity;
          for(let i=0;i<60;i++){
            WRECK3.update(1/30);
            const lower=VehicleSupport.wreckParts(carrier,[]);
            contact=-Infinity;
            for(const a of VehicleSupport.wreckParts(lostLoad,[]))for(const b of lower)
              contact=Math.max(contact,ContactMath.verticalLift(a,b));
            assert.ok(contact<.0001,'爆炸弹跳和回落时两副车壳不能穿透 '+contact);
          }
          assert.ok(Math.abs(contact)<.001,'停稳后上车应由下车实际承载 '+contact);
          const start=lostLoad.rest.y;
          carrier.towed=true;
          WRECK3.update(1/30);
          assert.ok(lostLoad.rest.y<start&&lostLoad.rest.y>start-.1,'下层拖走后上层从原高度开始下落');
          for(let i=0;i<30;i++)WRECK3.update(1/30);
          assert.ok(!lostLoad.underWreck&&lostLoad.rest.y<dropY-.4,'失去承托的上车应落地');
        }
        activeTraffic=[];
        Response3.reset();
      }
      // If traffic blocks the approach, the load timer alone must not move the wreck.
      resetState();
      const stranded={x:baseX*TILE,y:baseZ*TILE,crashed:true,exploded:true,w:120,h:50,yaw:0};
      Response3.crash(stranded);
      const near=CL3.nearCars,previousView=CL3.inView;
      try{
        CL3.inView=()=>true;
        for(let i=0;i<30;i++){G.t++;Response3.update(1);}
        assert.ok(!G.cars.length&&!stranded.tow&&!stranded.towed&&!Response3.stats().workers,
          '所有进场位置都在镜头内时不能生成、装车或清场');
        CL3.inView=()=>false;
        G.t++;Response3.update(1);
        assert.equal(G.cars[0]?.kind,'flatbed','从视野外进场并登记为本局车辆');
        const incoming=G.cars[0];
        assert.ok(Math.hypot(incoming.x-stranded.x,incoming.y-stranded.y)>10*TILE);
        CL3.inView=()=>true;
        CL3.nearCars=(x,z,r,fn)=>fn(makeTrafficCar(x,z,0),sedanMesh);
        let stopped;
        for(let i=0;i<42;i++){
          G.t++;Response3.update(1);
          const blocks=[];
          Response3.blocks(blocks);
          if(!stopped && blocks.length>=3)stopped=blocks.slice(1);
          assert.equal(G.cars[0],incoming,'不能把可见的堵车换成另一辆');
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
        CL3.inView=()=>false;
        G.t++;Response3.update(1);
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
        assert.equal(G.cars.length,0,'退场后撤销原车登记');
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

      // 停放重型车/巴士/洒水车 (CITYDAMAGE) 损毁后也生成可拖残骸并被板车拖走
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

      // 老城三格宽街道（贴路缘斜停 / 甩上人行道）与新城斜路：正常进退全程轮胎不得压上人行道
      {
        if(!CR3.pavingReady())CR3.build(R3.scene,CITY3D);
        if(!CL3.roadAxes(baseX,baseZ,0).length)CL3.build(R3.scene,CITY3D);
        assert.ok(CL3.roadAxes(baseX,baseZ,0).length>0,'路网就绪后应能查询老城道路中线');
        const checkAllTiresOnRoad=(v,base,label)=>{
          const p=v.pose,s=Math.sin(p.yaw),c=Math.cos(p.yaw);
          for(const w of Flatbed.TRUCK_SPEC.wheels){
            const edge=w.x+Math.sign(w.x)*w.tire*.5;
            const wx=p.x+c*edge+s*w.z,wz=p.z-s*edge+c*w.z;
            assert.ok(VehicleRoad.carriage(wx,wz,base),
              label+' 轮胎越出车行道: '+JSON.stringify({wx,wz,base,yaw:p.yaw,lx:v.lx,lz:v.lz}));
          }
        };
        for(const [label,offset,yaw] of [
          ['老城贴路缘斜停',-1.35,.35],
          ['老城甩上人行道',-1.85,-.5]
        ]){
          resetState('rat');
          Response3.reset();
          rat.x=(baseX+18)*TILE;rat.y=baseZ*TILE;
          const curbWreck={kind:'sedan',x:(baseX+offset)*TILE,y:baseZ*TILE,w:3.2*TILE,h:1.3*TILE,deckY:0,yaw,crashed:true};
          Response3.crash(curbWreck);
          let frames=0;
          for(let i=0;i<900&&!curbWreck.towed;i++){
            G.t+=1/15;Response3.update(1/15);
            const fb=G.cars.find(c=>c.kind==='flatbed');
            if(fb&&!fb.sliding&&!fb.crashed){
              frames++;
              checkAllTiresOnRoad(fb,0,label);
            }
          }
          assert.ok(frames>40&&curbWreck.towed,label+' 应在不压人行道的前提下完成清障: '+[frames,curbWreck.towed]);
          Response3.reset();
        }

        // 新城斜向道路：对齐路网真实切向，全程轮胎保持在 CR3 车行道内
        let mx=null,mz=null,myaw=0,mwidth=0;
        outerAngled: for(const r of CITY3D.roads){
          if(r.legacy||r.elevated||r.closed||!r.points||r.points.length<2||(r.width||0)<3.2)continue;
          const mid=r.points[r.points.length>>1];
          if(RoadDesign.inOldCity(mid.x,mid.z)||!CR3.carriageAt(mid.x,mid.z))continue;
          const ny=CITYGAME.groundYAt(mid.x*TILE,mid.z*TILE);
          const ax=CL3.roadAxes(mid.x,mid.z,ny)[0];
          if(!ax||Math.abs(Math.sin(ax.yaw*2))<=.35)continue;
          const s=Math.sin(ax.yaw),c=Math.cos(ax.yaw);
          const clear=dir=>{
            for(let d=0;d<=24;d+=3)if(!VehicleRoad.carriage(ax.x+s*d*dir,ax.z+c*d*dir,ny))return false;
            return true;
          };
          if(clear(1)||clear(-1)){mx=ax.x;mz=ax.z;myaw=ax.yaw;mwidth=ax.width;break outerAngled;}
        }
        assert.ok(mx!=null,'应找到新城斜向路段用于测试');
        {
          resetState('rat');
          Response3.reset();
          const ny=CITYGAME.groundYAt(mx*TILE,mz*TILE);
          const off=mwidth*.5-.4;
          const wx=mx+Math.cos(myaw)*off,wz=mz-Math.sin(myaw)*off;
          rat.x=(mx+26)*TILE;rat.y=(mz+26)*TILE;
          const angledWreck={kind:'sedan',x:wx*TILE,y:wz*TILE,w:3.2*TILE,h:1.3*TILE,deckY:ny,yaw:myaw+.4,crashed:true};
          Response3.crash(angledWreck);
          let frames=0;
          for(let i=0;i<900&&!angledWreck.towed;i++){
            G.t+=1/15;Response3.update(1/15);
            const fb=G.cars.find(c=>c.kind==='flatbed');
            if(fb&&!fb.sliding&&!fb.crashed){
              frames++;
              checkAllTiresOnRoad(fb,ny,'新城斜路');
            }
          }
          assert.ok(frames>40&&angledWreck.towed,'新城斜路应沿真实切向完成清障且不压人行道: '+[frames,angledWreck.towed]);
          Response3.reset();
        }
      }

      // 消防车与板车非易爆化验证：
      // 1) isVolatileServiceCar 仅保留救护车；
      // 2) 消防车撞毁如洒水车爆水灭火且不起火；
      // 3) 板车压屎按概率检定（高随机数不打滑），且在宽阔空地滑停不自动起火。
      {
        assert.equal(isVolatileServiceCar({kind:'ambulance'}),true,'救护车仍为易爆特种车');
        assert.equal(isVolatileServiceCar({kind:'fireTruck'}),false,'消防车不应属于 isVolatileServiceCar');
        assert.equal(isVolatileServiceCar({type:'fireTruck'}),false,'CL3 消防车不应属于 isVolatileServiceCar');
        assert.equal(isVolatileServiceCar({kind:'flatbed'}),false,'板车不应属于 isVolatileServiceCar');

        // 消防车撞毁：不起火，爆水扑灭周边火势并留下湿润区
        resetState('rat');
        Response3.reset();
        CITYDAMAGE.reset();
        TideFire.light({x:baseX,z:baseZ,base:0,scope:'street'},26,true,0,true);
        assert.ok(G.fires.length>=1,'测试前现场应有明火');
        const ftCar=makeTrafficCar(baseX,baseZ,9.5,0,'fireTruck');
        const ftMesh=RoadFleet.fleet.fireTruck;
        activeTraffic=[{car:ftCar,mesh:ftMesh}];
        assert.equal(TrafficContact.crashTraffic(ftCar,ftMesh,true,'wall'),true,'消防车高速撞墙');
        assert.equal(ftCar.effect.burning,0,'消防车撞毁不应起火');
        assert.equal(G.fires.length,0,'消防车撞毁爆水应扑灭周边明火');
        assert.ok(CITYDAMAGE.utilities().wetZones.length>=1,'消防车撞毁应生成地面湿润区');
        activeTraffic=[];
        Response3.reset();
        CITYDAMAGE.reset();

        // 板车压屎概率检定（未命中概率时不打滑）+ 空地滑停不起火不爆炸
        let openX=null,openZ=null,openYaw=0;
        for(const r of CITY3D.roads){
          if(r.legacy||r.elevated||r.closed||!r.points||r.points.length<2||(r.width||0)<5)continue;
          for(let k=1;k<r.points.length;k++){
            const a=r.points[k-1],b=r.points[k];
            if(Math.hypot(b.x-a.x,b.z-a.z)<36)continue;
            const mx=(a.x+b.x)*.5,mz=(a.z+b.z)*.5;
            if(RoadDesign.inOldCity(mx,mz))continue;
            const ny=CITYGAME.groundYAt(mx*TILE,mz*TILE);
            const ax=CL3.roadAxes(mx,mz,ny)[0];
            if(!ax)continue;
            const s=Math.sin(ax.yaw),c=Math.cos(ax.yaw);
            let ok=true;
            for(let d=-26;d<=26&&ok;d+=4){
              const tx=ax.x+s*d,tz=ax.z+c*d;
              if(!VehicleRoad.carriage(tx,tz,ny)||CITY3D.isSea(tx+c*6,tz-s*6)||CITY3D.isSea(tx-c*6,tz+s*6))ok=false;
            }
            if(!ok)continue;
            if(CONTACT3.vehicleBlocked((ax.x+s*10)*TILE,(ax.z+c*10)*TILE,8.5*TILE,2.6)||
               CONTACT3.vehicleBlocked((ax.x-s*10)*TILE,(ax.z-c*10)*TILE,8.5*TILE,2.6))continue;
            openX=ax.x;openZ=ax.z;openYaw=ax.yaw;break;
          }
          if(openX!=null)break;
        }
        assert.ok(openX!=null,'应找到开阔路面用于板车空地滑停测试');
        const origR=Math.random;
        try {
          resetState('rat');
          Response3.reset();
          activeTraffic=[];
          const ny=CITYGAME.groundYAt(openX*TILE,openZ*TILE);
          const s0=Math.sin(openYaw),c0=Math.cos(openYaw);
          rat.x=(openX+c0*24)*TILE;rat.y=(openZ-s0*24)*TILE;
          const wOpen={kind:'sedan',x:openX*TILE,y:openZ*TILE,w:58,h:27,deckY:ny,yaw:openYaw,crashed:true};
          Response3.crash(wOpen);
          let fb=null;
          for(let i=0;i<120&&!fb;i++){
            G.t+=1/30;Response3.update(1/30);
            fb=G.cars.find(v=>v.kind==='flatbed');
          }
          assert.ok(fb,'开阔路段应正常派出板车');
          const s=Math.sin(fb.yaw),c=Math.cos(fb.yaw);
          // 1. 概率未过（Math.random = 0.95 > slipChance 0.40）：碾过屎堆不打滑，消耗抓地力
          const p1x=fb.pose.center.x-s*3,p1z=fb.pose.center.z-c*3;
          const pooNoSkid={x:p1x*TILE,y:p1z*TILE,deckY:ny,floor:0,r:24,grip:2,fromRat:true,type:'normal',fresh:1,trailGroup:9991};
          G.poops=[pooNoSkid];
          Math.random=()=>0.95;
          for(let i=0;i<45;i++){G.t+=1/30;Response3.update(1/30);}
          assert.equal(Response3.stats().truckSkids,0,'板车压屎未通过概率检定时不应打滑');
          assert.equal(pooNoSkid.grip,1,'未打滑碾过也应消耗屎堆抓地层');

          // 2. 概率命中（Math.random = 0.05 < slipChance）：在空地打滑停下，绝不自动起火爆炸
          while(fb.lz>13.5&&!fb.crashed){G.t+=1/30;Response3.update(1/30);}
          const p2x=fb.pose.center.x-s*2.5,p2z=fb.pose.center.z-c*2.5;
          G.poops=[{x:p2x*TILE,y:p2z*TILE,deckY:ny,floor:0,r:24,grip:2,fromRat:true,type:'chili',fresh:1,trailGroup:9992}];
          Math.random=()=>0.05;
          let slidStopped=false;
          for(let i=0;i<90;i++){
            G.t+=1/30;Response3.update(1/30);
            if(fb.crashed){slidStopped=true;break;}
          }
          assert.equal(Response3.stats().truckSkids,1,'概率检定命中时板车应正常打滑');
          assert.ok(slidStopped,'板车空地打滑结束后应停下');
          assert.equal(fb.hitKind,undefined,'开阔处打滑不应撞到任何障碍');
          assert.equal(fb.burning,0,'板车在空地滑停（未撞障碍）即使踩辣屎也不应自动起火');
          assert.ok(!fb.exploded,'板车在空地滑停不应爆炸');
          for(let i=0;i<60;i++){G.t+=1/30;Response3.update(1/30);}
          const retiredFb=CITYDAMAGE.parkedWrecks().find(w=>w.kind==='flatbed');
          assert.ok(retiredFb && !retiredFb.exploded && retiredFb.burning===0,
            '空地滑停抛锚的板车应退场转为未爆炸残骸等待清运');
        } finally {
          Math.random=origR;
          Response3.reset();
          CITYDAMAGE.reset();
        }
      }
    }
  } finally {
    restore();
  }
})();
