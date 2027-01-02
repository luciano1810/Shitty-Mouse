// 公交和小汽车共用下车落点、街面名单与离场规则。坐车时由各车持有本人。
const RoadPassengers=(()=>{
  const list=()=>WorldManager.streetActors().npcs;
  function surface(x,z,expected){
    let deck=null;
    const ground=streetGround(x*TILE,z*TILE,expected<-1);
    if(expected>ground+1){
      deck=CITYDECK.below(x,z,expected+.65);
      if(!deck||Math.abs(deck.y-expected)>.76)return null;
      if(deck.h.id==='fy-dep'){
        deck=CITYDECK.curb(x,z);
        if(!deck)return null;
      }
    }
    const y=deck?.y??ground;
    if(Math.abs(y-expected)>.85||!NpcSafety.safePoint(x*TILE,z*TILE,y,'street'))return null;
    if(!deck&&CONTACT3.ready&&CONTACT3.blocked(x*TILE,z*TILE,10,0,1.56))return null;
    return {x,z,y,deck};
  }
  function create(car,kind,seed){
    const n=spawnNPC(kind,Math.floor(car.x),Math.floor(car.z),{seed});
    n.floor=0;n.state='walk';
    Object.assign(n.look,{prop:'none',phone:false,bag:false,hasUmb:false});
    if(kind==='staff')Object.assign(n.look,{shirt:'#285774',pants:'#172b39',hatKind:'cap',hatColor:'#1b394d'});
    n.look.sig=npcLookKey(n.look);
    return n;
  }
  function alight(n,p,alarm){
    Passengers.leave(n);
    if(!p)return;
    n.x=p.x*TILE;n.y=p.z*TILE;n.deck=p.deck;n.deckY=p.deck?.y;
    n.vx=n.vy=0;n.walkSpeed=0;
    n.cityHome={x:p.x-.5,y:p.z-.5};
    n.path=[];n.pathT=0;n.t=0;
    DAILY3.assign(n);
    n.state=alarm?'flee':'walk';
    if(alarm)n.fear=1;
    n.roadVisitor=true;
    NpcRoster.join(list(),n);
    visitors.add(n);
  }
  const visitors=new Set();
  function retire(){
    for(const n of visitors){
      if(Math.hypot(n.x-rat.x,n.y-rat.y)<58*TILE||CL3.inView(n.x/TILE,n.y/TILE,n.deckY||0))continue;
      NpcRoster.remove(list(),n);visitors.delete(n);
    }
  }
  return {surface,create,alight,retire,reset(){visitors.clear();}};
})();

