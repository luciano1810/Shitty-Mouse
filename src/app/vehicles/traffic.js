// 读取路网车辆位置和车身，处理与玩家及其他实体的接触。每辆车共用一个事故状态。
const TrafficContact=(()=>{
  let generation=0;
  const owners=new WeakMap();
  function bind(car,body){
    car.effect=body;
    owners.set(body,car);
  }
  function relocate(body){
    const car=owners.get(body);
    if(!car||car.effect!==body)return;
    car.x=body.x/TILE;car.z=body.y/TILE;car.y=body.deckY;
    car.yaw=body.yaw;
    if(body.rest){
      if(body.rest.slope!=null)car.slope=body.rest.slope;
      if(body.rest.roll!=null)car.roll=body.rest.roll;
    }
    car._paveY=NaN;
  }
  function vehicleBody(car,mesh){
    if(car.body){
      const c=car.body;
      c.x=car.x*TILE;c.y=car.z*TILE;c.deckY=car.y;c.yaw=car.yaw+(c.skid||0);
      c.speed=car.speed*TILE;c.steer=car.steer;
      return c;
    }
    const ux=Math.sin(car.yaw),uy=Math.cos(car.yaw);
    const body=car.effect || {generation,kind:car.type,color:car.colorHex,claimAsset:car.claimAsset,slipCount:0};
    return Object.assign(body,{x:car.x*TILE,y:car.z*TILE,w:mesh.len*car.scale*TILE,h:mesh.wid*car.scale*TILE,
      wheel:mesh.wheel,scale:car.scale,deckY:car.y,yaw:car.yaw,dir:(Math.round(Math.atan2(uy,ux)*2/Math.PI)+4)%4,
      speed:car.speed*TILE,vx:ux*car.speed*TILE,vy:uy*car.speed*TILE});
  }
  function crashTraffic(car,mesh,fromRat,cause='impact'){
    if(!car.active || car.effect?.tow || G.pursuit && !fromRat)return false;
    if(car.effect?.crashed){
      if(!car.effect.exploded && (cause==='car'||cause==='boom'||cause==='fire')){
        car.effect.ratCrash=!!(fromRat || car.effect.ratCrash);
        crashCar(car.effect,cause);
        return true;
      }
      return false;
    }
    const body=vehicleBody(car,mesh);
    body.impactSpeed=Math.max(body.impactSpeed||0,car.speed*TILE);
    body.ratCrash=!!(fromRat || body.ratCrash);
    bind(car,body);
    car.speed=0;
    crashCar(body,cause);
    return true;
  }
  // 冲刺撞到行驶中车辆：不再直接秒炸，改为急刹或打滑失控，取决于当前车速。
  function nudgeTraffic(car,mesh,fromRat){
    if(!car.active || !mesh || G.pursuit && !fromRat)return false;
    const body=vehicleBody(car,mesh);
    if(!body.crashed)bind(car,body);
    return nudgeBody(body,fromRat,car,mesh);
  }
  function nudgeBody(body,fromRat,car,mesh){
    if(body.exploded)return false;
    const p={x:body.x/TILE,z:body.y/TILE,base:body.deckY,y:body.deckY+.45,scope:'street'};
    if(body.crashed){
      sfx.hitBreak();
      if(body.burning>0){
        body.burning=Math.max(.35,body.burning-.45);
        WRECK3.scatter(p,'fire',8,1.0);
        addText(body.x,body.y-32,'火势加大！','#ff8a42',13);
        return true;
      }
      body.bashHits=(body.bashHits||0)+1;
      // 剧情车原有的连续砸击门槛。路网车辆仍需漏油和火源。
      if(body._storyCar){
        const need=rat.hero==='capybara'?3:5;
        WRECK3.scatter(p,body.bashHits>=need-1?'fire':'glass',7,.92);
        if(body.bashHits>=need){
          body.ratCrash||=fromRat;
          const root=Evidence.active||Evidence.of(body)||Evidence.begin('impact','砸车引燃',body,p);
          Evidence.attach(body,root);
          Evidence.within(root,igniteCar,body,'impact');
        }else addText(body.x,body.y-30,'再撞 '+(need-body.bashHits)+' 次引燃','#ffbe76',13);
      }else{
        WRECK3.scatter(p,'glass',6,.88);
        if(body.fuelLeaking)addText(body.x,body.y-30,'油箱正在漏油！拉辣椒屎或引明火即可点燃！','#ffae5c',13);
        else addText(body.x,body.y-30,'纯撞击引不燃！钻车底咬破油箱再拉辣椒屎！','#e0d2bc',13);
      }
      return true;
    }
    const spd=body.speed/TILE;
    body.ratCrash=!!(fromRat||body.ratCrash);
    const root=Evidence.active||Evidence.begin('impact','冲撞车辆',body,p);
    Evidence.attach(body,root);
    sfx.horn();
    if(car){
      addNoise(14,body.x,body.y,p);
      G.shake=Math.max(G.shake,.38);G.shakeT=.1;
      if(car.type==='fuelTruck')TideFire.spillFuel(p.x,p.base,p.z,'street',1.65,fromRat);
    }
    if(body.brakeFailed)return true;
    const brakeBelow=body._storyCar?4.8:body.kind==='ambulance'||body.kind==='fireTruck'?2:2.8;
    p.y=p.base+.36;
    if(spd<brakeBelow){
      body.speed=Math.max(0,body.speed*.22);
      if(car){
        car.speed=body.speed/TILE;
        car.grace=Math.max(car.grace||0,.4);
        body.brakeCool=G.t+.6;
        WRECK3.scatter(p,'glass',5,.72);
      }
      addText(body.x,body.y-34,'叭！急刹！','#ffe0a0',14);
      return true;
    }
    speedSkid(body,spd,clamp(.82+(spd-4.8)*.15,.85,CFG.car.slipTime),.55,1.02,.35);
    if(car?.highway&&spd>=8.2&&CITYIMPACT.skid(car,mesh,body))return true;
    sfx.carSkid();
    addText(body.x,body.y-42,'急刹打滑！','#ffd67a',16);
    if(car)WRECK3.scatter(p,'stone',7,.82);
    return true;
  }
  function skidTraffic(car,mesh,fromRat,label='水滑打滑！'){
    if(!car.active || !mesh || car.effect?.crashed || car.effect?.slipT>0 || (car.speed||0)<3.6)return false;
    if(G.pursuit && !fromRat)return false;
    const body=vehicleBody(car,mesh);
    bind(car,body);
    body.ratCrash=!!(fromRat||body.ratCrash);
    const root=Evidence.active||Evidence.begin('impact',label,body,{x:car.x,z:car.z});
    Evidence.attach(body,root);
    speedSkid(body,car.speed,clamp(.78+(car.speed-3.6)*.14,.8,CFG.car.slipTime),.5,.95,.35);
    sfx.carSkid();
    if(Math.hypot(car.x-rat.x/TILE,car.z-rat.y/TILE)<26)addText(body.x,body.y-40,label,'#9de2ff',15);
    return true;
  }
  function traffic(car,mesh,dt){
    if(!mesh || !G3.started || G3.paused || !G.running || G.over || G.floor!==0 || G.inBuilding || BAYRAIL.active()) return false;
    if(car.effect && car.effect.generation!==generation) car.effect=null;
    let body=car.effect;
    if(body&&updateVehicleDamage(body,dt,car,mesh))return true;
    if(body && body.crashed){
      tickCrashedCar(body,dt);
      if(body.towed){
        car.active=false;car.effect=null;
      }
      return true;
    }
    if(!body && !car.fireJob && !car.ambJob && (Math.abs(car.x-rat.x/TILE)>21 || Math.abs(car.z-rat.y/TILE)>21)) return false;
    if(!body && (car.grace>0 || car.speed<.3)) return false;
    const surface=a=>a===rat?WorldManager.playerBase():NpcSafety.heightAt(a);
    const pose=VehicleSupport.road(car);
    const level=a=>RigidSupport.top(pose,a.x/TILE,a.y/TILE,0);
    // 玩家在高架桥面时，地面车辆仍需正常处理地面屎堆与地面行人/猫碰撞，不再整体跳过。
    if(!body && !(car.highway && rat.deck) && car.y>1.2 && Math.abs(car.y-surface(rat))>1.3 && !G.poops.some(p=>
      p.deckY!=null && Math.abs(car.y-p.deckY)<.46 && Math.abs(car.x-p.x/TILE)<6 && Math.abs(car.z-p.y/TILE)<6))return false;
    body=vehicleBody(car,mesh);
    const {x,y,w,h}=body;
    // 先由车身扫掠排除平面内未接触者，只对可能撞到的目标取实际承载高度。
    const hit=(a,r)=>CONTACT3.carActor(car,a,x,y,w,h,car.yaw+(body.skid||0),r)&&
      Math.abs(level(a)-surface(a))<.48;
    const nudgeActor=(a,yawNow)=>{
      const sy=Math.sin(yawNow),cy=Math.cos(yawNow);
      const dx=a.x-x,dy=a.y-y;
      const lx=dx*cy-dy*sy;
      const side=lx>=0?1:-1;
      const ox=a.x,oy=a.y;
      a.x+=cy*side*10; a.y-=sy*side*10;
      resolveTile(a,11,ox,oy);
    };
    if(!body.slipT && car.speed>.6){
      for(const p of G.poops){
        if(p.floor!==0 || p.onRoad===false || !canSkidOn(car,p) || !hit(p,w3px(poopRadius3(p)))) continue;
        pooVsCar(body,p,car);
        if(body.slipT){
          if(car.highway && CITYIMPACT.skid(car,mesh,body))return true;
          bind(car,body);
          break;
        }
      }
    }
    const safeSpd=CONTACT3.CAR_SAFE_SPEED;
    const ratGroundY=surface(rat);
    const ratWorldY=ratGroundY+(rat.jumpY||0);
    if(car.speed>.05 && !BusRide.active() && !G.inHole && rat.inv<=0 && rat.hidden<=0){
      const yawNow=car.yaw+(body.skid||0);
      const sc=car.scale||1,L=mesh.len*sc,W=mesh.wid*sc;
      const dxM=rat.x/TILE-car.x,dzM=rat.y/TILE-car.z;
      const sy=Math.sin(yawNow),cy=Math.cos(yawNow);
      const lzM=dxM*sy+dzM*cy,lxM=dxM*cy-dzM*sy;
      const top=CONTACT3.roofPoint(pose,rat.x/TILE,rat.y/TILE,car.type,mesh,sc,false).y;
      const apexY=ratWorldY+Math.max(0,rat.jumpVy||0)**2/32.4;
      const activeVault=!rat.carFling && (rat.jumpVy||0)>.45 && (rat.jumpY||0)>.06 && apexY>=top-.18;
      const onOrAboveCar=rat.ride?.car===car || activeVault ||
        (rat.jumpY||0)>.14 && ratWorldY>=top-.28 ||
        ratWorldY>=top-.18;
      if(!onOrAboveCar && (rat.deck || onRoad(rat.x,rat.y) || Math.abs(lzM)<=L*.54 && Math.abs(lxM)<=W*.56)){
        if(car.speed<=safeSpd){
          // 静止或低速车辆绝不碾死玩家；仅在低速顶到卡皮巴拉或轮子碰触时轻柔推开。
          if(Math.abs(level(rat)-ratGroundY)<.48){
            const isCapy=rat.hero==='capybara';
            const touched=isCapy ? hit(rat,CFG.car.hitR)
              : CONTACT3.carWheelHit(car,rat,x,y,w,h,yawNow,mesh.wheel,sc);
            if(touched) nudgeRatFromSlowCar(x,y,yawNow,lxM,lzM);
          }
        }else if(rat.hero==='capybara'){
          // 卡皮巴拉不能钻车底：第一次被高速车撞飞（距离随车速调整），短时间内再撞才会死。
          if(hit(rat,CFG.car.hitR)){
            if(launchCapybaraFromCar(car,x,y,yawNow,car.speed,w,h)) return true;
          }
        }else{
          // 花枝鼠/金丝熊可钻车下，只有高速转动的轮子接地碾压才会致死，轴间底盘安全。
          const wheelR=mesh.wheel ? mesh.wheel.R*sc : W*.171;
          if(Math.abs(level(rat)-ratGroundY)<.48 && ratWorldY<level(rat)+Math.max(.14,wheelR*.75)){
            const wheeled=CONTACT3.carWheelHit(car,rat,x,y,w,h,yawNow,mesh.wheel,sc);
            if(wheeled){
              ratDies('car');
              return true;
            }
            // 从头顶疾驰而过时给轻微震动感（在车底中间安全通过）
            if(Math.abs(lzM)<L*.46 && Math.abs(lxM)<W*.42){
              G.shake=Math.max(G.shake||0,Math.min(.22,car.speed*.018));
              G.shakeT=Math.max(G.shakeT||0,.05);
            }
          }else if(Math.abs(level(rat)-ratGroundY)<.48 && hit(rat,CFG.car.hitR)){
            // 站在路沿或跳起撞到高车身侧面（未跃过车顶/引擎盖）：顺势弹开，不穿模也不误判碾死。
            nudgeRatFromSlowCar(x,y,yawNow,lxM,lzM,1.6);
          }
        }
      }
    }
    if(car.speed>.6){
      const skidding=playerSkid(body);
      const yawNow=car.yaw+(body.skid||0);
      for(const n of G.npcs){
        if(n.floor>0 || n.dead || n.launched || !hit(n,7)) continue;
        if(!skidding && !onRoad(n.x,n.y)) continue;
        if(trafficImpact(body,n)){ npcGetHitByCar(n,body); break; }
        car.speed=Math.min(car.speed,.4);
        nudgeActor(n,yawNow);
      }
      if(!body.crashed){
        for(const u of PATROL3.policeList()){
          if(u.dead || u.launched || u.floor>0 || !hit(u,8)) continue;
          if(!skidding && !onRoad(u.x,u.y)) continue;
          if(trafficImpact(body,u)){ npcGetHitByCar(u,body); break; }
          car.speed=Math.min(car.speed,.4);
          nudgeActor(u,yawNow);
        }
      }
      if(!body.crashed && G.pursuit?.units?.length){
        for(const u of G.pursuit.units){
          if(!u || u.dead || u.launched || u.altitude || (u.floor||0)>0) continue;
          if(u.role==='tank'){
            const dxM=u.x/TILE-car.x, dzM=u.y/TILE-car.z;
            if(dxM*dxM+dzM*dzM<((w/TILE)*.5+2.6)**2 && Math.abs(level(u)-surface(u))<.9){
              if(ContactMath.overlap(car.x,car.z,w/TILE,h/TILE,yawNow,u.x/TILE,u.y/TILE,4.9,3.3,Math.PI/2-(u.ang||0))){
                // 仅玩家引发失控的车才撞毁，普通车遇坦克只刹停不无故制造事故
                if((skidding || body.ratCrash) && car.speed>3.2){ crashCar(body,'car'); break; }
                car.speed=0;
              }
            }
            continue;
          }
          if(u.role==='police') continue; // already handled via PATROL3.policeList
          if(!hit(u,8)) continue;
          if(!skidding && !onRoad(u.x,u.y)) continue;
          if(skidding){
            beginHumanSlip(u,Math.max(u.slipT||0,2.4),Math.cos(yawNow)*120,-Math.sin(yawNow)*120);
            if(body.ratCrash||playerSkid(body))u.ratIncidentUntil=G.t+u.slipT;
            sfx.carHit();
          }else{
            car.speed=Math.min(car.speed,.4);
            nudgeActor(u,yawNow);
          }
        }
      }
      if(!body.crashed && car.highway) TRANSIT_CATS.hitCar(body,hit);
      if(!body.crashed) for(const c of G.cats){
        if(c.floor!==0 || c.dead || c.inv>0 || !hit(c,8)) continue;
        if(!skidding && !catOnRoad(c)) continue;
        if(trafficImpact(body,c)){ catGetHit(c,body); break; }
        car.speed=Math.min(car.speed,.4);
        nudgeActor(c,yawNow);
      }
      if(!body.crashed) for(const o of G.owners){
        if(o.floor!==0 || o.state==='downed' || o.state==='sleep' || !hit(o,9)) continue;
        if(!skidding && !onRoad(o.x,o.y)) continue;
        if(trafficImpact(body,o)){ ownerGetHit(o,body); break; }
        car.speed=Math.min(car.speed,.4);
        nudgeActor(o,yawNow);
      }
    }
    if(body.park&&!body.brakeFailed){
      TaxiParking.advance(car,body,dt);
      return true;
    }
    if(!body.crashed)advanceRoadSkid(car,body,dt);
    if(body.crashed){
      car.speed=0; bind(car,body);
      return true;
    }
    if(car.effect && !body.slipT && !(body.latOff) && !(body.fireHeat>0) && !(body.brakeCool>G.t) &&
       !body.brakeCut && !body.brakeFailed && !body.fuelLeaking && !(body.burning>0) && !(body.sabotageCount>0)) car.effect=null;
    return false;
  }

  function travel(car,from,to,len,wid,height,dynamic=true,loads){
    const hit=CONTACT3.vehicleTravel(from,to,len,wid,height,car)<1;
    if(!dynamic)return hit;
    // 沿同一段轨迹逐次收短，取最早相撞的车身。事故车的尺寸来自落地车架。
    const {x,z}=from,range=Math.hypot(to.x-x,to.z-z)+len+4.8;
    let contact;
    function check(other,mesh,body,cx,cz,y,width,length,angle,roof){
      if(Math.abs(cx-x)>range||Math.abs(cz-z)>range)return;
      const parts=body?.rest?VehicleSupport.wreckParts(body,body.parts??=[],other):
        [ContactMath.shape(other,cx,cz,width,length,y,y+roof,angle,false)];
      if(sweepVehicle(parts,from,to,len,wid,height)<1)contact={first:other,firstMesh:mesh,x:cx,z:cz};
    }
    function story(c){
      const p=VehicleSupport.story(c);
      check(c,null,c,p.x,p.z,p.y,c.h/TILE,c.w/TILE,p.yaw,RoadFleet.carHeight(c.kind,c.h/TILE));
    }
    for(const c of G.cars){
      if(c===car||c.tow||c.towed||c.dead||loads?.includes(c))continue;
      story(c);
    }
    CL3.nearCars(x,z,range,(other,om)=>{
      if(other===car||other.drop||!other.active||!om||other.effect?.tow||loads?.includes(other.effect))return;
      const scale=other.scale||1;
      check(other,om,other.effect,other.x,other.z,other.y||0,om.wid*scale,om.len*scale,
        other.yaw+(other.effect?.skid||0),(om.roof||RoadFleet.carHeight(other.type,om.wid))*scale);
    });
    // 清障队列包含暂离车流的事故车。独立残骸由场景提供，绞盘接管后由随车碰撞体接替。
    if(loads)for(const w of loads){
      if(w.w!=null&&!w.towed&&!w.tow&&!w.lost&&w!==car)story(w);
    }
    return contact||hit;
  }

  // 车道步进只提出本帧的目标姿态。侧滑、转向、回正和正常前进一起检查，
  // 在交给乘客、残骸、救援和模型之前先把车退到最后一个没有穿入的姿态。
  function finishSlide(car,mesh,x,y,z,yaw){
    const body=car.body||car.effect;
    const len=car.body?car.length3:mesh.len*car.scale,wid=car.body?car.width3:mesh.wid*car.scale;
    const from={x,y,z,yaw};
    const to={x:car.x,y:car.y,z:car.z,yaw:car.yaw+(body.skid||0)};
    const height=car.body?car.height3:(mesh.roof||RoadFleet.carHeight(car.type,mesh.wid))*car.scale;
    const caused=!!(body.ratCrash||playerSkid(body));
    const hit=travel(car.body||car,from,to,len,wid,height);
    function stopAtContact(){
      car.x=to.x;car.y=to.y;car.z=to.z;car.yaw=to.yaw;
      body.skid=0;body.latOff=0;body.slipT=0;body.spinout=undefined;
      vehicleBody(car,mesh);
      car.speed=0;
    }
    if(!caused){
      if(hit){
        stopAtContact();
        if(!G.pursuit)crashCar(body,'wall');
      }else vehicleBody(car,mesh);
      return;
    }
    if(hit){
      const {first,firstMesh}=hit;
      stopAtContact();
      if(!first)crashCar(body,'wall');
      else if(firstMesh){
        crashCar(body,'car');
        crashTraffic(first,firstMesh,true,'car');
      }else crashCar(body,'car',first);
      return;
    }
    vehicleBody(car,mesh);
    const ax=to.x+Math.sin(to.yaw)*len*.53,az=to.z+Math.cos(to.yaw)*len*.53;
    if(!car.body&&!car.highway&&CITY3D.isSea(ax,az)){
      const gap=CITYDAMAGE.seawallGapNear(ax,az,4.8);
      if(gap&&CITYIMPACT.plungeSea(car,mesh,body,gap))return;
    }
    if(car.highway&&body.brakeFailed&&y>1.8){
      const deck=CITYDECK.below(to.x,to.z,y+1);
      if(deck&&Math.abs(deck.y-y)<1)body.deckY=car.y=deck.y;
      else CITYIMPACT.dropCar(car,mesh);
    }
  }
  function updateVehicleDamage(body,dt,car,mesh){
    if(body.fireHeat>0&&!(body.burning>0))body.fireHeat=Math.max(0,body.fireHeat-dt*.45);
    if(body.crashed||!body.brakeCut||body.brakeFailed)return false;
    const spd=car?car.speed:body.speed/TILE;
    // 清障车倒车和起步时也能触发，不能等到超过其装卸区巡行速度。
    if(spd<(body.kind==='flatbed'?.15:3.2))return false;
    body.brakeFailed=true;body.spinout=true;body.park=null;
    speedSkid(body,spd,clamp(.95+(spd-3.2)*.12,1,CFG.car.slipTime),.5,.95,.5);
    const root=Evidence.of(body)||Evidence.active||Evidence.begin('impact','车底咬断刹车线',body,{x:body.x/TILE,z:body.y/TILE});
    Evidence.attach(body,root);
    Evidence.within(root,recordVehicleSkid,body);
    if(car?.highway && spd>=8.2 && CITYIMPACT.skid(car,mesh,body))return true;
    sfx.horn();
    sfx.carSkid();
    if(Math.hypot(body.x-rat.x,body.y-rat.y)<36*TILE){
      addText(body.x,body.y-40,'刹车失灵！打滑失控！','#ffae5c',17);
    }
    return true;
  }

  function nudgeRatFromSlowCar(cx,cy,yaw,lx,lz,scale=1){
    const rx=Math.cos(yaw),ry=-Math.sin(yaw);
    const ux=Math.sin(yaw),uy=Math.cos(yaw);
    const side=lx>=0?1:-1;
    let px=rx*side,py=ry*side;
    if(Math.abs(lz)>Math.abs(lx)*1.35){
      const f=lz>=0?1:-1;
      px=ux*f*.7+rx*side*.7;
      py=uy*f*.7+ry*side*.7;
    }
    const n=Math.hypot(px,py)||1;
    const step=5.5*scale;
    const ox=rat.x,oy=rat.y;
    rat.x+=px/n*step;
    rat.y+=py/n*step;
    resolveTile(rat,11,ox,oy);
  }

  // 卡皮巴拉被行驶中车辆撞击：首撞按车速决定撞飞距离与腾空高度；短时间内再次被撞才会致死。
  function launchCapybaraFromCar(car,x,y,yaw,spdMeters,lenPx,widPx){
    if(G.over || G.inHole || rat.inv>0 || rat.hidden>0) return false;
    const sameCar=rat.carHitBy===car;
    if(sameCar && G.t<(rat.carHitGraceUntil||0)) return false;
    if(!sameCar && G.t<(rat.carHitSameFrameUntil||0)) return false;
    if(G.t<(rat.carBatteredUntil||0)){
      ratDies('car');
      return true;
    }
    const ux=Math.sin(yaw),uy=Math.cos(yaw);
    const rx=Math.cos(yaw),ry=-Math.sin(yaw);
    const dx=rat.x-x,dy=rat.y-y;
    const lx=dx*rx+dy*ry,lz=dx*ux+dy*uy;
    const side=lx>=0?1:-1;
    let kx,ky;
    if(lz>lenPx*.14){
      kx=ux*.76+rx*side*.65;
      ky=uy*.76+ry*side*.65;
    }else{
      kx=ux*.44+rx*side*.90;
      ky=uy*.44+ry*side*.90;
    }
    const kn=Math.hypot(kx,ky)||1;
    kx/=kn; ky/=kn;
    const spd=Math.max(2.2,spdMeters||3);
    // 撞飞距离严格随车速递增（约 2.4m ~ 12.5m）
    const flyDistTiles=clamp(.85+spd*.72,2.2,12.5);
    const upVy=clamp(2.8+spd*.36,3.4,7.6);
    const flightT=Math.max(.36,2*upVy/16.2);
    const horizSpeed=(flyDistTiles*TILE)/flightT;
    playerSupport();
    rat.dashT=0; rat.charging=false; rat.charge=0; rat.pushed=null;
    rat.jumpY=Math.max(rat.jumpY||0,.14);
    rat.jumpVy=upVy;
    rat.carFling={vx:kx*horizSpeed,vy:ky*horizSpeed,speed:spd,dist:flyDistTiles,t:flightT+.22};
    rat.dazed=.85;
    rat.carBatteredUntil=G.t+3.5;
    rat.carHitGraceUntil=G.t+.65;
    rat.carHitSameFrameUntil=G.t+.14;
    rat.carHitBy=car;
    // 先轻推出保险杠外缘，避免首帧重复卡在车体内部
    const ox=rat.x,oy=rat.y;
    rat.x+=kx*14; rat.y+=ky*14;
    resolveTile(rat,11,ox,oy);
    if(car?.speed>0) car.speed*=0.75;
    sfx.carHit();
    sfx.horn();
    G.shake=Math.max(G.shake||0,clamp(.65+spd*.06,.7,1.45));
    G.shakeT=Math.max(G.shakeT||0,.18);
    G.hitStop=Math.max(G.hitStop||0,.04);
    burst(rat.x,rat.y,16,'#d6c8b0',240);
    ring(rat.x,rat.y,'#ffd76a',8,125,.45);
    addText(rat.x,rat.y-36,'撞飞了！再撞要命！','#ffb85c',16);
    return true;
  }

  const actions=vehicleSabotage(vehicleBody,bind,updateVehicleDamage);
  return {reset:()=>generation++,relocate,traffic,travel,finishSlide,updateVehicleDamage,crashTraffic,nudgeTraffic,nudgeBody,skidTraffic,vehicleBody,
    ...RidingSurface,...actions,launchCapybaraFromCar,nudgeRatFromSlowCar};
})();
