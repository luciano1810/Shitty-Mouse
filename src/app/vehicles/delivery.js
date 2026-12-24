// 日常配送车流。车辆始终归载具系统，骑手下车后由 NPC 更新驱动。
const DeliveryTraffic=(()=>{
  const {gap,now,tell,emitNews,available,groundAt,openSpot,isRoad,playing,visible}=StreetScene;
  const {spawnDeliveryNpc, spawnCleanerFor, isVisibleToPlayer, isRiderBusy, releaseTempNpc, releaseRider, dismount} = DeliveryCrew;
  const makeModel=StreetModels.modelFactory('街头配送 · ');
  let root;
  const {sound,addFX,updateFX,dropFood,clear}=StreetScene.effects(()=>root,{
    gain:.58,foodLimit:90,scatter:70,fxLimit:96
  });
  const T=TILE,P=Math.PI,TAU2=P*2;
  const makeEbikeMesh=deliveryModel(makeModel);
  const {pickEbikeTurn,ebikePathClear,yieldEbike,rideClear,chooseRide}=
    deliveryRoute(T,isRoad,openSpot,npcPassable);
  const ebikes=[];
  let nextEbikeT=0,nextOrganicCrashT=0,ebikeSeq=0;
  function reset(){
    clear();
    if(root)root.removeFromParent();
    root=null;
    for(const eb of ebikes)removeEbike(eb,true);
    DeliveryCrew.reset();
    ebikes.length=0;
    ebikeSeq=0;
    nextEbikeT=now()+6;
    nextOrganicCrashT=now()+28+Math.random()*18;
  }
  const EBIKE_LINES=['我的好评率！！','还有两分钟超时！！','这单白跑了啊！！','顾客千万别给差评！！','我汤洒了啊啊啊！！'];
  const DRIVER_LINES=['外卖小哥看路啊！！','别抢道啊老兄！！','我刚洗的车！！','差一点就刹住了！！'];
  // 先在人行道一侧起步，抵达外侧车道后接续原有的骑行状态机。
  const bikeSpace={left:-.51,right:.51,back:-1.05,front:1.05,top:1.95};
  function spawnEbike(opts){
    const spot=opts||SpawnSites.pullout(bikeSpace,RoadFleet.dimensions.ebike);
    if(!spot)return null;
    const brand=opts?.brand||(Math.random()<.5?'yellow':'blue');
    const id=++ebikeSeq;
    const mesh=makeEbikeMesh(brand);
    const baseY=groundAt(spot.x,spot.y);
    mesh.position.set(spot.x/T,baseY,spot.y/T);
    mesh.rotation.y=spot.yaw||0;
    if(!root){
      root=new THREE.Group();
      root.name='潮湾街道 · 外卖配送';
      R3.scene?.add(root);
    }
    root.add(mesh);
    // 正常刷出的外卖骑手一律遵守礼让，绝不无故自撞汽车；仅玩家干预或调试测试显式指定 reckless 时允许冲撞
    const reckless=opts?.reckless===true;
    const baseSpeed=opts?.speed||(reckless?(7.8+Math.random()*1.6):(5.8+Math.random()*1.4));
    const rider=spawnDeliveryNpc('rider',brand,spot.x,spot.y,88000+id*97);
    const eb={
      id,type:'ebike',hp:CITYDAMAGE.strength('scooter'),brand,reckless,heading:spot.yaw||0,destroyed:false,retired:false,
      x:spot.x,y:spot.y,baseY,
      yaw:spot.yaw||0,
      speed:baseSpeed,curSpeed:baseSpeed,turnYaw:null,retryAt:0,pass:null,blockedTime:0,
      route:spot.entry||null,nextRoute:now()+.35,junction:false,mergeAt:0,
      mesh,rider,cleaner:null,
      born:now(),expire:now()+75,
      crashed:false,crashAt:0,skidT:0,skidDir:1,fromRat:false,
      slideVx:0,slideVy:0,shoutCd:now()+4+Math.random()*5,
      phase:Math.random()*TAU2,
      riderUpsetSpoke:false,
      cleanerPhase:null,cleanerStartX:0,cleanerStartY:0,cleanerArriveAt:0,
      cleanedFood:false,righted:false,rightedAt:0,resumed:false
    };
    CONTACT3.vehicles.attach(eb,RoadFleet.dimensions.ebike,impact);
    DeliveryRide.board(eb,rider,T);
    ebikes.push(eb);
    return eb;
  }
  function removeEbike(eb,force=false){
    eb.retired=true;
    CONTACT3.vehicles.detach(eb);
    eb.mesh.removeFromParent();
    releaseRider(eb,force);
    if(eb.cleaner){
      releaseTempNpc(eb.cleaner,force);
      eb.cleaner=null;
    }
  }
  function onRiderDisturbed(n){
    crashEbike(Passengers.riding(n),'disturb',null,null,true);
  }
  function crashEbike(eb,cause='car',hitCar=null,hitMesh=null,fromRat=false){
    if(eb.crashed||eb.retired)return false;
    if(eb.resumed){
      eb.righted=false;eb.rightedAt=0;eb.cleanedFood=false;eb.riderUpsetSpoke=false;
      eb.cleanerPhase=null;eb.resumed=false;
      if(eb.cleaner){releaseTempNpc(eb.cleaner,false);eb.cleaner=null;}
    }
    eb.crashed=true;
    eb.turnYaw=null;eb.retryAt=0;eb.pass=null;eb.blockedTime=0;eb.route=null;eb.mergeAt=0;eb.skidT=0;
    eb.crashAt=now();
    eb.expire=now()+24;
    eb.fromRat=!!(fromRat||eb.fromRat);
    if(!eb.fromRat)nextOrganicCrashT=Math.max(nextOrganicCrashT,now()+45+Math.random()*30);
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    eb.slideVx=fx*eb.curSpeed*T*.35;
    eb.slideVy=fz*eb.curSpeed*T*.35;
    if(eb.mesh?.lid)eb.mesh.lid.rotation.x=-1.65;
    const line=EBIKE_LINES[eb.id%EBIKE_LINES.length];
    dismount(eb,line,fx,fz);
    const nearPlayer=gap(eb,rat)<40*T;
    if(nearPlayer){
      sound(eb,'crash');
      ring(eb.x,eb.y,'#ffb84d',12,135,.4);
      tell(eb,'外卖小哥翻车：'+line,'#ffd24c',17);
    }
    // 飞出 3 个外卖餐盒特效 + 掉落可吃食物
    const foods=['rice','cheese','coffee','banana','chili'];
    for(let i=0;i<3;i++){
      dropFood(eb.x+(Math.random()-.5)*110,eb.y+(Math.random()-.5)*110,foods[(eb.id+i)%foods.length]);
      const boxFx=makeModel('飞出外卖盒_'+eb.brand,(box)=>{
        box(0xf4f4f0,0,0,0,.28,.16,.22);
        box(eb.brand==='yellow'?0xffc61a:0x1e96ff,0,.09,0,.3,.04,.24);
      });
      const ang=eb.yaw+(i-1)*.75,sp=2.8+Math.random()*1.6;
      const sx=eb.x/T,sy=eb.baseY+.85,sz=eb.y/T;
      addFX(boxFx,1.1,(m,u)=>{
        m.position.set(sx+Math.sin(ang)*sp*u,Math.max(eb.baseY+.1,sy+Math.sin(u*P)*1.6-u*.75),sz+Math.cos(ang)*sp*u);
        m.rotation.set(u*7,u*5,u*6);
      });
    }
    // 派出真实 G.npcs 环卫保洁员赶来清理现场
    spawnCleanerFor(eb);
    // 处理被撞汽车
    if(hitCar){
      if(nearPlayer){
        sound(eb,'horn');
        const cx=(hitCar.x>1200||hitCar.x<-200)?hitCar.x:(hitCar.x*T);
        const cy=(hitCar.z!=null)?(hitCar.z*T):hitCar.y;
        if(Number.isFinite(cx)&&Number.isFinite(cy)){
          tell({x:cx,y:cy},DRIVER_LINES[eb.id%DRIVER_LINES.length],'#ff9c5a',15);
        }
      }
      if(hitCar.speed!=null)hitCar.speed=0;
      if('wait' in hitCar)hitCar.wait=Math.max(hitCar.wait||0,2.8);
      if(eb.fromRat&&hitMesh)TrafficContact.crashTraffic(hitCar,hitMesh,true,'impact');
    }
    const spot={x:eb.x,y:eb.y,floor:0};
    if(eb.fromRat||nearPlayer){
      emitNews('ebikeCrash',spot);
      if(eb.fromRat)Comedy.emit('quote',{key:'ebike'});
    }
    return true;
  }
  function onStreet(){
    return playing()&&!G.inBuilding&&!G.floor&&visible();
  }
  function update(dt){
    const live=onStreet();
    if(root)root.visible=live;
    if(!live||G3.paused||dt<=0)return;
    const t=now();
    DeliveryCrew.retire();
    // 保持原有 2–4 辆上限和发车间隔。饭点按城市时钟增派，离开街面后不补车。
    const h=CityTime.hour,cap=h>=11&&h<14||h>=17&&h<20?4:h>=7&&h<9?3:2;
    if(ebikes.length<cap&&t>=nextEbikeT&&!G.inHole){
      spawnEbike();
      nextEbikeT=t+(cap>2?7:11)+Math.random()*6;
    }
    for(let i=ebikes.length-1;i>=0;i--){
      const eb=ebikes[i];
      StreetModels.detail(eb.mesh,gap(eb,rat)/T);
      if(eb.crashed&&eb.rider&&isRiderBusy(eb.rider)){
        eb.expire=Math.max(eb.expire,t+8);
      }
      const farAway=gap(eb,rat)>68*T;
      if(farAway||(t>=eb.expire&&!isVisibleToPlayer(eb)&&(!eb.rider||!isVisibleToPlayer(eb.rider)))){
        removeEbike(eb,false);
        ebikes.splice(i,1);
        continue;
      }
      if(t>=eb.expire)eb.expire=t+4;
      if(eb.crashed){
        if(eb.nextCleaner&&t>=eb.nextCleaner)spawnCleanerFor(eb);
        const elapsed=t-eb.crashAt;
        const u=Math.min(1,elapsed/1.05);
        const nx=eb.x+eb.slideVx*dt*(1-u),ny=eb.y+eb.slideVy*dt*(1-u);
        if(openSpot(nx,ny,12,eb)){eb.x=nx;eb.y=ny;}
        else{eb.slideVx=0;eb.slideVy=0;}
        eb.baseY=groundAt(eb.x,eb.y);
        eb.mesh.position.set(eb.x/T,eb.baseY,eb.y/T);
        const targetRoll=eb.righted?0:1.42;
        const targetLift=eb.righted?0:.18;
        eb.mesh.frame.rotation.z+=(targetRoll-eb.mesh.frame.rotation.z)*Math.min(1,dt*8);
        eb.mesh.frame.position.y+=(targetLift-eb.mesh.frame.position.y)*Math.min(1,dt*8);
        if(eb.righted&&eb.mesh.lid)eb.mesh.lid.rotation.x+=(0-eb.mesh.lid.rotation.x)*Math.min(1,dt*8);
        continue;
      }

      // 正常/赶单巡航或踩屎打滑（含扶正重新骑行后车身与箱盖平滑归位）
      if(eb.mesh.frame.position.y)eb.mesh.frame.position.y+=(0-eb.mesh.frame.position.y)*Math.min(1,dt*8);
      if(eb.mesh.lid&&eb.mesh.lid.rotation.x)eb.mesh.lid.rotation.x+=(0-eb.mesh.lid.rotation.x)*Math.min(1,dt*8);
      if(eb.skidT>0){
        eb.turnYaw=null;eb.retryAt=0;eb.pass=null;eb.blockedTime=0;eb.route=null;eb.mergeAt=0;
        eb.skidT-=dt;
        eb.yaw+=eb.skidDir*dt*4.8;
        eb.mesh.frame.rotation.z=Math.sin(t*24)*.42;
        if(eb.skidT<=0){crashEbike(eb,'poop',null,null,true);continue;}
      }else{
        eb.mesh.frame.rotation.z=Math.sin(t*2.2+eb.phase)*.05*Math.min(1,eb.curSpeed/3);
      }

      // 主动检测前方车辆：正常骑手会刹车避让，只有极少赶单失误（且满足冷却）才会撞车
      let hitCar=null,hitMesh=null,blocker=null,aheadSpd=eb.speed;
      const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw),cars=[];
      const organicAllowed=eb.reckless&&t>=nextOrganicCrashT;
      function inspect(car,mesh,dx,dz,ux,uz,speed,length,width,hitRadius){
        const front=dx*fx+dz*fz,side=dx*fz-dz*fx;
        const along=ux*fx+uz*fz,cross=Math.abs(ux*fz-uz*fx);
        const c={front,side,along,vFront:speed*along,vSide:speed*(ux*fz-uz*fx),
          width:Math.max(1.65,(width*Math.abs(along)+length*cross)/2+.5),
          length:(length*Math.abs(along)+width*cross)/2+.65};
        cars.push(c);
        if(front>0&&front<5.2&&Math.abs(side)<c.width){
          if(!blocker||front<blocker.front)blocker=c;
          aheadSpd=Math.min(aheadSpd,Math.max(0,speed*along*.85));
        }
        const carDist=Math.hypot(dx,dz);
        if(!hitCar&&carDist<hitRadius){
          if(organicAllowed||eb.fromRat||eb.skidT>0){
            hitCar=car;hitMesh=mesh;
          }else if(front>-0.35&&!eb.pass&&!eb.route&&eb.turnYaw===null){
            // 仅对前方/侧前方逼近的汽车刹停（绝不因后方跟车停死）；仅在真正侵入车身内部时才侧向推出
            aheadSpd=0;
            if(carDist<1.25){
              eb.curSpeed=0;
              const pushSide=side>=0?-1:1;
              const px=eb.x+fz*pushSide*12, py=eb.y-fx*pushSide*12;
              if(openSpot(px,py,12,eb)){eb.x=px;eb.y=py;}
            }
          }
        }
      }
      CL3.impactCars(eb.x/T,eb.baseY,eb.y/T,7,(car,mesh)=>{
        if(!car?.active||car.effect?.exploded)return;
        inspect(car,mesh,car.x-eb.x/T,car.z-eb.y/T,Math.sin(car.yaw),Math.cos(car.yaw),
          car.speed||0,car.length3||3.8,car.width3||1.8,1.65);
      });
      if(!hitCar){
        for(const c of G.cars){
          if(!c||c.crashed||c.floor||Math.abs((c.deckY||0)-eb.baseY)>1.12)continue;
          const dx=(c.x-eb.x)/T,dz=(c.y-eb.y)/T;
          if(dx*dx+dz*dz>49)continue;
          const dir=DIRV[c.dir];
          inspect(c,null,dx,dz,dir?.[0]??fx,dir?.[1]??fz,dir?(c.speed||0)/T:0,
            c.w/T||3.8,c.h/T||1.8,2);
        }
      }
      if(hitCar){
        crashEbike(eb,'car',hitCar,hitMesh,eb.fromRat);
        continue;
      }
      const yielding=blocker&&!organicAllowed&&!eb.skidT;
      if(!eb.skidT&&!eb.pass&&!eb.route&&eb.turnYaw===null&&t>=eb.retryAt&&t>=eb.nextRoute&&
         (!blocker||aheadSpd>=.4))chooseRide(eb,cars,blocker,t);
      const stopped=yielding&&!eb.route&&aheadSpd<.4&&!eb.pass&&eb.turnYaw===null;
      eb.blockedTime=stopped?eb.blockedTime+dt:0;
      if(stopped&&t>=eb.retryAt&&(blocker.along<-.5||eb.blockedTime>=1.2)){
        yieldEbike(eb,cars,blocker,t);
        eb.curSpeed=0;
      }
      const targetSpd=eb.route?eb.speed:eb.pass?Math.min(4,eb.speed):yielding?aheadSpd:eb.speed;
      eb.curSpeed+=(targetSpd-eb.curSpeed)*Math.min(1,dt*6);

      const step=Math.min(eb.curSpeed*dt,eb.pass?.left??Infinity)*T;
      let steer=0;
      if(eb.turnYaw!==null){
        // 一次只执行一个转向，车身和骑手共用同一朝向。
        const delta=eb.turnYaw-eb.yaw,limit=4.2*dt;
        if(Math.abs(delta)<=limit){eb.yaw=eb.turnYaw;eb.turnYaw=null;}
        else eb.yaw+=Math.sign(delta)*limit;
        eb.curSpeed=0;
      }else if(t<eb.retryAt){
        eb.curSpeed=0;
      }else if(eb.pass){
        // 侧移期间仍检查新驶入的车辆，不能沿用转向前的空隙。
        if(ebikePathClear(eb,cars,0,step/T,eb.pass.road!==false)){
          eb.x+=fx*step;eb.y+=fz*step;
          eb.pass.left-=step/T;
        }else eb.pass.left=0;
        if(eb.pass.left<1e-6){
          if(eb.yaw>eb.pass.yaw)eb.mergeAt=t+1.6;
          eb.turnYaw=eb.pass.yaw;eb.pass=null;eb.curSpeed=0;
        }
      }else if(eb.route){
        const r=eb.route,delta=LaneChange.step(r,step/T);
        const {side,front,next}=delta;
        if(rideClear(eb,cars,side,front,dt,r.shoulder,r.fromCurb)){
          eb.x+=(fx*front+fz*side)*T;eb.y+=(fz*front-fx*side)*T;
          r.progress=next;
          steer=delta.steer;
        }else{
          eb.curSpeed=0;
          if(!r.fromCurb){eb.route=null;eb.mergeAt=t+.4;}
        }
        if(!eb.route||next>=r.length){
          eb.route=null;eb.nextRoute=t+(eb.mergeAt?.15:eb.reckless?.55:1.2);
        }
      }else if(step>0){
        const nx=eb.x+fx*step,ny=eb.y+fz*step;
        if(openSpot(nx,ny,12,eb)){
          eb.x=nx;eb.y=ny;
        }else{
          if(eb.skidT>0){crashEbike(eb,'wall',null,null,eb.fromRat);continue;}
          eb.mergeAt=0;eb.junction=false;
          eb.turnYaw=pickEbikeTurn(eb,step);
          if(eb.turnYaw===null)eb.retryAt=t+.35;
          eb.curSpeed=0;
        }
      }
      eb.baseY=groundAt(eb.x,eb.y);
      eb.mesh.position.set(eb.x/T,eb.baseY,eb.y/T);
      eb.heading=eb.yaw+steer;
      eb.mesh.rotation.y=eb.heading;
      eb.mesh.frontWheel.rotation.x+=dt*eb.curSpeed*4.2;
      eb.mesh.rearWheel.rotation.x+=dt*eb.curSpeed*4.2;
      DeliveryRide.sync(eb,T);
      if(eb.reckless&&t>=eb.shoutCd&&gap(eb,rat)<18*T){
        eb.shoutCd=t+11;
        if(eb.rider)npcSpeak(eb.rider,'借过借过！还有两分钟超时！',2.2);
      }
      // 玩家踩屎打滑或冲刺撞翻（始终即时响应）
      if(available()){
        if(rat.dashT>0&&gap(rat,eb)<1.85*T){
          crashEbike(eb,'dash',null,null,true);continue;
        }
        if(eb.skidT>0)continue;
        for(const poo of G.poops){
          if(poo&&poo.floor===0&&!poo.trail&&gap(poo,eb)<1.25*T){
            eb.skidT=.55;eb.skidDir=Math.random()<.5?1:-1;eb.fromRat=!!poo.fromRat;
            if(eb.rider)npcSpeak(eb.rider,'卧槽车轮打滑了！！',2.2);
            sound(eb,'slip');
            break;
          }
        }
      }
    }
    updateFX();
  }
  function blocks(users){
    if(G.inBuilding||G.floor)return;
    for(const eb of ebikes){
      if(eb.crashed)continue;
      // 仅仍在车行道内且未长时间卡死的外卖车需要后车礼让；已靠边/上人行道或卡住超 2.5s 的不堵死整条车道
      if(!isRoad(eb.x/T,eb.y/T)||(eb.blockedTime||0)>=2.5)continue;
      const fx=Math.sin(eb.yaw||0),fz=Math.cos(eb.yaw||0);
      const v=(eb.curSpeed||0)*T;
      users.push({x:eb.x,y:eb.y,vx:fx*v,vy:fz*v,radius:0.45*T,height:eb.baseY||0});
    }
  }

  function impact(eb,fromRat,blast,amount){
    if(eb.destroyed)return false;
    // 普通碰撞先摔车。车身沿用电动踏板车的耐久，爆炸会直接报废原车。
    if(!blast){
      eb.hp-=amount;
      if(eb.hp>0){
        if(!eb.crashed)crashEbike(eb,'impact',null,null,fromRat);
        return true;
      }
    }
    if(!eb.crashed)crashEbike(eb,'damage',null,null,fromRat);
    eb.destroyed=true;
    eb.righted=false;
    releaseRider(eb,false);
    return true;
  }
  function spill(p){
    if(!p.fromRat||p.trail||!onStreet()||p.floor!==G.floor)return;
    for(const eb of ebikes){
      if(!eb.crashed&&!eb.skidT&&gap(p,eb)<2.4*T){
        eb.skidT=.5;eb.skidDir=Math.random()<.5?1:-1;eb.fromRat=true;
        tell(eb,'谁在路中间拉屎啊刹不住了！！','#ff9c5a',16);
      }
    }
  }
  function offer(){
    if(!onStreet()||!available())return null;
    let best=null,d=1.85*T;
    for(const eb of ebikes){
      if(eb.crashed)continue;
      const dist=gap(rat,eb);
      if(dist<=2.1*T&&dist<d){
        best={kind:'ebike',ref:eb,x:eb.x,y:eb.y,label:'吓翻外卖电动车',r:2.1*T,
          anchor:{x:eb.x/T,z:eb.y/T,h:1.3,height:1.1,r:.6,base:eb.baseY||0}};
        d=dist;
      }
    }
    return best;
  }
  function use(t){
    return onStreet()&&available()&&crashEbike(t.ref,'use',null,null,true);
  }
  return {ebikes,reset,update,spill,offer,use,blocks,spawn:spawnEbike,onRiderDisturbed};
})();
