function trafficInstances(S, inView, tunnelHeight, contact) {
  const {MAX_CARS} = StreetCapacity;
  const {TAU, _useNativeTrs, bumpTrs, setTrs, trsBuf} = StreetMesh;
  const {lerp} = CityMath;
  const {Y_AXIS, X_AXIS, Z_AXIS, _qYaw, _qSwing, _qTmp, _v, _sv, _m} = StreetMesh.matrices();
  /* =========================================================
     1. 车身与车轮（局部 +Z 向前，原点在轮胎接地面）
     ========================================================= */
  function buildBusGeo(){
    const {len:L,wid:W}=RoadFleet.dimensions.bus,paint=[],trim=[],lights=[];
    const shell='#ffffff',rubber='#20262f',dark='#2b424b',chrome='#a2abb3';
    const box=(set,c,x,y,z,w,h,d)=>RIG.addPart(set,RIG.boxG(w,h,d),c,x,y,z);
    const wheel={R:.218,tire:.133,track:.466,axles:[-L*.34,L*.26]};
    // 车身侧裙只覆盖轴间以及前后悬，轮胎背后留出暗色轮舱。
    box(trim,rubber,0,.343,0,.789,.301,L*.949);
    RIG.addPart(paint,FORM3.loft('z',[
      [-2.527,.453,.558,0,1.053],[-2.49,.515,.608,0,1.069],[-2.414,.534,.642,0,1.075],
      [2.376,.534,.642,0,1.075],[2.467,.52,.628,0,1.073],[2.525,.455,.571,0,1.061]
    ],24,.218,(i,x,y)=>{
      const k=.94+.175*y;
      return [k,k,k];
    }),shell);
    box(paint,shell,0,1.708,-.048,.96,.104,4.87);
    box(trim,'#cbd0d0',0,1.811,-.609,.793,.191,1.43);
    for(let j=-4;j<=4;j++)box(trim,rubber,0,1.905,-.61+j*.133,.676,.019,.048);
    const [rear,front]=wheel.axles;
    for(const s of [-1,1]){
      for(const [a,b] of [[-2.397,rear-.236],[rear+.236,front-.236],[front+.236,2.392]]){
        box(paint,'#e9e9e9',s*.479,.351,(a+b)/2,.103,.251,b-a);
        box(trim,rubber,s*.494,.249,(a+b)/2,.078,.056,b-a);
      }
      // 同一批次内为每块侧玻璃单独压条，折门两扇带独立下窗和防夹胶条。
      box(trim,rubber,s*.525,1.24,-.012,.033,.814,4.799);
      box(trim,'#dad7c9',s*.526,.711,0,.028,.115,4.811);
      for(let i=0;i<8;i++){
        const z=-2.105+i*.595;
        if(s===1&&(i===3||i===7)){
          box(trim,rubber,s*.534,.954,z,.032,1.381,.574);
          for(const d of [-1,1]){
            box(trim,dark,.55,1.214,z+d*.134,.015,.714,.224);
            box(trim,dark,.55,.591,z+d*.134,.015,.418,.224);
          }
          box(trim,'#e9b050',.55,.308,z,.019,.033,.551);
        }else{
          box(trim,dark,s*.54,1.22,z,.014,.676,.55);
          box(trim,'#6b8791',s*.547,1.443,z,.01,.011,.548);
        }
      }
      box(trim,rubber,s*.491,1.548,2.397,.151,.027,.109);
      box(trim,rubber,s*.549,1.411,2.402,.041,.278,.092);
      box(trim,chrome,s*.548,1.421,2.353,.036,.187,.015);
      box(trim,rubber,0,.347,s*2.496,1.016,.134,.125);
      box(trim,'#e8e1cc',0,.399,s*2.561,.226,.057,.017);
      box(lights,'#ffe5bf',s*.368,.521,2.518,.198,.074,.041);
      box(lights,'#f0482c',s*.411,.637,-2.523,.074,.238,.034);
      box(lights,'#f8b656',s*.468,1.597,2.46,.049,.026,.051);
      box(lights,'#f8b656',s*.532,.46,-1.65,.018,.032,.09);
      box(lights,'#f8b656',s*.532,.46,.55,.018,.032,.09);
      box(lights,'#ff3828',s*.468,1.62,-2.48,.055,.032,.03);
      box(trim,rubber,s*.251,1.056,2.544,.388,.018,.016);
      RIG.addSeg(trim,new THREE.Vector3(s*.184,.922,2.544),
        new THREE.Vector3(s*.276,1.056,2.544),.008,.006,rubber,6);
    }
    for(let i=-1;i<=1;i++)box(trim,chrome,0,.52+i*.055,2.536,.42,.014,.014);
    box(lights,'#ff3828',0,1.625,-2.528,.36,.032,.022);
    box(trim,dark,0,1.177,2.517,.946,.846,.035);
    box(trim,rubber,0,1.524,2.535,.939,.158,.018);
    box(lights,'#ffbf68',0,1.514,2.546,.587,.048,.011);
    box(trim,dark,0,1.279,-2.519,.883,.548,.035);
    for(let j=0;j<5;j++)box(trim,rubber,0,.55+j*.069,-2.53,.654,.039,.027);
    for(const part of trim){
      if(part.c===dark)part.finish=SURFACE3.codes.glass;
      else if(part.c===rubber)part.finish=SURFACE3.codes.rubber;
    }
    return {paint:RIG.bake(paint),trim:A3.bakeTrim(trim),lights:RIG.bake(lights),len:L,wid:W,mount:{side:.368,y:.521,nose:2.541},roof:1.91,wheel};
  }

  function buildCarGeos(){
    const {len,wid}=RoadFleet.dimensions.container;
    const types={bus:buildBusGeo(),container:A3.carGeometry('container',len,wid,true)};
    for(const [k,g] of Object.entries(RoadFleet.fleet))types[k]=A3.carGeometry(k,g.len,g.wid,true);
    return types;
  }
  function buildCarMeshes(group){
    const geos = buildCarGeos();
    const wheels=S.meshes.roadWheels=new THREE.InstancedMesh(A3.roadWheel(),A3.vehicleFinish(),MAX_CARS*6);
    wheels.name='cars-wheels';wheels.frustumCulled=false;
    wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    wheels.count=0;group.add(wheels);
    const paintMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.265,metalness:.17});
    const trimMat=A3.vehicleFinish();
    SURFACE3.apply(paintMat,'gloss',true);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false, fog: true });
    const carGeo = {};
    for (let t in geos){
      const g = geos[t];
      const paintMesh = new THREE.InstancedMesh(g.paint, paintMat, MAX_CARS);
      const trimMesh = new THREE.InstancedMesh(g.trim, trimMat, MAX_CARS);
      const lightMesh = new THREE.InstancedMesh(g.lights, lightMat, MAX_CARS);
      paintMesh.name = 'cars-' + t + '-paint';
      trimMesh.name = 'cars-' + t + '-trim';
      lightMesh.name = 'cars-' + t + '-lights';
      paintMesh.frustumCulled = false;
      trimMesh.frustumCulled = false;
      lightMesh.frustumCulled = false;
      paintMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      trimMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      lightMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      paintMesh.count = 0; trimMesh.count = 0; lightMesh.count = 0;
      paintMesh.visible = false; trimMesh.visible = false; lightMesh.visible = false;
      group.add(paintMesh, trimMesh, lightMesh);
      carGeo[t] = {paintMesh,trimMesh,lightMesh,mount:g.mount,len:g.len,wid:g.wid,roof:g.roof,wheel:g.wheel};
    }
    return carGeo;
  }
  const paint = new THREE.Color();
  function writeCars(dt=0){
    contact.vehicles.beginCars();
    const m = S.meshes;
    const cars = S.cars;
    const counts = {};
    const lit={};
    for (const t in m.carGeo) counts[t] = lit[t] = 0;
    let shadowCount = 0, wheelCount = 0, wheelCars = 0;
    let headCount = 0, tailCount = 0;
    let wBuf = null, tCarShadow = null, tHeadPool = null, tTailPool = null;
    if (_useNativeTrs){
      wBuf = m.roadWheels._tideWheels || (m.roadWheels._tideWheels = new Float32Array(MAX_CARS * 16));
      tCarShadow = trsBuf(m.carShadow, MAX_CARS);
      tHeadPool = trsBuf(m.headPool, MAX_CARS);
      tTailPool = trsBuf(m.tailPool, MAX_CARS);
    }

    for (let i = 0; i < S.highways.length; i++) S.highways[i]._n = 0;

    const px = S.playerRef ? S.playerRef.x : null, pz = S.playerRef ? S.playerRef.z : null;
    const paveReady = CR3.pavingReady();
    const hasBridge = !paveReady && !!S.city.bridgeAt;
    const STREET_MAX_D2 = 195 * 195, HIGH_MAX_D2 = 278 * 278, SLOPE_D2 = 72 * 72, STEER_D2 = 82 * 82;
    const carFrame = (S._carFrame = ((S._carFrame || 0) + 1) & 1023);
    const lamps = DAY3.view.lamps;
    const lampsOn = lamps > .005;

    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active) continue;
      const type = m.carGeo[car.type] ? car.type : 'sedan';
      if (counts[type] >= MAX_CARS) continue;
      const set = m.carGeo[type];
      if (!set) continue;
      const d2 = px == null ? 0 : ((car.x - px) * (car.x - px) + (car.z - pz) * (car.z - pz));
      const maxD2 = (car.highway || (car.y || 0) > 1.6) ? HIGH_MAX_D2 : STREET_MAX_D2;
      const inRange = px == null || d2 <= maxD2;
      const vis = inRange && (!S.viewValid || inView(car.x, car.z, 3.8 + set.len * car.scale * .55, car.y + .75));
      const nearP = px != null && Math.abs(car.x - px) < 14 && Math.abs(car.z - pz) < 14;
      // 全球车流里大部分车不在镜头中；远处的车只计数，不做贴地采样和实例矩阵写入。
      if (!vis && !nearP){
        if (car.highway && car.loop) car.loop._n++;
        continue;
      }

      if (car.drop){
        car.slope = -car.drop * .86;
      } else if (!car.highway && tunnelHeight(car,car.x,car.z)!=null){
        const dx=Math.sin(car.yaw),dz=Math.cos(car.yaw);
        const h=tunnelHeight(car,car.x,car.z);
        const a=tunnelHeight(car,car.x-dx,car.z-dz)??h,b=tunnelHeight(car,car.x+dx,car.z+dz)??h;
        car.y=h+.0015;car.slope=Math.atan((b-a)*.5);car._paveY=NaN;
      } else if (!car.highway && paveReady){
        // 仅完全静止或微移车辆复用贴地缓存；中远距离车辆（>26m）隔帧采样双轴坡度并用 lerp 平滑过渡
        const moved2 = isFinite(car._paveX) ? ((car.x - car._paveX) ** 2 + (car.z - car._paveZ) ** 2) : 99;
        const needSlope = !isFinite(car._paveY) || moved2 > (d2 > 676 ? 0.04 : 0.0025);
        if (needSlope && (d2 <= 676 || !isFinite(car._paveY) || ((i + carFrame) & 1) === 0)){
          car._paveX = car.x; car._paveZ = car.z;
          const sample=(x,z)=>tunnelHeight(car,x,z)??CR3.pavingYAt(x,z);
          const mid = sample(car.x,car.z) ?? (car.x >= 0 && car.z >= 0 && car.x < 99 && car.z < 94 ? 0 : .013);
          if (px != null && d2 > SLOPE_D2){
            car._paveSlope = 0;
            car._paveY = mid + .0015;
          } else {
            const axles = set.wheel.axles, back = axles[0] * car.scale, front = axles[axles.length - 1] * car.scale;
            const dx = car._fx ?? Math.sin(car.yaw), dz = car._fz ?? Math.cos(car.yaw);
            const a = sample(car.x + dx * back, car.z + dz * back) ?? mid;
            const b = sample(car.x + dx * front, car.z + dz * front) ?? mid;
            const grade = Math.abs(b - a) < (front - back) * .22 ? (b - a) / (front - back) : 0;
            const targetSlope = Math.atan(grade);
            car._paveSlope = isFinite(car._paveSlope) && dt > 0 ? lerp(car._paveSlope, targetSlope, Math.min(1, dt * 14)) : targetSlope;
            car._paveY = (grade ? a - grade * back : mid) + .0015;
          }
        }
        car.y = car._paveY;
        car.slope = car._paveSlope || 0;
      } else if (!car.highway && hasBridge){
        const b = S.city.bridgeAt(car.x, car.z);
        car.slope = 0;
        if (b){
          const t = b.along(car.x, car.z);
          car.y = b.height(t) + .018;
          const sign = Math.sin(car.yaw) * b.dx + Math.cos(car.yaw) * b.dz;
          car.slope = Math.atan((b.height(t + .5) - b.height(t - .5)) * sign);
        }
      }
      const tow = car.effect?.tow;
      let heading = car.yaw + (car.effect && car.effect.skid || 0);
      if (tow && tow.align > 0 && tow.yaw != null){
        // 装上平板拖车时按最短转角将偏斜车身平滑摆正，与板车同向。
        const delta = Math.atan2(Math.sin(tow.yaw - heading), Math.cos(tow.yaw - heading));
        heading += delta * tow.align;
      }
      if (d2 < 52 * 52 && !(tow?.lift > .35)) contact.vehicles.car(car, set, heading);
      if (car.highway && car.loop) car.loop._n++;
      car.lightIndex=-1;
      if (!vis || car.effect?.exploded) continue; // WRECK3 owns the burned body until tow completion.
      const idx = counts[type]++;
      const slopeScale = tow ? (1 - (tow.align || 0)) : 1;
      const slopeEff = (car.slope && slopeScale > 0.001) ? (car.slope * slopeScale) : 0;
      const baseX = car.x + (tow ? tow.x : 0);
      const baseY = car.y - 4.9 * (car.drop || 0) ** 2 + (tow ? tow.lift : 0);
      const baseZ = car.z + (tow ? tow.z : 0);
      if (!car.effect?.crashed) car.wheelRoll = ((car.wheelRoll || 0) + car.speed * dt / (set.wheel.R * car.scale)) % TAU;

      if (_useNativeTrs){
        const steer = d2 < STEER_D2 ? (car.steer || 0) : 0;
        const wh = set.wheel, ax = wh.axles, nAx = ax.length;
        const wo = wheelCars * 16;
        wBuf[wo] = baseX; wBuf[wo+1] = baseY; wBuf[wo+2] = baseZ;
        wBuf[wo+3] = heading; wBuf[wo+4] = slopeEff; wBuf[wo+5] = car.scale;
        wBuf[wo+6] = car.wheelRoll || 0; wBuf[wo+7] = steer;
        wBuf[wo+8] = wh.track; wBuf[wo+9] = wh.R; wBuf[wo+10] = wh.tire;
        wBuf[wo+11] = nAx;
        wBuf[wo+12] = nAx > 0 ? ax[0] : 0;
        wBuf[wo+13] = nAx > 1 ? ax[1] : 0;
        wBuf[wo+14] = nAx > 2 ? ax[2] : 0;
        wBuf[wo+15] = nAx > 3 ? ax[3] : 0;
        wheelCars++;
        wheelCount += nAx * 2;
        let bRoll = 0;
        if (car.roll && Math.abs(car.roll) > 0.002 && d2 < STEER_D2 && slopeScale > 0.001){
          bRoll = car.roll * slopeScale;
        }
        setTrs(trsBuf(set.paintMesh, MAX_CARS), idx, baseX, baseY, baseZ, heading, -slopeEff, bRoll, car.scale, car.scale, car.scale);
        setTrs(trsBuf(set.trimMesh, MAX_CARS), idx, baseX, baseY, baseZ, heading, -slopeEff, bRoll, car.scale, car.scale, car.scale);
        car.lightIndex = lit[type]++;
        setTrs(trsBuf(set.lightMesh, MAX_CARS), car.lightIndex, baseX, baseY, baseZ, heading, -slopeEff, bRoll, car.scale, car.scale, car.scale);
        set.paintMesh.setColorAt(idx, paint.setHex(car.colorHex));
        if (!tow){
          setTrs(tCarShadow, shadowCount++, car.x, car.y + .0018, car.z, heading, -slopeEff, 0, set.wid * car.scale * 1.32, 1, set.len * car.scale * 1.02);
        }
        if (tow) continue;
        const fx = heading === car.yaw && car._fx !== undefined ? car._fx : Math.sin(heading);
        const fz = heading === car.yaw && car._fz !== undefined ? car._fz : Math.cos(heading);
        const front = car.length3 * .5 + 1.16, rear = car.length3 * .5 + .214;
        if (lampsOn){
          setTrs(tHeadPool, headCount++, car.x + fx * front, car.y + .008, car.z + fz * front, heading, -slopeEff, 0, car.width3 * 1.22, 1, 2.85);
        }
        if (lampsOn || d2 < 95 * 95){
          setTrs(tTailPool, tailCount++, car.x - fx * rear, car.y + .007, car.z - fz * rear, heading, -slopeEff, 0, car.width3 * 1.12, 1, 1.45);
        }
        continue;
      }

      _qYaw.setFromAxisAngle(Y_AXIS, heading);
      if (slopeEff) _qYaw.multiply(_qTmp.setFromAxisAngle(X_AXIS, -slopeEff));
      _v.set(baseX, baseY, baseZ);
      _sv.set(car.scale, car.scale, car.scale);
      // 车轮与阴影保持贴地矩阵，车身叠加柔和的过弯悬架侧倾
      _m.compose(_v, _qYaw, _sv);
      const steer = d2 < STEER_D2 ? (car.steer || 0) : 0;
      wheelCount = A3.writeWheels(m.roadWheels, set.wheel, wheelCount, car.wheelRoll || 0, _m, steer);

      if (car.roll && Math.abs(car.roll) > 0.002 && d2 < STEER_D2 && slopeScale > 0.001){
        _qSwing.copy(_qYaw).multiply(_qTmp.setFromAxisAngle(Z_AXIS, car.roll * slopeScale));
        _m.compose(_v, _qSwing, _sv);
      }
      set.paintMesh.setMatrixAt(idx, _m);
      set.trimMesh.setMatrixAt(idx, _m);
      car.lightIndex=lit[type]++;
      set.lightMesh.setMatrixAt(car.lightIndex,_m);
      set.paintMesh.setColorAt(idx, paint.setHex(car.colorHex));

      /* 影子 */
      if (!tow){
        _v.set(car.x, car.y + .0018, car.z);
        _sv.set(set.wid * car.scale * 1.32, 1, set.len * car.scale * 1.02);
        _m.compose(_v, _qYaw, _sv);
        m.carShadow.setMatrixAt(shadowCount++, _m);
      }

      if (tow) continue;
      /* 车头 / 车尾地面光池 */
      const fx = heading === car.yaw && car._fx !== undefined ? car._fx : Math.sin(heading);
      const fz = heading === car.yaw && car._fz !== undefined ? car._fz : Math.cos(heading);
      const front = car.length3 * .5 + 1.16, rear = car.length3 * .5 + .214;
      if (lampsOn){
        _v.set(car.x + fx * front, car.y + .008, car.z + fz * front);
        _sv.set(car.width3 * 1.22, 1, 2.85);
        _m.compose(_v, _qYaw, _sv);
        m.headPool.setMatrixAt(headCount++, _m);
      }
      if (lampsOn || d2 < 95 * 95){
        _v.set(car.x - fx * rear, car.y + .007, car.z - fz * rear);
        _sv.set(car.width3 * 1.12, 1, 1.45);
        _m.compose(_v, _qYaw, _sv);
        m.tailPool.setMatrixAt(tailCount++, _m);
      }
    }

    for (let t in m.carGeo){
      const set = m.carGeo[t];
      const n = counts[t] || 0;
      const had = set._prevN || 0;
      set.paintMesh.count = n;
      set.trimMesh.count = n;
      set.lightMesh.count = lit[t];
      set.paintMesh.visible = n > 0;
      set.trimMesh.visible = n > 0;
      set.lightMesh.visible = lit[t] > 0;
      if (n > 0 || had > 0){
        set.lightMesh.material.color.setScalar(.49+.72*lamps);
        if (_useNativeTrs){
          bumpTrs(set.paintMesh); bumpTrs(set.trimMesh);
          if (lit[t] > 0 || (set._prevLit || 0) > 0) bumpTrs(set.lightMesh);
        } else {
          set.paintMesh.instanceMatrix.needsUpdate = true;
          set.trimMesh.instanceMatrix.needsUpdate = true;
          if (lit[t] > 0 || (set._prevLit || 0) > 0) set.lightMesh.instanceMatrix.needsUpdate = true;
        }
        if (set.paintMesh.instanceColor) set.paintMesh.instanceColor.needsUpdate = true;
      }
      set._prevN = n; set._prevLit = lit[t];
    }
    m.roadWheels.count=wheelCount;
    m.roadWheels.visible=wheelCount>0;
    if (_useNativeTrs){
      m.roadWheels._tideWheelCars = wheelCars;
      if (wheelCount > 0 || S._prevWheels > 0) m.roadWheels._tideWheelsVer = (m.roadWheels._tideWheelsVer || 0) + 1;
    } else if(wheelCount>0 || S._prevWheels>0)m.roadWheels.instanceMatrix.needsUpdate=true;
    S._prevWheels=wheelCount;
    m.carShadow.count = shadowCount;
    m.carShadow.visible = shadowCount > 0;
    if(shadowCount>0 || S._prevCarShadow>0){ if (_useNativeTrs) bumpTrs(m.carShadow); else m.carShadow.instanceMatrix.needsUpdate = true; }
    S._prevCarShadow=shadowCount;
    m.headPool.count = headCount;
    m.headPool.material.opacity=.34*lamps;
    m.tailPool.material.opacity=.019+.30*lamps;
    m.headPool.visible = headCount > 0 && lamps>.005;
    if((headCount>0 && lamps>.005) || S._prevHead>0){ if (_useNativeTrs) bumpTrs(m.headPool); else m.headPool.instanceMatrix.needsUpdate = true; }
    S._prevHead=m.headPool.visible?headCount:0;
    m.tailPool.count = tailCount;
    m.tailPool.visible = tailCount > 0;
    if(tailCount>0 || S._prevTail>0){ if (_useNativeTrs) bumpTrs(m.tailPool); else m.tailPool.instanceMatrix.needsUpdate = true; }
    S._prevTail=tailCount;
  }
  S.meshes.carGeo = buildCarMeshes(S.group);
  return writeCars;
}
