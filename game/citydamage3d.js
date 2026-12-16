/* 所有城市层共用的物损入口。碰撞用楼层局部坐标，粒子、车身和桥面用世界高度。
   临时楼层只保存稳定的物件键和剩余耐久，不保留卸载的几何或碰撞引用。 */
const CITYDAMAGE=(()=>{
  'use strict';
  const lost=new Set(),wounds=new Map(),delayed=[],heatedDrums=new Map(),floors=new Set();
  let health=new WeakMap(),total=0,nextBlast=0,nextFloorSweep=0;
  const core=new Set(['stairs','escalator','elevator','lift','doorButton','elevatorButton','hole','manhole','railEntrance','pipe']);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const kind=o=>o.type||o.kind||o.id||'fixture';
  const base=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:rat.deck?.y??BAYRAIL.height()??rat.siteY??0;
  const parked=t=>/^(car|parkedcar2?|bus|truck|van|pickup|tractor|excavator|dumpTruck|concreteMixer|pumpTruck|roadRoller|wheelLoader|forklift|reachStacker|boxcar|taxi|sedan|scooter|motorbike|motorcycle)$/i.test(t);
  // 老城物件和新区模型在扣血之前共用同一个判定，雷击和环境火不能引爆停放车辆。
  const canDamageVehicle=(o,fromRat)=>!G.pursuit || fromRat || !(parked(kind(o))||o.family==='boat'||kind(o)==='aircraft');
  const explosive=t=>/^(barrel|transformer|generator|gasTank|fuel|gas|propane|fuelTank)$/i.test(t);
  function material(t){
    if(/hydrant|fountain|sprinkler|water|basin|sink|toilet|bath|pool|buoy/i.test(t))return 'water';
    if(/tree|shrub|bush|hedge|planter|plant|flower|palm|grass|garden|windrow/i.test(t))return 'green';
    if(/window|screen|glass|lamp|mirror|tv|phone|display|light|sign|neon|kiosk/i.test(t))return 'glass';
    if(/shelf|case|stair|bench|crate|box|wood|pallet|desk|bed|cafe|umbrella|couch|chair|stall|sofa|cabinet|table|shed|wardrobe|mat|rug|carton|coffee|paper|fence|book|curtain|stool/i.test(t))return 'wood';
    if(/wall|post|brick|stone|beacon|block|bollard|dock|fixture|viaductPier|viaductSpan|railParapet/i.test(t))return 'stone';
    return 'metal';
  }
  function strength(t){
    if(/aircraft|jetbridge|viaductPier/.test(t))return 8;
    if(/beacon|gantry|crane|scaffold|transformer|container|boxcar|hoarding|tower|shed|substation/i.test(t))return 6;
    if(parked(t)||/tree|barrel|vendor|vending|hydrant|light|lamp|freezer|fridge|dryer|cabinet|trash|busstop|phone|desk|dumpster|fountain|planter|stall|booth|fence|bollard|generator|kiosk|large|bench|wall|dock|turnstile/i.test(t))return 4;
    return 2;
  }
  function erase(plan,o){
    const grid=plan.grid;
    for(let z=o.y;z<o.y+(o.h||1);z++)for(let x=o.x;x<o.x+(o.w||1);x++){
      const row=grid[z-plan.y0],i=x-plan.x0;
      if(row?.[i]!=='X')continue;
      const floor=o.floorCh||'x';
      row[i]=floor;
      if(plan===CITYGAME.current()?.plan){
        MAP[0].grid[z][x]=floor;
        MAP[0].free.push({x,y:z});
      }
    }
  }
  // Transfer a portable fixture to a rigid body without registering damage.
  function releaseCart(o){
    const plan=CITYGAME.current()?.plan;
    if(!plan?.airport||!o?.wreckKey||o.service!=='cart'||o.broken||!plan.objs.includes(o))return false;
    if(!CITYPARTS.remove(o,true))return false;
    o.solid=false;erase(plan,o);lost.add(o.wreckKey);wounds.delete(o.wreckKey);
    return true;
  }
  function roomPlan(source){
    if(!source)return source;
    const p={...source,template:source,grid:source.grid.map(row=>Array.from(row))};
    const prefix=p.buildingId+':'+p.level+':';
    p.objs=source.objs.map((obj,i)=>{
      const o={...obj};
      if(o.core||core.has(o.kind))return o;
      o.wreckKey=o.fixture && o.kind==='fountain'?p.buildingId+':pool':prefix+i+':'+o.kind+':'+o.x+','+o.y;
      o.family='room';o.breakable=true;o.maxHp=strength(o.kind);
      o.hp=wounds.get(o.wreckKey)??o.maxHp;
      if(lost.has(o.wreckKey)){
        o.broken=true;o.solid=false;erase(p,o);
      }
      return o;
    });
    for(let z=1;z<p.h-1;z++)for(let x=1;x<p.w-1;x++)
      if(p.grid[z][x]==='#' && lost.has(prefix+'wall:'+(p.x0+x)+','+(p.y0+z)))p.grid[z][x]='x';
    CITYBREACH.applyRoom(p);
    if(p.airport && p.level)TIDE_STRUCTURE.applyDepartures(p);
    return p;
  }
  function point(o,at){
    const scope=at?.scope||WRECK3.layer();
    if(o.family==='cabin' && at)return {...at,y:at.base+.32,scope};
    let y=at?.base??base(),x,z;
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
    return {x,z,base:y,y:y+.33,scope,dx:at?.dx||0,dz:at?.dz||0};
  }
  function chip(p,mat,hp,indirect){
    WRECK3.scatter(p,mat,6,.68);
    window.TideDynamics?.dent(p,mat,hp);
    if(indirect)return;
    addNoise(8,p.x*TILE,p.z*TILE);
    addText(p.x*TILE,p.z*TILE-22,'再撞 '+Math.ceil(hp/(G.pursuit?2:1))+' 次','#f2d5ab',13);
    sfx.hitBreak();
    G.shake=Math.max(G.shake,.32);G.shakeT=.08;
    G.hitStop=Math.max(G.hitStop||0,.018);
  }
  function record(t,p,indirect,fromRat,asset){
    window.TideDynamics?.invalidate();
    const wall=t==='wall',k=wall?'wallsBroken':'broken';
    const fee=bookIncident(fromRat && k,(wall?300:100)*(indirect?.3:1),t,{indirect,asset,at:p});
    G[k]=(G[k]||0)+1;
    if(G.pursuit && fee && !indirect)G.pursuit[wall?'directWalls':'directBroken']++;
    total++;
    if(!indirect){
      const x=p.x*TILE,y=p.z*TILE;
      if(!G.pursuit)popText(x,y-20,fee,'#ffd08a',21);
      sfx.crashBreak();addNoise(wall?20:14,x,y);
      G.shake=Math.max(G.shake,.78);G.shakeT=.14;
      G.hitStop=Math.max(G.hitStop||0,wall?.042:.034);
      if(typeof C3!=='undefined'&&C3.kick)C3.kick(wall?.62:.38,.18);
    }
  }
  function detach(o,fromRat){
    for(let i=SOURCES.length-1;i>=0;i--){
      const s=SOURCES[i];
      if(s.owner===o || s.obj===o || o.wreckKey && o.wreckKey===s.wreckKey){
        s.stock=0;s.searching=0;SOURCES.splice(i,1);
      }
    }
    if(o.__act)o.anim=null;
    if(o.family==='loose'){heatedDrums.delete(o);TideDynamics.destroy(o);}
    if(o.family==='site')SITE3.broken(o,fromRat);
    if(o.family==='entry')CITYGAME.shatterDoor(o);
    if(G.target?.ref===o || G.target?.ref?.owner===o)G.target=null;
  }
  function wallDust(x,z){
    const y=base(),p={x:x+.5,z:z+.5,y:y+.56,base:y};
    WRECK3.scatter(p,'stone',22,1.32);
    WRECK3.scar(p,'stone');WRECK3.plume(p,'dust',1.08,1.15);
    return p;
  }
  function roomWall(x,z,amount,indirect=false,fromRat=!indirect){
    const plan=CITYGAME.current()?.plan,panel=plan?.panels?.get(x+','+z);
    if(!panel || panel.broken)return false; // 楼梯井、挑空和门洞不当成墙。
    if(panel.outer)return CITYBREACH.hit(G.inBuilding.building,x,z,amount,indirect,fromRat,plan.level);
    const key=plan.buildingId+':'+plan.level+':wall:'+x+','+z;
    const hp=(wounds.get(key)??4)-amount;
    if(hp>0){
      wounds.set(key,hp);chip({x:x+.5,z:z+.5,y:base()+.38,base:base()},'stone',hp,indirect);
      return false;
    }
    lost.add(key);wounds.delete(key);
    plan.grid[z-plan.y0][x-plan.x0]=MAP[0].grid[z][x]='x';
    MAP[0].free.push({x,y:z});
    CONTACT3.breach(x,z);
    record('wall',wallDust(x,z),indirect,fromRat);
    return true;
  }
  function finish(o,p,fromRat,indirect,realShards=null){
    detach(o,fromRat);
    const t=kind(o),vehicle=parked(t);
    const mat=o.kind==='apple'||o.kind==='orange'?'green':o.kind==='ball'||o.kind==='cone'?'wood':material(t);
    const craft=o.family==='boat'?'boat':t==='aircraft'?'aircraft':/^(boxcar|railCar)$/i.test(t)?'train':null;
    const plane=craft==='aircraft'&&TIDE_JET.parked.find(j=>j.owner===o);
    if(craft&&!plane){
      const n={boat:12,aircraft:20,train:18}[craft];
      TideDynamics.emit('wreck_'+craft,{...p,y:p.base+(craft==='aircraft'?2.1:.86)},n,craft==='boat'?2.8:4);
      WRECK3.scatter(p,'glass',18,1.98);
      WRECK3.plume(p,craft==='boat'?'water':'dust',2.8,2.5);
    }else if(/^(bike|bicycle|tricycle|beltLoader|trolley|cart|tractor|rickshaw)$/i.test(t)||o.kind==='trolley'){
      TideDynamics.emit('wreck_car',p,7,1.65);
    }
    window.TideDynamics?.breakParts(o,p,mat,realShards);
    if(vehicle)Response3.obstruction(p);
    else Response3.fixture(o,p);
    WRECK3.scatter(p,mat,vehicle?24:realShards?.length?9:16,vehicle?1.38:1.12);
    WRECK3.scar(p,mat);
    if(mat==='water'){
      WRECK3.plume(p,'water',2.75,1.1);
      TideFire.douse(p.x,p.base,p.z,/hydrant|sprinkler|fountain/i.test(t)?3.25:1.75,p.scope);
    }
    else if(vehicle||explosive(t)||craft==='aircraft'){
      const car=o.box && o.indexed && !craft;
      const center=car?{...p,x:(o.box.x0+o.box.x1)/2,z:(o.box.z0+o.box.z1)/2}:p;
      WRECK3.scatter(center,'glass',14,1.46);
      WRECK3.plume(center,'fire',1.76,1.19);
      if(vehicle){
        G.carCrashes=(G.carCrashes||0)+1;questTick('carcrash',1);
      }
      // A direct hit gives the player time to get clear. Secondary blasts
      // travel outwards in short, staggered waves instead of one huge tick.
      const delay=indirect ? .46+(vehicle ? .28 : 0)+Math.abs(Math.sin(p.x+p.z*3))*.27 : 1.42;
      // Keep a disabled aircraft on the stand throughout the ignition delay.
      const air=plane?TIDE_WRECKAGE.hold(plane.matrix,{...center,fromRat},{links:TIDE_STRUCTURE.breakBridge(o)}):null;
      delayed.push({p:center,cause:Evidence.active,delay,fromRat,vehicle,air,wheels:vehicle&&!craft,large:/truck|bus|transformer|fuelTank|aircraft/i.test(t)});
      if(!indirect)addText(center.x*TILE,center.z*TILE-32,'要炸了！','#ff9a42',17);
    }else if(mat==='stone'||mat==='wood')WRECK3.plume(p,'dust',.96,.78);
    else if(mat==='glass'||mat==='metal')WRECK3.scatter(p,'fire',7,.98);
  }
  function legacy(o,indirect,fromRat){
    finish(o,point(o),fromRat,indirect);
  }
  function canBreak(o){
    if(!o || o.broken || o._hidden || o.core || (!o.__act && core.has(kind(o))))return false;
    return !!(o.family || o.__act || o.breakable || G.items?.includes(o));
  }
  function damage(o,amount,indirect=false,fromRat=!indirect,at=null){
    if(!canBreak(o) || !canDamageVehicle(o,fromRat))return false;
    // An open lobby can contribute furniture to street contacts. Only mutate
    // the owning copy, never an unrelated floor or an unloaded room.
    const plan=o.family==='room'?(CITYGAME.current()?.plan||CITYGAME.previewPlan()):null;
    if(o.family==='room'&&!plan?.objs.includes(o))return false;
    if(fromRat&&!indirect)Pranks.emit('impact',{o});
    if(o.family==='marina'&&o.pane)return TIDE_MARINA.strike(o,amount,indirect,fromRat);
    if(o.family==='curtain'||o.portal!=null&&o.family==='terminal')return TIDE_STRUCTURE.strike(o,amount,indirect,fromRat,at);
    if(!o.family && !o.__act && o.breakable && MAP[G.floor]?.objs.includes(o))
      return damageObject(o,amount,indirect,fromRat);
    const t=kind(o),p=point(o,at);
    if(!Number.isFinite(p.x+p.z+p.y))return false;
    const key=o.wreckKey;
    if(key && lost.has(key))return false;
    const maxHp=strength(t);
    const hp=((key?wounds.get(key):health.get(o))??maxHp)-amount;
    if(o.family==='room')o.hp=hp;
    const gear=G.items?.indexOf(o)??-1;
    const temp=gear!==-1 || o.indoor || o.family==='room';
    if(hp>0){
      if(key)wounds.set(key,hp);else health.set(o,hp);
      const hitDx=p.dx||(p.x-rat.x/TILE)||Math.cos(rat.ang||0);
      const hitDz=p.dz||(p.z-rat.y/TILE)||Math.sin(rat.ang||0);
      if(CITYPARTS.deform(o,hitDx,hitDz,1-hp/maxHp,temp) &&
         (material(t)==='metal'||/lamp|light|vending|vendor|fridge|freezer|tv|kiosk|sign|neon|transformer/i.test(t))){
        WRECK3.scatter({...p,y:p.y+.28},'fire',7,.88);
      }
      chip(p,material(t),hp,indirect);
      return false;
    }
    if(key){lost.add(key);wounds.delete(key);}
    health.delete(o);
    const realShards=CITYPARTS.extractShards(o,parked(t)?7:5);
    CITYPARTS.remove(o,temp);
    if(o.family==='room'){
      o.solid=false;erase(plan,o);
    }
    if(gear!==-1)G.items.splice(gear,1);
    record(VALUATION3.kindFor(o,t),p,indirect,fromRat);
    finish(o,p,fromRat,indirect,realShards);
    return true;
  }
  // 按车身实际长度、宽度、转向、所在桥面反查，不把车辆简化成车心上的一个点。
  function carsAt(p,r,fromRat,single=false,source=null,trafficOnly=false){
    if(p.scope!=='street'||G.inBuilding || G.floor || G.pursuit && !fromRat)return 0;
    let n=0;
    const y=p.base??p.y;
    if(!trafficOnly)for(const c of G.cars||[]){
      if(c===source || c.crashed || c.dead || c.exploded || Math.abs((c.deckY||0)-y)>1.07)continue;
      if(!carOverPoint(c,p.x*TILE,p.z*TILE,r*TILE))continue;
      c.ratCrash=!!(c.ratCrash||fromRat);crashCar(c,single?'impact':'boom');
      if(++n && single)return n;
    }
    CL3.impactCars(p.x,y,p.z,r+6,(c,mesh)=>{
      if(!mesh || (single && n) || c.effect?.crashed || c.effect===source && source)return;
      if(!CONTACT3.carHit(p.x-c.x,p.z-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(c.effect?.skid||0),r))return;
      if(CITYPLAY.crashTraffic(c,mesh,fromRat,single?'impact':'boom'))n++;
    });
    return n;
  }
  function trafficFx(c,explode){
    const p={x:c.x/TILE,z:c.y/TILE,base:c.deckY||0,y:(c.deckY||0)+.49,scope:'street',fromRat:!!c.ratCrash};
    WRECK3.scatter(p,explode?'fire':'glass',explode?33:17,1.54);
    WRECK3.plume(p,'fire',explode?1.84:2.25,explode?1.5:.85);
    if(explode){
      WRECK3.carBlast(p,4.3);
      WRECK3.scar(p,'metal');
    }
    return p;
  }
  // 间接事件也用同一层级。不要在入口附近把地上与地下、阁楼与街面互相穿透。
  function targets(p,r,opts={}){
    const {scope,base:y}=p,street=scope==='street',station=scope==='metro';
    const objects=new Set();
    if(street || station){
      const lo=opts.heat ? .08 : .46;
      for(const o of CITYPARTS.query(p.x,y-lo,p.z,r,opts.heat?1.08:2.61,scope))objects.add(o);
    }
    if(opts.heat||opts.blast)for(const o of TideDynamics.nearProps(p.x,y,p.z,r,scope))objects.add(o);
    if(!station && WRECK3.layer()===scope && (!street || Math.abs(y)<.55)){
      for(const o of CONTACT3.nearOwners(p.x,street?y-.22:-.1,p.z,r,1.94))objects.add(o);
      if(!G.floor)for(const o of CITYACT.nearFixtures(p.x,p.z,r,!!G.inBuilding))objects.add(o);
      for(const it of G.items||[])if(it.floor===G.floor && Math.hypot(it.x/TILE-p.x,it.y/TILE-p.z)<=r+.24)objects.add(it);
      if(!opts.skipLegacy && (!street||p.x-r<100&&p.z-r<95))for(const o of MAP[G.floor].objs){
        if(!o.breakable||o.broken)continue;
        const dx=Math.max(0,o.x-p.x,p.x-o.x-(o.w||1)),dz=Math.max(0,o.y-p.z,p.z-o.y-(o.h||1));
        if(dx*dx+dz*dz<=r*r)objects.add(o);
      }
    }
    return objects;
  }
  // Use the closest face on a long sofa, truck or rack, not its centre.
  function contactPoint(o,p){
    const q=point(o,p);
    if(!o.indexed && !o.__act && o.kind && o.w!=null && o.h!=null && o.family!=='loose'){
      q.x=clamp(p.x,o.x,o.x+o.w);q.z=clamp(p.z,o.y,o.y+o.h);
    }
    return q;
  }
  function fuel(o,p,fromRat){
    if(!canBreak(o)||!canDamageVehicle(o,fromRat))return null;
    if(o.family==='room'&&!CITYGAME.current()?.plan?.objs.includes(o))return null;
    const t=kind(o),mat=material(t);
    if(mat!=='wood'&&mat!=='green'&&!parked(t)&&!explosive(t)&&!FLAMMABLE.has(t)&&
      !/^(trashcan|bin|junk|ball|cone|bucket|tire|luggage|suitcase|awning)$/i.test(o.kind||t))return null;
    const q=contactPoint(o,p);
    return Math.abs(q.base-p.base)<.86?q:null;
  }
  // Grid walls belong to the original houses or to the current indoor
  // partition. CITYBREACH owns the building shell, including shared corners.
  function gridWalls(p,r,fromRat,amount,limit){
    if(p.scope!==WRECK3.layer()||p.scope==='metro'||p.scope==='street'&&Math.abs(p.base)>.55)return 0;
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
      if(damageWall(x,z,amount*k,true,fromRat))n++;
    }
    return n;
  }
  function heatWalls(p,r,fromRat,amount){
    gridWalls(p,r,fromRat,amount,1);
    if(p.scope==='street'||G.inBuilding)CITYBREACH.heat(p,r,fromRat,amount);
  }
  function area(p,r,fromRat=false,opts={}){
    const scope=p.scope||WRECK3.layer(),street=scope==='street';
    const y=p.base??p.y,at={...p,scope,base:y};
    let n=0;
    if(street&&opts.blast&&r>=3&&window.CR3?.carriageAt(p.x,p.z))Response3.obstruction(at);
    for(const o of targets(at,r,opts)){
      if(opts.skipLegacy && (o.family==='room'||!o.family&&!o.__act&&o.breakable))continue;
      if(!canBreak(o)||opts.facades&&o.family==='curtain')continue;
      let force=opts.amount??99,hit=at;
      if(opts.blast){
        // Loose bodies receive momentum first, then land, break or catch fire.
        if(o.family==='loose'){
          if(o.kind==='drum'&&Math.abs(o.base-y)<.86){
            // Keep the drum in Jolt until the heated shell splits, so the
            // next blast follows its flight instead of the old spawn point.
            const heated=heatedDrums.get(o);
            if(heated){
              if(fromRat&&!heated.fromRat)heated.cause=Evidence.active;
              heated.fromRat ||= fromRat;
            }else heatedDrums.set(o,{fromRat,cause:Evidence.active,remaining:.19+.035*(o.id%4)});
          }
          continue;
        }
        const q=contactPoint(o,at),dx=q.x-at.x,dz=q.z-at.z,d=Math.hypot(dx,dz);
        if(!Number.isFinite(d))continue;
        const k=clamp(1-d/r,0,1),t=kind(o);
        force=1.35+opts.blast*(.65+4.9*k);
        if(parked(t)||explosive(t))force=Math.max(force,d<r*.92?7:3);
        const a=Math.atan2(dz,dx);
        hit={...at,dx:Math.cos(a)*k,dz:Math.sin(a)*k};
        if(!o.family && o.breakable && o.hp<=force && canDamageVehicle(o,fromRat) && !o.__act){
          const x=(o.x+o.w/2)*TILE,z=(o.y+o.h/2)*TILE,dir=Math.atan2(z-p.z*TILE,x-p.x*TILE);
          const v=(2+5*k)*TILE;
          Evidence.attach(o,fromRat?Evidence.active:null);
          o.thrown={fromRat,x,y:z,dir,z:.3,vx:Math.cos(dir)*v,vy:Math.sin(dir)*v,vz:2+4*k,spin:Math.sin(dir*4)*6,t:0};
          o.blastT=G.t;
        }
      }
      if(damage(o,force,true,fromRat,hit))n++;
    }
    if(street && opts.cars!==false)n+=carsAt(at,r,fromRat,false,opts.source,opts.cars==='traffic');
    if((street||G.inBuilding&&scope===WRECK3.layer())&&opts.facades)n+=CITYBREACH.impact(at,r,fromRat,opts.facades);
    if(opts.blast)n+=gridWalls(at,r,fromRat,opts.blast*4.5,10);
    if(street && opts.guards)n+=CITYIMPACT.guard(p.x,y,p.z,r,fromRat);
    return n;
  }
  function strike(x,z,dx,dz,contact){
    return Evidence.within(Evidence.active||rat,strikeAt,x,z,dx,dz,contact);
  }
  function strikeAt(x,z,dx,dz,contact){
    const scope=WRECK3.layer(),station=scope==='metro',y=base();
    const mode=station && BAYRAIL.state().mode;
    const amount=G.pursuit?(rat.hero==='capybara'?3:2):1;
    if(contact?.tile){
      const {tx,tz}=contact;
      const map=MAP[G.floor],tile=map.grid[tz]?.[tx];
      if(tile==='X'){
        const item=map.objs.find(o=>canBreak(o) && tx>=o.x && tx<o.x+(o.w||1) && tz>=o.y && tz<o.y+(o.h||1));
        if(!item)return false;
        damage(item,amount,false,true);
        return true;
      }
      if(G.inBuilding ? !CITYGAME.current()?.plan.panels?.has(tx+','+tz) :
         tile!=='#' && (G.floor || !CITY3D.buildingAt(tx,tz)))return false;
      damageWall(tx,tz,amount,false,true);
      return true;
    }
    const r=CONTACT3.mouse.head+CONTACT3.mouse.snout+.063;
    const at={x:x+dx*r,z:z+dz*r,base:y,y,dx,dz,scope};
    if(mode==='train')return BAYRAIL.cabinHit(at,amount);
    if(station && !['hall','platform','lobby','track'].includes(mode))return false;
    if(canBreak(contact?.owner)){
      if(contact.owner.family==='loose'){
        TideDynamics.kick(contact.owner,true);
        if(['trolley','carton','crate'].includes(contact.owner.kind))return true;
      }
      damage(contact.owner,amount,false,true,at);
      return true;
    }
    if(scope==='street' && carsAt(at,.163,true,true))return true;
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
      for(const o of CITYPARTS.query(at.x,y-.06,at.z,.23,.94,scope)){
        if(!CONTACT3.touches(o,at.x,y,at.z,.19,.96))continue;
        const b=o.box;
        consider(o,clamp(at.x,b.x0,b.x1),clamp(at.z,b.z0,b.z1),.23);
      }
    }
    if(!station && !rat.deck){
      if(!G.floor)for(const o of CITYACT.nearFixtures(at.x,at.z,.18,!!G.inBuilding))
        consider(o,o.px/TILE,o.py/TILE,.44);
      for(const it of G.items||[])if(it.floor===G.floor)consider(it,it.x/TILE,it.y/TILE,.31);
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
  // Only an explosion on the current walkable plane can use the 2D actor
  // simulation. Elevated impacts still damage their own deck and façades.
  function detonate(p,r,power,source){
    if(p.scope===WRECK3.layer() && (p.scope==='street'?Math.abs(p.base)<.55&&!rat.deck:
        p.scope==='attic'||G.inBuilding&&!G.inBuilding.riding)){
      CX.blast(p.x*TILE,p.z*TILE,G.floor,{R:r*TILE,power,ignite:true,
        from:'car',source,base:p.base});
    }else{
      // 在桥面坍塌移动角色之前，按起爆瞬间的位置结算。
      if(p.scope==='street'&&WRECK3.layer()==='street')
        CX.blastRat(p.x*TILE,p.z*TILE,r*TILE,power,{from:'car',base:p.base});
      RoadDamage.blast(p,r,power);
      area(p,r,p.fromRat,{facades:power>1.5?3:2,blast:power,guards:true,source});
      TideFire.burstAt(p,r,p.fromRat);
    }
  }
  function chain(e){
    const {vehicle,fromRat,large}=e,p={...e.p,fromRat};
    if(vehicle){
      G.carExplodes=(G.carExplodes||0)+1;questTick('carexplode',1);
    }
    if(e.air)TIDE_WRECKAGE.ignite(e.air);
    else WRECK3.carBlast(p,large?5.4:vehicle?4.5:3.55,e.wheels);
    WRECK3.scatter(p,'metal',20,1.82);
    WRECK3.scatter(p,'fire',32,1.98);
    WRECK3.plume(p,'wreck',6.2,large?2.25:1.58);
    const dist=Math.hypot(rat.x/TILE-p.x,rat.y/TILE-p.z);
    if(dist<24){
      const prox=1-dist/24;
      sfx.carExplode();addNoise(38,p.x*TILE,p.z*TILE);
      G.shake=Math.max(G.shake,1.15+.35*prox);G.shakeT=.28;
      G.hitStop=Math.max(G.hitStop||0,(.026+.028*prox)*(large?1.25:1));
      if(typeof C3!=='undefined'&&C3.kick)C3.kick((.82+.95*prox)*(large?1.2:1),.34);
    }
    detonate(p,large?5.45:vehicle?4.7:3.75,large?1.96:vehicle?1.68:1.42,{ratCrash:fromRat});
  }
  function update(dt){
    const elapsed=G.running && G3.started && !G.over && !G3.paused?Math.max(0,dt):0;
    if(elapsed){
      CITYBREACH.update(elapsed);
      // 一次连环事故可能打碎多件物品。占格和碰撞已即时更新，只合并寻路候选格的重算。
      if(floors.size && G.t>=nextFloorSweep && !G.inBuilding){
        for(const floor of floors)refreshFree(floor);
        floors.clear();nextFloorSweep=G.t+1.25;
      }
      const scope=WRECK3.layer();
      for(const [o,f] of heatedDrums){
        if(o.broken){heatedDrums.delete(o);continue;}
        if(o.scope!==scope||(f.remaining-=elapsed)>0)continue;
        heatedDrums.delete(o);
        Evidence.within(f.cause,damage,o,99,true,f.fromRat);
      }
      // 先写入损坏，再排队二次爆炸。相邻车辆不会在同一栈里递归起爆。
      nextBlast-=elapsed;
      let ready=-1;
      for(let i=0;i<delayed.length;i++){
        const e=delayed[i];
        if(e.p.scope!==scope)continue;
        e.delay-=elapsed;
        if(e.delay<=0 && (ready<0||e.delay<delayed[ready].delay))ready=i;
        if(e.delay<.38 && !e.warned){
          e.warned=true;WRECK3.scatter(e.p,'fire',10,1.15);
        }
      }
      if(ready>=0 && nextBlast<=0){
        nextBlast=.135;
        const e=delayed.splice(ready,1)[0];
        Evidence.within(e.cause,chain,e);
      }
    }
    TIDE_WRECKAGE.update(elapsed);
    RoadDamage.update(elapsed);
    WRECK3.update(elapsed);
  }
  function reset(){
    wounds.clear();lost.clear();floors.clear();health=new WeakMap();delayed.length=0;total=nextBlast=nextFloorSweep=0;heatedDrums.clear();TideFire.reset();
    RoadDamage.reset();CITYPARTS.reset();CITYBREACH.reset();TIDE_WRECKAGE.reset();WRECK3.reset();
    if(typeof SITE3!=='undefined')SITE3.reset();
  }
  return {releaseCart,damage,area,targets,fuel,heatWalls,carsAt,detonate,strike,canDamageVehicle,dirtyFloor:f=>floors.add(f),roomPlan,roomWall,wallDust,chip,record,legacy,trafficFx,update,reset,
    destroyed:key=>lost.has(key),stats:()=>({total,waiting:delayed.length+heatedDrums.size,roomDamage:lost.size,...CITYBREACH.stats()})};
})();
