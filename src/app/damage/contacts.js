// 同一空间查询供鼻尖、火舌、冲击波选择目标，旧城及普通楼层仍用各自的墙体数据。
function damageContacts(damage,cars,chains){
  const {kind,parked,explosive,canBreak,canDamageVehicle}=DamageMaterial;
  const {parkedWrecks,carsAt,igniteParkedWreck,hitParkedWreck,bashParkedWreck}=cars;
  const base=WorldManager.playerBase;
  function point(o,at){
    // 车库门敞开时，冲击和火焰的来源可能还在街上，车身与残骸归属原车位。
    const pose=o.vehiclePose;
    const scope=pose&&o.scope||at?.scope||WorldManager.layer();
    if(o.family==='cabin'&&o.vehicle?.bus)return BusCabin.doorPoint(o,at);
    if(o.family==='cabin' && at)return {...at,y:at.base+.32,scope};
    let y=pose?.y??at?.base??base(),x,z;
    const b=o.box;
    if(b && o.family && o.indexed){
      x=(b.x0+b.x1)/2;z=(b.z0+b.z1)/2;
      y=Math.max(b.y0,Math.min(y,b.y1));
      if(at){
        x=clamp(at.x,b.x0,b.x1);z=clamp(at.z,b.z0,b.z1);
      }
    }else if(o.__act){x=o.px/TILE;z=o.py/TILE;}
    else if(o.family==='loose')return {x:o.x,z:o.z,y:o.y,base:o.base,scope:o.scope,dx:o.velocity[0]*.32,dz:o.velocity[2]*.32};
    else if(o.family==='life'||o.family==='entry'){x=o.x;z=o.z;}
    else if(o.family==='room'||o.kind && o.w!=null && o.h!=null){
      x=o.x+(o.w||1)*.5;z=o.y+(o.h||1)*.5;
      if(o.terminal&&o.floor===1)y=CITYGAME.floorBaseY()+TIDE_T1.deck(z-TIDE_SITE.terminal.y0);
    }else{x=o.x/TILE;z=o.y/TILE;}
    const height=at?.y>y+.04?at.y:y+.33;
    const box=o.roomBounds;
    if(box){
      x=at?clamp(at.x,box.x0,box.x1):(box.x0+box.x1)/2;
      z=at?clamp(at.z,box.z0,box.z1):(box.z0+box.z1)/2;
    }
    const top=box?CITYGAME.floorBaseY()+box.high:b?.y1;
    return {x,z,base:y,y:Math.min(height,top??height),scope,dx:at?.dx||0,dz:at?.dz||0};
  }
  // 间接事件按层级查询；露天（y >= -1.2）的爆炸与火势可跨 street / metro 波及同高度车站结构与设施，
  // 被完整楼板/桥面/夹层顶棚隔开的物体及深层站厅仍与街面严格隔离。
  function slabSeparated(p,o,opts,crossScope){
    const b=o.box||(o.family==='loose'?{x0:o.x,x1:o.x,z0:o.z,z1:o.z,y0:o.base,y1:o.y}:null);
    if(!b)return false;
    const sy=p.base;
    if(!crossScope&&b.y0<=sy+.45&&b.y1>=sy-.45)return false;
    const cx=clamp(p.x,b.x0,b.x1),cz=clamp(p.z,b.z0,b.z1);
    const ty=clamp(sy,b.y0,b.y1);
    const lowY=Math.min(sy,ty),highY=Math.max(sy,ty);
    if(crossScope){
      if(sy<-1.2||b.y1<-1.0||Math.abs(ty-sy)>(opts.heat?1.1:2.6))return true;
      const openApproach=CITY3D.stationApproachAt(Math.floor(cx),Math.floor(cz))||
        CITY3D.stationApproachAt(Math.floor(p.x),Math.floor(p.z));
      if(sy<1.2&&b.y0<1.2){
        if(!openApproach)return true;
        if(b.y1<-.15&&sy>=-.15)return true;
      }
    }
    function covered(x,z){
      const ceiling=W3.ceilingAt(x,z,0);
      if(ceiling>lowY+.15&&ceiling<=highY+.05)return true;
      const deck=CITYDECK.below(x,z,highY+.1);
      return deck&&deck.y>lowY+.2;
    }
    return covered(cx,cz)||covered(p.x,p.z);
  }
  function targets(p,r,opts={}){
    const {scope,base:y}=p,street=scope==='street',station=scope==='metro';
    const objects=new Set();
    const checkSlab=!!(opts.blast||opts.heat);
    if(street || station){
      const lo=opts.heat ? .08 : .65;
      const up=opts.heat ? 1.25 : 3.45;
      // 移动车门跟随车流查询，不在街具索引中留下停车时的旧位置。
      if(street)CL3.nearCars(p.x,p.z,r+5,car=>{
        if(!car.bus?.inService||opts.source&&car.effect===opts.source)return;
        for(const o of car.bus.doors){
          if(!canBreak(o)||o===opts.exclude)continue;
          const q=point(o,p);
          if(q.base>y+up-lo||q.base+1.30*car.scale<y-lo||Math.hypot(q.x-p.x,q.z-p.z)>r)continue;
          if(checkSlab&&slabSeparated(p,{box:{x0:q.x,x1:q.x,z0:q.z,z1:q.z,
            y0:q.base,y1:q.base+1.30*car.scale}},opts,false))continue;
          objects.add(o);
        }
      });
      for(const o of CITYPARTS.query(p.x,y-lo,p.z,r,up,scope)){
        if(checkSlab&&slabSeparated(p,o,opts,false))continue;
        objects.add(o);
      }
      if((opts.blast||opts.heat) && y>=-1.2){
        const cross=street?'metro':'street';
        for(const o of CITYPARTS.query(p.x,y-lo,p.z,r,up,cross)){
          if(o.box && o.box.y1>=-1.0 && !slabSeparated(p,o,opts,true))objects.add(o);
        }
      }
    }
    if(!street&&!station&&(opts.heat||opts.blast)){
      for(const o of CITYPARTS.query(p.x,y-.65,p.z,r,3.45,scope))if(o.vehiclePose)objects.add(o);
    }
    if(opts.heat||opts.blast)for(const o of TideDynamics.nearProps(p.x,y,p.z,r,scope)){
      if(checkSlab&&slabSeparated(p,o,opts,false))continue;
      objects.add(o);
    }
    if(!station && WorldManager.layer()===scope && (!street || Math.abs(y)<.55)){
      for(const o of CONTACT3.nearOwners(p.x,street?y-.22:-.1,p.z,r,1.94))objects.add(o);
      if(!G.floor)for(const o of CITYACT.nearFixtures(p.x,p.z,r,!!G.inBuilding))objects.add(o);
      for(const it of G.items)if(it.floor===G.floor && Math.hypot(it.x/TILE-p.x,it.y/TILE-p.z)<=r+.24)objects.add(it);
      if(!street||p.x-r<legacyEdge.w&&p.z-r<legacyEdge.h)for(const o of MAP[G.floor].objs){
        // 已装配的家具由实际零件命中，滑行期间原地图格不再代表家具的位置。
        if(!o.breakable||o.broken||o.roomBounds)continue;
        const dx=Math.max(0,o.x-p.x,p.x-o.x-(o.w||1)),dz=Math.max(0,o.y-p.z,p.z-o.y-(o.h||1));
        if(opts.crash?Math.max(dx,dz)<=r:dx*dx+dz*dz<=r*r)objects.add(o);
      }
    }
    return objects;
  }
  // Use the closest face on a long sofa, truck or rack, not its centre.
  function contactPoint(o,p){
    const q=point(o,p);
    if(!o.roomBounds && !o.indexed && !o.__act && o.kind && o.w!=null && o.h!=null && o.family!=='loose'){
      q.x=clamp(p.x,o.x,o.x+o.w);q.z=clamp(p.z,o.y,o.y+o.h);
    }
    return q;
  }
  function fuel(o,p,fromRat){
    if(!canBreak(o)||!canDamageVehicle(o,fromRat))return null;
    if(o.family==='room'&&!CITYGAME.current()?.plan?.objs.includes(o))return null;
    if(!DamageMaterial.fuel(o))return null;
    const q=contactPoint(o,p);
    return Math.abs(q.base-p.base)<.86?q:null;
  }
  // Grid walls belong to the original houses or to the current indoor
  // partition. CITYBREACH owns the building shell, including shared corners.
  function gridWalls(p,r,fromRat,amount,limit){
    if(p.scope!==WorldManager.layer()||p.scope==='metro'||p.scope==='street'&&Math.abs(p.base)>.55)return 0;
    const grid=MAP[G.floor].grid,plan=CITYGAME.current()?.plan,tiles=[];
    for(let z=Math.floor(p.z-r);z<=p.z+r;z++)for(let x=Math.floor(p.x-r);x<=p.x+r;x++){
      if(grid[z]?.[x]!=='#'||(!plan&&!G.floor&&CITY3D.buildingAt(x,z)))continue;
      if(plan && plan.panels?.get(x+','+z)?.outer)continue;
      const d=Math.hypot(x+.5-p.x,z+.5-p.z);
      if(d<=r+.32)tiles.push({x,z,d});
    }
    let n=0;
    for(const {x,z,d} of tiles.sort((a,b)=>a.d-b.d).slice(0,limit)){
      const k=limit>1?clamp(1.34-.94*d/r,.35,1):1;
      if(damageWall(x,z,amount*k,true,fromRat,p))n++;
    }
    return n;
  }
  function heatWalls(p,r,fromRat,amount){
    gridWalls(p,r,fromRat,amount,1);
    if(p.scope==='street'||G.inBuilding)CITYBREACH.heat(p,r,fromRat,amount);
  }
  function area(p,r,fromRat=false,opts={}){
    const scope=p.scope||WorldManager.layer(),street=scope==='street';
    const y=p.base??p.y,at={...p,scope,base:y};
    let n=0;
    if(street&&opts.blast&&r>=3&&CR3.carriageAt(p.x,p.z))Response3.obstruction({...at,fire:true});
    for(const o of targets(at,r,opts)){
      if(o===opts.exclude||!canBreak(o)||opts.crash&&o.family==='room'||opts.facades&&o.family==='curtain')continue;
      let force=opts.amount??99,hit=at;
      if(opts.blast){
        // Loose bodies receive momentum first, then land, break or catch fire.
        if(o.family==='loose'){
          if(o.kind==='drum'&&Math.abs(o.base-y)<.86){
            // Keep the drum in Jolt until the heated shell splits, so the
            // next blast follows its flight instead of the old spawn point.
            chains.heatDrum(o,fromRat,Evidence.active);
          }
          continue;
        }
        const q=contactPoint(o,at),dx=q.x-at.x,dz=q.z-at.z,d=Math.hypot(dx,dz);
        if(!Number.isFinite(d))continue;
        const k=clamp(1-d/r,0,1),t=kind(o);
        if(!explosive(t) && !parked(t) && d>r*.78 && d>r*(.82+Math.random()*.24))continue;
        const jitter=.86+Math.random()*.30;
        force=(1.35+opts.blast*(.65+4.9*k))*jitter;
        if(explosive(t))force=Math.max(force,d<r*.92?7:3);
        else if(parked(t))force=Math.max(force,d<r*.55?22:d<r*.78?14:5);
        const a=Math.atan2(dz,dx);
        hit={...at,dx:Math.cos(a)*k,dz:Math.sin(a)*k};
        if(!parked(t) && !o.family && o.breakable && o.hp<=force && canDamageVehicle(o,fromRat) && !o.__act){
          const x=(o.x+o.w/2)*TILE,z=(o.y+o.h/2)*TILE,dir=Math.atan2(z-p.z*TILE,x-p.x*TILE);
          const v=(2+5*k)*TILE;
          Evidence.attach(o,fromRat?Evidence.active:null);
          o.thrown={fromRat,x,y:z,dir,z:.3,vx:Math.cos(dir)*v,vy:Math.sin(dir)*v,vz:2+4*k,spin:Math.sin(dir*4)*6,t:0};
          o.blastT=G.t;
        }
      }
      if(damage(o,force,true,fromRat,hit))n++;
    }
    if(opts.blast){
      for(const w of parkedWrecks){
        if(!w.exploded&&cars.wreckHit(w,at,r))igniteParkedWreck(w,fromRat,'boom');
      }
    }
    if(street && opts.cars!==false){
      n+=carsAt(at,r,fromRat,false,opts);
    }
    if((street||G.inBuilding&&scope===WorldManager.layer())&&opts.facades)n+=CITYBREACH.impact(at,r,fromRat,opts.facades);
    if(opts.blast)n+=gridWalls(at,r,fromRat,opts.blast*4.5,10);
    // 车辆撞毁仍处理撞击所在格及八邻格。普通楼归外壳，老城墙格沿用相同的空间过滤。
    else if(opts.crash)n+=gridWalls({...at,x:Math.floor(p.x)+.5,z:Math.floor(p.z)+.5},1.5,fromRat,99,9);
    if(street && opts.guards)n+=CITYIMPACT.guard(p.x,y,p.z,r,fromRat);
    return n;
  }
  function strike(x,z,dx,dz,contact){
    return Evidence.within(Evidence.active||rat,strikeAt,x,z,dx,dz,contact);
  }
  function strikeAt(x,z,dx,dz,contact){
    const scope=WorldManager.layer(),station=scope==='metro',y=base();
    const mode=station && BAYRAIL.state().mode;
    const amount=G.pursuit?(rat.hero==='capybara'?3:2):1;
    const r=CONTACT3.mouse.head+CONTACT3.mouse.snout+.063;
    const at={x:x+dx*r,z:z+dz*r,base:y,y,dx,dz,scope,directAnimal:true};
    if(BusRide.active()){
      const door=BusCabin.struckDoor(rat.ride.car,at,true);
      if(!door)return false;
      damage(door,amount,false,true,at);
      return true;
    }
    if(contact?.owner?.bayWall){
      // 曲墙可能离开整格地契，伤害仍记在对应的承重墙段上。
      const {id,x,z}=contact.owner.bayWall;
      CITYBREACH.hit(CITY3D.getBuilding(id),x,z,amount,false,true,0,true,{at});
      return true;
    }
    if(contact?.tile){
      const {tx,tz}=contact;
      const map=MAP[G.floor],tile=map.grid[tz]?.[tx];
      if(tile==='X'){
        const item=map.objs.find(o=>canBreak(o) && tx>=o.x && tx<o.x+(o.w||1) && tz>=o.y && tz<o.y+(o.h||1));
        if(!item)return false;
        damage(item,amount,false,true,at);
        return true;
      }
      if(G.inBuilding ? !CITYGAME.current()?.plan.panels?.has(tx+','+tz) :
         tile!=='#' && (G.floor || !CITY3D.buildingAt(tx,tz)))return false;
      damageWall(tx,tz,amount,false,true,at);
      return true;
    }
    if(mode==='train')return BAYRAIL.cabinHit(at,amount);
    if(station && !['hall','platform','lobby','track','stairs'].includes(mode))return false;
    if(contact?.owner?.parkedWreck)return bashParkedWreck(contact.owner);
    if(canBreak(contact?.owner)){
      if(contact.owner.family==='loose'){
        TideDynamics.kick(contact.owner,true);
        if(['trolley','carton','crate'].includes(contact.owner.kind))return true;
      }
      damage(contact.owner,amount,false,true,at);
      return true;
    }
    if(scope==='street' && carsAt(at,.163,true,true,{amount}))return true;
    if(hitParkedWreck(at,.22))return true;
    if(contact)return false;
    // 非实心物件（花丛、伞架、地毯）和站内局部空间，在鼻尖前方窄范围命中。
    let best=null,bestD=Infinity;
    function consider(o,px,pz,pad=.19){
      if(!canBreak(o))return;
      const dist=Math.hypot(at.x-px,at.z-pz);
      if(dist>pad || (px-x)*dx+(pz-z)*dz<-.018 || dist>=bestD)return;
      best=o;bestD=dist;
    }
    if(station || scope==='street'){
      const qScopes=station?['metro','street']:['street'];
      const reach=station?.42:.23;
      for(const sc of qScopes){
        for(const o of CITYPARTS.query(at.x,y-.12,at.z,reach,1.15,sc)){
          if(!station && !CONTACT3.touches(o,at.x,y,at.z,.19,.96))continue;
          const b=o.box;
          consider(o,clamp(at.x,b.x0,b.x1),clamp(at.z,b.z0,b.z1),reach);
        }
      }
    }
    if(!station && !rat.deck){
      if(!G.floor)for(const o of CITYACT.nearFixtures(at.x,at.z,.18,!!G.inBuilding))
        consider(o,o.px/TILE,o.py/TILE,.44);
      for(const it of G.items)if(it.floor===G.floor)consider(it,it.x/TILE,it.y/TILE,.31);
      if(G.inBuilding || G.floor || x<100&&z<95)for(const o of MAP[G.floor].objs)
        if(o.breakable && !o.broken && !o.solid)
          consider(o,clamp(at.x,o.x,o.x+o.w),clamp(at.z,o.y,o.y+o.h));
    }
    if(best){
      damage(best,amount,false,true,at);
      return true;
    }
    if(rat.deck && CITYIMPACT.guard(at.x,y,at.z,.83,true,false)){
      WRECK3.scatter({...at,y:y+.33},'metal');
      return true;
    }
    return false;
  }
  return {targets,point,fuel,heatWalls,area,strike};
}
