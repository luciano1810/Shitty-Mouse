// 物品在车厢或站台保留原容器，车内落点按每帧车身姿态换算。
function railBelongings({session,cabins,announce,pos,transit,localPoint,interior,bayInside,currentCar}){
  const {platformY}=RailSection.station;
  const {carFloor}=RailSection.carriage;
  const {hubOf}=CITY3D.stationIndex;
  function sameSpace(a,b){
    if(a.railLift || b.railLift)return a.railLift===b.railLift;
    if(a.onTrack || b.onTrack)return !!a.onTrack===!!b.onTrack && Math.abs(a.deckY-b.deckY)<.35;
    if(a.railCar || b.railCar)return a.railCar===b.railCar;
    return a.railStation===b.railStation && Math.abs(a.deckY-b.deckY)<.44;
  }
  function reachable(s,a){
    if(!s || !['hall','platform','stairs','train'].includes(s.mode))return false;
    if(s.train || a.railCar)return currentCar(s)===a.railCar;
    if(a.railLift)return a.railLift===liftAt(s);
    if(s.st!==a.railStation || Math.abs(s.y-a.deckY)>.44)return false;
    // 站台上不能隔着两股轨道互相影响。
    if(s.mode==='platform'&&!s.st.island){
      const track=pos(s.st,s.u,0,platformY);
      if(((a.y/TILE-track.z)*track.dx-(a.x/TILE-track.x)*track.dz)*s.dir<2.38)return false;
    }
    return true;
  }
  function attach(item,car,st,y){
    item.railCar=car;item.railStation=st;item.deckY=y;
    if(car){
      const local=RailTrain.local(car,item.x/TILE,y,item.y/TILE,localPoint);
      item.localX=clamp(local.x,-3.4,3.4);
      item.localZ=clamp(local.z,-.4,.4);
    }
  }
  function dropFood(n,food){
    food.x=n.x;food.y=n.y;
    attach(food,n.railCar,n.railStation,n.deckY);
    ItemStore.dropFood(food,transit.foods);
  }
  function liftAt(s){
    if(s.bayOrigin||bayInside(s))return session.bayCab;
    if(s.mode==='lift' || s.mode==='choose' || s.mode==='lobby' && interior(s)){
      return cabins.get(hubOf(s.st).id);
    }
    return null;
  }
  function drop(poo){
    const s=session.active;
    if(!s)return;
    Stains.prepare(poo,'metal');
    const car=currentCar(s);
    attach(poo,car,s.st,s.y);
    poo.railLift=liftAt(s);
    // 踏步和导盲带高于行走平面。车厢内只沿过道稍微后移，避免落到座椅下面。
    if(car){
      poo.localX=clamp(poo.localX-.34*Math.cos(rat.ang-s.tangent),-3.28,3.28);
      if(s.priority)poo.localZ=s.cross;
      if(!poo.trail || !car.spill){
        car.spill={p:poo,side:poo.localX>0?-1:1,at:G.t,until:G.t+16,retarget:true};
        if(!poo.trail)announce();
      }
    }else if(s.mode==='track'){
      const t=s.track.at(s.mileage);
      const u=s.mileage-.32*(Math.cos(rat.ang)*t.dx+Math.sin(rat.ang)*t.dz);
      const p=s.track.at(u,s.offset);
      poo.x=p.x*TILE;poo.y=p.z*TILE;poo.deckY=p.y+RailSection.footing(s.offset,RailSection.spread(s.track,u))+.012;
      // 同一动作只让列车判定一次，沿途的小滴保留外观和脚底接触。
      if(!poo.trail)BAYTRACK.drop(s,poo,u);
    }else if(!poo.railLift){
      poo.deckY+=s.mode==='stairs' || s.mode==='flight' ? .072 : .035;
    }
    transit.poops.push(poo);
    if(transit.poops.length>POOP_MAX)transit.poops.shift().expired=true;
    if(poo.trail || poo.onTrack || poo.railLift)return;
    if(s.mode==='platform')announce();
    for(const n of transit.people){
      if(!reachable(s,n) || n.state==='slip' || n.state==='downed')continue;
      const d=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(d<135){
        n.stinkUntil=Math.max(n.stinkUntil||0,G.t+3.2);
        n.stinkFrom={x:poo.x,y:poo.y};
        npcSay(n,'gross',true);
      }
      if(d<65)npcStartle(n,1);
    }
  }
  function carFloorPoint(car,x,z,out){
    return RailTrain.world(car,x,carFloor,z,out);
  }
  function moveBelongings(dt){
    for(const list of [transit.poops,transit.foods]){
      for(let i=list.length-1;i>=0;i--){
        const o=list[i],car=o.railCar;
        if(o.expired){list.splice(i,1);continue;}
        if(o.railLift)o.deckY=o.railLift.y;
        if(car){
          carFloorPoint(car,o.localX,o.localZ,localPoint);
          o.x=localPoint.x*TILE;o.y=localPoint.z*TILE;o.deckY=localPoint.y;
        }
        if(list===transit.poops){
          ageStain(o,dt);
        }else{
          if(ItemStore.tickFood(o,dt)&&dt&&reachable(session.active,o))eat(o,i,list);
        }
      }
    }
  }
  return {sameSpace,reachable,dropFood,liftAt,drop,carFloorPoint,moveBelongings};
}
