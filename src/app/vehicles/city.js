// 城市道路车流和街道实例。远近人物共用动态人口与身份，远处只取姿态绘制。
// 车流按道路权重及日程调节，入场前预热，运行时避开玩家和当前视野。
const CL3 = (function(){
  'use strict';

  const VERSION = '2.0.0';
  const OPEN_Y = 0.055;
  const {TRAFFIC_PLAN_INTERVAL, edgeY, laneClearance} = RoadFlow;
  const {buildHighwayLoops, buildPolyNetwork, projectOnLine} = LaneGraph;
  const {clamp, dist, dist2, hashStr, mulberry32} = CityMath;
  const {MAX_BENCH, MAX_CARS, PED_CAPACITY} = StreetCapacity;
  let S=null,preview=null;
  // 编辑器和离线地图允许先读路网。开始游戏时直接把同一套车道和站序交给车流。
  function layout(city){
    const net=buildPolyNetwork(city);
    const highways=buildHighwayLoops(city,net.nodes);
    return {city,net,highways,busNetwork:buildBusNetwork(city,net,highways)};
  }
  const {stats,debug}=cityTrafficAudit(()=>S,VERSION);

  function syncBenches(player){
    S.benchOrigin={x:player.x,z:player.z};
    const cand = [];
    for (let i = 0; i < S.sites.anchors.length; i++){
      const a = S.sites.anchors[i];
      if (!a.bench || AssetDamage.broken(a.bench)) continue;
      const d2 = dist2(a.bench.x, a.bench.z, player.x, player.z);
      if (d2 <= 95 * 95) cand.push({ b: a.bench, y: a.y, d2 });
    }
    cand.sort((a, b) => a.d2 - b.d2);
    const next = [];
    for (let i = 0; i < cand.length && next.length < MAX_BENCH; i++){
      const { b, y } = cand[i];
      if (next.some(q => Math.abs(q.x - b.x) < 0.35 && Math.abs(q.z - b.z) < 0.35)) continue;
      next.push({ wreckKey:b.wreckKey, x: b.x, z: b.z, yaw: b.yaw || 0, y: y == null ? OPEN_Y : y });
    }
    const sig = next.map(q => q.x.toFixed(1) + ',' + q.z.toFixed(1)).join('|');
    if (sig !== S._benchSig){
      S._benchSig = sig;
      S.benches = next;
      S._benchGen = (S._benchGen || 0) + 1;
    }
  }
  function occupyingRoad(owner){
    if(owner.life!=null)return DamageUtilities.lists.fallenObstacles.includes(owner);
    return !owner.lost&&!owner.towed&&!owner.exploded&&!owner.dead;
  }
  function clearHazards(){
    if (!S) return;
    S.obstructions.clear();
    S.dispatch.reset();
    let dirtyCars = false;
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (c.effect || c.drop || c.ambJob || c.fireJob || c.fireLeave){
        S.junctions.releaseNode(c);
        c.active = false;
        c.effect = null;
        c.drop = 0;
        c.ambJob = null;
        c.fireJob = null;
        c.fireLeave = null;
        c.speed = 0;
        c.grace = 0;
        dirtyCars = true;
      }
    }
    if (dirtyCars){VehicleRoad.update(S,0);S.instances.writeCars();}
  }

  function model(car){
    return S.meshes.carGeo[car.type]||S.meshes.carGeo.sedan;
  }
  function crossCrash(signal,a,b){
    Evidence.within(signal.signalCause||rat,()=>{
      TrafficContact.crashTraffic(a,model(a),true,'car');
      TrafficContact.crashTraffic(b,model(b),true,'car');
    });
    if(dist2(signal.x,signal.z,rat.x/TILE,rat.y/TILE)<35*35)
      addText(signal.x*TILE,signal.z*TILE-44,'信号失灵连环撞车！','#ff9b52',17);
  }

  function dispose(){
    if (!S) return;
    S.buses.clear();
    for(const car of S.cars)Motorists.clear(car);
    S.instances.dispose();
    S = null;
  }

  function build(scene, city=CITY3D){
    dispose();

    S = {
      group: new THREE.Group(),
      ...(preview?.city===city?preview:layout(city)),
      rng: mulberry32(hashStr('citylife|'+city.seed+'|2.0')),
      simTime: 0,
      wf: 1,
      ready: false,
      inited: false,
      paused: false,
      lastPlayer: null,
      camera: null,
      viewValid: false,
      cars: [],
      tripSerial: 0,
      meshes: {},
      textures: [],
      audit: newTrafficAudit(),
      seeding: false,
      benches: []
    };

    S.group.name='city20:life';
    preview=null;
    S.sites=streetSites(city,S.net,S.busNetwork.stops,{ground:MAP.ground,roomFor:CG3.roomFor,space:STREET_SPACE,rng:S.rng,OPEN_Y});
    S.obstructions=streetHazards(S,projectOnLine,()=>Evidence.active);
    const riding=car=>rat.ride?.car===car;
    const inView=(x,z,r,y)=>S.instances.inView(x,z,r,y);
    const gapGrid=trafficCells(20);
    S.junctions=intersections(S,{lanes:LaneGraph,state:G,gapGrid});
    S.population=trafficPopulation(S,{
      lanes:LaneGraph, hour:()=>CityTime.hour, riding, inView, districtKindAt:S.sites.districtKindAt,
      releaseNode:S.junctions.releaseNode
    });
    S.population.buildLineBuckets(city);
    S.buses=cityBuses(S,{lanes:LaneGraph,closures:WorldManager.busClosures,riders:BusPassengers,
      asset:CITYPARTS.asset,riding,inView});

    S.instances=streetInstances(S,{
      streetActors:WorldManager.streetActors, clock:()=>G.t, contact:CONTACT3,
      inHall:TIDE_MARINA.inHall
    });
    const service=rescueService({
      clock:()=>G.t, buildingAt:city.buildingAt, ruined:CITYBREACH.ruined,
      horn:()=>sfx.horn(), addText, douse:TideFire.douse
    });
    S.driving=streetDriving(S,{
      lanes:LaneGraph, state:G, playerBody:rat, intersections:S.junctions, gapGrid,
      service, riding, inView:S.instances.inView, travel:TrafficContact.travel,
      onStreet:()=>!G.inBuilding && !G.floor && !rat.deck && !BAYRAIL.active(),
      marinaX:TIDE_MARINA_FORM.streetX
    });
    S.dispatch=roadDispatch({
      edges:S.net.edges, cars:S.cars, lanes:LaneGraph, clock:()=>G.t,
      walkHeight:city.walkHeightAt, inView:S.instances.inView, edgeY, laneClearance,
      polySpawnClear:S.population.polySpawnClear, placeStreetCar:S.population.placeStreetCar,
      notify:(x,z,text,color)=>addText(x*TILE,z*TILE-66,text,color,15)
    });
    S.traffic=trafficStep(S,gapGrid,{
      streetCars:()=>WorldManager.streetActors().cars,
      inView:S.instances.inView,inRail:BAYRAIL.active,users:streetParticipants(),
      contact:(car,dt)=>TrafficContact.traffic(car,model(car),dt),
      finishSlide:(car,x,y,z,yaw)=>TrafficContact.finishSlide(car,model(car),x,y,z,yaw),
      drop:(car,hole)=>CITYIMPACT.dropCar(car,model(car),hole),
      remember:CONTACT3.remember,tunnelHeight:VehicleRoad.tunnelHeight,crossCrash
    });
    return S.group;
  }

  // 独立模型与批量渲染共用车道、路口和跟车。车道状态只在行驶期间持有。
  function streetRoute(x,z,{len,wid},range=Infinity){
    return S?.dispatch.routeTo(x,z,0,{length:len,clearance:RoadFlow.requiredWidth(wid),range,link:0,radius:58});
  }
  function startTrip(body,stops){
    const plan=S.dispatch.trip(body.kind,{x:body.x/TILE,z:body.y/TILE},stops);
    return !!plan&&joinTrip(body,plan,RoadFleet.dimensions[body.kind]);
  }
  // 先在匝道上开到接入点再交给车流，保留定制车身尺寸和入道速度。
  function joinTrip(body,{edge,dir,s,legs},{len,wid}){
    const {kind}=body;
    const car={body,type:kind,id:S.cars.length+S.tripSerial++,length3:len,width3:wid,
      height3:RoadFleet.carHeight(kind,wid),_near:true,_nearBodies:[],speed:0,trip:legs[0],legs:legs.slice(1)};
    const p=LaneGraph.lanePos(edge,dir,s,{});
    S.population.position(car,edge,dir,s,p);
    const pose={x:car.x,y:car.y,z:car.z,yaw:car.yaw};
    if(TrafficContact.travel(body,pose,{...pose},len,wid,car.height3))return false;
    car.speed=(body.speed||0)/TILE;
    body.lane=car;
    body.w=len*TILE;body.h=wid*TILE;
    return true;
  }
  function endTrip(body){
    if(!body.lane)return;
    S.junctions.releaseNode(body.lane);
    body.lane.active=false;
    body.lane=null;
  }

  function newTrafficAudit(){
    return {carSpawns:0,carInView:0,carMinDist:999,carRecycle:0,carRecycleMin:999};
  }

  function respawnAll(player, camera){
    S.instances.prepareView(camera);
    S.audit=newTrafficAudit();
    S.playerRef=player;
    S.seeding = true;
    S.benches = []; S._benchSig = ''; S._benchGen = (S._benchGen || 0) + 1;
    for(const loop of S.highways)if(loop.gates)for(const g of loop.gates){g.node.clearing=null;g.node.clearingAt=null;g.node.clearingStallAt=null;}
    S.population.initTraffic(player);
    S.lastPlayer = { x: player.x, z: player.z };
    warmup(14,player);
    S.planT = TRAFFIC_PLAN_INTERVAL;
    S.seeding = false;
    syncBenches(player);
    VehicleRoad.update(S,0);
    for(const car of S.buses.fleet)if(S.buses.available(car))BusPassengers.update(car,0);
    Motorists.advance(S.cars,player,0);
    S.instances.draw(0,true);
    S.inited=true;
  }

  function warmup(seconds,player){
    const steps = clamp(Math.ceil(seconds / 0.08), 80, 260);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++){
      S.simTime += dt;
      S.traffic.advance(dt,player);
      S.buses.advance(dt);
    }
  }

  function weatherFactor(type){
    S.wet = (type === 'rain' || type === 'storm' || type === 'snow');
    if (type === 'rain' || type === 'storm') return 0.86;
    if (type === 'snow') return 0.80;
    if (type === 'fog') return 0.90;
    if (type === 'gale') return 0.82;
    return 1;
  }
  function update(dt,camera,st){
    if(!S)return;
    const indoor = !!st.indoor;
    if (indoor){
      S.group.visible = false;
      S.paused = true;
      S.indoor = true;
      return;
    }
    S.group.visible = true;
    S.indoor = false;
    if(S.inited && (st.paused||G3.paused||!G.running||G.over)){
      S.paused = true;
      return;
    }
    S.paused = false;
    dt=clamp(dt,0,.06);
    if(dt<=0)return;
    const {player}=st;
    S.wf=weatherFactor(G.weather.type);
    if(!S.inited)return respawnAll(player,camera);
    S.playerRef=player;
    S.lastPlayer.x=player.x;
    S.lastPlayer.z=player.z;
    S.simTime+=dt;
    if (!S.benchOrigin || dist(player.x, player.z, S.benchOrigin.x, S.benchOrigin.z) > 18){
      syncBenches(player);
    }
    S.obstructions.refresh(occupyingRoad);
    S.population.planTraffic(dt,player,false);
    S.traffic.advance(dt,player);
    VehicleRoad.update(S,dt);
    S.buses.advance(dt);
    Motorists.advance(S.cars,player,dt);
    TrafficContact.carryRider('traffic');
    // 车辆在街区模拟之后移动，提交画面前同步车厢和车顶附着物。
    for(const p of WorldManager.streetActors().poops)if(p.onSupport)followPileSupport(p);
    S.pendingFrame=dt;
  }
  function present(camera){
    if(!S?.pendingFrame){
      // The inspection camera can jump between stops with traffic paused.
      if(S?.inited&&Tide.editorPreview&&camera)S.arrivals(false,camera.position);
      return;
    }
    S.instances.prepareView(camera);
    S.instances.draw(S.pendingFrame);
    S.pendingFrame=0;
  }
  function focus(player){
    if (!S || !player) return;
    S.lastPlayer = { x: player.x, z: player.z };
    S.playerRef = player;
    syncBenches(player);
  }
  // 已上板的残骸只由承运车辆上实际载荷的位置参与接触。
  function visit(x,z,r,fn){
    if(!S)return false;
    const r2=r*r;
    for(const c of S.cars){
      if(!c.active||c.effect?.tow||dist2(c.x,c.z,x,z)>r2)continue;
      if(fn(c)===true)return true;
    }
    return false;
  }
  function nearCars(x,z,r,fn){
    visit(x,z,r,c=>{fn(c,model(c));});
  }
  // 投影附近同层路网线段，提供真实的道路中线、切向与车行道宽度。
  function roadAxes(x,z,base=0,radius=8){
    if(!S?.net?.edges)return [];
    const out=[],sample={};
    for(const e of S.net.edges){
      if(Math.abs(edgeY(e)-base)>2.2)continue;
      const reach=e.len*.5+radius+2;
      if(dist2(e.midX,e.midZ,x,z)>reach*reach)continue;
      const proj=projectOnLine(e,x,z);
      if(!proj||proj.dist>radius)continue;
      LaneGraph.polyAt(e.pts,e.cum,proj.t,sample);
      if(Math.abs((sample.y??edgeY(e))-base)>2.4)continue;
      out.push({x:proj.x,z:proj.z,yaw:sample.yaw,width:e.width||3,laneOff:e.laneOff||0,dist:proj.dist});
    }
    out.sort((a,b)=>a.dist-b.dist);
    const unique=[];
    for(const a of out){
      if(unique.some(b=>Math.abs(Math.sin(a.yaw-b.yaw))<.18&&
          Math.abs((a.x-b.x)*Math.cos(b.yaw)-(a.z-b.z)*Math.sin(b.yaw))<.45))continue;
      unique.push(a);
      if(unique.length>=4)break;
    }
    return unique;
  }

  return {
    build: build,
    update,present,
    stats: stats,
    debug: debug,
    busNetwork:()=>(S||(preview??=layout(CITY3D))).busNetwork,
    busArrivals:call=>busArrivals(call,S.buses.available,S.wf),
    placeAnchors: ()=>S ? S.sites.places : [],
    peopleGeometry: ()=>S?.meshes?.pedGeo,
    inView: (x,z,y=0,radius=1.6)=>!!S && S.instances.inView(x,z,radius,y+1),
    setActorModels(models,camera){
      if(!S)return;
      S.models=models;
      if(camera)S.instances.prepareView(camera);
    },
    crossingTraffic(test,ox,oz,rad,height){
      for(const c of G.cars){
        if(c.tow||c.towed||Math.abs((c.deckY||0)+(c.launched?.z||0)-height)>1.25)continue;
        if(Math.abs(c.x/TILE-ox)>rad||Math.abs(c.y/TILE-oz)>rad)continue;
        const yaw=vehicleHeading(c);
        if(test(c.x,c.y,Math.sin(yaw),Math.cos(yaw),c.crashed?0:c.speed,c.w,c.h,c.slipT>0))return true;
      }
      if(!S||G.inBuilding)return false;
      for(const c of S.cars){
        if(!c.active||c.effect?.tow||Math.abs(c.y-height)>1.25||
           Math.abs(c.x-ox)>rad||Math.abs(c.z-oz)>rad)continue;
        const yaw=c.yaw+(c.effect?.skid||0);
        if(test(c.x*TILE,c.z*TILE,Math.sin(yaw),Math.cos(yaw),c.effect?.crashed?0:c.speed*TILE,
            c.length3*TILE,c.width3*TILE,c.effect?.slipT>0))return true;
      }
      return false;
    },
    // 供音效/光效/事件等只读消费方遍历附近统一车辆。
    eachCarNear(x, z, r, fn){
      visit(x,z,r,c=>{
        const p = c._api || (c._api = { ref:c });
        p.x=c.x*TILE; p.y=c.z*TILE; p.speed=(c.speed||0)*TILE; p.kind=c.type;
        p.crashed=!!(c.effect?.crashed); p.exploded=!!(c.effect?.exploded);
        fn(p);
      });
    },
    anyCarNear:(x,z,r)=>visit(x,z,r,c=>!c.effect?.crashed),
    countBurning(){
      if(!S)return 0;
      let n=0;
      for(const c of S.cars) if(c.active && c.effect?.crashed && !c.effect.exploded && c.effect.burning>0) n++;
      return n;
    },
    vehicleModel: kind=>S?.meshes?.carGeo?.[kind],
    hasCrashedCars: ()=>!!(S && S._crashedCount > 0),
    nearCars,
    roadAxes,startTrip,streetRoute,joinTrip,endTrip,
    follow:(car,dt)=>S.traffic.follow(car,dt),
    impactCars(x,y,z,r,hit){
      nearCars(x,z,r+.55,(c,mesh)=>{
        if(Math.abs(c.y-y)<1.12)hit(c,mesh);
      });
    },
    markHazard: (x,z,r,y,owner)=>S?.obstructions.markHazard(x,z,r,y,owner),
    clearHazards,
    // 只有换局才重建整支车流。事故清理后收到的新派车请求必须保留到下一帧。
    reset(){
      if(!S)return;
      S.inited=false;
      S.pendingFrame=0;
      S.buses.clear();
      for(const car of S.cars)Motorists.clear(car);
      for(const st of S.busNetwork.stops){st.broken=false;st.rewardAt=0;}
    },
    callAmbulance: (x,z,victim)=>!!S && S.dispatch.callAmbulance(x,z,victim),
    callFireTruck: (x,z,base,opts)=>!!S && S.dispatch.callFireTruck(x,z,base,opts),
    signal:(lamp,vertical)=>S.obstructions.signal(lamp,vertical),
    breakSignal: (x,z,fromRat,r)=>S?.obstructions.breakSignal(x,z,fromRat,r) ?? 0,
    restoreSignal: (x,z,r)=>S?.obstructions.restoreSignal(x,z,r) ?? 0,
    brokenSignals: ()=>S?.brokenSignalNodes ? S.brokenSignalNodes.slice() : [],
    hazards: ()=>S?.hazards ? S.hazards.slice() : [],
    respawn: respawnAll,
    focus: focus,
    dispose: dispose,
    VERSION: VERSION,
    MAX_CARS: MAX_CARS,
    MAX_PEDS: PED_CAPACITY
  };
})();
