/* 地面接触。渲染前记录零件的变换，合批、LOD 和镜头隐藏不改变碰撞。
   世界单位为格，只有与模拟层相接的函数使用像素。每个楼层独立索引。
   门洞、浅水、楼梯、电梯及切换楼层仍由原地图与交通模块定义。 */
const CONTACT3 = (function(){
  'use strict';
  const unit=TILE;
  const {shape,distanceSq,contact,updateBox}=ContactMath;
  const measurements=vehicleContacts(unit,()=>G.t,()=>rat,()=>HERO3.active.body);
  const {CAR_SAFE_SPEED,carUnderClearance,carBeltHeight,carSurfaceHeight,roofPoint,
    carWheelSpec,carHit,remember,carActor,carWheelHit}=measurements;
  const vehicles=roadBodies(unit,measurements,()=>rat);
  const {min,max,abs}=Math;
  const grid=collisionGrid(active,updateHinge);
  const ruins=ruinContacts(grid);
  const {Layer,key,begin,candidates,passage,pieces,rooms,retained,bounds,partition,wallFace,atTile,room,record,wall}
    =contactSurfaces(grid,()=>activeRoom);
  let activeRoom=null,activePlan=null,old=[null,null];
  const hit={x:0,z:0,depth:0,shape:null};
  const sliders=[], liftDoors=[];
  // 铰链的矩阵属于场景，索引只接收更新后的朝向和中心。
  function updateHinge(b){
    const p=b.hinge;
    const yaw=b.restYaw+p.yawAt(b.owner);
    b.c=Math.cos(yaw);b.s=Math.sin(yaw);
    b.x=b.ax+b.c*p.du+b.s*p.dv;b.z=b.az-b.s*p.du+b.c*p.dv;
  }
  const city=new Layer(true), retired=new WeakSet();
  function active(o){
    return !(retired.has(o) || o._hidden || o.pivot?.visible===false || (o.toppled&&!fixtures.has(o)) ||
      ((o.broken || o.thrown) && !retained.has(o)));
  }
  // 远处人群重新布置时长椅也会重建。只替换这些实例，不重建城区。
  let street=null,benchesRef=null,stopRef=null,benchCount=0;
  function streetFurniture(benches,parts,stops,maxBenches,maxStops,ground){
    if(benchesRef===benches && benchCount===benches.length && stopRef===stops)return;
    benchesRef=benches;benchCount=benches.length;stopRef=stops;street=new Layer(true);
    function tag(o,type){
      o.family='life';o.type=type;
      o.broken=CITYDAMAGE.destroyed(o.wreckKey);
    }
    for(let i=0;i<Math.min(benches.length,maxBenches);i++){
      const a=benches[i],yaw=a.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw);
      tag(a,'bench');
      for(const p of parts){
        if(p.h<.023)continue;
        const y=(a.y??.15)+p.y;
        street.add(shape(a,a.x+c*p.x+s*p.z,a.z-s*p.x+c*p.z,p.w,p.d,
          y-p.h/2,y+p.h/2,yaw,false));
      }
    }
    for(let i=0;i<Math.min(stops.length,maxStops);i++){
      const p=stops[i],y=p.y||ground;
      tag(p,'busstop');
      street.add(shape(p,p.x,p.z,.124,.124,y,y+.173,0,true));
      street.add(shape(p,p.x,p.z,.084,.084,y+.173,y+2.55,0,true));
      street.add(shape(p,p.x,p.z,1.09,.112,y+1.29,y+1.925,p.yaw,false));
      street.add(shape(p,p.x,p.z,.62,.062,y+2.15,y+2.53,p.yaw,false));
    }
  }
  function local(floor){return G.inBuilding?activeRoom:old[floor];}
  function bindLegacy(){
    old=[new Layer(),new Layer()];
    for(let f=0;f<2;f++){
      for(const o of MAP[f].objs){
        if(o.kind==='tree'||o.kind==='lamp'){
          const tree=o.kind==='tree',s=tree ? .86+hash((o.x|0)+3,(o.y|0)+9)*.30:1;
          const x=o.x+(o.w||1)/2,z=o.y+(o.h||1)/2;
          record(o,x,z,(tree?.302:.34)*s,0,0,(tree?.19:.221)*s,0,true);
          record(o,x,z,(tree?.219:.13)*s,0,(tree?.19:.221)*s,(tree?3.46:4.2)*s,0,true);
        }
        old[f].object(o);
      }
    }
  }
  function setRoom(plan){
    activePlan=plan;
    activeRoom=plan?room(plan):null;
  }
  const contactParts=new WeakMap(),tools=[];
  // 机械臂工具头的位置每帧改变，不写入静态导航格。
  function trackingPart(owner,w,d,h){
    const b=shape(owner,0,0,w,d,0,h,0,false);
    tools.push(b);
    const list=contactParts.get(owner)||[];
    list.push(b);contactParts.set(owner,list);
    return (p,angle)=>{
      b.x=p.x;b.z=p.z;b.c=Math.cos(angle);b.s=Math.sin(angle);
      b.low=p.y-h*.5;b.high=p.y+h*.5;
    };
  }
  function cityPart(x,z,w,d,low,h,yaw=0,disc=false,owner=null,pitch=0){
    // 与可走的铺面、马路标线、雨棚及纯装饰分离。远景中不登记小五金。
    const park=owner?.family==='park';
    if((low>1.98 && !park && !['site','curtain','terminal','guardrail'].includes(owner?.family)) ||
      low+h<.155 || h<.026 || min(w,d)<.022 || (h<.19 && min(w,d)>1.25) ||
      (!park && h<.115 && max(w,d)<.15) || max(w,d)>55)return;
    owner=owner||CITYPARTS.current();
    // 斜板沿自身 Z 轴延伸，低端和高端都允许留出真实的板底净空。
    const part=pitch?ContactMath.extents(ContactMath.inclinedBox([],0,
      {x,y:low+h*.5,z},w,h,d,yaw,pitch,0)):shape(owner,x,z,w,d,low,low+h,yaw,disc);
    if(pitch){part.owner=owner;part.seen=0;}
    if(owner){
      let list=contactParts.get(owner);
      if(!list)contactParts.set(owner,list=[]);
      list.push(part);
    }
    city.add(part);
    return part;
  }
  // 落脚和侧向阻挡共用当前楼层的接触体，不另存箱子中心或固定高度。
  function fixtureSupportAt(x,z,ground,y,vy){
    if(y<=0||vy>.8)return null;
    if(G.inBuilding&&activePlan?.loss?.gap(x,z))return null;
    const pad=.075,base=G.inBuilding?footing(x,z,G.floor):ground-WorldManager.layerHeight();
    const ceiling=base+y+.065,x0=x-pad,z0=z-pad,x1=x+pad,z1=z+pad;
    begin();
    local(G.floor)?.collect(x0,z0,x1,z1,base,ceiling);
    if(G.inBuilding){
      indoorFixtures.get(activePlan)?.collect(x0,z0,x1,z1,base,ceiling);
    }else if(!G.floor){
      city.collect(x0,z0,x1,z1,base,ceiling);
      street?.collect(x0,z0,x1,z1,base,ceiling);
      outdoorFixtures.collect(x0,z0,x1,z1,base,ceiling);
    }
    TideDynamics.colliders(candidates,x0,z0,x1,z1,base,ceiling);
    let best=null;
    for(const b of candidates){
      if(!ItemPlatforms.bearsWeight(b)||distanceSq(b,x,z)>pad*pad)continue;
      const top=ContactMath.upperSide(b,x,z)-base;
      if(top>0&&top<=y+.065&&(!best||top>best.top))
        best={top,moving:false,platform:b.owner};
    }
    return best;
  }
  // 街头摊位靠近后才实例化，室内附属物可独立于房间重建。按记录解绑，
  // 让同一街坊反复进入、房间切换和调试预览都不会遗留上一批碰撞。
  const outdoorFixtures=new Layer(), indoorFixtures=new WeakMap(), fixtures=new WeakMap();
  function releaseFixture(rec){
    const existing=fixtures.get(rec);
    if(!existing)return;
    for(const b of existing.shapes)existing.layer.release(b);
    fixtures.delete(rec);
  }
  function fixture(rec,parts,plan){
    releaseFixture(rec);
    if(passage.has(rec.type)||rec.type==='stairs'||rec.type==='doorButton'||rec.type==='elevatorButton')return;
    if(rec.indoor&&!plan)return;
    if(rec.indoor&&!indoorFixtures.has(plan))indoorFixtures.set(plan,new Layer());
    const layer=rec.indoor ? indoorFixtures.get(plan):outdoorFixtures;
    const shapes=[],partsLocal=[],c=Math.cos(rec.rot),s=Math.sin(rec.rot),base=rec.indoor?0:rec.baseY;
    for(const kit of parts){
      for(const p of pieces.get(kit)||[]){
        const b=shape(rec,rec.px/unit+c*p.x+s*p.z,rec.py/unit-s*p.x+c*p.z,
          p.w,p.d,p.low+base,p.high+base,p.yaw+rec.rot,p.disc);
        layer.add(b);shapes.push(b);partsLocal.push(p);
      }
    }
    if(shapes.length)fixtures.set(rec,{layer,shapes,partsLocal,base,moving:false});
  }
  let marinaLeaves=[];
  let lobby=null,lobbyBase=0;
  const gates=new Set(),landings=new Set();
  // 不篡改源地图的墙格。只有当前正在使用的门、破口、其门外一格可穿越。
  function threshold(plan,openings){
    lobby=plan?room(plan):null;
    lobbyBase=plan?.policeStation||plan?.hospital?plan.floorY:0;
    gates.clear();landings.clear();
    for(const h of openings||[]){
      if(h.leanX!=null){
        // 弧形门槛的法线不一定平行于格轴。门内外均取真实墙线两侧的格子。
        for(const u of [-h.half,0,h.half])for(const v of [-.32,.32]){
          const x=Math.floor(h.cx+h.dx*u+h.nx*v),z=Math.floor(h.cz+h.dz*u+h.nz*v);
          (v<0?gates:landings).add(key(x,z));
        }
        continue;
      }
      const low=h.half?Math.floor((h.nx?h.cz:h.cx)-h.half):0;
      const high=h.half?Math.floor((h.nx?h.cz:h.cx)+h.half):0;
      for(let i=low;i<=high;i++){
        const x=h.half&&h.nz?i:h.x,z=h.half&&h.nx?i:h.z;
        gates.add(key(x,z));
        landings.add(key(x+h.nx,z+h.nz));
      }
    }
  }
  const gear=[];
  let gearCount=0,gearList=null,cover=null;
  function beginItems(){
    gearCount=0;gearList=G.items;
    if(cover && (!rat.hidden||!gearList.includes(cover)||!Burrow.enteringBox(cover)&&Math.hypot(rat.x-cover.x,rat.y-cover.y)>.64*unit))cover=null;
  }
  function item(o,solids,base){
    if(!solids?.length)return;
    const x=o.x/unit,z=o.y/unit,y=G.inBuilding?0:o.floor===1?base-FLOOR1_Y:base;
    const yaw=o.ang==null?0:Math.PI/2-o.ang,c=Math.cos(yaw),s=Math.sin(yaw);
    for(const p of solids){
      const b=updateBox(gear,gearCount++,x+p.x*c+p.z*s,z-p.x*s+p.z*c,p.w,p.d,
        yaw+p.yaw,p.low+y,p.high+y);
      b.owner=o;b.disc=p.disc;
    }
  }
  // 主动钻箱是特例。身体完全离开后马上恢复箱子的碰撞。
  function inCover(){
    return !!(cover && rat.hidden>0 && cover.floor===G.floor && gearList===G.items &&
      Math.hypot(rat.x-cover.x,rat.y-cover.y)<.34*unit);
  }

  const world={
    hit,terrain,probe,near,candidates,restrictedFootway,inCover,
    atTile,cell,solidTile,pieces,
    ready:()=>!!old[0],plan:()=>activePlan,body:()=>HERO3.active.body,
    floorY:()=>CITYGAME.floorBaseY(),stairs:()=>CITYGAME.onStairs(),
    stairPlan:()=>CITYGAME.stairPlan(),wallHeight:()=>W3.wallHeight,slabs:()=>W3.slabs,
    railActive:()=>BAYRAIL.active(),railFrame:p=>BAYRAIL.contactFrame(p),
    chasing:o=>CITYCATS.chasing(o),driveway:(...args)=>NewBayDrive.move(...args),
    deckMargin:()=>CITYDECK.margin,tunnel:(x,z)=>newBayRoads.project(x,z),
    raisedPlot(x,z){
      return CW3.surfaceYAt(x,z)>PlotSurface.grade || CG3.surfaceYAt(x,z)>PlotSurface.grade;
    },
    bridgeGap(x,z){
      if(!RoadDamage.count)return false;
      const b=CITY3D.bridgeAt(x,z);
      return b&&RoadDamage.gap(x,z,b.height(b.along(x,z)));
    },
    sewer:()=>TideSewer.active(),capsizing:()=>TIDE_CAPSIZE.active(),
    riding:()=>TIDE_FERRY.riding(),shipFloor:(x,z)=>TIDE_FERRY.supportAt(x,z),
    roomPeak:(x,z,r)=>TerminalTreads.peak(activePlan,x-activePlan.x0,z-activePlan.y0,r),
    shipCeiling:(x,z,r)=>TIDE_FERRY.ceiling(x,z,r),
    deckY:(h,x,z)=>CR3.deckYAt(h,x,z),bankLimit:()=>CITYDECK.bankLimit,
    contactNpcs:()=>WorldManager.contactNpcs(),
    siteRaised:()=>SITE3.elevated(),sitePeak:(x,z,r)=>SITE3.pavingPeak(x,z,r),
    islandPeak:(x,z,r)=>TIDE_ISLES.peak(x,z,r),
    beginHeight:(x,z,r)=>CR3.beginLocalHeight(x,z,r),
    walkCeiling:(x,z,r,d)=>CR3.walkCeiling(x,z,r,d),
    carTop:(...args)=>TrafficContact.carSupportAt(...args),
    stairTail:(p,r)=>OLDSTAIRS3.tail(p,r),roomTail:(p,r)=>CITYGAME.stairTail(p,r)
  };
  const {debris,project,movable,physicalScene:bodyScene}=projectedBodies(world);
  function physicalScene(x,z,r,base,register,movers){
    const solids=bodyScene(x,z,r,base,register,movers);
    if(!G.inBuilding&&!G.floor&&!rat.deck&&!rat.bayTunnel&&!BAYRAIL.active()&&old[0]?.mounds){
      for(const b of old[0].mounds){
        if(!active(b.owner)||distanceSq(b,x,z)>r*r)continue;
        const p=b.profile;
        // 第 2 类是固定的地形网格。原点在地面，只有上方坡面参与局部刚体碰撞。
        solids.push([p.x,0,p.z,p.w,p.high,p.h,0,2,0,p.levels,p.stride]);
      }
    }
    return solids;
  }
  const {capture,captureModel,hinge,syncFixture,door}=fixtureTransforms({pieces,record,fixtures,sliders,project});
  const {body,canFit,resolve,move,facing,feet}=actorContacts(world);
  const {overheadClear,sight,clearance,airClear,cameraFraction}=contactRays(world);
  const {fitPose,fitStreet,fitTail}=playerGroundContact(world,body);

  function near(x0,z0,x1,z1,low,high,floor=G.floor,ignoreCar=null,ignoreService=false,story=G.cars){
    begin();
    if(floor===G.floor)
      TideDynamics.colliders(candidates,x0,z0,x1,z1,low,high);
    local(floor)?.collect(x0,z0,x1,z1,low,high);
    if(!G.inBuilding)HomeDoors.collect(candidates,x0,z0,x1,z1,low,high,floor);
    if(!floor&&(!G.inBuilding||activePlan?.marina))for(const b of marinaLeaves){
      if(active(b.owner)&&b.high>low&&b.low<high&&b.x>=x0-1.22&&b.x<=x1+1.22&&
         b.z>=z0-1.22&&b.z<=z1+1.22)candidates.push(b);
    }
    if(!floor&&(!G.inBuilding||G.inBuilding.level===(G.inBuilding.building.streetLevel||0))){
      for(const b of sliders)if(abs(b.x-x0)<x1-x0+1 && abs(b.z-z0)<z1-z0+1)candidates.push(b);
      if(!G.inBuilding&&lobby){
        // 从街上探入抬高的门厅时，车底、轮胎和门梁都要用世界标高。
        // 室内继续用原接触体，穿过门线不移动任何车辆。
        const first=candidates.length;
        lobby.collect(x0,z0,x1,z1,low-lobbyBase,high-lobbyBase);
        if(lobbyBase)for(let i=first;i<candidates.length;i++){
          const b=candidates[i];
          candidates[i]=b.streetBox??={...b,low:b.low+lobbyBase,high:b.high+lobbyBase};
        }
      }
    }
    if(G.inBuilding){
      if(activePlan?.policeStation&&!activePlan.level&&x0<504&&z1>733)
        POLICE_STATION.garageContacts(candidates,x0,z0,x1,z1,low,high);
      indoorFixtures.get(activePlan)?.collect(x0,z0,x1,z1,low,high);
      const depth=activePlan?.museum ? .053 : .044,header=activePlan?.museum ? 2.476 : 2.26;
      if(activePlan?.lift&&low<header&&high>0)for(const g of activePlan.skyLifts||[activePlan.lift]){
        const k=g===activePlan.lift?activePlan.aperture:0;
        if(k>=1)continue;
        const p=LANDING3.world(g,g.x,g.door),turn=g.frame?.s;
        const dx=turn?depth/2:g.gap,dz=turn?g.gap:depth/2;
        if(x0>=p.x+dx||x1<=p.x-dx||z0>=p.z+dz||z1<=p.z-dz)continue;
        const {center,width}=LANDING3.panels(g,k);
        for(let i=0;i<2;i++){
          const q=LANDING3.world(g,g.x+(2*i-1)*center,g.door);
          candidates.push(updateBox(liftDoors,2*(g.wing||0)+i,q.x,q.z,turn?depth:width,turn?width:depth,0,0,header));
        }
      }
    }
    if(gearList===G.items)for(let i=0;i<gearCount;i++){
      const b=gear[i];
      if(b.owner.broken || b.owner.floor!==floor || b.high<=low || b.low>=high ||
        b.x<x0-.46 || b.x>x1+.46 || b.z<z0-.46 || b.z>z1+.46)continue;
      if(cover===b.owner && rat.hidden>0)continue;
      candidates.push(b);
    }
    if(!G.inBuilding)for(const b of debris.values()){
      if(b.floor!==floor || b.high<=low || b.low>=high || b.x0>x1 || b.x1<x0 || b.z0>z1 || b.z1<z0)continue;
      if(!b.parts.length)candidates.push(b);
      else for(const p of b.parts)if(p.high>low && p.low<high)candidates.push(p);
    }
    if(!G.inBuilding && !floor){
      city.collect(x0,z0,x1,z1,low,high);
      ruins.collect(x0,z0,x1,z1,low,high);
      for(const b of tools){
        const r=b.hw+b.hd;
        if(b.high>low && b.low<high && b.x>=x0-r && b.x<=x1+r && b.z>=z0-r && b.z<=z1+r &&
          active(b.owner))candidates.push(b);
      }
      outdoorFixtures.collect(x0,z0,x1,z1,low,high);
      street?.collect(x0,z0,x1,z1,low,high);
      vehicles.collect(candidates,story,x0,z0,x1,z1,low,high,ignoreCar,ignoreService);
    }
    const scope=WorldManager.layer(),list=CITYDAMAGE.parkedWrecks();
    if(list.length){
      for(const w of list){
        if(w.towed || w.tow || w.scope!==scope)continue;
        const r=(w.len+w.wid)*.5;
        if(w.x<x0-r||w.x>x1+r||w.z<z0-r||w.z>z1+r)continue;
        for(const b of VehicleSupport.wreckParts(w,w.parts??=[])){
          if(b.high<=low || b.low>=high)continue;
          b.owner=w;
          candidates.push(b);
        }
      }
    }
    // 动态物品保留自身朝向。破坏查询和碰撞使用同一个实体与高度。
    for(const o of CITYPARTS.solidsAt(scope,x0,z0,x1,z1)){
      if(o===ignoreCar)continue; // 移动机关查询前方时沿用车辆的自身排除，不影响其他物体
      for(const b of o.contacts){
        if(b.x1<x0||b.x0>x1||b.z1<z0||b.z0>z1||b.high<=low||b.low>=high)continue;
        candidates.push(b);
      }
    }
  }
  function footing(x,z,f){
    if(!G.inBuilding&&rat.bayTunnel)return 0;
    const bin=local(f)?.covers.get(key(Math.floor(x),Math.floor(z)));
    let lift=G.inBuilding&&!G.inBuilding.riding ? activePlan?.surfaceY||0:0;
    if(G.inBuilding&&!G.inBuilding.riding&&activePlan?.airport){
      const u=x-activePlan.x0,v=z-activePlan.y0;
      lift+=TerminalTreads.tread(activePlan,u,v);
    }
    if(G.inBuilding&&activePlan?.tvTower&&activePlan.level===1&&!activePlan.loss?.gap(x,z))
      lift+=TVTowerPlan.stageRise(x,z);
    if(G.inBuilding&&activePlan?.hospital&&activePlan.level===9&&!activePlan.loss?.gap(x,z))
      lift+=HospitalPlan.padRise(x,z);
    const g=G.inBuilding && activePlan?.lift;
    if(g && !CITYGAME.onStairs() && LANDING3.inCab(g,x,z))
      lift=Math.max(lift,.020);
    const mat=G.inBuilding && !activePlan?.museum && !activePlan?.airport && activePlan?.exit;
    if(mat && !G.inBuilding.riding && abs(x-mat.x)<.625 && abs(z-mat.y)<.39)
      lift=max(lift,abs(x-mat.x)<.525 && abs(z-mat.y)<.30 ? .03:.028);
    return coverHeight(bin,x,z,lift);
  }
  // 同时挂载两层时，预览层角色也要采样自己脚下的踏步，不借用玩家所在层。
  function roomFooting(plan,x,z){
    return coverHeight(room(plan).covers.get(key(Math.floor(x),Math.floor(z))),x,z,plan.surfaceY||0);
  }
  function coverHeight(bin,x,z,lift){
    if(bin)for(const b of bin){
      if(!active(b.owner)||b.high<=lift||distanceSq(b,x,z))continue;
      lift=b.profile?max(lift,b.profile.sample(x-b.x,z-b.z)):b.high;
    }
    return lift;
  }
  // 跟拍的脚点与角色共用承载面。换层动作自己控制标高，碰撞原点仍为整层基准。
  function playerSupport(y,x=rat.x/unit,z=rat.y/unit){
    if(G.inBuilding){
      return CITYGAME.onStairs()?y:y+footing(x,z,0);
    }
    if(G.floor||rat.deck||rat.bayTunnel||rat.ride||rat.siteY!=null||BAYRAIL.active())return y;
    const bin=old[0]?.covers.get(key(Math.floor(x),Math.floor(z)));
    if(bin)for(const b of bin)if(b.profile&&active(b.owner))y=max(y,b.profile.sample(x-b.x,z-b.z));
    return y;
  }
  function touches(o,x,y,z,r,up){
    // 屋檐、树冠和灯臂不能把远下方的整块地面都变成冲撞目标。
    const list=contactParts.get(o);
    if(list?.length)return list.some(b=>b.low<y+up && b.high>y-.08 && distanceSq(b,x,z)<=r*r);
    if(o.feet?.length)return o.feet.some(b=>Math.hypot(x-b.x,z-b.z)<=r+b.r);
    return true;
  }
  function doorLeaves(x,z,r){
    begin();
    local(G.floor)?.collect(x-r,z-r,x+r,z+r,0,2);
    // 后续视线查询会复用 candidates，取出当前楼层的独立门扇引用。
    return candidates.filter(b=>b.hinge&&distanceSq(b,x,z)<=r*r);
  }
  function nearOwners(x,y,z,r,up,f=G.floor){
    near(x-r,z-r,x+r,z+r,y,y+up,f);
    const out=new Set();
    for(const b of candidates)if(b.owner && active(b.owner) && distanceSq(b,x,z)<=r*r)out.add(b.owner);
    return out;
  }
  function terrain(x,z,f){
    const cover=footing(x,z,f);
    if(f||G.inBuilding)return cover;
    const ground=CITYGAME.groundYAt(x*unit,z*unit);
    return cover ? max(cover,ground):ground;
  }
  function cell(x,z,f){
    if(!G.inBuilding && (x<0||z<0))return (!f && CITY3D.fringe)?CITY3D.fringe.cell(x,z):'#';
    return MAP[f].grid[z]?.[x]??'#';
  }
  function solidTile(x,z,f){
    if(!f&&activePlan?.jinghuParking&&activePlan.level===2&&z===454&&x>=653&&x<656)return false;
    if(!f&&activePlan?.newBay&&activePlan.level===1&&x===612&&z>=239&&z<=242)return false;
    if(!f&&G.inBuilding&&activePlan?.marina&&TIDE_MARINA.aperture(x,z,activePlan.level))return false;
    if(!f&&G.inBuilding&&activePlan?.airport){
      const u=x-activePlan.x0,v=z-activePlan.y0;
      if((u===-1&&v>=19&&v<=21)||(v===-1&&u===26&&!activePlan.level))return false;
      if(activePlan.level&&v===TIDE_T1.ramp.toe-1&&TIDE_T1.rampGate(u+.5))return false;
      if(u===68&&activePlan.level&&v>=17&&v<=19)return !BAYRAIL.terminalOpen(v+.5);
      if((u===-1||u===68||v===-1||v===42)&&TIDE_AIRPORT.aperture(u+.5,v+.5,activePlan.level))return false;
    }
    if(!f && lobby && (!G.inBuilding || lobby===activeRoom) &&
       (gates.has(key(x,z)) || G.inBuilding && landings.has(key(x,z))))return false;
    const ch=cell(x,z,f);
    if(!BLOCK.has(ch))return false;
    // 高层破口外的地图空白不再封住探出墙面的头部。完整墙体仍由墙板碰撞约束。
    if(!f&&G.inBuilding&&activePlan?.level&&ch==='#'&&
       (x<activePlan.x0||x>activePlan.x1||z<activePlan.y0||z>activePlan.y1)){
      const b=G.inBuilding.building,lv=activePlan.level-(b.streetLevel||0);
      const holes=BuildingDamage.states.get(b.id)?.holes;
      if(holes&&lv>0)for(const h of holes.values()){
        if(h.lv!==lv)continue;
        if(h.facets?h.facets.some(q=>Math.hypot(x+.5-q.cx,z+.5-q.cz)<1.62):
           x===h.x+h.nx&&z===h.z+h.nz)return false;
      }
    }
    // 异形建筑按落地墙段接触，街面网格只为寻路和摆放保留占地。
    if(!f&&!G.inBuilding&&ch==='#'){
      const b=CITY3D.buildingAt(x,z);
      if(b?.airport||b?.marina||b?.skyline||b?.tvTower||b?.policeStation||b?.hospital||b?.museum||b?.newBay)return false;
    }
    // 地面站引道的 V 用于阻止街上行人出生在轨道内。贴墙、梁下和镜头查真实构件。
    if(ch==='V' && !f && !G.inBuilding && CITY3D.railBedAt(x,z))return false;
    const layer=local(f);
    const obj=layer?.cells.get(key(x,z));
    if(ch==='X' && obj)return false;
    if(ch==='#' && (obj===true||obj?.panel))return false;
    return true;
  }
  // 格墙、横向探针和车体扫掠使用同一个高度区间。网格只提供候选位置。
  function solidAt(i,j,f,low,high){
    if(!solidTile(i,j,f))return null;
    const b=atTile(i,j,f);
    // 换层下落时脚底可暂时高于本层墙顶。封闭楼层的图外格仍是边界，
    // 真实破口已由 solidTile 放行，屋顶仍按矮墙高度翻越。
    if(G.inBuilding&&outsideEnclosedFloor(activePlan,i,j))return b;
    return b.high>low&&b.low<high?b:null;
  }
  function probe(x,z,r,f,low,high,mantle=0,mouse=null){
    for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++){
      // 只让玩家跨出阁楼网格，行人和猫仍受楼层边界限制。木栏由下面的实体部件检测。
      if(f===1&&mouse&&beyondTerrace(i,j))continue;
      const tile=solidAt(i,j,f,low,high);
      if(!tile)continue;
      // 薄墙天台的矮墙正好在地图边界，跳过墙顶后鼻尖可以先探出地图。
      if(mantle && activePlan?.program==='roof' && activePlan.meta.thinWalls &&
         (i<activePlan.x0 || i>activePlan.x1 || j<activePlan.y0 || j>activePlan.y1))continue;
      if(mantle && activePlan?.roofEdges?.some(e=>{
        const horizontal=e.axis==='z',u=horizontal?i:j,v=horizontal?j:i;
        return u>=e.min&&u<e.max&&v===e.at-(e.dir<0?1:0);
      }))continue;
      contact(hit,tile,x,z,r);
    }
    for(let i=0;i<candidates.length;i++){
      const b=candidates[i];
      const effLow=(mantle && (b.owner?.parapet || b.carRef || b.owner?._carPose || b.owner?.vehiclePose || b.owner?.parkedWreck)) ? low+mantle : low;
      // 只有带前伸吻部、会实际攀上斜面的角色需要坡面探针余量。
      const tread=mouse&&b.tread?b.tread:0;
      if(ContactMath.underside(b,x,z)<high&&ContactMath.upperSide(b,x,z)>effLow+tread&&
         !b.owner?.cameraOnly)contact(hit,b,x,z,r);
    }
  }
  function occupied({x0,z0,x1,z1,top},base){
    // 室内房间和阁楼的碰撞网格以本层地面为零。
    const y=G.inBuilding||G.floor?0:base;
    near(x0,z0,x1,z1,y+.098,y+top);
    return ContactMath.occupied(candidates,x0,z0,x1,z1,y+.098,y+top);
  }
  // 车体按米制姿态查询道路实体和实墙。车辆之间另按路网中的原车处理。
  const sweptTiles=[];
  function vehicleTravel(from,to,length,width,height,self){
    const r=Math.hypot(length,width)*.5;
    const x0=min(from.x,to.x)-r,z0=min(from.z,to.z)-r;
    const x1=max(from.x,to.x)+r,z1=max(from.z,to.z)+r;
    const low=min(from.y,to.y)+.098,high=max(from.y,to.y)+height;
    near(x0,z0,x1,z1,low,high,0,self,!self||self.kind==='flatbed',null);
    let count=0;
    for(let j=Math.floor(z0);j<=Math.floor(z1);j++)for(let i=Math.floor(x0);i<=Math.floor(x1);i++){
      // 海面由海堤破口、坠海和桥面支撑处理，不在岸边额外竖一道隐形墙。
      const b=solidAt(i,j,0,low,high);
      if(!b||cell(i,j,0)==='~')continue;
      candidates.push(updateBox(sweptTiles,count++,b.x,b.z,b.hw*2,b.hd*2,0,b.low,b.high));
    }
    return sweepVehicle(candidates,from,to,length,width,height);
  }
  function vehicleBlocked(px,py,r,height=1.8,selfCar=null){
    return blocked(px,py,r,0,height,selfCar,selfCar===null);
  }
  function blocked(px,py,r,f=G.floor,height=.34,self=null,ignoreService=false){
    const x=px/unit,z=py/unit,radius=max(.0001,r/unit),y=terrain(x,z,f);
    const mouse=HERO3.active.body;
    const low=y+(height<=.34 || height===mouse.height ? mouse.step:.098);
    near(x-radius,z-radius,x+radius,z+radius,low,y+height,f,self,ignoreService);
    hit.depth=0;probe(x,z,radius,f,low,y+height);
    return hit.depth>0;
  }
  function restrictedFootway(x,z,f){
    if(f||x<543||x>676||z<141||z>270)return false;
    if(G.inBuilding)return activePlan?.newBay&&!newBayRoads.customers(activePlan.level,x,z);
    return newBayRoads.ramp(x,z,.4);
  }
  function aiBlocked(x,z,f){
    if(restrictedFootway(x+.5,z+.5,f))return true;
    if(G.inBuilding?activePlan.loss?.gap(x,z):
        f===1&&BuildingDamage.missing(OldTownBuildings.home.id,1,x,z))return true;
    const id=key(x,z);
    return local(f)?.nav.has(id)||(!G.inBuilding&&!f&&
      (city.obstructed(id)||ruins.obstructed(id)||street?.obstructed(id)||CITY3D.stationApproachAt(x,z)));
  }
  // 从门外布置首层时仍在街道碰撞层，只查指定房间的实物。
  function roomBlocked(plan,x,z,r){
    begin();
    room(plan).collect(x-r,z-r,x+r,z+r,.07,.34);
    return candidates.some(b=>!b.owner?.cameraOnly && distanceSq(b,x,z)<r*r);
  }
  // 车站和车厢以沿线里程为局部 X，本地 Z 是线路法向；与桥下街面互不干扰。
  // 共用地面接触算法，不在世界分桶中反复挪动列车几何。
  function localSpace(){
    return localContactSpace(CITYPARTS.current,()=>HERO3.active.body);
  }
  function floorKind(x,z,ch){
    if(ch!=='X')return ch;
    return local(G.floor)?.cells.get(key(x,z))?.floorCh||ch;
  }
  // 冲刺只在身体前侧接触到相应实体时破坏，防止隔桌、隔墙打掉相邻物体。
  function smash(){
    if(TrafficContact.sabotageUnderCar()){
      rat.smashCool=.42;rat.dashT=0;
      return;
    }
    const x=rat.x/unit,z=rat.y/unit,a=Math.hypot(rat.vx,rat.vy)>20?Math.atan2(rat.vy,rat.vx):rat.ang;
    const dx=Math.cos(a),dz=Math.sin(a);
    let contact=null;
    if(!rat.deck && !BAYRAIL.active() && !BusRide.active()){
      const y=feet(rat,x,z,G.floor),mouse=HERO3.active.body,r=mouse.reach+.062;
      near(x-r,z-r,x+r,z+r,y+mouse.step,y+mouse.height);
      hit.depth=0;
      body(x+dx*.052,z+dz*.052,dx,dz,G.floor,y+mouse.step,y+mouse.height);
      if(hit.depth && hit.x*dx+hit.z*dz<-.06)
        contact={tile:hit.shape.tile,tx:hit.tx,tz:hit.tz,owner:hit.shape.owner};
    }
    if(contact?.owner?.family==='loose'){
      TideDynamics.kick(contact.owner);rat.smashCool=.35;rat.dashT=0;
      return;
    }
    if(!CITYDAMAGE.strike(x,z,dx,dz,contact))return;
    rat.smashCool=.35;
    rat.dashT=0;rat.vx*=-.45;rat.vy*=-.45;
  }
  function stats(){
    return {city:city.count,street:street?.count||0,ground:old[0]?.count||0,attic:old[1]?.count||0,
      fixtures:outdoorFixtures.count,indoorFixtures:indoorFixtures.get(activePlan)?.count||0,
      room:activeRoom?.count||0,movable:debris.size,layer:activePlan?.level??null};
  }
  return {wreckParts:measurements.wreckParts,physicalScene,ruins,fixtureSupportAt,get mouse(){return HERO3.active.body;},canFit,doorLeaves,nearOwners,touches,cityPart,trackingPart,streetFurniture,record,capture,captureModel,fixture,releaseFixture,syncFixture,hinge,bindLegacy,room,setRoom,blocked,occupied,resolve,move,aiBlocked,
    active,partition,wallFace,fitPose,fitStreet,clearance,cameraFraction,carHit,carWheelHit,carSurfaceHeight,roofPoint,carUnderClearance,carBeltHeight,carWheelSpec,CAR_SAFE_SPEED,remember,carActor,fitTail,floorKind,stats,smash,sight,airClear,overheadClear,wall,roomBlocked,
    bayFixture(plan,x,z,w,d,low,high,yaw,disc,owner=null){
      const part=shape(owner,x,z,w,d,low,high,yaw,disc);
      room(plan).add(part);
      return part;
    },
    beginRoom(plan){
      rooms.delete(plan);
      const next=room(plan);
      // 井道占位格仍保留给寻路和布置家具。实走按门扇、门框和扶手的形状碰撞。
      for(const core of [plan.elevator,plan.stairs,plan.arrivalStairs]){
        if(!core)continue;
        for(let i=0;i<core.w;i++)for(let j=0;j<core.h;j++)
          next.cells.set(key(plan.x0+core.gx+i,plan.y0+core.gy+j),true);
      }
      // Furniture occupies tiles for routing, but the player touches the
      // actual seat edge and shelving, including the gap above the cushions.
      if(plan.newBay)for(const b of newBayShops.bays)if(b.level===plan.level){
        const j=Math.floor(b.z-.8);
        for(let i=Math.floor(b.x-2.45);i<=b.x+2.45;i++)
          if(newBayShops.bayCell(plan.level,i+.5,j+.5))next.cells.set(key(i,j),true);
      }
      // The metre grid is for planning. The gallery has its own curved
      // lining, shop fittings and balustrades at their actual coordinates.
      for(const [x,z] of plan.reservedContacts||plan.bayReserved||[])next.cells.set(key(x,z),true);
      if(plan===activePlan)activeRoom=next;
      return next;
    },
    resetParts(o){pieces.delete(o);},
    marinas(leaves){marinaLeaves=leaves;},
    threshold,door,vehicles,vehicleBlocked,vehicleTravel,beginItems,item,inCover,hideIn(box){cover=box;},
    heightAt(x,z,floor=G.floor){return terrain(x,z,floor);},
    bounds(o){return bounds.get(o);},
    sourceBox(o){
      const b=bounds.get(o);
      return b?{x0:b.x0*unit,y0:b.z0*unit,x1:b.x1*unit,y1:b.z1*unit}:null;
    },
    get ready(){return !!old[0];},
    facing,
    localSpace,footing,roomFooting,playerSupport,movable(it,m){movable(it,m.elements);},removeMovable(it){debris.delete(it);},
    keepShell(o){retained.add(o);},
    remove(o){retired.add(o);},
    clearLegacy(){
      old=[null,null];facing(null);vehicles.beginCars();vehicles.beginService();sliders.length=gearCount=gear.length=0;
      debris.clear();cover=gearList=null;setRoom(null);
    }
  };
})();