// 与公交一样，车内的人不加入行人碰撞和寻路。出车记录随车池槽位复用而更换。
const Motorists=(()=>{
  const {dist2}=CityMath;
  function clear(car){
    if(!car.crew)return;
    for(const n of car.crew.people)Passengers.leave(n);
    car.crew=null;
  }
  function board(car,seats){
    const seed=npcHash32('drive|'+car.id+'|'+car.type+'|'+car.colorHex+'|'+Math.floor(G.t));
    const people=[];
    const service=car.type==='ambulance'||car.type==='fireTruck';
    const pair=car.loop?.airport||car.type==='taxi'||(!service&&seed%3===0);
    for(const seat of seats){
      if(!seat.driver&&!pair)continue;
      const kind=seat.driver?(service?'staff':'commuter'):car.loop?.airport?'tourist':'walker';
      const n=RoadPassengers.create(car,kind,seed+(seat.driver?0:1));
      n.kindName=seat.driver?(car.type==='taxi'?'出租车司机':'司机'):'乘客';
      Object.assign(n.look,{hat:null,hatKind:null,takeaway:false});
      n.look.sig=npcLookKey(n.look);
      Passengers.board(n,car,seat);
      n.seatMix=1;n.walkSpeed=0;
      people.push(n);
    }
    car.crew={asset:car.claimAsset,people};
  }
  function free(p){
    const x=p.x*TILE,y=p.z*TILE;
    if(CITY3D.isSea(p.x,p.z)&&!p.deck)return false;
    if(Math.abs(WorldManager.playerBase()-p.y)<1.4&&dist2(x,y,rat.x,rat.y)<(TILE*.64)**2)return false;
    for(const list of [G.npcs,G.cats,G.owners])for(const a of list){
      if(!a.dead&&!a.floor&&!a.rail&&dist2(x,y,a.x,a.y)<(TILE*.65)**2&&Math.abs(NpcSafety.heightAt(a)-p.y)<1.4)return false;
    }
    return !CL3.crossingTraffic((cx,cy,fx,fz,len,wid)=>
      CONTACT3.carHit(x-cx,y-cy,len,wid,Math.atan2(fx,fz),.34*TILE),p.x,p.z,7,p.y);
  }
  function landing(car,seat){
    const side=seat.driver?-1:1,pose=car.roadPose;
    const along=seat.z*car.scale;
    // 先看自己一侧的门，再从对面撤离。只在当前路面找落脚点，不能穿过高架落到桥下。
    for(const s of [side,-side])for(const pad of [.54,1.03,1.58])for(const offset of [0,-.68,.68]){
      const q=RigidSupport.point(pose,s*(car.width3*.5+pad),0,along+offset);
      // 机场上下两层都在航站楼一侧下客，另一侧是通行车道。
      if(car.loop?.airport&&car.curbHold>0&&TIDE_SITE.local(q.x,q.z)[0]<TIDE_INTERCHANGE.berth.walkU)continue;
      const p=RoadPassengers.surface(q.x,q.z,q.y);
      if(p&&free(p))return p;
    }
    return null;
  }
  function update(car,dt){
    const body=car.effect;
    if(car.drop||body?.exploded||body?.tow||body?.pressedAt!=null)return clear(car);
    const seats=RoadFleet.frontSeats[car.type];
    if(!seats)return;
    const wreck=!!body?.crashed,parked=body?.park?.arrived!=null;
    const curb=car.loop?.airport&&car.curbHold>0&&car.speed<.1;
    if(!car.crew){
      // 远处早已停放的空车不能在玩家靠近时再补司机。
      if(wreck&&body.crashT>1||parked&&G.t-body.park.arrived>1)return;
      board(car,seats);
    }
    const crew=car.crew,pose=VehicleSupport.road(car);
    crew.near=true;
    for(const n of crew.people){
      const t=n.vehicleSeat,{x,z,belt}=t.seat;
      RigidSupport.point(pose,x*car.scale,belt*car.scale,z*car.scale,t);
      n.x=t.x*TILE;n.y=t.z*TILE;n.ang=Math.PI/2-pose.yaw;
    }
    if(!wreck&&!parked&&!curb){crew.wait=null;return;}
    if(!crew.people.length||dt<=0||G.floor||G.inBuilding||BAYRAIL.active())return;
    if(curb&&!wreck&&!parked&&crew.people.length===1&&crew.people[0].vehicleSeat.seat.driver)return;
    crew.wait=(crew.wait??(wreck?.14:.32))-dt;
    if(crew.wait>0)return;
    crew.wait=.2;
    // 停靠只送走旅客。入库和事故才全员离车，错开起身时间。
    for(let i=crew.people.length-1;i>=0;i--){
      const n=crew.people[i],seat=n.vehicleSeat.seat;
      if(seat.driver&&!wreck&&!parked)continue;
      const p=landing(car,seat);
      if(!p)continue;
      crew.people.splice(i,1);
      RoadPassengers.alight(n,p,wreck);
      n.ang=Math.atan2(p.z-car.z,p.x-car.x);
      n.seatMix=.65;
      n.home={x:Math.floor(p.x),y:Math.floor(p.z)};
      if(wreck){
        npcPanic(n,body.burning?3:2,!!body.ratCrash&&!body.burning,body);
        if(seat.driver&&n.state==='flee')npcSpeak(n,body.burning?'快跑！车着火了！':'先离车远点！',2.1);
      }else if(!seat.driver)npcSpeak(n,'师傅，就在这儿下，谢谢！',1.9);
      break;
    }
  }
  function advance(cars,player,dt){
    for(const car of cars){
      if(car.crew&&(!car.active||car.bus||car.crew.asset!==car.claimAsset))clear(car);
      if(!car.active||car.bus)continue;
      if(dist2(car.x,car.z,player.x,player.z)>80**2){
        if(car.crew)car.crew.near=false;
        continue;
      }
      update(car,dt);
    }
  }
  return {advance,clear};
})();
