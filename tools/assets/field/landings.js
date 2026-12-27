// views squeeze-flush squeeze-run squeeze-cross squeeze-tail squeeze-cats squeeze-attic squeeze-crowd squeeze-out
// views topwalk-rise topwalk-turn topwalk-exit topwalk-breach=95 topride-call topride-track topride-arrival topride-split=93
{
  // Exercise the owner's movement code with its actual chase speed, including
  // each supported shop-house doorway. A crowd only lives in this QA copy.
  const host=()=>G.owners.find(o=>o.homeLandlord);
  function passage(d,end){
    const o=host(),sx=d.across?0:1,sz=d.across?1:0,base=d.floor*FLOOR1_Y;
    const point=(along,side,h)=>[d.x+along*sx+side*sz,base+h,d.z+along*sz-side*sx];
    const place=(q,p,u,speed=0)=>{
      const [x,,z]=point(p,u,0);
      Object.assign(q,{floor:d.floor,x:x*TILE,y:z*TILE,ang:Math.atan2(sz,sx),vx:speed*sx,vy:speed*sz});
    };
    const offset=()=>(o.x/TILE-d.x)*sx+(o.y/TILE-d.z)*sz;
    switchFloor(d.floor);
    place(rat,1.32,-.39);rat.inv=60;
    place(o,-1.03,.24);
    const [x,,z]=point(1.25,.24,0);
    Object.assign(o,{state:'chase',caughtCd:9,stuck:0,path:[{x:x*TILE,y:z*TILE}]});
    let frame=0,min=1;
    for(;frame<124&&offset()<end;frame++){
      ownerWalkAlongPath(o,1/60,CFG.owner.chaseSpeed);
      HomeDoors.advance(1/60);
      if(Math.abs(offset())<.276)min=Math.min(min,d.k);
    }
    return {o,point,offset,place,frame,min};
  }
  routes.squeeze=angle=>{
    const lower=HomeDoors.levels[0],upper=HomeDoors.levels[1];
    const loft=['attic','out','crowd'].includes(angle);
    const d=loft?upper[3]:lower[angle==='flush'?0:angle==='run'?2:angle==='cats'?4:angle==='cross'?3:1];
    if(angle==='flush'){
      const transitions=[];
      for(const floor of HomeDoors.levels)for(const door of floor){
        if(!HomeDoors.supported(door))continue;
        const {frame,min,offset}=passage(door,.38);
        transitions.push([door.floor,door.x,door.z,door.k,frame,min,offset()]);
        check(door.k===1&&offset()>.33&&min>.54,'blocked '+[door.x,door.z,door.floor,offset(),min]);
      }
      note('all-passages',transitions);
      HomeDoors.reset();
    }
    const door=HomeDoors.levels[d.floor].find(v=>v.x===d.x&&v.z===d.z);
    const through=['tail','cross','out'].includes(angle);
    const {point,place,o,offset,min}=passage(door,through?.68:angle==='run'?-.47:.02);
    const isCrowd=['crowd','cats'].includes(angle);
    if(isCrowd){
      const visitor=G.owners.find(n=>n!==o);
      if(visitor)place(visitor,-.87,-.28);
      if(G.cats.length)place(G.cats[0],-.56,.59);
    }
    place(rat,through?.39:0,-.445);
    const contacts=[];
    HomeDoors.collect(contacts,d.x-.11,d.z-.11,d.x+.11,d.z+.11,0,.38,d.floor);
    if(angle!=='run')check(door.target===1&&door.k===1&&!contacts.length&&!HomeDoors.offer(),'unsafe to close');
    if(through)look(point(-1.53,-.7,.43),point(.27,-.36,.18),58);
    else look(point(2.27,-.18,1.28),point(-.17,0,.91),68);
    note('pass',{id:[d.floor,d.x,d.z],owner:offset(),min,open:door.k,contacts:contacts.length,crowd:isCrowd});
  };
  const id='bld-downtown-019';
  function approach(shaft){
    switchFloor(0);
    const b=CITY3D.getBuilding(id),level=b.floors.length-2,to=level+1;
    if(!CITYGAME.enterBuilding(id,level))throw Error('cannot visit high floor');
    const plan=CITYGAME.current().plan,stairs=shaft==='stairs';
    const c=plan[shaft],f=stairs?plan.flight:plan.lift;
    const inward=stairs?-1:1;
    const x=c.x+inward*(c.w/2+1.56),z=f.front-.68;
    const h=StructuralDamage.addFloorBreach(id,level,x,z,1.28,false,true);
    note('slab',{x,z,level,to,shaft,h,missing:BuildingDamage.floor(id,level)?.removed});
    check(h&&BuildingDamage.landing(plan,shaft,stairs?1:0),'approach lost');
    Object.assign(rat,{x:(f.x-(stairs?f.mid:0))*TILE,y:(f.front+(stairs?-.02:.33))*TILE,
      vx:0,vy:stairs?-80:0,inv:60});
    return {plan,f,level,to};
  }
  function lost(top){
    const plan=CITYGAME.current().plan,f=top?plan.flight:plan.lift;
    const level=CITYGAME.current().level;
    const g=BuildingDamage.landing(plan,top?'stairs':'elevator',top?-1:0);
    if(!g)throw Error('landing already lost');
    const x=.5*(g.left+g.right+1),z=g.z+.5,y=CITYGAME.floorBaseY();
    Object.assign(rat,{x:(x-2.44)*TILE,y:(z+1.44)*TILE,inv:30,vx:0,vy:0});
    const h=StructuralDamage.addFloorBreach(id,level,x,z,1.21,false,true);
    check(h&&!BuildingDamage.landing(plan,top?'stairs':'elevator',top?-1:0),'unsafe landing still available');
    look([x-.96,y+1.59,z+1.87],[x,y+.07,z-.97],72);
    note('lost',{level,x,z,shaft:f.x,removed:BuildingDamage.floor(id,level)?.removed});
  }
  let to;
  routes.topwalk=angle=>{
    if(angle==='rise'){
      const start=approach('stairs');
      to=start.to;
      if(!CITYGAME.climbFloor(to))throw Error('climbing rejected');
    }
    if(angle==='breach')return lost(true);
    const f=CITYGAME.current().plan.flight;
    function walk(x,y,until){
      rat.vx=x*2*TILE;rat.vy=y*2*TILE;
      for(let i=0;i<370;i++){
        if(until())return;
        G.t+=1/60;CITYGAME.moveVertical(1/60);CITYGAME.updateVertical(1/60);
      }
      throw Error('stalled '+angle);
    }
    if(angle==='turn')walk(0,-1,()=>rat.y/TILE<=f.turn-.22);
    if(angle==='exit'){
      walk(1,0,()=>rat.x/TILE>=f.x+f.mid);
      walk(0,1,()=>CITYGAME.current().level===to);
    }
    const y=CITYGAME.floorBaseY(),x=rat.x/TILE,z=rat.y/TILE;
    note('stairs',{x,y,z,level:CITYGAME.current().level,to});
    if(angle==='turn')look([x+.24,y+.83,f.turn+.74],[x,y+.15,z],68);
    else if(angle==='rise')look([x-.81,y+1.14,z+1.38],[x-1.14,y+.15,z-.62],76);
    else look([x+.28,y+.73,z+1.28],[x,y+.17,z-.4],63);
  };
  routes.topride=angle=>{
    if(angle==='call'){
      const a=approach('elevator');to=a.to;
      if(!CITYGAME.useLift())throw Error('lift not found');
      for(let i=0;i<950&&CITYGAME.liftState().open<1;i++)CITYGAME.updateVertical(1/60);
    }
    if(angle==='split')return lost(false);
    const f=CITYGAME.current().plan.lift;
    if(angle==='track'){
      rat.x=f.x*TILE;rat.y=f.z*TILE;
      if(!CITYGAME.enterFloor(to))throw Error('lift cannot depart');
      for(let i=0;i<49;i++)CITYGAME.updateVertical(1/60);
    }else if(angle==='arrival'){
      for(let i=0;i<280&&CITYGAME.isRiding();i++)CITYGAME.updateVertical(1/60);
      check(CITYGAME.current().level===to,'wrong top floor');
    }
    const car=CITYGAME.elevatorRig().group,y=CITYGAME.floorBaseY();
    note('lift',{y,car:car.position.y,level:CITYGAME.current().level,to,phase:CITYGAME.liftState().phase});
    check(Math.abs(car.position.y-y)<.001,'floating cabin');
    if(angle==='track')look([f.x-f.inner*.48,y+.72,f.rear+.22],[f.x+.11,y+.95,f.front],78);
    else look([f.x+.27,y+.94,f.front+2.1],[f.x,y+.72,f.front-.58],61);
  };
}
