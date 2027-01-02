// 世界切换时只换挂载列表。角色的状态、车辆座位和车厢局部坐标始终归模拟对象。
const PlayerAnimation={
  clearance:(x,z)=>CONTACT3.clearance(x,z),
  resting:()=>!!rat.ride?.seat||BAYRAIL.resting()||POLICE_STATION.posing(),
  portrait:()=>POLICE_STATION.posing()?POLICE_STATION.photo===1?-.048:.308:null,
  photoModel:policePhotoPose,
  pose:(...args)=>Comedy.pose(...args)
};
const ActorModels=(()=>{
  const api={};
  const itemLift=new Map();
  // 可见楼层共用模型表。每个对象只提交一次，高度固定在自己的楼板上。
  const roomLayers=new Map();
  function includeRoom(view){
    for(const k of view.complete?['npcs','items','foods','poops','owners']:['npcs'])
      for(const o of view.state[k]||[])roomLayers.set(o,view);
  }
  function roomHeight(o){
    const view=roomLayers.get(o);
    if(view&&o.post?.type==='patient')return view.plan.floorY+HospitalCare.height(o.post);
    if(!view||view.state===G&&!CITYGAME.onStairs())return yOf(o);
    const {plan}=view;
    if(plan.program==='pitch'||plan.musicHall){
      const base=o.eventNpc?.seatAnchor?.y??o.eventNpc?.rowWalk?.y??o.deckY;
      return (o.jetLift||(base??plan.floorY+CONTACT3.roomFooting(plan,o.x/TILE,o.y/TILE)))+(o.prankLift||0);
    }
    if(!view.complete)return plan.floorY;
    const x=o.x/TILE,z=o.y/TILE;
    const rise=plan.tvTower&&plan.level===1&&!plan.loss?.gap(x,z)?TVTowerPlan.stageRise(x,z):0;
    return (o.jetLift||(o.deckY??plan.floorY+rise))+(o.prankLift||0);
  }
  /* 角色模型转向：模拟层的 rat.ang 是瞬时值，模型按最短角自己追过去。
     TURN_CAP 是角速度上限（rad/s），TURN_EASE 是追近的缓动强度。 */
  const TURN_CAP = 16;      // 角速度上限（rad/s）：180° 掉头约 0.2s
  const TURN_EASE = 60;     // 收尾缓动：只影响最后几度的落点，不拖慢整体
  let ratVisYaw = 0;
  const tracked = {
    npcs: new Map(),
    riders: new Map(),
    railFoods: new Map(),
    railPoops: new Map(),
    cats: new Map(),
    poops: new Map(),
    items: new Map(),
    owners: new Map(),
    pursuers: new Map(),
    foods: new Map()
  };
  let ratModel = null;
  api.ratGroup = () => ratModel?.group || null;
  /* 老鼠模型的视觉姿态：被抓演出验收用（不改模拟数据） */
  api.ratPose = function(){
    const g = ratModel && ratModel.group;
    return g ? { y: +g.position.y.toFixed(3), rx: +g.rotation.x.toFixed(3), rz: +g.rotation.z.toFixed(3) } : null;
  };
  function replacePlayer(hero){
    const next=playerModel(hero.id,PlayerAnimation);
    const previous=ratModel;
    next.group.position.set(w3x(rat.x),G3.paused&&previous?previous.group.position.y:0,w3z(rat.y));
    next.group.rotation.y=ratVisYaw;
    next.update(rat,0);
    R3.add(next.group);
    ratModel=next;
    rat.hero=hero.id;
    previous?.dispose();
  }
  api.selectHero=function(id){
    const hero=HERO3.get(id);
    if(!hero || G.over || G3.started)return '只能在开局前选择主角';
    if(hero===HERO3.active)return '';
    replacePlayer(hero);
    HeroChoice.save(hero.id);
    C3.snap();
    return '';
  };
  function newFood(f){
    if(f.sandwich)return sandwichModel(f);
    return RIG.makeModel(FoodModel.createFood(f.type||f.kind));
  }
  function clearModels(){
    for (const k in tracked){
      const m = tracked[k];
      for (const mdl of m.values()){
        R3.remove(mdl.group);
        mdl.dispose?.();
      }
      m.clear();
    }
    clearActorCache();
  }
  /* ---------- 实体同步 ---------- */
  // 模型只属于一个跟踪列表。用轮次标记仍然存活的模型，免去每帧为
  // 每一类实体创建集合，也不为尚未生成模型的远处对象分配条目。
  // 跨门槛进出房间时，街面与室内列表互换：把刚离开视野的昂贵骨骼模型暂存到
  // 轻量 LRU 缓存中，避免单帧全量销毁并重新构造，出门/回房时瞬间复用。
  const actorCache = new Map();
  const ACTOR_CACHE_MAX = 96;
  const ACTOR_CACHE_TTL = 1800;
  let syncPass = 0, syncFrame = 0, heavySpawnBudget = 0, heavySpawnMs = 0, nearSpawned = 0;
  function clearActorCache(){
    for (const [, entry] of actorCache){
      R3.remove(entry.mdl.group);
      entry.mdl.dispose?.();
    }
    actorCache.clear();
  }
  function stashActor(o, mdl, map){
    const cacheable = map === tracked.npcs || map === tracked.owners || map === tracked.cats ||
      map === tracked.pursuers || map === tracked.riders || map === tracked.items;
    if (!cacheable || map===tracked.items&&o.broken) return false;
    R3.remove(mdl.group);
    mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
    const prev = actorCache.get(o);
    if (prev && prev.mdl !== mdl && prev.mdl?.dispose){ prev.mdl.dispose(); }
    actorCache.delete(o);
    actorCache.set(o, { mdl, map, at: syncFrame });
    while (actorCache.size > ACTOR_CACHE_MAX){
      const oldest = actorCache.keys().next().value;
      const entry = actorCache.get(oldest);
      actorCache.delete(oldest);
      entry.mdl.dispose?.();
    }
    return true;
  }
  function sweepActorCache(){
    if (!actorCache.size || (syncFrame & 63) !== 0) return;
    for (const [o, entry] of actorCache){
      if (syncFrame - entry.at <= ACTOR_CACHE_TTL) break;
      actorCache.delete(o);
      entry.mdl.dispose?.();
    }
  }
  function syncList(list, map, factory, maxDist, yBaseFor, shouldHide, streetSet){
    if (!list) return;
    const pass = ++syncPass;
    const isHeavy = map === tracked.npcs || map === tracked.riders || map === tracked.cats ||
      map === tracked.owners || map === tracked.pursuers;
    const noBudget = !!Tide.strictVerify;
    const maxDistPx2 = maxDist === Infinity ? Infinity : (maxDist * TILE) * (maxDist * TILE);
    const invTile = 1 / TILE;
    const rx = rat.x, ry = rat.y;
    // 镜头离开玩家时，街面仍由同一批居民的关节实例接替。室内、过场抓取、
    // 交互者和座位保持原有绑定，临界处用两个阈值避免来回切换。
    const floor=map===tracked.npcs&&G.inBuilding?CITYGAME.floorBaseY():0;
    const streetView=map===tracked.npcs&&(!G.inBuilding||streetSet)&&!G.floor&&!rat.stairway&&
      !Capture.active()&&!G.over&&!G3.paused&&(Tide.inspectionCamera||R3.camera);
    const interacting=streetView&&I3.busy();
    const lens=streetView&&innerHeight*.5*streetView.projectionMatrix.elements[5];
    for (let li = 0; li < list.length; li++){
      const o = list[li];
      const room=roomLayers.get(o),pitch=room?.plan.program==='pitch',complete=room?.complete&&!room.plan.stadium;
      const fromStreet=streetSet?.has(o);
      const base=o.eventNpc?.seatAnchor?.y??o.deckY??room?.plan.floorY??
        (fromStreet?itemLift.get(o)??CITYGAME.groundYAt(o.x,o.y):floor);
      let mdl = map.get(o);
      const keepPose=mdl?.doll&&(!mdl.doll.retired||mdl.doll.weight>0);
      const viewY=base+(o.launched?.z||0);
      const hidden = shouldHide && shouldHide(o);
      let d = 0;
      if (!hidden){
        const ddx = o.x - rx, ddy = o.y - ry, d2 = ddx * ddx + ddy * ddy;
        // 看台另一侧仍在场内视野中。就座者已有固定标高，无需再采样远处地面。
        const reach2=pitch?Infinity:o.matchTeam!=null||o.eventNpc?.seatAnchor?(70*TILE)**2:maxDistPx2;
        let distant=!complete&&reach2!==Infinity&&d2>reach2;
        if(!complete&&!pitch&&!distant&&streetView&&!keepPose&&(!G.inBuilding||fromStreet)&&!o.eventNpc&&!o.vehicleSeat&&!o.launched&&
           !o.prankLift&&(!interacting||d2>9*TILE*TILE)){
          const eye=streetView.position;
          const dx=w3x(o.x)-eye.x,dy=base+.84-eye.y,dz=w3z(o.y)-eye.z;
          // 小窗口下也保留门口到对街的细节。拉远镜头时再由关节实例接管。
          const showing=mdl?.group.visible;
          const close=streetView.isOrthographicCamera?0:showing?16:14;
          const reach=Math.max(close,lens*1.7*(o.look?.scale||1)/(showing?36:42));
          distant=(streetView.isOrthographicCamera?1:dx*dx+dy*dy+dz*dz)>reach*reach;
        }
        if (distant){
          if (mdl){
            mdl.syncPass = pass;
            mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
          }
          continue;
        }
        d = Math.sqrt(d2) * invTile;
      } else {
        if (mdl){
          mdl.syncPass = pass;
          mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
        }
        continue;
      }
      if (!mdl){
        const cached = actorCache.get(o);
        if (cached && cached.map === map){
          actorCache.delete(o);
          mdl = cached.mdl;
          map.set(o, mdl);
          R3.add(mdl.group);
        } else {
          // Time-budget heavy SkinnedMesh creation so district traversal or transitions
          // never stall 30-60ms in a single frame. Always allow at least 1 close actor per frame.
          // 坦克由共享刚性部件装配，不占人形骨骼的逐帧生成名额。
          if (isHeavy && !complete && !noBudget && o.role!=='tank'){
            if (d > 7 && map!==tracked.riders && !CL3.inView(w3x(o.x), w3z(o.y), viewY)) continue;
            if (d > 6.5 && (heavySpawnBudget <= 0 || heavySpawnMs >= 1.2)) continue;
            if (d <= 6.5 && nearSpawned >= 1 && heavySpawnMs >= 3.2) continue;
          }
          const t0 = isHeavy && !noBudget ? performance.now() : 0;
          mdl = factory(o);
          if (t0) heavySpawnMs += performance.now() - t0;
          if (!mdl || !mdl.group) continue;
          if (isHeavy){
            if (d > 6.5) heavySpawnBudget--;
            else nearSpawned++;
          }
          map.set(o, mdl);
          if(map===tracked.riders)mdl.group.name='rider:'+o.railId;
          if(map===tracked.cats)mdl.group.name='cat:'+o.idx;
          if(map===tracked.railPoops)mdl.group.name='metro:poop';
          if (isHeavy){
            mdl.group.traverse(ch => { if (ch.isSkinnedMesh) ch._tidePoseSrc = mdl; });
          }
          R3.add(mdl.group);
        }
      }
      mdl.syncPass = pass;
      if (map === tracked.npcs && !complete && !keepPose && d > 10 && !noBudget && !CL3.inView(w3x(o.x), w3z(o.y), viewY)){
        mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
        continue;
      }
      mdl.group.matrixWorldAutoUpdate = true;
      // 只在坐稳时缩短乘客轮廓的投影参考高度。离座、起身和失去座椅立即还原。
      if(map===tracked.riders)mdl.cabinSeated=o.seatMix>.96&&!o.railFall;
      else if(map===tracked.npcs)mdl.cabinSeated=o.vehicleSeat?.seat?.terminal==='cabinSeat'&&
        !o.vehicleSeat.seat.broken&&o.seatMix>.96&&!o.launched;
      // 床在本帧被移走时，作息可能还没更新。只有床垫和睡姿都在时才显示被子。
      const sleeping=map===tracked.owners && o.state==='sleep';
      const bed=sleeping && restPlace(o);
      let didUpdatePose = false;
      if (mdl.update){
        let stride = 1;
        // 炮弹和预警圈与追击单位共用根节点。开火、回弹和归零这一帧必须同步。
        if(mdl.fitRoad)mdl.roadY=mdl.fitRoad(o,VehicleRoad.align,VehicleRoad.street);
        const firing=o.role==='tank'&&!!(o.attack||o.shell||o.recoil||o.pitchKick||o.muzzleT||o.walkSpeed);
        const followShot=firing||mdl._firing;
        if(o.role==='tank')mdl._firing=firing;
        if (isHeavy && !followShot && !mdl.fitRoad && mdl._poseTick !== undefined && d > 4.0 &&
            !(mdl.doll || o.post?.leaving || o.post?.drop || o.railFall || o.state === 'slip' || o.state === 'downed' || o.state === 'burn' || o.launched || o.onFire || o.burning || (o.hopUntil && o.hopUntil > G.t))){
          const outOfView = !CL3.inView(w3x(o.x), w3z(o.y), base);
          if (outOfView&&map!==tracked.riders) stride = 16;
          else if (d > 12) stride = 4;
          else if (d > 7) stride = 2;
        }
        mdl._poseTick = (mdl._poseTick === undefined) ? ((o.seed || o.idx || 0) & 7) : (mdl._poseTick + 1);
        if (stride > 1 && (mdl._poseTick % stride) !== 0){
          mdl._accDt = (mdl._accDt || 0) + displayDt;
        } else {
          const stepDt = displayDt + (mdl._accDt || 0);
          mdl._accDt = 0;
          if(mdl.doll)Ragdoll.restore(mdl);
          mdl.update(sleeping && !bed?{...o,state:'routine'}:o, stepDt);
          mdl._poseVer = (mdl._poseVer || 0) + 1;
          didUpdatePose = true;
        }
      }
      /* 位置必须最后写：骨架更新可能改内部姿态，不能让根组回到原点 */
      mdl.group.visible = true;
      let y = 0;
      const bike=DeliveryRide.bike(o);
      if (yBaseFor){
        if(mdl.fitRoad)y=mdl.roadY;
        else if (o.vehicleSeat?.vehicle?.bus)y=o.vehicleSeat.y;
        else if (bike){
          // 骑手随车座升降，避免单独采样路沿高度或复用上一帧的地面高度。
          y=o.vehicleSeat.y;
        } else if (fromStreet){
          y=(o.jetLift||base)+(o.prankLift||0);
        } else {
          y = yBaseFor(o);
        }
      }
      const bounce=(map===tracked.foods||map===tracked.items)?Comedy.jiggle(o):0;
      mdl.group.position.set(w3x(o.x), y+bounce, w3z(o.y));
      // 大摊落在后腿下时压低堆尖，走开后逐渐露出。半径、落点和打滑判定不变。
      if(ratModel&&map===tracked.poops&&o.fromRat&&!o.drip&&!o.trail){
        const b=HERO3.active.body,h=ratModel.group.position.y-y;
        const r=poopRadius3(o),overlap=CityMath.smooth01((r*.72+b.hip-d)/(.56*r));
        const load=overlap*CityMath.smooth01(1-Math.abs(h)/(b.height+.07));
        mdl.group.scale.y=1-load*(1-Math.min(1,b.height*.13/r));
      }
      if(map===tracked.items&&!fromStreet&&(!room||room.state===G))CONTACT3.item(o,mdl.solids,y);
      // 人和车辆经过镜头时照常由近裁面裁切，不能按脚底到相机的距离整组隐藏。
      if (!complete && (map===tracked.items || map===tracked.poops || map===tracked.foods) &&
          R3.camera && mdl.group.position.distanceTo(R3.camera.position)<.22)mdl.group.visible=false;
      if (o.ang !== undefined && !mdl.ownRotation){
        const yaw=Math.PI/2-(o.ang||0);
        if(bike)VehicleFrame.face(mdl.group,bike.mesh,yaw);
        else if(o.vehicleSeat?.vehicle?.bus){
          const p=o.vehicleSeat.vehicle.roadPose;
          mdl.group.rotation.set(-p.slope,p.yaw,p.roll,'YXZ');
          mdl.group.rotateY(yaw-p.yaw);
        }
        else if(o.eventNpc?.platformY!=null){
          const p=VehicleSupport.story(o.eventNpc.owner);
          mdl.group.rotation.set(-p.slope,p.yaw,p.roll,'YXZ');
        }
        else if(o.rail&&o.railCar&&(o.aisle||map===tracked.cats))VehicleFrame.face(mdl.group,o.railCar,yaw);
        else if(o.rail||map===tracked.npcs)mdl.group.rotation.set(0,yaw,0);
        else mdl.group.rotation.y=yaw;
      }
      if(map===tracked.cats && (didUpdatePose || d<6.5) && d<11 && o.floor===G.floor && !o.launched && !o.rail && !Capture.active() &&
          G.cats.includes(o))mdl.fitTail?.(CONTACT3.fitTail);
      if(bed){
        // 床模型直接建在楼层基准上，不叠加床边地毯、门垫的高度。
        mdl.group.position.set(bed.x,(o.floor===1?FLOOR1_Y:CITYGAME.floorBaseY())+bed.y,bed.z);
        mdl.group.rotation.y=bed.yaw;
      }
      if(didUpdatePose&&mdl.joints?.pose&&!fromStreet&&(!room||room.state===G)&&(d<15||mdl.doll)){
        Ragdoll.update(mdl,o,G.hitStop>.015?0:displayDt);
      }
      if (isHeavy && mdl.group.visible){
        const cs = mdl.group._cullSphere || (mdl.group._cullSphere = new THREE.Sphere());
        const gp = mdl.group.position;
        const j=mdl.joints;
        if(j?.upper&&j.pose){
          // 与蒙皮共用髋部世界坐标，抛飞或贴地翻滚时脚下的站立包围球已不适用。
          cs.center.copy(j.upper.position);
          for(let node=j.pose;node!==mdl.group;node=node.parent)
            cs.center.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
          cs.center.multiply(mdl.group.scale).applyQuaternion(mdl.group.quaternion).add(gp);
        }else cs.center.set(gp.x, gp.y + .95, gp.z);
        cs.radius = 1.65*Math.max(1,mdl.group.scale.x);
      }
    }
    for (const [o, mdl] of map){
      if (mdl.syncPass === pass) continue;
      if (!stashActor(o, mdl, map)){
        R3.remove(mdl.group);
        if (mdl.dispose){ mdl.dispose(); }
      }
      map.delete(o);
    }
  }

  // 手持清扫工具只调整末端落点。脚下高度、寻路和判定体仍由原有系统负责。
  function toolGround(o,h,s,half){
    if(o.rail||o.deckY!=null||o.floor!==G.floor)return 0;
    const r=Math.PI/2-(o.ang||0),sin=Math.sin(r)*s,cos=Math.cos(r)*s;
    const x=o.x/TILE+h.x*cos+h.z*sin,z=o.y/TILE-h.x*sin+h.z*cos;
    const sample=t=>CONTACT3.heightAt(x+cos*t,z-sin*t,o.floor);
    const y=Math.max(sample(0),sample(-half),sample(half))+WorldManager.layerHeight();
    const delta=y-yOf(o);
    return Math.abs(delta)<.25?delta/s:0;
  }
  function yOf(o){
    return baseYOf(o)+(o.prankLift||0);
  }
  function baseYOf(o){
    if(o.jetLift)return o.jetLift;
    if(o.eventNpc?.rowWalk)return o.eventNpc.rowWalk.y;
    const seat=o.eventNpc?.seatAnchor;
    if(seat&&o.seatMix&&seat.row&&!seat.row.broken&&!seat.row._hidden&&!o.dead&&!o.launched)return seat.y;
    if(o.deckY!=null)return o.deckY;
    if (o && itemLift.has(o)) return itemLift.get(o);
    if(o.id==='remote'&&o.city&&Televisions.receiver(o))return CITYGAME.floorBaseY()+.407;
    const fl = G.inBuilding?.level??o.floor??0;
    const bld = G.inBuilding ? G.inBuilding.id : '';
    // 地面采样只缓存一次，切层、移动超过阈值或超过刷新间隔都会重新检查支撑。
    // 近处角色一小步就可能从路面跨上路沿。只对位置没变的角色沿用上次采样。
    const movingActor=tracked.npcs.has(o)||tracked.cats.has(o)||tracked.owners.has(o);
    const tolerance=movingActor?.001:!bld&&!fl&&!o.launched&&!o.rail?10:1.2;
    if (o._yOfB === bld && o._yOfF === fl && (syncFrame - (o._yOfAt || -99)) < 16 &&
        Math.abs(o.x-o._yOfX)+Math.abs(o.y-o._yOfY)<tolerance){
      return o._yOfV;
    }
    const res=WorldManager.standingHeight(o);
    o._yOfX = o.x; o._yOfY = o.y; o._yOfF = fl; o._yOfB = bld; o._yOfAt = syncFrame; o._yOfV = res;
    return res;
  }

  function hideTrackedExceptRat(){
    for (const k in tracked){
      const m = tracked[k];
      for (const mdl of m.values()){
        mdl.group.visible=mdl.group.matrixWorldAutoUpdate=false;
      }
    }
  }
  function hideUpstairs(o){
    return o.dead && o.deathKind==='engine' || G.floor === 0 && o.floor === 1;
  }

  /* ---------- 角色模型转向 ----------
     rat.ang 是模拟层算出来的“真朝向”，可能一帧内翻 180°（反向跑）。
     模型按最短角追过去：指数缓动给手感，角速度上限保证不会瞬移；
     只改 group.rotation.y，不往 rat.ang / rat.vx 写任何东西。 */
  function wrapPi(a){
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  api.turnFrame=(a,m)=>{
    ratVisYaw=wrapPi(ratVisYaw-a);
    if(ratModel&&m)ratModel.group.applyMatrix4(m);
  };

  function modelYawOf(o){
    return Math.PI / 2 - (o.ang??0);
  }

  function smoothYaw(cur, target, dt){
    if (!isFinite(target)) return cur;
    const d = wrapPi(target - cur);
    const step = d * (1 - Math.exp(-TURN_EASE * Math.max(0, dt)));
    const cap = TURN_CAP * Math.max(0, dt);
    return wrapPi(cur + clamp(step, -cap, cap));
  }

  api.syncWorld = function(){
    Ragdoll.begin();
    syncFrame++;
    roomLayers.clear();
    heavySpawnBudget = 1;
    heavySpawnMs = 0;
    nearSpawned = 0;
    sweepActorCache();
    if (ratModel){
      const y=playerSceneGround();
      ratModel.group.position.set(w3x(rat.x),rat.jetLift||(y+(rat.prankLift||0)+(rat.jumpY||0)),w3z(rat.y));
      if(TIDE_FRAME.inside())TIDE_AIRPORT.seatPose(ratModel.group.position);
      ratModel.group.userData.held=Capture.active();
      if(ratModel.doll)Ragdoll.restore(ratModel);
      ratModel.update(rat,displayDt);
      if (ratModel.group.rotation){
        const heading=CITYGAME.stairHeading(ratModel.group.position,modelYawOf(rat),ratVisYaw);
        ratVisYaw = smoothYaw(ratVisYaw,heading,displayDt);
        CONTACT3.facing(ratVisYaw);
        const root=ratModel.group;
        root.rotation.set(0,ratVisYaw,0);
        const slope=rat.stairway?OLDSTAIRS3.pitch(ratVisYaw):
          CITYGAME.stairSlope(root.position.x,root.position.z,ratVisYaw);
        CITYGAME.fitStairTurn(root.position,ratVisYaw);
        if(slope){
          root.rotateX(-Math.atan(slope));
          root.position.y+=Math.min(1,Math.abs(slope))*.094;
        }
      }
    }

    TRANSIT_CATS.sync();
    // 站口、站厅、列车与街面在同一世界里。上车不清空窗外的人车。
    // 角色选择早于车流提交，切镜时先刷新视锥，避免为上一个机位生成骨骼。
    CL3.setActorModels(tracked,Tide.inspectionCamera||R3.camera);
    if (TideSewer.active()){
      hideTrackedExceptRat();
      if (ratModel) ratModel.group.visible = true;
      return;
    }
    // 轿厢停靠时从门缝能看见完整的厅内人物和物品。
    const atLanding=(G.inBuilding?.building?.liveInterior||G.inBuilding?.building?.jinghu)&&CITYGAME.isRiding()&&CITYGAME.liftState().phase!=='move';
    const current=CITYGAME.current()?.plan;
    const onFlight=(current?.liveInterior||current?.stadium)&&CITYGAME.onStairs();
    if (G.inBuilding && (G.inBuilding.riding&&!atLanding&&!onFlight || !WorldManager.inside())){
      hideTrackedExceptRat();
      if(G.inBuilding.riding){
        syncList(CITYGAME.transitCats().concat(CITYGAME.arrivalCats()),tracked.cats,RIGCAT.create,32,CITYGAME.landingCatY);
        syncList(CITYGAME.transitPiles(),tracked.poops,StainModel.createPoop,26,yOf);
      }
      return;
    }

    const transit=BAYRAIL.actors();
    syncList(BAYRAIL.visibleRiders(Tide.inspectionCamera||R3.camera), tracked.riders, o=>RIGHUMAN.create(o.look,null), Infinity, yOf);
    syncList(transit.foods, tracked.railFoods, newFood, 24, yOf);
    syncList(transit.poops, tracked.railPoops, StainModel.createPoop, 26, yOf);
    const streetRange=BAYRAIL.active()?(Tide.strictVerify?26:14):30;
    // 临街层借用门外同一批演员，过门前后共用骨架、动作和投影阈值。
    // 机场室内另有局部坐标系，高层仍由街景实例接管。
    const atStreet=G.inBuilding&&WorldManager.streetVisible();
    const nearby=n=>(n.x-rat.x)**2+(n.y-rat.y)**2<=(streetRange*TILE)**2;
    const street=atStreet?WorldManager.streetActors():null;
    const outside=street?street.npcs.filter(nearby):[];
    const owners=street?street.owners.filter(n=>!n.floor&&n.state!=='sleep'&&nearby(n)):[];
    const streetSet=street?new Set([...outside,...owners]):null;
    BusPassengers.append(outside,streetRange);
    // 站厅、街门和梯口都只读模拟层已挂载的同一个邻室。过门时对象本身不变。
    const gallery=WorldManager.concourse();
    if(current?.liveInterior||onFlight)includeRoom({plan:current,state:G,complete:true});
    const adjacent=[];
    function include(view){
      includeRoom(view);
      outside.push(...view.state.npcs);
      if(view.complete)adjacent.push(view.state);
    }
    if(gallery)include(gallery);
    for(const view of WorldManager.windowViews())include(view);
    function both(key,local=G[key]){
      for(const state of adjacent)if(state[key]?.length)local=local.concat(state[key]);
      return local;
    }
    // 板车上的附着物、摊位食物和路边掉落物随原件绘制，不写入房间的物品接触表。
    function streetProps(key,local){
      const list=both(key,local);
      if(!street)return list;
      const extras=street[key].filter(o=>!o.floor&&nearby(o));
      for(const o of extras)streetSet.add(o);
      return extras.length?list.concat(extras):list;
    }
    const place=roomLayers.size?roomHeight:yOf;
    // 只扩展绘制名单，门外行人的碰撞和互动仍归街面。
    syncList(outside.length?G.npcs.concat(outside):G.npcs,tracked.npcs,o=>RIGHUMAN.create(o.look,{toolGround}),
      G.inBuilding?34:streetRange,place,hideUpstairs,streetSet);
    if(G.pursuit && !rat.stairway && !atLanding && !onFlight)CITYCATS.ensureArea();
    let cats=rat.stairway?G.cats.concat(rat.stairway.cats):
      G.pursuit && !G.floor && !G.inBuilding?G.cats.concat(METRO_CATS.visible()):G.cats;
    const preview=CITYGAME.previewCats();
    if(onFlight)cats=CITYGAME.transitCats().concat(CITYGAME.arrivalCats());
    else if(atLanding)cats=cats.concat(CITYGAME.transitCats());
    const previewSet=preview.length?new Set(preview):null;
    if(preview.length)cats=cats.concat(preview);
    // 门对面的猫不能取当前房间的地毯、街道或台阶高度。
    syncList(cats,tracked.cats,RIGCAT.create,32,onFlight?CITYGAME.landingCatY:previewSet?c=>!previewSet.has(c)?yOf(c):
      G.inBuilding?(c.deckY??CITY3D.walkHeightAt(c.x/TILE,c.y/TILE)??0):
        gallery?.complete?(c.deckY??gallery.plan.floorY):0:yOf,hideUpstairs);
    // 车流已统一由 CL3 以 InstancedMesh 渲染，不再用 G.cars 逐车建模。
    const stains=G.inBuilding || rat.stairway?G.poops.concat(CITYGAME.transitPiles()):G.poops;
    syncList(streetProps('poops',stains), tracked.poops, StainModel.createPoop, 26, place, hideUpstairs,streetSet);
    CONTACT3.beginItems();
    syncList(streetProps('items'), tracked.items, EquipmentModel.createItem, 26, place, hideUpstairs,streetSet);
    if(ratModel)ratModel.group.visible=!TIDE_DISTRICT.fatal()&&!TIDE_CAPSIZE.fatal()&&!CONTACT3.inCover();
    syncList(both('owners',owners.length?G.owners.concat(owners):G.owners), tracked.owners,
      o=>RIGHUMAN.createOwner(o,toolGround), 34, place, hideUpstairs,streetSet);
    const p=G.pursuit;
    syncList(PATROL3.visible(p), tracked.pursuers, PURSUIT_ART.create, 42, yOf, hideUpstairs);
    syncList(streetProps('foods'), tracked.foods, newFood, 22, place, hideUpstairs,streetSet);
  };

  api.preparePlayer=()=>{
    ratVisYaw=modelYawOf(rat);
    CONTACT3.facing(ratVisYaw);
    replacePlayer(HERO3.active);
  };
  api.catAction=(c,action,duration)=>tracked.cats.get(c)?.playOnce?.(action,duration);
  return {...api,get player(){return ratModel;},tracked,itemLift,clearModels,yOf};
})();
