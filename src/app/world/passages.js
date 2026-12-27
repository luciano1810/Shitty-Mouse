function floorPassages(space){
  function pitchY(){return space.current?.building?.floorHeight||FLOOR1_Y;}
  function floorAt(level){
    // 尾巴和同行的猫需要对梯段上的非整数楼层采样。
    const b=space.current?.building,lo=Math.floor(level),hi=Math.ceil(level);
    const base=b?.floors[lo]?.y,top=b?.floors[hi]?.y;
    if(base==null || top==null)return (level-(b?.streetLevel||0))*pitchY();
    return base+(top-base)*(level-lo);
  }
  function floorLabel(level){return space.current?.plan.directoryLabels?.[level]||(level+1)+'F';}
  function currentFloorY(){
    return space.current ? floorAt(space.current.level) : 0;
  }

  function floorBaseY(){
    return space.ride && space.ride.phase==='move'?space.ride.y:currentFloorY()+space.climbLift;
  }
  // 换层时，轿厢和楼梯上的实体独立于两端房间。轿厢内的污迹随轿底升降。
  const passagePiles=new Map();
  function transitPiles(){
    if(rat.stairway)return passagePiles.get(rat.stairway.s.o)||[];
    if(!space.current)return [];
    const list=passagePiles.get(space.current.building.id);
    if(!list)return [];
    if(space.climb)return list.filter(p=>!p.lift && p.storey===Math.min(space.climb.from,space.climb.to));
    const present=!!space.ride || space.lift?.level===space.current.level;
    const result=list.filter(p=>p.lift?present:!space.ride &&
      (p.storey===space.current.level || p.storey===space.current.level-1));
    for(const p of result)if(p.lift)p.deckY=floorBaseY()+.025;
    return result;
  }
  const onCarFloor=()=>!!space.lift && !space.climb && space.lift.level===space.current.level &&
    Math.abs(rat.x/TILE-space.current.plan.lift.x)<space.current.plan.lift.inner &&
    (rat.y/TILE-space.current.plan.lift.rear)*space.current.plan.lift.face>0 &&
    (rat.y/TILE-space.current.plan.lift.door)*space.current.plan.lift.face<0;
  function dropInTransit(p){
    const id=rat.stairway?.s.o??space.current.building.id;
    if(!passagePiles.has(id))passagePiles.set(id,[]);
    const list=passagePiles.get(id);
    p.lift=!rat.stairway && !space.climb;
    p.storey=space.climb && Math.min(space.climb.from,space.climb.to);
    if(p.lift)p.deckY=floorBaseY()+.025;
    else if(rat.stairway){
      const {y,s}=rat.stairway;
      p.deckY=Math.ceil(y*s.steps/s.rise-.00001)*s.rise/s.steps+.01;
    }else{
      const step=space.climb.gallery ? space.climb.rise/space.climb.gallery.steps : space.climb.s.rise/(2*space.climb.s.count);
      const base=space.climb.gallery?space.climb.base:floorAt(p.storey);
      p.deckY=base+Math.ceil((floorBaseY()-base)/step-.00001)*step+.016;
    }
    Stains.prepare(p,'metal');
    Stains.park(p);
    list.push(p);
    if(list.length>POOP_MAX)Stains.resume(list.shift());
  }
  const transitCats=()=> (space.ride || space.climb || rat.stairway)?.cats || [];
  // 关门时仍能看见出发层，换层后再随开门看见目标层。
  const arrivalCats=()=>space.climb ? G.cats.concat(space.climb.residents) :
    space.ride && space.ride.phase!=='move' ? G.cats : [];
  const landingCatY=c=>c.deckY ?? floorAt(space.climb?.residents.includes(c)?space.climb.to:space.current.level);
  function boarding(radius,filter){
    const cats=G.pursuit ? CITYCATS.take(radius,filter) : [];
    for(const c of cats){
      c.entry={x:c.x,y:c.y,delay:Math.hypot(c.x-rat.x,c.y-rat.y)/c.def.speed};
      c.deckY=floorBaseY();
    }
    return cats;
  }
  function follow(c,x,y,h,dt){
    const dx=x-c.x,dy=y-c.y;
    if(Math.hypot(dx,dy)>.01)c.ang=Math.atan2(dy,dx);
    c.vx=dx/(dt||1);c.vy=dy/(dt||1);
    c.x=x;c.y=y;c.deckY=h;
    tickTransitCat(c,dt);
    if(c.stun || !dt || Capture.active() || catStepOnStain(c,transitPiles()))return;
    c.state='chase';
    if(rat.inv<=0 && Math.abs((rat.stairway?.y??floorBaseY())-h)<.34 &&
        Math.hypot(x-rat.x,y-rat.y)<HERO3.catchRange(c,19))Capture.catchCat(c);
  }
  function disembark(t){
    for(const c of t.cats){
      delete c.entry;c.floor=G.floor;
      unstick(c,13);CITYCATS.arrive(c);
    }
  }
  function footwayCats(){
    const cats=boarding(2.7);
    for(const c of cats)c.deckY=G.floor?FLOOR1_Y:0;
    return cats;
  }
  const finishFootway=disembark;
  function followFootway(a,dt){
    const {s,u,v}=a;
    for(const c of a.cats){
      const e=c.entry;
      const span=c.stun?0:dt*c.def.speed/TILE;
      if(e.u==null){
        const start=a.from?s.run:0,p=OldStairs.point(s,start,0);
        const d=Math.hypot(p.x-c.x/TILE,p.z-c.y/TILE);
        if(d>span){
          const t=span/d;
          follow(c,c.x+(p.x*TILE-c.x)*t,c.y+(p.z*TILE-c.y)*t,p.y,dt);
          continue;
        }
        e.u=start;e.v=0;
      }
      const speed=e.u>=s.run && u>=s.run?span:span/Math.hypot(1,s.rise/s.run);
      e.u+=clamp(u-e.u,-speed,speed);
      const offset=e.u>s.run+.19?v:clamp(v,-s.side+.17,s.side-.17);
      e.v+=clamp(offset-e.v,-span,span);
      const p=OldStairs.point(s,e.u,e.v);
      follow(c,p.x*TILE,p.z*TILE,p.y,dt);
    }
  }
  return {floorAt,pitchY,floorLabel,currentFloorY,floorBaseY,transitPiles,onCarFloor,dropInTransit,
    transitCats,arrivalCats,landingCatY,boarding,follow,disembark,footwayCats,finishFootway,
    followFootway,clear:()=>passagePiles.clear()};
}
