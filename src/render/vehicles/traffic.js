function trafficInstances(S, inView) {
  const {MAX_CARS} = StreetCapacity;
  const {TAU, bumpTrs, setTrs, trsBuf} = StreetMesh;
  // 接近时按原阈值升档，远离时缩小 15% 再降档，防止镜头轻晃造成反复切换。
  // 最后一档仅用于裁掉投影不足 4 像素的车辆，停车场和残骸仍有自己的可见性规则。
  function thresholds(cuts){
    return cuts.map((_,prev)=>cuts.map((pixels,i)=>({pixels:i>=prev?pixels*.85:pixels})));
  }
  const levels=thresholds([...RoadModels.detailPixels.slice(0,-1),4,0]);
  /* =========================================================
     1. 车身与车轮（局部 +Z 向前，原点在轮胎接地面）
     ========================================================= */
  let doors,rest;
  const occupants=trafficOccupants(S);
  const moving=commuteModels(S.group);
  function buildCarGeos(){
    const {len,wid}=RoadFleet.dimensions.container;
    const types={bus:buildBusGeo(),container:RoadModels.carGeometry('container',len,wid,true)};
    for(const [k,g] of Object.entries(RoadFleet.fleet))types[k]=RoadModels.carGeometry(k,g.len,g.wid,true);
    return types;
  }
  function buildCarMeshes(group){
    const geos = buildCarGeos();
    doors=busFittings(S,geos.bus);
    const paintMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.245,metalness:.19});
    const trimMat=RoadModels.vehicleFinish();
    const glassMat=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.39,
      depthWrite:false,roughness:.17,metalness:.12});
    SURFACE3.apply(paintMat,'gloss',true);
    SURFACE3.apply(glassMat,'glass',true);
    paintMat.tideSurface.vehicle=glassMat.tideSurface.vehicle=true;
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false, fog: true });
    const carGeo = {};
    for(const [t,g] of Object.entries(geos)){
      const bands=RoadModels.detailPixels.map((pixels,i)=>{
        const geo=i===0?g:RoadModels.profile(t,g.len,g.wid,i===2);
        const part=(name,geometry,material)=>{
          // 紧凑变换由同车各批共享，原生端不读未使用的 4×4 矩阵。
          const mesh=new THREE.InstancedMesh(geometry,material,0);
          mesh.name='cars-'+t+'-'+name+(i?'-lod'+i:'');
          mesh.frustumCulled=false;
          mesh.visible=false;
          group.add(mesh);
          return mesh;
        };
        const paintMesh=part('paint',geo.paint,paintMat),lightMesh=part('lights',geo.lights,lightMat);
        for(const mesh of [paintMesh,lightMesh]){
          mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAX_CARS*3),3);
          mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        }
        if(geo.rest)rest=part('wipers',geo.rest,trimMat);
        const windshield=geo.windshield?part('windshield',geo.windshield,glassMat):null;
        return {paintMesh,trimMesh:part('trim',geo.trim,trimMat),windshield,lightMesh,pixels,used:0};
      });
      // 碰撞包络、残骸与支撑点始终读取完整车身，避免视距影响玩法。
      const {paintMesh,trimMesh,lightMesh,windshield}=bands[0];
      carGeo[t]={paintMesh,trimMesh,lightMesh,windshield,screen:g.screen||g.windshield||g.glass,bands,mount:g.mount,len:g.len,wid:g.wid,roof:g.roof,wheel:g.wheel};
    }
    return carGeo;
  }
  const wheels=trafficWheels(S.group,MAX_CARS,thresholds);
  const paint = new THREE.Color();
  function writeCars(dt=0){
    const m = S.meshes;
    const cars = S.cars;
    for(const t in m.carGeo)for(const band of m.carGeo[t].bands)band.used=0;
    let shadowCount=0,sweeping=0,parked=0;
    const tRest=trsBuf(rest,MAX_CARS);
    let headCount = 0, tailCount = 0;
    wheels.begin();
    occupants.begin();
    const tCarShadow = trsBuf(m.carShadow, MAX_CARS);
    const tHeadPool = trsBuf(m.headPool, MAX_CARS);
    const tTailPool = trsBuf(m.tailPool, MAX_CARS);

    for (let i = 0; i < S.highways.length; i++) S.highways[i]._n = 0;

    const eye=S.camera?.position||S.playerRef;
    const STEER_D2 = 82 * 82;

    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      const previous=car.lightIndex>=0?car.lightLevel:levels.length-1;
      car.lightIndex=-1;
      if (!car.active) continue;
      if (car.highway && car.loop) car.loop._n++;
      if (car.effect?.exploded) continue; // WRECK3 owns the burned body until tow completion.
      const type = m.carGeo[car.type] ? car.type : 'sedan';
      const set = m.carGeo[type];
      if (!set) continue;
      const tow=car.effect?.tow;
      const {x:baseX,y,z:baseZ}=tow||car;
      const baseY=y-4.9*(car.drop||0)**2;
      const centerY=baseY+set.roof*car.scale*.5;
      if(S.viewValid&&!inView(baseX,baseZ,3.8+set.len*car.scale*.55,centerY))continue;
      const d2=eye?(baseX-eye.x)**2+(baseZ-eye.z)**2+((eye.y??centerY)-centerY)**2:0;
      const nearBus=car.bus&&d2<21*21;
      const level=!S.camera||nearBus?0:ModelProjection.level(levels[previous],S.camera,
        baseX,centerY,baseZ,set.len*car.scale*.5);
      const band=set.bands[level];
      if(!band||band.used>=MAX_CARS)continue;
      const {yaw:heading,slope:slopeEff,roll:bRoll}=tow||VehicleSupport.road(car);
      const idx=band.used++;
      const crush=car.effect?.pressedAt;
      const compression=crush==null||tow?0:CityMath.smooth01((G.t-crush)*3.3);
      const sy=car.scale*(1-.704*compression);
      if (!car.effect?.crashed) car.wheelRoll = ((car.wheelRoll || 0) + car.speed * dt / (set.wheel.R * car.scale)) % TAU;
      const steer = d2 < STEER_D2 ? (car.steer || 0) : 0;
      // 悬架侧倾只作用于车壳，绑在车板上时整车跟随。
      // 履带从接地点压下车顶，保留轴距；车胎先瘪下，再并入爆炸后的压溃外壳。
      let axles=set.wheel;
      if(compression){
        const buckled=band.buckled??={...set.wheel};
        buckled.R=axles.R*(1-.563*compression);axles=buckled;
      }
      wheels.add(S.camera,car,axles,baseX,baseY,baseZ,heading,slopeEff,tow?bRoll:0,steer);
      const trs=trsBuf(band.paintMesh,MAX_CARS);
      band.trimMesh._tideTrs=band.lightMesh._tideTrs=trs;
      setTrs(trs,idx,baseX,baseY,baseZ,heading,-slopeEff,bRoll,car.scale,sy,car.scale);
      if(band.windshield)band.windshield._tideTrs=trs;
      // 与车身在同一帧提交，不受先前的玩法更新顺序、车速和打滑偏航影响。
      if(!level){
        const wiping=car.effect?.slipT>0&&!car.effect.crashed&&!tow&&!compression&&!car.drop&&
          moving.wiper(sweeping,car.roadPose,set.len*car.scale,set.wid*car.scale,type,set);
        if(wiping)sweeping++;
        else if(type==='z4')setTrs(tRest,parked++,baseX,baseY,baseZ,heading,-slopeEff,bRoll,car.scale,sy,car.scale);
      }
      if(level<2&&car.crew?.near&&car.crew.people.length&&!tow&&!compression&&!car.drop&&
         car.crew.asset===car.claimAsset&&(type!=='z4'||!level))occupants.add(car,level,d2);
      car.lightIndex=idx;
      car.lightLevel=level;
      if(!level&&car.bus)doors.add(car,baseX,baseY,baseZ,heading,slopeEff,bRoll,sy);
      band.paintMesh.setColorAt(idx,paint.setHex(car.colorHex).convertSRGBToLinear().multiplyScalar(1-.71*compression));
      if (!tow){
        setTrs(tCarShadow, shadowCount++, car.x, car.y + .0018, car.z, heading, -slopeEff, 0, set.wid * car.scale * 1.32, 1, set.len * car.scale * 1.02);
      }
      const on=LIGHT3.roadLightsOn(car),gain=LIGHT3.headlightsGain(DAY3.view,car.y);
      band.lightMesh.setColorAt(idx,paint.setScalar(on?.37+.68*gain:.1));
      if(!on)continue;
      const fx = heading === car.yaw && car._fx !== undefined ? car._fx : Math.sin(heading);
      const fz = heading === car.yaw && car._fz !== undefined ? car._fz : Math.cos(heading);
      // 与灯头同一车体坐标系，纵坡同时改变光斑高度和水平投影。
      // 灯距与光斑共用车身缩放，湿路上的倒影更长。两侧灯仍合用一个实例。
      const wet=DAY3.view.wet;
      const throwLength=2.6+1.32*set.mount.y*car.scale+wet*.84;
      const front=set.mount.nose*car.scale+throwLength*.43,rear=car.length3*.5+.31;
      const run=Math.cos(slopeEff),rise=Math.sin(slopeEff);
      if(gain>.005){
        setTrs(tHeadPool,headCount,car.x+fx*front*run,car.y+front*rise+.008,
          car.z+fz*front*run,heading,-slopeEff,0,set.mount.side*car.scale*5,1,throwLength);
        m.headPool.setColorAt(headCount++,paint.setScalar(gain));
      }
      if(gain>.005||d2<95*95){
        setTrs(tTailPool,tailCount,car.x-fx*rear*run,car.y-rear*rise+.007,
          car.z-fz*rear*run,heading,-slopeEff,0,car.width3*1.62,1,1.15+wet*.59);
        m.tailPool.setColorAt(tailCount++,paint.setScalar(.035+.87*gain));
      }
    }

    moving.finish(sweeping);
    rest.count=parked;rest.visible=parked>0;
    if(parked)bumpTrs(rest);
    doors.finish();
    for(const t in m.carGeo)for(const band of m.carGeo[t].bands){
      const {paintMesh,trimMesh,lightMesh,windshield,used}=band;
      if(!used&&!paintMesh.count)continue;
      paintMesh.count=trimMesh.count=lightMesh.count=used;
      paintMesh.visible=trimMesh.visible=lightMesh.visible=used>0;
      if(windshield){
        windshield.count=used;windshield.visible=used>0;
        bumpTrs(windshield);
      }
      lightMesh.instanceColor.needsUpdate=true;
      bumpTrs(paintMesh);bumpTrs(trimMesh);bumpTrs(lightMesh);
      paintMesh.instanceColor.needsUpdate=true;
    }
    wheels.finish();
    occupants.finish();
    m.carShadow.count = shadowCount;
    m.carShadow.visible = shadowCount > 0;
    if(shadowCount>0 || S._prevCarShadow>0){ bumpTrs(m.carShadow); }
    S._prevCarShadow=shadowCount;
    m.headPool.count = headCount;
    m.headPool.material.opacity=Tide.rtLighting?.09:.235;
    m.tailPool.material.opacity=.19;
    m.headPool.visible=headCount>0;
    if(headCount)m.headPool.instanceColor.needsUpdate=true;
    if(tailCount)m.tailPool.instanceColor.needsUpdate=true;
    if(headCount>0 || S._prevHead>0){ bumpTrs(m.headPool); }
    S._prevHead=m.headPool.visible?headCount:0;
    m.tailPool.count = tailCount;
    m.tailPool.visible = tailCount > 0;
    if(tailCount>0 || S._prevTail>0){ bumpTrs(m.tailPool); }
    S._prevTail=tailCount;
  }
  S.meshes.carGeo = buildCarMeshes(S.group);
  return writeCars;
}
