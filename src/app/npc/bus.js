// 街区和车辆依次持有同一名乘客。车厢使用 NPC 座位登记、人物骨架和路面车辆的刚体姿态。
const BusPassengers=(()=>{
  const {seats,driver,point,floor,front,rear,berth,passage}=BusCabin;
  const {clamp,dist2}=CityMath;
  const list=()=>WorldManager.streetActors().npcs;
  // 乘客上车时已经订座。相同的局部座位也用于其他车辆，不能在座位模板上标占用。
  const vacant=(car,seat)=>!(rat.ride?.car===car&&rat.ride.seat===seat)&&
    !car.bus.passengers.some(n=>n.vehicleSeat.seat===seat);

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
  function landing(stop,side,exits=[]){
    for(const along of [1.04,1.72,2.4,.68,-1.04,-1.72]){
      const p=berth(stop,along*side);
      if(exits.some(q=>dist2(p.x,p.z,q.x,q.z)<.51**2))continue;
      const spot=surface(p.x,p.z,stop.y);
      if(spot)return spot;
    }
    return null;
  }
  function roadside(car,index){
    const side=car.width3*.5+.54;
    for(const dx of [-side,side,-side-.83,side+.83])for(const z of [0,1,-1,2,-2]){
      const p=RigidSupport.point(VehicleSupport.road(car),dx,0,(index%5-2)*.75+z);
      const q=surface(p.x,p.z,p.y);
      if(q)return q;
    }
    const p=point(car,-.96,0,0);
    return {x:p.x,z:p.z,y:streetGround(p.x*TILE,p.z*TILE)};
  }
  function create(car,kind,seed){
    const n=spawnNPC(kind,Math.floor(car.x),Math.floor(car.z),{seed});
    n.floor=0;n.state='walk';
    Object.assign(n.look,{prop:'none',phone:false,bag:false,hasUmb:false});
    if(kind==='staff')Object.assign(n.look,{shirt:'#285774',pants:'#172b39',hatKind:'cap',hatColor:'#1b394d'});
    n.look.sig=npcLookKey(n.look);
    return n;
  }
  function board(car,n,seat,from=null){
    const b=car.bus;
    n.deck=null;
    Passengers.board(n,car,seat);
    b.passengers.push(n);
    const p=n.vehicleSeat;
    p.x=seat.x;p.z=seat.z;p.h=floor;
    n.walkSpeed=n.vx=n.vy=0;
    n.seatMix=1;
    if(seat===driver)return;
    const first=b.call?b.call.next:b.next;
    const hops=n.seed%Math.min(5,b.run.calls.length-1);
    p.to=b.run.calls[(first.index+hops)%b.run.calls.length];
    if(from){
      n.seatMix=0;
      p.x=from.lx/car.scale;p.z=from.lz/car.scale;p.h=from.h/car.scale;
      p.path=passage(car,front,from).concat([[0,seat.z],[seat.x,seat.z]]);
    }
  }
  function seed(car){
    const id=car.id*79+48011;
    board(car,create(car,'staff',id),driver);
    const count=2+car.id%3;
    for(let i=0;i<count;i++){
      const seat=seats[(car.id+i*3)%seats.length];
      board(car,create(car,['commuter','shopper','tourist','walker'][i],id+1+i),seat);
    }
  }
  function drop(car,n,p,alarm){
    NpcRoster.remove(car.bus.passengers,n);
    Passengers.leave(n);
    if(!p)return;
    n.x=p.x*TILE;n.y=p.z*TILE;n.deck=p.deck;n.deckY=p.deck?.y;
    n.vx=n.vy=0;n.walkSpeed=0;
    n.cityHome={x:p.x-.5,y:p.z-.5};
    n.path=[];n.pathT=0;n.t=0;
    DAILY3.assign(n);
    n.state=alarm?'flee':'walk';
    if(alarm)n.fear=1;
    n.busVisitor=true;
    NpcRoster.join(list(),n);
    visitors.add(n);
  }
  function evacuate(car){
    BusRide.evacuate(car);
    let i=0;
    for(const n of car.bus.passengers.slice())drop(car,n,car._near?roadside(car,++i):null,true);
  }
  function clear(car){
    for(const n of car.bus.passengers)Passengers.leave(n);
    car.bus.passengers.length=0;
    car.bus.served=null;
  }
  const visitors=new Set();
  function retire(){
    for(const n of visitors){
      if(Math.hypot(n.x-rat.x,n.y-rat.y)<58*TILE||CL3.inView(n.x/TILE,n.y/TILE,n.deckY||0))continue;
      NpcRoster.remove(list(),n);visitors.delete(n);
    }
  }
  function exchange(car){
    const b=car.bus,q=b.call,stop=q.stop;
    // 停稳到开门之间也可能损毁。已有的过门路线由 place 走完，不再发起乘降。
    if(!busStopOpen(stop,q.run.line))return;
    const near=!G.floor&&!G.inBuilding&&(car._near||rat.ride?.car===car);
    b.served=q;
    const exits=[];
    for(const n of b.passengers.slice()){
      const ticket=n.vehicleSeat;
      if(!ticket.to||busCalling(ticket.to)!==q)continue;
      if(!near){drop(car,n,null,false);continue;}
      const p=landing(stop,1,exits);
      if(!p){ticket.to=q.next;continue;}
      const exit=RigidSupport.local(VehicleSupport.road(car),p.x,p.y,p.z);
      ticket.path=[[0,ticket.z],...passage(car,rear,exit).reverse(),
        [exit.lx/car.scale,exit.lz/car.scale,exit.h/car.scale]];
      ticket.wait=exits.length*.48;
      exits.push(p);
      ticket.leave=p;
    }
    const free=seats.filter(seat=>vacant(car,seat));
    if(!free.length)return;
    if(!near){
      // 未激活街区没有常驻行人，只在站台交接尚未出现在视野内的乘客。
      if(b.passengers.length<4){
        const seed=npcHash32(stop.id+'|'+car.id+'|'+Math.floor(G.t));
        board(car,create(car,seed%2?'commuter':'tourist',seed),free[seed%free.length]);
      }
      return;
    }
    const candidate=list().find(n=>n.post?.stopIndex===stop.index&&n.state==='walk'&&
      Math.abs((n.deckY??0)-stop.y)<.84&&
      NpcRoster.mobile(n)&&!n.fear&&!n.meeting&&dist2(n.x/TILE,n.y/TILE,stop.x,stop.z)<2.2**2);
    if(!candidate||!NpcSafety.safePoint(candidate.x,candidate.y,stop.y,'street'))return;
    const pose=VehicleSupport.road(car);
    const base=candidate.deckY??streetGround(candidate.x,candidate.y);
    const from=RigidSupport.local(pose,candidate.x/TILE,base,candidate.y/TILE);
    DistrictPopulation.board(candidate,list());
    npcLosePost(candidate,'stop',true);
    board(car,candidate,free.find(seat=>!seat.priority)||free[0],from);
  }
  // 只向承载这摊污迹的车内发事件。乘客共用路人的反感动作和性格台词，
  // 位移仍由乘降路线接管。司机看后视镜，和最近的乘客错开时间说话。
  function spill(car,p){
    let speaker=null,best=Infinity;
    for(const n of car.bus.passengers){
      const ticket=n.vehicleSeat;
      if(n.dead||ticket.x<-.52)continue;
      const ready=npcSmell(n,p);
      if(ticket.seat===driver){
        const mirror=point(car,.192,1.358,2.274);
        npcLook(n,mirror.x*TILE,mirror.z*TILE,-.14,.85);
        if(ready&&!n.bubble)ticket.replyAt??=G.t+1.2;
        continue;
      }
      npcLook(n,p.x,p.y,.57,1.6);
      if(!ready)continue;
      n.annoyedAt=G.t;
      const d=dist2(n.x,n.y,p.x,p.y);
      if(d<best){best=d;speaker=n;}
    }
    if(speaker)npcSay(speaker,'gross',true);
  }
  function sight(n){
    const s=rat.ride,k=s.car.scale,p=n.vehicleSeat;
    return BusCabin.space.limit(p.x,p.z,s.lx/k-p.x,s.lz/k-p.z,
      (s.h+HERO3.active.eye)/k,p.h+(n.seatMix>.5?1.15:1.55)/k,.02)>.99;
  }
  function observe(car,n,dt){
    const p=n.vehicleSeat;
    const aboard=BusRide.active()&&rat.ride.car===car;
    if(!aboard&&!n.bubble&&!n.attention&&!n.gazeOffset&&!n.seesRat&&!n.evidence&&!p.replyAt)return;
    npcTickEmotion(n,dt);
    if(p.replyAt<=G.t){
      delete p.replyAt;
      if(aboard)npcSpeak(n,pick(NPC_ID_LINES.busDriver.gross),2.6,'gross');
    }
    // 使用车内的座椅和扶杆测视线，不穿过车窗或借用车底的街面碰撞。
    const d=aboard?Math.hypot(n.x-rat.x,n.y-rat.y):Infinity;
    npcObserve(n,d,dt,aboard&&p.x>=-.52&&p.seat!==driver&&!(n.stinkUntil>G.t),sight);
  }
  function place(car,n,dt){
    const p=n.vehicleSeat;
    if(p.wait>0)p.wait-=dt;
    const target=p.wait>0?null:p.path?.[0];
    let angle=0;
    if(target){
      const dx=target[0]-p.x,dz=target[1]-p.z,dh=(target[2]??floor)-p.h;
      const d=Math.hypot(dx,dz,dh),f=Math.min(1,dt*2.35/(car.scale*Math.max(.001,d)));
      p.x+=dx*f;p.z+=dz*f;p.h+=dh*f;
      n.seatMix=Math.max(0,n.seatMix-dt*5);n.walkSpeed=82;n.bob+=dt*7;
      angle=Math.atan2(dx,dz);
      if(f===1){
        p.path.shift();
        if(!p.path.length&&p.leave){drop(car,n,p.leave,false);return;}
      }

    }else{
      n.seatMix=Math.min(1,n.seatMix+dt*4);
      n.walkSpeed=0;
    }
    if(car.bus.call&&(p.leave||p.x<-.27&&p.path?.length))car.bus.hold=Math.max(car.bus.hold,.82);
    const pos=point(car,p.x,p.h,p.z);
    if(n.attention&&p.yaw!=null)n.lookAngle-=CityMath.angleDiff(p.yaw,car.roadPose.yaw);
    p.yaw=car.roadPose.yaw;
    n.x=pos.x*TILE;n.y=pos.z*TILE;n.ang=Math.PI/2-car.roadPose.yaw-angle;
    n.deckY=p.y=pos.y+n.seatMix*((BusCabin.seatTop-floor)*car.scale+.085-Passengers.seatedHip);
  }
  function update(car,dt){
    const b=car.bus;
    if(!b.call)b.served=null;
    else if(b.served!==b.call&&b.door>.84)exchange(car);
    // 远处仍按站交接，入镜前再从座位还原姿态。过门中途不能停掉行走或延迟关门。
    for(let i=b.passengers.length-1;i>=0;i--){
      const n=b.passengers[i];
      if(car._near||rat.ride?.car===car||n.vehicleSeat.path?.length)place(car,n,dt);
      if(dt>0&&n.vehicleSeat)observe(car,n,dt);
    }
  }
  function append(out,range){
    if(!G.floor&&!G.inBuilding)CL3.nearBuses(rat.x/TILE,rat.y/TILE,range+4,car=>{
      if(car.bus?.inService)out.push(...car.bus.passengers);
    });
  }
  return {seed,update,clear,append,evacuate,surface,landing,roadside,vacant,spill,retire,reset(){visitors.clear();}};
})();
