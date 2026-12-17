/* 所有城市层共用的物损入口。碰撞用楼层局部坐标，粒子、车身和桥面用世界高度。
   临时楼层只保存稳定的物件键和剩余耐久，不保留卸载的几何或碰撞引用。 */
const CITYDAMAGE=(()=>{
  'use strict';
  const lost=new Set(),wounds=new Map(),delayed=[],heatedDrums=new Map(),floors=new Set();
  const electricZones=[],geysers=[],wetZones=[],cementZones=[],fallenObstacles=[],seawallGaps=[],floorBreaches=[];
  let health=new WeakMap(),total=0,nextBlast=0,nextFloorSweep=0;
  const core=new Set(['stairs','escalator','elevator','lift','doorButton','elevatorButton','hole','manhole','railEntrance','pipe']);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const kind=o=>o.type||o.kind||o.id||'fixture';
  const base=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:rat.deck?.y??BAYRAIL.height()??rat.siteY??0;
  const parked=t=>/^(car|parkedcar2?|bus|truck|van|pickup|tractor|excavator|dumpTruck|concreteMixer|pumpTruck|roadRoller|wheelLoader|forklift|reachStacker|boxcar|taxi|sedan|scooter|motorbike|motorcycle)$/i.test(t);
  // 老城物件和新区模型在扣血之前共用同一个判定，雷击和环境火不能引爆停放车辆。
  const canDamageVehicle=(o,fromRat)=>!G.pursuit || fromRat || !(parked(kind(o))||o.family==='boat'||kind(o)==='aircraft');
  const explosive=t=>/^(barrel|foodStall|utilityCabinet|transformer|substationTransformer|generator|gasTank|fuel|gas|propane|fuelTank|fuelPump|platformKiosk)$/i.test(t);
  const sparkFire=t=>/^(vendingMachine|vending|vendingIndoor|neonSign|stove|tv|freezer|fridge|atm|powerBank|server|rack|minibar|coffeeCounter|dryer)$/i.test(t);
  const heavyConcrete=t=>/^(viaductPier|stationPier|stationColumn|stationWall|stationCanopy|concretePost|bridgeTower|bridgeCable|gantry|towerCrane)$/i.test(t);
  function material(t){
    if(/hydrant|fountain|sprinkler|water|basin|sink|toilet|bath|pool|buoy/i.test(t))return 'water';
    if(/tree|shrub|bush|hedge|planter|plant|flower|palm|grass|garden|windrow/i.test(t))return 'green';
    if(/window|screen|glass|lamp|mirror|tv|phone|display|light|sign|neon|kiosk|stationGlass|stationSign/i.test(t))return 'glass';
    if(/shelf|case|stair|bench|crate|box|wood|pallet|desk|bed|cafe|umbrella|couch|chair|stall|sofa|cabinet|table|shed|wardrobe|mat|rug|carton|coffee|paper|fence|book|curtain|stool/i.test(t))return 'wood';
    if(/wall|post|brick|stone|beacon|block|bollard|dock|fixture|viaductPier|viaductSpan|railParapet|stationPier|stationColumn|stationWall/i.test(t))return 'stone';
    return 'metal';
  }
  function strength(t){
    if(/^(bus|truck|dumpTruck|concreteMixer|pumpTruck|roadRoller|wheelLoader|excavator|reachStacker|boxcar)$/i.test(t))return 18;
    if(/^(van|pickup|tractor|forklift)$/i.test(t))return 13;
    if(/^(car|parkedcar2?|taxi|sedan)$/i.test(t))return 9;
    if(/^(scooter|motorbike|motorcycle)$/i.test(t))return 5;
    if(/^stationPier$/i.test(t))return 16;
    if(/^towerCrane$/i.test(t))return 16;
    if(/^bridgeTower$/i.test(t))return 24;
    if(/^bridgeCable$/i.test(t))return 8;
    if(/^(transformer|substationTransformer)$/i.test(t))return 10;
    if(/^fuelPump$/i.test(t))return 4;
    if(/^gantry$/i.test(t))return 10;
    if(/^stationColumn$/i.test(t))return 12;
    if(/^(stationCanopy|stationWall)$/i.test(t))return 10;
    if(/^stationSign$/i.test(t))return 6;
    if(/^stationGlass$/i.test(t))return 5;
    if(/aircraft|jetbridge|viaductPier/.test(t))return 8;
    if(/beacon|gantry|crane|scaffold|transformer|container|hoarding|tower|shed|substation/i.test(t))return 6;
    if(/tree|barrel|vendor|vending|hydrant|light|lamp|freezer|fridge|dryer|cabinet|trash|busstop|phone|desk|dumpster|fountain|planter|stall|booth|fence|bollard|generator|kiosk|large|bench|wall|dock|turnstile/i.test(t))return 4;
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
    if(o.bridgeRec && typeof CBAY!=='undefined' && CBAY.breakBridgePart)CBAY.breakBridgePart(o,fromRat);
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
    const canExplodeVehicle=!vehicle || craft==='aircraft' || indirect || rat.hero==='capybara';
    if(vehicle)Response3.obstruction({...p,fire:canExplodeVehicle});
    else Response3.fixture(o,p);
    WRECK3.scatter(p,mat,vehicle?24:realShards?.length?9:16,vehicle?1.38:1.12);
    WRECK3.scar(p,mat);
    // 市政设施连锁：红绿灯失灵、配电柜/变压器跳闸漏电、消防栓 12 秒高压水柱
    if(/^trafficlight$/i.test(t) && p.scope==='street' && typeof CL3!=='undefined' && CL3.breakSignal){
      if(CL3.breakSignal(p.x,p.z,fromRat,15)>0 && !indirect){
        addText(p.x*TILE,p.z*TILE-36,'红绿灯失灵！路口混乱！','#ffb454',16);
      }
    }
    // 高大物体折断倒伏路障（树/路灯/信号灯/广告牌/龙门架）
    if(p.scope==='street' && /^(tree|streetlamp|lamp|gardenLamp|lotLamp|cornerLamp|trafficlight|billboard|gantry)$/i.test(t)){
      spawnFallenProp(o,t,p,fromRat);
    }
    // 滨海海堤栏杆破口：允许失控车辆和被撞飞的行人/猫从缺口落海
    if(p.scope==='street' && /^railing$/i.test(t) && typeof CITY3D!=='undefined' && CITY3D.isSea){
      let sx=0,sz=0,found=false;
      for(let a=0;a<8;a++){
        const ang=a*Math.PI/4,nx=p.x+Math.cos(ang)*2.2,nz=p.z+Math.sin(ang)*2.2;
        if(CITY3D.isSea(nx,nz)){sx+=Math.cos(ang);sz+=Math.sin(ang);found=true;}
      }
      if(found){
        const l=Math.hypot(sx,sz)||1;
        seawallGaps.push({x:p.x,z:p.z,r:3.2,seaX:sx/l,seaZ:sz/l});
        if(!indirect)addText(p.x*TILE,p.z*TILE-30,'海堤护栏破口！','#8ce0ff',15);
      }
    }
    if(/^(utilityCabinet|transformer|substationTransformer|generator)$/i.test(t)){
      const big=/^(transformer|substationTransformer)$/i.test(t);
      addElectricZone(p,fromRat,{r:big?5.2:3.4,life:big?14:10.5,tripRadius:big?65:26});
      WRECK3.scatter(p,'fire',big?26:14,big?1.75:1.35);
      if(!indirect)addText(p.x*TILE,p.z*TILE-36,big?'变电站大跳闸！全区断电！':'跳闸漏电！','#7ee8ff',big?18:16);
    }
    if(mat==='water'){
      WRECK3.plume(p,'water',2.75,1.1);
      TideFire.douse(p.x,p.base,p.z,/hydrant|sprinkler|fountain/i.test(t)?3.25:1.75,p.scope);
      if(/^hydrant$/i.test(t)){
        addGeyser(p,fromRat,12.0);
        if(!indirect)addText(p.x*TILE,p.z*TILE-36,'消防栓喷水！','#8ce0ff',16);
      }
    }
    else if(vehicle||explosive(t)||craft==='aircraft'){
      const car=o.box && o.indexed && !craft;
      const center=car?{...p,x:(o.box.x0+o.box.x1)/2,z:(o.box.z0+o.box.z1)/2}:p;
      WRECK3.scatter(center,'glass',14,1.46);
      if(vehicle){
        G.carCrashes=(G.carCrashes||0)+1;questTick('carcrash',1);
      }
      // 停放车辆由老鼠/金丝熊徒手撞毁时只严重损毁冒烟（方案 A），卡皮巴拉或爆炸/火灾引燃才会起火爆炸（方案 B + 连爆）。
      const canExplode=!vehicle || craft==='aircraft' || indirect || rat.hero==='capybara';
      if(canExplode){
        WRECK3.plume(center,'fire',1.76,1.19);
        const isPump=/^fuelPump$/i.test(t);
        const isStall=/^foodStall$/i.test(t);
        const isCab=/^utilityCabinet$/i.test(t);
        const delay=isPump ? .45 : indirect
          ? .62+(vehicle ? .32 : 0)+Math.abs(Math.sin(p.x+p.z*3))*.28
          : (vehicle && !craft ? 2.8 : 1.15);
        // Keep a disabled aircraft on the stand throughout the ignition delay.
        const air=plane?TIDE_WRECKAGE.hold(plane.matrix,{...center,fromRat},{links:TIDE_STRUCTURE.breakBridge(o)}):null;
        delayed.push({p:center,cause:Evidence.active,delay,fromRat,vehicle,air,wheels:vehicle&&!craft,large:/truck|bus|transformer|substationTransformer|fuelTank|fuelPump|aircraft/i.test(t)});
        if(isPump && typeof TideFire!=='undefined' && TideFire.spillFuel){
          for(let k=0;k<3;k++)TideFire.spillFuel(center.x+Math.cos(k*2.1)*1.8,center.base,center.z+Math.sin(k*2.1)*1.8,center.scope,2.0,fromRat);
        }
        if(!indirect)addText(center.x*TILE,center.z*TILE-32,isPump?'加油机起火！地下油罐要炸了！':isStall?'煤气罐起火！小吃摊要炸了！':isCab?'配电柜短路！要炸了！':vehicle&&!craft?'起火了！要炸了！':'要炸了！','#ff9a42',isPump?18:17);
      }else{
        WRECK3.scatter(center,'metal',12,1.2);
        WRECK3.plume(center,'dust',1.45,1.35);
        if(typeof TideFire!=='undefined' && TideFire.spillFuel)TideFire.spillFuel(center.x,center.base,center.z,center.scope,1.7,fromRat);
        addText(center.x*TILE,center.z*TILE-32,'车辆严重损毁（漏油）','#e0d2bc',15);
      }
    }else if(sparkFire(t)){
      WRECK3.scatter(p,'fire',12,1.25);
      WRECK3.plume(p,'fire',1.25,.9);
      if(typeof TideFire!=='undefined')TideFire.light(p,22,fromRat);
      if(!indirect)addText(p.x*TILE,p.z*TILE-30,'短路起火！','#ffaa55',14);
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
    if(o.family==='marina'&&o.pane){
      const broken=TIDE_MARINA.strike(o,amount,indirect,fromRat);
      if(broken && G.inBuilding && G.inBuilding.level>=1){
        const mp=point(o,at);
        addFloorBreach(G.inBuilding.id,G.inBuilding.level,mp.x,mp.z,1.35,true);
      }
      return broken;
    }
    if(o.family==='curtain'||o.portal!=null&&o.family==='terminal')return TIDE_STRUCTURE.strike(o,amount,indirect,fromRat,at);
    if(!o.family && !o.__act && o.breakable && MAP[G.floor]?.objs.includes(o))
      return damageObject(o,amount,indirect,fromRat);
    const t=kind(o),p=point(o,at);
    if(!Number.isFinite(p.x+p.z+p.y))return false;
    const key=o.wreckKey;
    if(key && lost.has(key))return false;
    const maxHp=strength(t);
    const beforeHp=(key?wounds.get(key):health.get(o))??maxHp;
    // 主角差异化：老鼠/金丝熊徒手冲刺不能打穿钢筋混凝土桥墩、车站承重柱/墙/雨棚，卡皮巴拉可以。
    if(at?.directAnimal && !indirect && fromRat && heavyConcrete(t) && typeof rat!=='undefined' && rat.hero!=='capybara'){
      const floorHp=Math.max(1,Math.ceil(maxHp*.5));
      const nextHp=Math.min(beforeHp,Math.max(floorHp,beforeHp-amount));
      if(key)wounds.set(key,nextHp);else health.set(o,nextHp);
      WRECK3.scatter(p,material(t),5,.65);
      sfx.hitBreak();
      addText(p.x*TILE,p.z*TILE-24,'钢筋混凝土太坚固了','#e8d5b8',13);
      G.shake=Math.max(G.shake,.24);G.shakeT=.06;
      return false;
    }
    const hp=beforeHp-amount;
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
      if(/^(drum|barrel|fuelTank|fuelPump)$/i.test(t) && typeof TideFire!=='undefined' && TideFire.spillFuel){
        TideFire.spillFuel(p.x,p.base,p.z,p.scope,1.55,fromRat);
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
      if(c===source || c.dead || c.exploded || Math.abs((c.deckY||0)-y)>1.07)continue;
      if(!carOverPoint(c,p.x*TILE,p.z*TILE,r*TILE))continue;
      if(single){
        if(c.crashed){
          const cp={x:c.x/TILE,z:c.y/TILE,base:c.deckY||0,y:(c.deckY||0)+.45,scope:'street'};
          sfx.hitBreak();
          if(c.burning>0){
            c.burning=Math.max(.35,c.burning-.45);
            WRECK3.scatter(cp,'fire',8,1.0);
            addText(c.x,c.y-32,'火势加大！','#ff8a42',13);
            return 1;
          }
          const need=rat.hero==='capybara'?3:5;
          c.bashHits=(c.bashHits||0)+1;
          WRECK3.scatter(cp,c.bashHits>=need-1?'fire':'glass',7,.92);
          if(c.bashHits>=need){
            c.ratCrash=!!(c.ratCrash||fromRat);
            const root=Evidence.active||Evidence.of(c)||Evidence.begin('impact','砸车引燃',c,{x:cp.x,z:cp.z});
            Evidence.attach(c,root);
            Evidence.within(root,igniteCar,c,'impact');
          }else{
            addText(c.x,c.y-30,'再撞 '+(need-c.bashHits)+' 次引燃','#ffbe76',13);
          }
          return 1;
        }
        c.ratCrash=!!(c.ratCrash||fromRat);
        if(c.speed<4.8*TILE){
          c.speed*=.22;sfx.horn();addText(c.x,c.y-34,'叭！急刹！','#ffe0a0',14);
        }else{
          const side=Math.random()<.5?-1:1;
          c.slipT=clamp(.82+(c.speed/TILE-4.8)*.15,.85,CFG.car.slipTime);
          c.slipA=Math.atan2(DIRV[c.dir][1],DIRV[c.dir][0])+side*rnd(.55,1.02);
          c.ratIncidentUntil=G.t+c.slipT+.35;
          sfx.carSkid();addText(c.x,c.y-42,'急刹打滑！','#ffd67a',16);
        }
        return 1;
      }
      c.ratCrash=!!(c.ratCrash||fromRat);crashCar(c,'boom');
      n++;
    }
    CL3.impactCars(p.x,y,p.z,r+6,(c,mesh)=>{
      if(!mesh || (single && n) || c.effect?.exploded || c.effect===source && source)return;
      if(!CONTACT3.carHit(p.x-c.x,p.z-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(c.effect?.skid||0),r))return;
      if(single){
        if(CITYPLAY.nudgeTraffic(c,mesh,fromRat))n++;
      }else{
        if(CITYPLAY.crashTraffic(c,mesh,fromRat,'boom'))n++;
      }
    });
    return n;
  }
  // 火焰对车辆的持续受热累积：快速驶过不会秒炸，停在火场持续烤 ~2–3 秒引燃。
  function heatCars(p,r,fromRat,heat=1.35,stalledOnly=false){
    if(p.scope!=='street'||G.inBuilding || G.floor || G.pursuit && !fromRat)return 0;
    let n=0;
    const y=p.base??p.y;
    for(const c of G.cars||[]){
      if(c.dead || c.exploded || Math.abs((c.deckY||0)-y)>1.07)continue;
      if(stalledOnly && !c.crashed && (c.speed||0)>2.2*TILE)continue;
      if(!carOverPoint(c,p.x*TILE,p.z*TILE,r*TILE))continue;
      if(c.burning>0){c.burning=Math.max(.25,c.burning-heat*.15);continue;}
      c.fireHeat=(c.fireHeat||0)+heat;
      if(c.fireHeat>=3.0){
        c.ratCrash=!!(c.ratCrash||fromRat);
        crashCar(c,'fire');n++;
      }else if(c.fireHeat>=1.4){
        WRECK3.scatter({x:c.x/TILE,z:c.y/TILE,base:c.deckY||0,y:(c.deckY||0)+.48,scope:'street'},'fire',3,.7);
      }
    }
    if(typeof CL3!=='undefined' && CL3.impactCars)CL3.impactCars(p.x,y,p.z,r+6,(c,mesh)=>{
      if(!mesh || c.effect?.exploded)return;
      if(stalledOnly && !c.effect?.crashed && (c.speed||0)>2.2)return;
      if(!CONTACT3.carHit(p.x-c.x,p.z-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(c.effect?.skid||0),r))return;
      const body=c.effect || (c.effect=CITYPLAY.vehicleBody(c,mesh));
      if(body.burning>0){body.burning=Math.max(.25,body.burning-heat*.15);return;}
      body.fireHeat=(body.fireHeat||0)+heat;
      const heatLimit = (c.type==='ambulance'||c.type==='fuelTruck') ? 1.8 : 3.0;
      if(body.fireHeat>=heatLimit){
        if(CITYPLAY.crashTraffic(c,mesh,fromRat,'fire'))n++;
      }else if(body.fireHeat>=heatLimit*.46){
        WRECK3.scatter({x:c.x,z:c.z,base:c.y,y:c.y+.48,scope:'street'},'fire',3,.7);
      }
    });
    return n;
  }
  function douseVehicles(x,base,z,r,scope='street'){
    let out=0;
    for(let i=delayed.length-1;i>=0;i--){
      const e=delayed[i];
      if(!e.vehicle || e.air || e.p.scope!==scope)continue;
      if(Math.abs((e.p.base??0)-base)>1.15 || Math.hypot(e.p.x-x,e.p.z-z)>r)continue;
      delayed.splice(i,1);out++;
      WRECK3.plume({...e.p,y:(e.p.base??0)+.45},'dust',1.25,1.3);
      addText(e.p.x*TILE,e.p.z*TILE-36,'火灭了','#bdeaff',14);
    }
    if(scope==='street'){
      for(const c of G.cars||[]){
        if(!(c.burning>0) || c.exploded || Math.abs((c.deckY||0)-base)>1.15)continue;
        if(Math.hypot(c.x/TILE-x,c.y/TILE-z)<=r+1.5 && extinguishCar(c))out++;
      }
      if(typeof CL3!=='undefined' && CL3.impactCars)CL3.impactCars(x,base,z,r+6,(c,mesh)=>{
        if(!mesh || !(c.effect?.burning>0) || c.effect.exploded)return;
        if(Math.hypot(c.x-x,c.z-z)<=r+1.8 && extinguishCar(c.effect))out++;
      });
    }
    return out;
  }
  function blastRoll(baseR,basePow,minPow,maxPow){
    const scale=.90+Math.random()*.30;
    return {
      r:baseR*scale,
      power:clamp(basePow*(.94+Math.random()*.14),minPow,maxPow),
      scale
    };
  }
  function trafficFx(c,explode,burning=true,blastR=null){
    const p={x:c.x/TILE,z:c.y/TILE,base:c.deckY||0,y:(c.deckY||0)+.49,scope:'street',fromRat:!!c.ratCrash};
    WRECK3.scatter(p,explode?'fire':'glass',explode?35:17,1.58);
    WRECK3.plume(p,explode||burning?'fire':'dust',explode?1.95:burning?1.95:1.35,explode?1.6:burning?.85:1.1);
    if(explode){
      const vr=blastR??4.9;
      WRECK3.carBlast(p,vr);
      WRECK3.scar(p,'blast');
      if(typeof CL3!=='undefined' && CL3.markHazard)CL3.markHazard(p.x,p.z,Math.max(5.4,vr*1.15),p.base);
    }else if(typeof CL3!=='undefined' && CL3.markHazard){
      CL3.markHazard(p.x,p.z,3.8,p.base);
    }
    return p;
  }
  // 间接事件按层级查询；露天（y >= -1.2）的爆炸与火势可跨 street / metro 波及同高度车站结构与设施，
  // 地下深层站厅仍与街面严格隔离。
  function targets(p,r,opts={}){
    const {scope,base:y}=p,street=scope==='street',station=scope==='metro';
    const objects=new Set();
    if(street || station){
      const lo=opts.heat ? .08 : .65;
      const up=opts.heat ? 1.25 : 3.45;
      for(const o of CITYPARTS.query(p.x,y-lo,p.z,r,up,scope))objects.add(o);
      if((opts.blast||opts.heat) && y>=-1.2){
        const cross=street?'metro':'street';
        for(const o of CITYPARTS.query(p.x,y-lo,p.z,r,up,cross)){
          if(o.box && o.box.y1>=-1.0)objects.add(o);
        }
      }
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
    if(street&&opts.blast&&r>=3&&window.CR3?.carriageAt(p.x,p.z))Response3.obstruction({...at,fire:true});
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
        if(!explosive(t) && !parked(t) && d>r*.78 && d>r*(.82+Math.random()*.24))continue;
        const jitter=.86+Math.random()*.30;
        force=(1.35+opts.blast*(.65+4.9*k))*jitter;
        if(explosive(t))force=Math.max(force,d<r*.92?7:3);
        else if(parked(t))force=Math.max(force,d<r*.55?22:d<r*.78?14:5);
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
    const at={x:x+dx*r,z:z+dz*r,base:y,y,dx,dz,scope,directAnimal:true};
    if(mode==='train')return BAYRAIL.cabinHit(at,amount);
    if(station && !['hall','platform','lobby','track','stairs'].includes(mode))return false;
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
    if(p.scope==='street' && typeof CL3!=='undefined' && CL3.markHazard)CL3.markHazard(p.x,p.z,Math.max(4.4,r),p.base??0);
    // 室内 2F+ 爆炸炸穿楼板，形成可跨层跌落的破洞
    if(G.inBuilding && G.inBuilding.level>=1 && p.scope===G.inBuilding.id+':'+G.inBuilding.level){
      addFloorBreach(G.inBuilding.id,G.inBuilding.level,p.x,p.z,clamp(r*.42,1.35,2.55),false);
    }
    if(p.scope===WRECK3.layer() && (p.scope==='street'?Math.abs(p.base)<.55&&!rat.deck:
        p.scope==='attic'||G.inBuilding&&!G.inBuilding.riding)){
      CX.blast(p.x*TILE,p.z*TILE,G.floor,{R:r*TILE,power,ignite:true,
        from:'car',source,base:p.base});
    }else{
      // 在桥面坍塌移动角色之前，按起爆瞬间的位置结算。
      if(p.scope==='street'&&WRECK3.layer()==='street')
        CX.blastRat(p.x*TILE,p.z*TILE,r*TILE,power,{from:'car',base:p.base});
      RoadDamage.blast(p,r,power);
      area(p,r,p.fromRat,{facades:power>=1.85?3:power>=1.5?2:1,blast:power,guards:true,source});
      TideFire.burstAt(p,r,p.fromRat);
    }
  }
  function chain(e){
    const {vehicle,fromRat,large}=e,p={...e.p,fromRat};
    const roll=large?blastRoll(6.5,1.98,1.88,2.22):vehicle?blastRoll(5.5,1.68,1.54,1.82):blastRoll(4.35,1.42,1.32,1.49);
    if(vehicle){
      G.carExplodes=(G.carExplodes||0)+1;questTick('carexplode',1);
    }
    if(e.air)TIDE_WRECKAGE.ignite(e.air);
    else WRECK3.carBlast(p,roll.r*.95,e.wheels);
    WRECK3.scatter(p,'metal',Math.round(20*roll.scale),1.82*roll.scale);
    WRECK3.scatter(p,'fire',Math.round(34*roll.scale),2.0*roll.scale);
    WRECK3.plume(p,'wreck',6.2*(.92+Math.random()*.22),(large?2.25:1.58)*roll.scale);
    const dist=Math.hypot(rat.x/TILE-p.x,rat.y/TILE-p.z);
    if(dist<26){
      const prox=1-dist/26;
      sfx.carExplode();addNoise(40,p.x*TILE,p.z*TILE);
      G.shake=Math.max(G.shake,1.15+.38*prox);G.shakeT=.28;
      G.hitStop=Math.max(G.hitStop||0,(.026+.028*prox)*(large?1.25:1));
      if(typeof C3!=='undefined'&&C3.kick)C3.kick((.82+.95*prox)*(large?1.2:1),.34);
    }
    detonate(p,roll.r,roll.power,{ratCrash:fromRat});
  }
  function addFloorBreach(buildingId,level,x,z,r=1.6,atrium=false){
    if(!buildingId || !(level>=1))return null;
    for(const h of floorBreaches){
      if(h.buildingId===buildingId && h.level===level && Math.hypot(h.x-x,h.z-z)<1.2){
        h.r=Math.max(h.r,r);return h;
      }
    }
    const baseY=G.inBuilding?.id===buildingId && G.inBuilding.level===level ? CITYGAME.floorBaseY() : level*3.2;
    const h={buildingId,level,x,z,r,base:baseY,scope:buildingId+':'+level,atrium:!!atrium};
    floorBreaches.push(h);
    if(typeof WRECK3!=='undefined'){
      WRECK3.scar({x,z,base:baseY,y:baseY+.02,scope:h.scope,r},'floorHole');
      WRECK3.plume({x,z,base:baseY,y:baseY+.3,scope:h.scope},'dust',1.5,1.6);
    }
    if(typeof addText==='function' && G.inBuilding?.id===buildingId && G.inBuilding.level===level){
      addText(x*TILE,z*TILE-32,atrium?'中庭护栏破口！可抛落！':'楼板被炸穿了！','#ffcf7a',16);
    }
    return h;
  }
  function seawallGapNear(x,z,r=3.6){
    for(const g of seawallGaps){
      if(Math.hypot(x-g.x,z-g.z)<=r+g.r*.45)return g;
    }
    return null;
  }
  function spawnFallenProp(o,t,p,fromRat){
    const box=o?.box;
    const rawH=box?Math.max(2.6,box.y1-box.y0):(/gantry|billboard/i.test(t)?6.2:/tree|streetlamp|trafficlight/i.test(t)?4.8:3.4);
    const len=clamp(rawH,2.6,9.5);
    const dx=p.dx||(p.x-rat.x/TILE)||Math.cos(rat.ang||0);
    const dz=p.dz||(p.z-rat.y/TILE)||Math.sin(rat.ang||0);
    const isTree=/^tree$/i.test(t),isSign=/^(billboard|gantry)$/i.test(t),isSig=/^trafficlight$/i.test(t);
    const dims=isTree
      ? {len,rad:.26,topW:2.1,topH:1.8,topD:2.1,color:0x6e4a2f,topColor:0x4b7d3b,duration:.95,stay:24}
      : isSign
        ? {len,rad:.24,topW:isSign&&/gantry/i.test(t)?5.6:3.6,topH:1.5,topD:.35,color:0x59626b,topColor:/gantry/i.test(t)?0x1c694a:0xd98a36,duration:1.08,stay:26}
        : isSig
          ? {len,rad:.16,topW:.45,topH:1.1,topD:.45,color:0x4a525a,topColor:0x2a2f36,duration:.88,stay:22}
          : {len,rad:.14,topW:.55,topH:.28,topD:.9,color:0x4f5862,topColor:0xffe5a0,duration:.82,stay:22};
    const cause=Evidence.active;
    WRECK3.toppleProp(p,t,dx,dz,dims,(tipX,tipZ,midX,midZ)=>{
      const heavy=/^(gantry|billboard|tree)$/i.test(t);
      const ob={x:midX,z:midZ,tipX,tipZ,base:p.base??0,r:clamp(len*.38,1.5,3.8),life:dims.stay,fromRat:!!fromRat,cause,type:t,heavy};
      fallenObstacles.push(ob);
      if(fallenObstacles.length>28)fallenObstacles.shift();
      if(typeof CL3!=='undefined' && CL3.markHazard)CL3.markHazard(midX,midZ,Math.max(2.8,len*.44),ob.base);
      const landP={x:tipX,z:tipZ,base:ob.base,y:ob.base+.35,scope:'street'};
      WRECK3.plume(landP,'dust',1.15,heavy?1.45:1.0);
      WRECK3.scatter(landP,isTree?'green':'metal',heavy?16:9,heavy?1.35:.95);
      if(Math.hypot(tipX-rat.x/TILE,tipZ-rat.y/TILE)<24){
        G.shake=Math.max(G.shake,heavy?.62:.34);G.shakeT=.14;
      }
      // 倒伏砸到路面车辆和行人
      const rHit=heavy?2.4:1.65;
      if(Math.abs(ob.base)<.6 && !G.inBuilding && !G.floor){
        for(const n of G.npcs||[]){
          if(n.floor||n.dead||n.rail)continue;
          if(Math.hypot(n.x/TILE-tipX,n.y/TILE-tipZ)<rHit || Math.hypot(n.x/TILE-midX,n.y/TILE-midZ)<rHit*.8){
            n.state='slip';n.slipT=1.4;n.t=0;
          }
        }
        if(typeof CL3!=='undefined' && CL3.impactCars && typeof CITYPLAY!=='undefined'){
          CL3.impactCars(tipX,ob.base,tipZ,rHit+1.2,(car,mesh)=>{
            if(car.effect?.crashed)return;
            if(Math.hypot(car.x-tipX,car.z-tipZ)<=rHit+.8){
              Evidence.within(cause,heavy?CITYPLAY.crashTraffic:CITYPLAY.skidTraffic,car,mesh,fromRat,heavy?'impact':'被倒伏物砸中！');
            }
          });
        }
      }
    });
  }
  function addElectricZone(p,fromRat,opts={}){
    const z={
      x:p.x,z:p.z,base:p.base??0,scope:p.scope||'street',
      r:opts.r||3.4,life:opts.life||10.5,maxLife:opts.life||10.5,
      fromRat:!!fromRat,cause:Evidence.active,tick:0
    };
    electricZones.push(z);
    if(z.scope==='street' && typeof CL3!=='undefined' && CL3.breakSignal){
      CL3.breakSignal(z.x,z.z,fromRat,opts.tripRadius||26);
    }
    return z;
  }
  function addGeyser(p,fromRat,duration=12.0){
    const g={
      x:p.x,z:p.z,base:p.base??0,scope:p.scope||'street',
      r:4.5,life:duration,maxLife:duration,
      fromRat:!!fromRat,cause:Evidence.active,tick:0
    };
    geysers.push(g);
    return g;
  }
  function addWetZone(p,r=5.5,duration=14.0){
    const w={x:p.x,z:p.z,base:p.base??0,scope:p.scope||'street',r,life:duration,maxLife:duration};
    wetZones.push(w);
    return w;
  }
  function addCementZone(p,r=4.5,duration=25.0){
    const c={x:p.x,z:p.z,base:p.base??0,scope:p.scope||'street',r,life:duration,maxLife:duration,tick:0};
    cementZones.push(c);
    if(typeof WRECK3!=='undefined')WRECK3.scar({x:c.x,z:c.z,base:c.base,y:c.base+.02,scope:c.scope},'cement');
    return c;
  }
  function wetAt(x,z,y=0){
    let best=0;
    for(const g of geysers){
      if(g.scope!=='street' || Math.abs(g.base-y)>1.2)continue;
      const d=Math.hypot(x-g.x,z-g.z);
      if(d<=g.r)best=Math.max(best,clamp(1-d/(g.r*1.15),.45,1));
    }
    for(const w of wetZones){
      if(w.scope!=='street' || Math.abs(w.base-y)>1.2)continue;
      const d=Math.hypot(x-w.x,z-w.z);
      if(d<=w.r)best=Math.max(best,clamp(1-d/(w.r*1.15),.4,.95));
    }
    return best;
  }
  function electricRadius(ez){
    const rain=ez.scope==='street'?(G.weather?.wetness||0):0;
    const localWet=ez.scope==='street'?wetAt(ez.x,ez.z,ez.base):0;
    let geyserTouch=false;
    for(const g of geysers){
      if(g.scope===ez.scope && Math.abs(g.base-ez.base)<1.2 && Math.hypot(g.x-ez.x,g.z-ez.z)<=ez.r+g.r+1.2){
        geyserTouch=true;break;
      }
    }
    const wet=(rain>.35 || localWet>.35 || geyserTouch);
    return wet?ez.r*1.85:ez.r;
  }
  function stepUtilities(dt){
    const scope=WRECK3.layer();
    const onStreet=scope==='street' && !G.inBuilding && !G.floor && !G.inPipe && !BAYRAIL.active();
    // 室内 2F+ 跨层楼板破洞与中庭缺口掉落检测
    if(G.inBuilding && G.inBuilding.level>=1 && !G.inBuilding.riding && floorBreaches.length){
      const bid=G.inBuilding.id,lv=G.inBuilding.level,baseY=CITYGAME.floorBaseY();
      for(const h of floorBreaches){
        if(h.buildingId!==bid || h.level!==lv)continue;
        const hx=h.x*TILE,hz=h.z*TILE,hr=h.r*TILE;
        // 室内散落小物件落入破洞/中庭缺口
        if(typeof TideDynamics!=='undefined' && TideDynamics.nearProps){
          for(const prop of TideDynamics.nearProps(h.x,baseY,h.z,h.r,h.scope)){
            if(prop.broken)continue;
            if(Math.hypot(prop.x-h.x,prop.z-h.z)<=h.r){
              WRECK3.plume({x:prop.x,z:prop.z,base:baseY,y:baseY+.2,scope:h.scope},'dust',.9,1.0);
              TideDynamics.destroy(prop);
            }
          }
        }
        // NPC/猫踩进破洞坠向下层
        for(const n of G.npcs||[]){
          if(n.dead||n.droppedBelow)continue;
          if(Math.hypot(n.x-hx,n.y-hz)<hr*.9){
            n.droppedBelow=true;n.dead=true;
            WRECK3.plume({x:h.x,z:h.z,base:baseY,y:baseY+.2,scope:h.scope},'dust',1.1,1.2);
            addText(hx,hz-28,'路人掉下去了！','#ffd48a',15);
          }
        }
        // 玩家走进破洞安全掉落至下一层
        if(!h.atrium && !G.inHole && (rat.dropCool||0)<G.t && Math.hypot(rat.x-hx,rat.y-hz)<hr*.82){
          rat.dropCool=G.t+1.25;
          if(CITYGAME.dropFloor(h.x,h.z))break;
        }
      }
    }
    for(let i=wetZones.length-1;i>=0;i--){
      wetZones[i].life-=dt;
      if(wetZones[i].life<=0)wetZones.splice(i,1);
    }
    for(let i=cementZones.length-1;i>=0;i--){
      const cz=cementZones[i];
      cz.life-=dt;
      if(cz.life<=0){cementZones.splice(i,1);continue;}
      if(!onStreet || cz.scope!==scope || Math.abs(cz.base)>.6)continue;
      const cx=cz.x*TILE,czPx=cz.z*TILE,rPx=cz.r*TILE;
      const damp=Math.exp(-5.5*dt);
      for(const n of G.npcs||[]){
        if(n.floor||n.dead||n.rail)continue;
        if(Math.hypot(n.x-cx,n.y-czPx)<rPx){
          n.vx=(n.vx||0)*damp;n.vy=(n.vy||0)*damp;
          if((n.cementWarn||0)<G.t){n.cementWarn=G.t+3.2;if(Math.hypot(n.x-rat.x,n.y-rat.y)<22*TILE)addText(n.x,n.y-28,'踩进湿水泥黏住了！','#cfd6da',12);}
        }
      }
      for(const c of G.cats||[]){
        if(c.floor||c.dead)continue;
        if(Math.hypot(c.x-cx,c.y-czPx)<rPx){c.vx=(c.vx||0)*damp;c.vy=(c.vy||0)*damp;}
      }
      for(const o of G.owners||[]){
        if(o.floor||o.dead)continue;
        if(Math.hypot(o.x-cx,o.y-czPx)<rPx){o.vx=(o.vx||0)*damp;o.vy=(o.vy||0)*damp;}
      }
    }
    for(let i=fallenObstacles.length-1;i>=0;i--){
      const ob=fallenObstacles[i];
      ob.life-=dt;
      if(ob.life<=0){fallenObstacles.splice(i,1);continue;}
      if(!onStreet || Math.abs(ob.base)>.6)continue;
      if(typeof CL3!=='undefined' && CL3.impactCars && typeof CITYPLAY!=='undefined'){
        CL3.impactCars(ob.x,ob.base,ob.z,ob.r+.8,(car,mesh)=>{
          if(car.effect?.crashed || car.effect?.slipT>0 || (car.speed||0)<3.6)return;
          if(Math.hypot(car.x-ob.x,car.z-ob.z)<=ob.r){
            Evidence.within(ob.cause,ob.heavy&&(car.speed||0)>7.2?CITYPLAY.crashTraffic:CITYPLAY.skidTraffic,car,mesh,ob.fromRat,ob.heavy&&(car.speed||0)>7.2?'impact':'撞上倒伏路障！');
          }
        });
      }
    }
    // 海堤缺口落海检测：被撞飞/打滑的行人、猫、宠物主穿过缺口入海溅起水花并安全回收
    if(onStreet && seawallGaps.length && typeof CITY3D!=='undefined' && CITY3D.isSea){
      const checkPlunge=(a,label)=>{
        if(!a || a.floor || a.dead || a.rail || a.seaCool>G.t)return;
        const ax=a.x/TILE,az=a.y/TILE;
        const spd=Math.hypot(a.vx||0,a.vy||0);
        if(spd<70 && a.state!=='slip' && !a.launched)return;
        const g=seawallGapNear(ax,az,2.2);
        if(!g)return;
        const dot=((a.vx||0)*g.seaX+(a.vy||0)*g.seaZ);
        if(!CITY3D.isSea(ax,az) && dot<=35)return;
        a.seaCool=G.t+3.5;
        const wx=g.x+g.seaX*2.4,wz=g.z+g.seaZ*2.4;
        WRECK3.plume({x:wx,z:wz,base:0,y:.25,scope:'street'},'water',2.2,2.4);
        WRECK3.scatter({x:wx,z:wz,base:0,y:.35,scope:'street'},'water',18,1.85);
        addText(wx*TILE,wz*TILE-36,label+'掉进海里了！','#8ee6ff',16);
        a.x=(g.x-g.seaX*2.4)*TILE;a.y=(g.z-g.seaZ*2.4)*TILE;
        a.vx=0;a.vy=0;a.state='downed';a.downT=Math.max(a.downT||0,2.2);
      };
      for(const n of G.npcs||[])checkPlunge(n,'路人');
      for(const c of G.cats||[])checkPlunge(c,'猫');
      for(const o of G.owners||[])checkPlunge(o,'路人');
    }
    for(let i=geysers.length-1;i>=0;i--){
      const g=geysers[i];
      g.life-=dt;
      if(g.life<=0){geysers.splice(i,1);continue;}
      if(g.scope!==scope)continue;
      g.tick-=dt;
      if(g.tick>0)continue;
      g.tick=.22;
      WRECK3.plume({x:g.x,z:g.z,base:g.base,y:g.base+.28,scope:g.scope},'water',.85,1.35);
      WRECK3.scatter({x:g.x,z:g.z,base:g.base,y:g.base+1.15,scope:g.scope},'water',6,1.45);
      TideFire.douse(g.x,g.base,g.z,g.r,g.scope);
      if(!onStreet || Math.abs(g.base)>.6)continue;
      const gx=g.x*TILE,gz=g.z*TILE,pushR=2.8*TILE;
      for(const n of G.npcs||[]){
        if(n.floor||n.dead||n.rail)continue;
        const dx=n.x-gx,dz=n.y-gz,d=Math.hypot(dx,dz);
        if(d<pushR){
          const a=d>1?Math.atan2(dz,dx):Math.random()*Math.PI*2;
          n.vx=Math.cos(a)*160;n.vy=Math.sin(a)*160;
          if(n.state!=='slip'){n.state='slip';n.slipT=1.1;n.t=0;}
        }
      }
      for(const c of G.cats||[]){
        if(c.floor||c.dead)continue;
        const dx=c.x-gx,dz=c.y-gz,d=Math.hypot(dx,dz);
        if(d<pushR){
          const a=d>1?Math.atan2(dz,dx):Math.random()*Math.PI*2;
          c.x+=Math.cos(a)*18;c.y+=Math.sin(a)*18;
          if(c.state!=='slip'){c.state='slip';c.slipT=.9;}
        }
      }
      if(typeof CL3!=='undefined' && CL3.impactCars && typeof CITYPLAY!=='undefined' && CITYPLAY.skidTraffic){
        CL3.impactCars(g.x,g.base,g.z,3.6,(car,mesh)=>{
          if(car.effect?.crashed || car.effect?.slipT>0 || (car.speed||0)<4.2)return;
          if(Math.hypot(car.x-g.x,car.z-g.z)<=3.4){
            Evidence.within(g.cause,CITYPLAY.skidTraffic,car,mesh,g.fromRat,'水柱打滑！');
          }
        });
      }
    }
    for(let i=electricZones.length-1;i>=0;i--){
      const ez=electricZones[i];
      ez.life-=dt;
      if(ez.life<=0){electricZones.splice(i,1);continue;}
      if(ez.scope!==scope)continue;
      ez.tick-=dt;
      if(ez.tick>0)continue;
      ez.tick=.24;
      const effR=electricRadius(ez);
      const conducted=effR>ez.r*1.1;
      const sx=ez.x+(Math.random()-.5)*effR*.75,sz=ez.z+(Math.random()-.5)*effR*.75;
      WRECK3.scatter({x:sx,z:sz,base:ez.base,y:ez.base+.42,scope:ez.scope},'fire',conducted?6:3,conducted?1.2:0.85);
      // 漏电火花引燃附近的燃油与油桶
      if(typeof TideFire!=='undefined' && TideFire.igniteFuelAt){
        Evidence.within(ez.cause,TideFire.igniteFuelAt,ez.x,ez.base,ez.z,effR,ez.scope,ez.fromRat);
      }
      if(!onStreet || Math.abs(ez.base)>.6)continue;
      const ex=ez.x*TILE,ezPx=ez.z*TILE,rPx=effR*TILE;
      for(const n of G.npcs||[]){
        if(n.floor||n.dead||n.rail)continue;
        const dx=n.x-ex,dz=n.y-ezPx,d=Math.hypot(dx,dz);
        if(d<rPx){
          const a=d>1?Math.atan2(dz,dx):Math.random()*Math.PI*2;
          n.vx=Math.cos(a)*130;n.vy=Math.sin(a)*130;
          if(n.state!=='downed' && n.state!=='slip'){
            n.state='slip';n.slipT=1.35;n.t=0;
            if(Math.hypot(n.x-rat.x,n.y-rat.y)<22*TILE)addText(n.x,n.y-28,'触电了！','#7ee8ff',13);
          }
        }
      }
      for(const c of G.cats||[]){
        if(c.floor||c.dead)continue;
        if(Math.hypot(c.x-ex,c.y-ezPx)<rPx && c.state!=='downed'){
          c.state='downed';c.downT=Math.max(c.downT||0,1.6);
        }
      }
      for(const o of G.owners||[]){
        if(o.floor||o.dead)continue;
        if(Math.hypot(o.x-ex,o.y-ezPx)<rPx && o.state!=='downed'){
          o.state='downed';o.downT=Math.max(o.downT||0,1.6);
        }
      }
      if(!G.inHole && rat.inv<=0 && !rat.deck){
        const rdx=rat.x-ex,rdz=rat.y-ezPx,rd=Math.hypot(rdx,rdz);
        if(rd<rPx){
          const a=rd>1?Math.atan2(rdz,rdx):Math.random()*Math.PI*2;
          rat.vx=Math.cos(a)*260;rat.vy=Math.sin(a)*260;
          rat.dazed=Math.max(rat.dazed||0,.45);
          rat.inv=.75;
          G.shake=Math.max(G.shake,.48);G.shakeT=.12;
          addText(rat.x,rat.y-34,conducted?'积水导电！麻了！':'漏电！麻了！','#7ee8ff',15);
        }
      }
    }
  }
  // 特殊屎与火/爆炸联动：
  // 1) 辣椒/辣稀/香辣鱼屎持续灼烧附近的抛锚车、停放车、燃油迹与易爆物
  // 2) 汽水气泡屎在 1.65s 爆开时产生小冲击波，引爆邻近油桶/易爆物并引燃旁边的抛锚车
  function stepPoops(dt){
    if(!G.poops?.length)return;
    const scope=WRECK3.layer();
    const curBase=base();
    for(const p of G.poops){
      if(!p || p.debris || p.expired || p.trail || p.drip || p.rail || p.floor!==G.floor)continue;
      if(G.pursuit && !p.fromRat)continue;
      const isChili=p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish';
      const isSoda=p.type==='soda';
      if(!isChili && !isSoda)continue;
      const py=p.deckY ?? curBase;
      const px=p.x/TILE,pz=p.y/TILE;
      const pt={x:px,z:pz,base:py,y:py+.28,scope};
      const withPoop=fn=>{
        const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop',(typeof POO!=='undefined'&&POO[p.type]?.name)||'特殊排便',p,{x:px,z:pz});
        return Evidence.within(root,fn);
      };
      if(isChili && (p.fresh??1)>.08){
        p.heatTick=(p.heatTick??.15)-dt;
        if(p.heatTick>0)continue;
        p.heatTick=.45;
        const wet=scope==='street'?(py>.55?(G.weather?.wetness||0):CX.wet(p.x,p.y)):0;
        if(wet>.65)continue;
        let heated=false;
        if(typeof TideFire!=='undefined' && TideFire.igniteFuelAt){
          if(withPoop(()=>TideFire.igniteFuelAt(px,py,pz,1.85,scope,!!p.fromRat))>0)heated=true;
        }
        if(scope==='street'){
          const hitCars=withPoop(()=>heatCars(pt,1.85,!!p.fromRat,1.65,true));
          if(hitCars>0)heated=true;
        }
        for(const o of targets(pt,1.65,{heat:true})){
          if(!canBreak(o))continue;
          const t=kind(o);
          if(explosive(t) || o.kind==='drum'){
            heated=true;
            withPoop(()=>damage(o,2.5,true,!!p.fromRat,pt));
          }else if(parked(t)){
            heated=true;
            withPoop(()=>damage(o,3.0,true,!!p.fromRat,pt));
          }
        }
        if(heated){
          WRECK3.scatter(pt,'fire',4,.72);
        }
      }else if(isSoda && !p.sodaPopped && (p.life||0)>=1.65){
        p.sodaPopped=true;
        let triggered=0;
        for(const o of targets(pt,2.6,{blast:true})){
          if(!canBreak(o))continue;
          const t=kind(o);
          if(explosive(t) || (o.family==='loose' && o.kind==='drum')){
            withPoop(()=>damage(o,99,true,!!p.fromRat,pt));
            triggered++;
          }else if(o.family==='loose' && typeof TideDynamics!=='undefined' && TideDynamics.kick){
            const dx=o.x-px,dz=o.z-pz,d=Math.hypot(dx,dz)||1;
            TideDynamics.impulse?.(o,dx/d*3.4,.85,dz/d*3.4,4.2,!!p.fromRat,true);
          }
        }
        if(scope==='street'){
          for(const c of G.cars||[]){
            if(!c.crashed || c.exploded || c.burning>0 || Math.abs((c.deckY||0)-py)>1.07)continue;
            if(carOverPoint(c,p.x,p.y,2.8*TILE)){
              withPoop(()=>{
                c.ratCrash=!!(c.ratCrash||p.fromRat);
                Evidence.attach(c,Evidence.active);
                igniteCar(c,'fire',rnd(2.0,2.8));
              });
              addText(c.x,c.y-48,'汽水爆裂引燃！','#9cf0ff',15);
              triggered++;
            }
          }
          if(typeof CL3!=='undefined' && CL3.impactCars)CL3.impactCars(px,py,pz,7.5,(c,mesh)=>{
            const body=c.effect;
            if(!mesh || !body?.crashed || body.exploded || body.burning>0)return;
            if(!CONTACT3.carHit(px-c.x,pz-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(body.skid||0),2.8))return;
            withPoop(()=>{
              body.ratCrash=!!(body.ratCrash||p.fromRat);
              Evidence.attach(body,Evidence.active);
              igniteCar(body,'fire',rnd(2.0,2.8));
            });
            addText(body.x,body.y-48,'汽水爆裂引燃！','#9cf0ff',15);
            triggered++;
          });
        }
        if(triggered>0){
          WRECK3.scatter(pt,'water',10,1.2);
          ring(p.x,p.y,'#9cebea',8,96,.38);
          addText(p.x,p.y-34,'气泡爆开引爆！','#9cebea',15);
        }
      }
    }
  }
  function update(dt){
    const elapsed=G.running && G3.started && !G.over && !G3.paused?Math.max(0,dt):0;
    if(elapsed){
      CITYBREACH.update(elapsed);
      stepUtilities(elapsed);
      stepPoops(elapsed);
      // 一次连环事故可能打碎多件物品。占格和碰撞已即时更新，增量扩展可达格避免全城 1920x1024 扫描卡顿。
      if(floors.size && G.t>=nextFloorSweep && !G.inBuilding){
        for(const floor of floors){
          const rects=floorRects.get(floor);
          if(rects&&typeof expandFree==='function')expandFree(floor,rects);
          else refreshFree(floor);
        }
        floors.clear();floorRects.clear();nextFloorSweep=G.t+1.25;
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
      for(let i=delayed.length-1;i>=0;i--){
        const e=delayed[i];
        if(e.p.scope!==scope)continue;
        if(e.vehicle && !e.air && scope==='street'){
          const wet=(e.p.base??0)>.55?(G.weather?.wetness||0):CX.wet(e.p.x*TILE,e.p.z*TILE);
          if(wet>.55){
            e.douseT=(e.douseT||0)+elapsed*wet;
            if(e.douseT>=1.5){
              delayed.splice(i,1);
              WRECK3.plume({...e.p,y:(e.p.base??0)+.45},'dust',1.25,1.3);
              addText(e.p.x*TILE,e.p.z*TILE-36,'火被雨浇灭了','#bdeaff',14);
              continue;
            }
          }else e.douseT=Math.max(0,(e.douseT||0)-elapsed*.4);
        }
        e.delay-=elapsed;
        if(e.delay<=0 && (ready<0||e.delay<delayed[ready].delay))ready=i;
        if(e.delay<.85 && !e.warned){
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
    wounds.clear();lost.clear();floors.clear();floorRects.clear();health=new WeakMap();delayed.length=0;electricZones.length=0;geysers.length=0;wetZones.length=0;cementZones.length=0;fallenObstacles.length=0;seawallGaps.length=0;floorBreaches.length=0;total=nextBlast=nextFloorSweep=0;heatedDrums.clear();TideFire.reset();
    RoadDamage.reset();CITYPARTS.reset();CITYBREACH.reset();TIDE_WRECKAGE.reset();WRECK3.reset();
    if(typeof CBAY!=='undefined' && CBAY.resetBridges)CBAY.resetBridges();
    if(typeof CL3!=='undefined' && CL3.clearHazards)CL3.clearHazards();
    if(typeof SITE3!=='undefined')SITE3.reset();
  }
  const floorRects=new Map();
  function markDirtyFloor(f,x0,y0,x1,y1){
    floors.add(f);
    if(x0!=null){
      if(!floorRects.has(f))floorRects.set(f,[[x0,y0,x1??x0,y1??y0]]);
      else if(floorRects.get(f)!==null)floorRects.get(f).push([x0,y0,x1??x0,y1??y0]);
    }else{
      floorRects.set(f,null);
    }
  }
  return {releaseCart,damage,area,targets,fuel,heatWalls,carsAt,heatCars,douseVehicles,blastRoll,detonate,strike,canDamageVehicle,dirtyFloor:markDirtyFloor,roomPlan,roomWall,wallDust,chip,record,legacy,trafficFx,addElectricZone,addGeyser,addWetZone,addCementZone,addFloorBreach,wetAt,electricRadius,seawallGapNear,utilities:()=>({electricZones,geysers,wetZones,cementZones,fallenObstacles,seawallGaps,floorBreaches}),update,reset,
    destroyed:key=>lost.has(key),stats:()=>({total,waiting:delayed.length+heatedDrums.size,roomDamage:lost.size,electricZones:electricZones.length,geysers:geysers.length,cementZones:cementZones.length,fallenObstacles:fallenObstacles.length,seawallGaps:seawallGaps.length,floorBreaches:floorBreaches.length,...CITYBREACH.stats()})};
})();
