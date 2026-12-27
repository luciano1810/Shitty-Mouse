// 章节决定路线、停靠与演出。巡游、抛飞、残骸和拖运依次接手同一辆车。
const ScriptedTraffic=(()=>{
  function enter(spec,stops){
    const c={
      _storyCar:true,...spec,
      get yaw(){return Math.PI/2-this.ang;},
      set yaw(yaw){this.ang=Math.PI/2-yaw;},
      get dir(){return (Math.round(this.ang*2/Math.PI)+4)&3;},
      deckY:CITYGAME.groundYAt(spec.x,spec.y),speed:0,vx:0,vy:0,brake:0,
      slipT:0,crashT:0,crashed:false,burning:0,exploded:false,
      state:'patrol',wheelRoll:0,steer:0
    };
    if(stops){
      if(!CL3.startTrip(c,stops))return null;
      TrafficContact.vehicleBody(c.lane);
    }
    return WorldManager.addVehicle(c);
  }
  function roadActors(c,visit){
    const street=WorldManager.streetActors();
    for(const group of [street.npcs,street.cats,street.owners]){
      for(const a of group){
        if(a.dead||a.launched||a.floor||a.rail||a.eventNpc?.owner===c&&!a.eventNpc.disrupted)continue;
        if(Math.abs(a.x-c.x)>7*TILE||Math.abs(a.y-c.y)>7*TILE)continue;
        if(Math.abs(NpcSafety.heightAt(a)-c.deckY)<1.25)visit(a);
      }
    }
  }
  function drive(c,dt,cruise){
    const lane=c.lane;
    lane.cruise=cruise/TILE;
    CONTACT3.remember(c,c.x,c.y,c.yaw);
    const stopped=CL3.follow(lane,dt);
    c.wheelRoll+=Math.hypot(lane.x-c.x/TILE,lane.z-c.y/TILE)/c.wheel.R;
    if(stopped){
      lane.speed=0;
      if(lane.legs.length)lane.trip=lane.legs.shift();
    }
    if(!c.brakeFailed)TrafficContact.vehicleBody(lane);
    return stopped;
  }
  function remove(c){
    CL3.endTrip(c);
    WorldManager.removeVehicle(c);
  }
  const boxes=[];
  function separate(c,p,playerHere){
    if(c.rest)VehicleSupport.wreckParts(c,boxes);
    else{
      boxes.length=1;
      ContactMath.updateBox(boxes,0,p.x,p.z,c.h/TILE,c.w/TILE,p.yaw,p.y,p.y+1.8);
    }
    const hit={};
    function push(a,radius){
      hit.depth=0;
      for(const box of boxes)ContactMath.contact(hit,box,a.x/TILE,a.y/TILE,radius);
      if(!hit.depth)return;
      const x=a.x+hit.x*hit.depth*TILE,y=a.y+hit.z*hit.depth*TILE;
      if(!CONTACT3.blocked(x,y,10,0,a===rat ? .34 : 1.65,c)){a.x=x;a.y=y;}
    }
    if(playerHere&&!rat.deck&&!rat.ride&&rat.jumpY<.95)push(rat,.15);
    roadActors(c,a=>push(a,.33));
  }
  function patrol(c,dt){
    TrafficContact.updateVehicleDamage(c,dt);
    if(c.slipT>0&&!c.brakeFailed&&!c.crashed)crashCar(c,'impact');
    return !c.crashed;
  }
  function frame(c,model,roll){
    const {kind,w,h}=c;
    Response3.frame(c,model,{kind,len:w/TILE,wid:h/TILE,roof:RoadFleet.carHeight(kind,h/TILE)},roll);
  }
  function topple(c,model,time,speed,spin,roll){
    c.state='skid';c.crashed=true;c.ratCrash=true;c.speed=0;
    c.slipT=c.duration=time;
    c.vx=Math.cos(c.ang)*speed;c.vy=Math.sin(c.ang)*speed;c.spin=spin;
    frame(c,model,roll);
    RecoveryLoad.settle(c,c.surface,0);
  }
  function slide(c,dt){
    c.slipT=Math.max(0,c.slipT-dt);
    const damp=c.slipT/c.duration;
    const x=c.x+c.vx*damp*dt,y=c.y+c.vy*damp*dt;
    const from={x:c.x/TILE,y:c.deckY,z:c.y/TILE,yaw:c.yaw};
    const to={x:x/TILE,y:CITYGAME.groundYAt(x,y),z:y/TILE,yaw:c.yaw-c.spin*damp*dt};
    if(TrafficContact.travel(c,from,to,c.w/TILE,c.h/TILE,c.chassis.roof)){
      c.vx*=-.25;c.vy*=-.25;c.spin*=-.25;
    }
    c.x=to.x*TILE;c.y=to.z*TILE;c.yaw=to.yaw;c.deckY=to.y;
    Object.assign(c.rest,{x:c.x/TILE,z:c.y/TILE,yaw:c.yaw});
    RecoveryLoad.settle(c,c.surface,(1-damp)*c.chassis.roll,true);
    c.rest.y+=Math.sin(damp*Math.PI)*.45;
    if(!c.slipT){
      c.state='wrecked';c.vx=c.vy=0;
      Response3.crash(c);
    }
  }
  function place(c,model,dt,playerHere=true){
    if(c.tow||c.towed)return;
    if(c.crashed){
      CL3.endTrip(c);
      if(c.launched)c.deckY=CITYGAME.groundYAt(c.x,c.y);
      tickCrashedCar(c,dt);
      if(c.exploded){c.state='wrecked';return;}
      if(c.state==='skid')slide(c,dt);
      else if(!c.launched){
        if(!c.rest){
          frame(c,model,0);
          Response3.crash(c);
        }
        RecoveryLoad.settle(c,c.surface);
      }
    }
    if(!c.crashed){
      c.brake=c.speed<40?1:0;
      c.vx=Math.cos(c.ang)*c.speed;c.vy=Math.sin(c.ang)*c.speed;
      if(c.wheel?.axles&&c.wheel.track){
        c._axleContacts??=VehicleSupport.tires(c.wheel);
        const p=c.roadPose??={};
        p.base=c.deckY;
        VehicleRoad.align(p,c.x/TILE,c.y/TILE,carYaw(c),p.base,c._axleContacts);
      }
      EventNPCs.syncVehicle(c);
    }
    const p=c.rest||VehicleSupport.story(c);
    ImpactModels.place(model,p);
    if(!c.launched&&c.state!=='wrecked')separate(c,p,playerHere);
  }
  return {enter,remove,drive,patrol,topple,place,roadActors};
})();
