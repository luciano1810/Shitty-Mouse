// 只管理既有事故。消防车由路网派遣，清障作业、着火升级和修复共用本局时钟。
function recoveryJobs(world,events){
  const jobs=[],leaving=[],waiting=new Map();
  const {ease,flatbedWindow}=Flatbed;
  const {walkAway,stepWorker,stepLeaving}=roadCrew(leaving,world);
  function leaveTruck(j){
    world.removeVehicle(j.truck);
    j.truck=null;
  }
  const {stepTruck,retryApproach}=recoveryRoute(world,{
    ...events,walkAway,leaveTruck,skid(...args){skiddedTrucks++;events.skid(...args);}
  });
  let cleared=0,fixed=0,evacuated=0,skiddedEngines=0,skiddedTrucks=0,explodedResponse=0;
  function reset(){
    for(const j of jobs){
      if(j.truck)leaveTruck(j);
      for(const c of j.cars){c.tow=null;c.responding=false;}
      if(j.fireCar&&j.fireCar.fireJob){j.fireCar.fireJob=null;j.fireCar.fireLeave=null;}
    }
    events.beginService();events.hide();
    waiting.clear();leaving.length=0;
    jobs.length=0;cleared=fixed=evacuated=skiddedEngines=skiddedTrucks=explodedResponse=0;
  }
  const {hasFire}=world;
  function dispatchFireEngine(j){
    if(!j.road||!j.fire||j.fireDispatched)return;
    const ok=world.callFireTruck(j.x,j.z,j.base,{
      onSpawn:car=>{j.fireCar=car;},
      onDone:()=>{
        j.fireDone=true;j.wet=true;j.safe=true;
        const start=Math.max(1,(G.t-j.at)+.8);
        if(j.truckStartAt==null||j.truckStartAt>start)j.truckStartAt=start;
        const win=flatbedWindow(j);
        j.clearAt=Math.max(j.clearAt,j.at+win.endT);
        j.end=Math.max(j.end,j.clearAt+2);
      },
      onCrash:()=>{
        if(!j.fireFailed){
          j.fireFailed=true;
          if(!j.fireSlipped)skiddedEngines++;
        }
      }
    });
    // 无 CL3 路网或高架桥面等无法沿街网到达的火场兜底（不渲染假车模，只保留定时灭火回调）
    j.fireDispatched=true;
    j.fireDispatchMode=ok?'cl3':'headless';
  }
  function escalateFire(j){
    if(j.fireCar&&j.fireCar.fireJob){j.fireCar.fireJob=null;j.fireCar.fireLeave=null;}
    j.fire=true;j.at=G.t;j.clearAt=j.at+39;j.end=Math.max(j.end,j.clearAt+1);
    j.safe=j.wet=false;j.fireDispatched=false;j.fireDispatchMode=null;j.fireCar=null;
    j.fireDone=false;j.fireFailed=false;j.fireSlipped=false;
    // Escalating an incident must not despawn an approaching flatbed.
    j.truckStartAt=j.truck?0:null;
    j.boarded=false;j.exitDelay=0;j.dockZ=null;
    // A secondary fire can interrupt winching. Keep the existing load in place.
    if(j.cars.some(c=>c.tow))j.dockZ=j.truck.lz;
    dispatchFireEngine(j);
  }
  function dispatch(x,z,base,road,car=null,prop=null,fire=false){
    if(car?.towed||car?.lost)return;
    if(car?.responding){
      const current=jobs.find(j=>j.cars.includes(car));
      if(current){
        if(fire&&!current.fire&&!current.truck?.sliding&&!current.truck?.crashed)escalateFire(current);
        return;
      }
    }
    if(!car&&world.sanctuary(x,z))return;
    if(!Number.isFinite(x+z+base)||G.over||!world.started())return;
    // 同一事故的多辆车按顺序清运。第一辆拖走以后，下一辆按自己的落点重新进场。
    let j=jobs.find(a=>!a.swept&&!a.truck?.sliding&&!a.truck?.crashed&&G.t-a.at<5&&Math.abs(a.base-base)<.46&&
      (Math.hypot(x-a.x,z-a.z)<(road?2.32:1.49)||
       car?.convoy&&a.cars.some(c=>c.convoy===car.convoy)));
    if(!j){
      if(jobs.length>=24){
        if(car)waiting.set(car,{x,z,base,fire});
        return;
      }
      j={x,z,base,road:false,fire:false,at:G.t,clearAt:0,fixAt:0,end:0,cars:[],props:[],scared:new WeakSet(),next:0};
      jobs.push(j);
    }
    if(road){
      const needsFire=!!(fire||car?.burning>0||car?.exploded||hasFire(x,z,base));
      if(!j.road){
        j.at=G.t;
        j.yaw=(car&&Math.hypot(car.vx||0,car.vy||0)>1)?Math.atan2(car.vx,car.vy):(car?.yaw??0);
        j.fire=needsFire;
        j.clearAt=j.at+(j.fire?39:25);j.road=true;j.swept=false;
        if(j.fire)dispatchFireEngine(j);
      }else if(needsFire&&!j.fire){
        escalateFire(j);
      }
      if(car){
        waiting.delete(car);
        car.responding=true;
        j.cars.push(car);
      }
      j.surface=world.surface(j);
      j.stopZ=Flatbed.stopDistance(j);
    }
    if(prop){
      j.props.push(prop);j.fixAt=G.t+26;
    }
    j.end=Math.max(j.clearAt+1,j.fixAt+8,G.t+8);
  }
  function crash(c){dispatch(c.x/TILE,c.y/TILE,c.deckY||0,true,c,null,!!(c.burning>0||c.exploded));}

  function evacuate(j){
    if(G.t>j.at+5.5||G.t<j.next)return;
    j.next=G.t+.44;
    const x=j.x*TILE,y=j.z*TILE,r=j.road?4.1:2.08,at={scope:'street',base:j.base};
    for(const n of G.npcs){
      if(n.floor||n.rail||n.dead||n.burning||n.launched||j.scared.has(n)||
        ['slip','downed','rage','flee'].includes(n.state)||dist(x,y,n.x,n.y)>r*TILE)continue;
      if(!world.safety.sameLevel(n,at,1.25)||!lineOfSight(n.x,n.y,x,y))continue;
      j.scared.add(n);events.panic(n,2,false,{x,y});evacuated++;
    }
  }
  function detach(j,c){
    RecoveryLoad.detach(c,j.surface);
    events.relocate(c);
  }
  function retry(c){
    c.responding=false;
    const p=c.z==null?trafficWreckPose(c):c;
    waiting.set(c,{x:p.x,z:p.z,base:p.base,fire:c.burning>0});
  }
  function removeWrecks(j){
    for(const c of j.cars){
      if(c.lost)continue;
      // 一辆车只承运一件。连环事故共用灭火和疏散，余下车辆重新调度。
      if(!c.tow){
        retry(c);
        continue;
      }
      c.towed=true;cleared++;
    }
    j.cars.length=0;
    j.swept=true;
    // Keep fresh playable traps and do not touch evidence belonging to another floor.
    for(let i=G.poops.length-1;i>=0;i--){
      const p=G.poops[i];
      if(p.floor||Math.abs((p.deckY||0)-j.base)>.45||p.grip>0&&p.fresh>0)continue;
      if(Math.hypot(p.x/TILE-j.x,p.y/TILE-j.z)<2.6)G.poops.splice(i,1);
    }
  }
  function stepFireTruck(j){
    if(!j.road||!j.fire)return;
    if(!j.fireDispatched)dispatchFireEngine(j);
    if(j.fireDispatchMode!=='cl3')return;
    const fc=j.fireCar;
    const t=G.t-j.at;
    if(fc){
      if(fc.effect?.slipT>0&&!j.fireSlipped){
        j.fireSlipped=true;
        skiddedEngines++;
      }
      if(fc.effect?.crashed&&!j.fireFailed){
        j.fireFailed=true;
        if(!j.fireSlipped)skiddedEngines++;
      }
      const fj=fc.fireJob;
      if(fj){
        if(fj.wet)j.wet=true;
        if(fj.safe)j.safe=true;
        if(fj.state==='done')j.fireDone=true;
        if(!j.truck&&fc.active&&(fj.state==='enroute'||fj.state==='spraying')&&t<30){
          const want=t+1.4;
          if(j.truckStartAt==null||j.truckStartAt<want)j.truckStartAt=want;
          const win=flatbedWindow(j);
          j.clearAt=Math.max(j.clearAt,j.at+win.endT);
          j.end=Math.max(j.end,j.clearAt+2);
        }
      }
    }
  }
  // 道路救援平板拖车（板车）压屎按普通概率检定打滑；空地滑停只抛锚不起火，撞击起火或熄灭/抛锚后退场交接。
  function service(j,dt){
    const t=G.t-j.at;
    const activeFire=hasFire(j.x,j.z,j.base)||j.cars.some(c=>c.burning>0||c.exploded);
    stepTruck(j,dt);
    const v=j.truck;
    if(v)Flatbed.place(j,t,world.footprint);
    if(v?.sliding||v?.crashed){
      if(v.crashed)events.tickCrash(v,dt);
      if(v.exploded||v.extinguished||(v.crashed&&!(v.burning>0)&&v.crashT>=1.2)){
        if(v.exploded)explodedResponse++;
        const wreck=events.retire(v);
        const cargo=j.cars.find(c=>c.tow);
        if(cargo)cargo.underWreck=wreck;
        leaveTruck(j);
      }
      if(!j.truck){
        j.swept=true;
        j.end=Math.max(j.fixAt+1,G.t+1);
      }else j.end=Math.max(j.end,G.t+1);
      return;
    }
    if(!j.fire){
      // 无火小事故（打滑抛锚等）直接由平板拖车清场；若中途突发二次起火或爆炸（且板车未在燃烧倒计时中），升级呼叫消防车。
      if(t<16&&activeFire){escalateFire(j);return;}
    }else stepFireTruck(j);
    if(j.fire && j.fireDispatchMode==='headless'){
      if(t>=6.5&&!j.wet){
        j.wet=true;events.douse(j.x,j.base,j.z,2.3,'street');
      }
      if(t>=10&&!j.safe){
        j.safe=true;events.douse(j.x,j.base,j.z,5,'street');
      }
      if(t>=12&&t<30&&hasFire(j.x,j.z,j.base)){
        escalateFire(j);
        return;
      }
    }
    const {loadT,endT}=flatbedWindow(j);
    if(t<loadT)return;
    const car=j.cars.find(c=>!c.lost&&!c.towed);
    if(j.truck&&j.dockZ==null&&j.truck.lz>j.stopZ+.25){
      retryApproach(j,t);
      return;
    }
    if(j.truck){
      j.dockZ??=j.truck.lz;
      if(car&&(!car.burning||car.exploded||t>=45))RecoveryLoad.load(j,car,ease((t-loadT)/4));
    }
    if(t>=endT)removeWrecks(j);
  }
  function update(dt){
    let crews=0,trucks=0;
    events.beginService();
    const live=world.outdoor();
    // 门内只读车架和人员姿态，不派车、不推进任务，也不在室内登记车身。
    if(!live)dt=0;
    if((live||world.streetVisible())&&!G.over&&world.started()){
      if(dt>0)for(const [car,p] of waiting){
        if(jobs.length>=24)break;
        waiting.delete(car);
        dispatch(p.x,p.z,p.base,true,car,null,p.fire);
      }
      for(let i=jobs.length-1;i>=0;i--){
        const j=jobs[i],d=Math.hypot(j.x-rat.x/TILE,j.z-rat.y/TILE);
        if(live&&j.road&&world.gap(j.x,j.z,j.base)){
          for(const car of j.cars){
            car.responding=false;
            if(car.tow){
              detach(j,car);
              const p=car.z==null?trafficWreckPose(car):car;
              if(!world.gap(p.x,p.z,p.base))retry(car);
            }
          }
          if(j.truck)leaveTruck(j);
          walkAway(j);jobs.splice(i,1);continue;
        }
        if(dt>0){
          if(d<26)evacuate(j);
          if(d<40||j.worker)stepWorker(j,dt);
          if(j.road&&!j.swept)service(j,dt);
          if(j.props.length&&G.t>=j.fixAt&&j.worker?.state!=='slip'&&!j.worker?.recovering)fixed+=events.repair(j);
          if(j.end<=G.t){
            for(const car of j.cars){
              if(car.tow)detach(j,car);
              if(!car.towed&&!car.lost)retry(car);
            }
            if(j.truck)leaveTruck(j);
            walkAway(j);jobs.splice(i,1);continue;
          }
        }
        let cargo=j.cars.find(c=>c.tow);
        // 救援车可能先于载荷退场。卸载按载荷的触地时间结束，不能随派车时钟暂停。
        if(dt>0&&cargo&&(!j.truck||j.truck.sliding||j.truck.crashed)&&RecoveryLoad.release(j,cargo,dt)){
          detach(j,cargo);
          cargo=null;
        }
        if(j.worker)events.drawWorker(j.worker,crews++,dt);
        if(j.road&&(j.truck||cargo||d<40&&G.t>j.at+1))events.draw(j,trucks++);
        if(live&&(j.truck||cargo))events.solid(j.truck,cargo);
      }
      for(let i=leaving.length-1;i>=0;i--){
        if(!live||stepLeaving(leaving[i],dt))events.drawWorker(leaving[i],crews++,dt);
        else leaving.splice(i,1);
      }
    }
    events.hide(trucks,crews);
  }
  return {reset,crash,dispatch,
    visitLoads(visit){
      for(const j of jobs)for(const c of j.cars)if(c.tow)visit(c,c.tow);
    },
    blocks:users=>Flatbed.blocks(jobs,users),update,stats:()=>({jobs:jobs.length,cleared,fixed,evacuated,skiddedEngines,skiddedTrucks,explodedResponse,
    fireJobs:jobs.filter(j=>j.road&&j.fire).length,
    flatbedJobs:jobs.filter(j=>j.road&&!j.fire).length,
    engineSkids:jobs.filter(j=>!!(j.fireSlipped||j.fireFailed||j.fireCar?.effect?.crashed||(j.fireCar?.effect?.slipT>0))).length,
    truckSkids:jobs.filter(j=>j.truck?.sliding).length,
    fireTrucks:jobs.map(j=>j.fireCar?{active:j.fireCar.active,x:j.fireCar.x,y:j.fireCar.y,z:j.fireCar.z,yaw:j.fireCar.yaw,speed:j.fireCar.speed,mode:j.fireCar.mode,state:j.fireCar.fireJob?.state||(j.fireDone?'done':'free'),crashed:!!j.fireCar.effect?.crashed,slipT:j.fireCar.effect?.slipT||0}:null),
    skidStates:jobs.map(j=>({
      truck:j.truck?.sliding?{curLx:j.truck.lx,curLz:j.truck.lz,curYaw:j.truck.angle,
        stopped:!!j.truck.crashed,hitObstacle:!!j.truck.hitKind,hitKind:j.truck.hitKind,
        endPos:j.truck.crashed?j.truck.pose.center:null}:null,
      engine:j.fireCar?{x:j.fireCar.x,z:j.fireCar.z,yaw:j.fireCar.yaw,crashed:!!j.fireCar.effect?.crashed,slipT:j.fireCar.effect?.slipT||0}:null
    })),
    workers:jobs.filter(j=>j.worker).length,walkingAway:leaving.length,boarding:jobs.filter(j=>j.worker?.boarding).length,boarded:jobs.filter(j=>j.boarded).length,
    slipping:jobs.filter(j=>j.worker?.state==='slip').length})};
}
