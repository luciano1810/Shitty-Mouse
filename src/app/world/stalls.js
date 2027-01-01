// 分区摊位沿用现有摆放网格。离开只卸载表现和散件，本局已取走的物品和破损保留。
const TideStreetEcology=(()=>{
  const T=TILE;
  const {districts:DISTRICT_STYLE,definitions:VIGNETTE_DEFS}=StreetStalls;
  const {gridNoise:hash2}=CityMath;
  const disturbed=new Set(),destroyed=new Set(),taken=new Set();
  const BUDGET = {
    vignetteRadius: 68,       // 玩家周围激活半径（米）
    retireRadius: 82,         // 超出此半径回收微场景（米）
    maxVignettes: 18,         // 同屏最大活跃微场景聚落数
    maxLooseBodies: 22,       // 由街景生态流式挂载的最大 Jolt 刚体数
    looseActiveRadius: 34,    // 仅在玩家 34m 内挂载真刚体，更远只保留静态聚落外壳
    scanInterval: 0.42        // 扫网格刷新间隔（秒）
  };
  let root = null;
  let lastScan = -9;
  const activeVignettes = new Map(); // cellKey -> vignette record
  const looseRegistry = [];          // { key, obj, cellKey }

  function validVignetteSpot(tx, tz) {
    if (tx < 8 || tz < 8 || tx >= CITY3D.COLS - 8 || tz >= CITY3D.ROWS - 8) return false;
    if (TIDE_SITE.airfield(tx + 0.5, tz + 0.5)) return false;
    if (CITY3D.worksite.contains(tx, tz, 2) || CITY3D.worksite.access(tx, tz)) return false;
    if (CITY3D.isReserved(tx, tz)) return false;
    if (CITY3D.railMarginAt(tx, tz)) return false;
    if (CITY3D.stationApproachAt(tx, tz)) return false;
    // 避开出生屋内部，但允许老城街道外摆
    if (tx >= 6 && tx <= 31 && tz >= 5 && tz <= 23) return false;

    const ch = MAP[0].grid[tz]?.[tx];
    if (!['y', 'c', 'z', 'g'].includes(ch)) return false;
    const px = (tx + 0.5) * T, py = (tz + 0.5) * T;
    if (isBlockedAt(px, py, 24)) return false;
    if (CITY3D.entrancesNear(px, py, 3.2 * T).length) return false;
    if (CITY3D.stations.some(st => Math.hypot(st.entrance.x - tx, st.entrance.y - tz) < 4.5)) return false;
    for (const r of CITYACT.outdoorRecs()) {
      if (Math.abs(r.px - px) < 2.6 * T && Math.abs(r.py - py) < 2.6 * T) return false;
    }
    return true;
  }

  function breakStand(vig){
    vig.broken=true;
    destroyed.add(vig.key);
    vig.platforms=[];
    if(vig.food){
      delete vig.food.deckY;
      vig.food=null;
    }
  }
  function spawnVignetteAt(cellKey,tx,tz,kind,yaw){
    const def=VIGNETTE_DEFS[kind],wx=tx+.5,wz=tz+.5;
    const placed=StreetModels.assemble(def,def.loose.map(([,dx,dz])=>({dx,dz})),
      ()=>StallModels.build(kind),shape=>SpawnSites.street(shape)(wx*T,wz*T,yaw));
    if(!placed)return;
    if(!root){
      root=new THREE.Group();
      root.name='潮湾微场景聚落';
      R3.scene?.add(root);
    }
    const baseY=CITYGAME.groundYAt(wx*T,wz*T);
    const group=new THREE.Group();
    group.position.set(wx,baseY,wz);
    group.rotation.y=yaw;
    // 先按完整模型选址，受扰状态只换可见网格，原平台、交互区域和刚体都沿用。
    if(disturbed.has(cellKey))placed.mesh.geometry=StallModels.build(kind,true).geometry;
    group.add(placed.mesh);
    // 仅约 35% 的夜宵摊配带醒目红煤气罐：纯冲撞不爆炸，仅被真实明火波及时引爆！
    const hasGasCylinder = kind === 'night_stall' && hash2(tx * 29 + 3, tz * 37 - 5) < 0.35;
    const gasMesh=hasGasCylinder?StallModels.gas():null;
    if(gasMesh){
      gasMesh.position.set(.76,0,-.38);
      group.add(gasMesh);
    }
    root.add(group);
    const platforms=ItemPlatforms.place(def,wx,wz,yaw,baseY);
    const vig = {
      key: cellKey, kind, def, tx, tz, wx, wz, x: wx * T, y: wz * T, baseY, yaw,
      group, counter:placed.mesh, gasMesh, hasGasCylinder, gasExploded: false,
      platforms,disturbed:disturbed.has(cellKey),broken:false,looseSpawned:false,food:null
    };
    const {x,z,hw,hd,top}=platforms[1];
    vig.partRef=CITYPARTS.registerGroup(group,{
      type:kind==='cargo_bay'?'crate':kind==='alley_clutter'?'cabinet':'stall',
      scope:'street',
      box:{x0:x-hw,x1:x+hw,y0:baseY,y1:baseY+Math.min(top,1.15),z0:z-hd,z1:z+hd},
      beforeBreak(){
        breakStand(vig);
        if(!vig.disturbed)disruptVignette(vig,'dash');
      }
    });
    if(vig.partRef)vig.partRef.stallKind=kind;
    activeVignettes.set(cellKey,vig);
  }

  function spawnLooseForVignette(vig) {
    vig.looseSpawned = true;
    const cos = Math.cos(vig.yaw), sin = Math.sin(vig.yaw);
    for (let i = 0; i < vig.def.loose.length; i++) {
      if (looseRegistry.length >= BUDGET.maxLooseBodies) break;
      const [lkind, lx, lz] = vig.def.loose[i];
      const wx = vig.wx + lx * cos + lz * sin;
      const wz = vig.wz - lx * sin + lz * cos;
      if (SpawnSites.road(wx,wz)||isBlockedAt(wx * T, wz * T, 11)) continue;
      const key = 'eco/' + vig.key + '/' + i;
      const obj = TideDynamics.spawn(key, lkind, wx, vig.baseY + 0.02, wz, 'street', vig.baseY);
      if (obj) looseRegistry.push({ key, obj, cellKey: vig.key });
    }
    // 雨棚食物既按台面坐标绘制，也按同一高度拾取。
    if(!taken.has(vig.key)&&hash2(vig.tx*7,vig.tz*13)<.42&&G.foods.length<90){
      const roof=vig.platforms.at(-1);
      vig.food=ItemStore.dropFood({x:roof.x*T,y:roof.z*T,deckY:roof.base+roof.top,
        type:vig.def.highFood,floor:0,source:vig.key,seed:hash2(vig.tx,vig.tz)*TAU});
    }
  }
  function removeVignette(cellKey){
    const vig=activeVignettes.get(cellKey);
    if(vig.food&&!ItemStore.take(vig.food,WorldManager.streetActors().foods))taken.add(cellKey);
    CITYPARTS.unregisterGroup(vig.group);
    vig.group.removeFromParent();
    vig.gone=true;
    activeVignettes.delete(cellKey);
    for(let i=looseRegistry.length-1;i>=0;i--){
      if(looseRegistry[i].cellKey!==cellKey)continue;
      TideDynamics.release(looseRegistry[i].obj);
      looseRegistry.splice(i,1);
    }
  }

  function streamAroundPlayer() {
    const rx = rat.x / T, rz = rat.y / T;

    // 1) 回收超出半径的旧聚落
    for (const [key, vig] of activeVignettes) {
      if (Math.hypot(vig.wx - rx, vig.wz - rz) > BUDGET.retireRadius) {
        removeVignette(key);
      }
    }

    // 2) 在玩家半径内按分区节奏流式生成微场景聚落
    const r = BUDGET.vignetteRadius;
    const stepBase = 16;
    const gx0 = Math.floor((rx - r) / stepBase), gx1 = Math.floor((rx + r) / stepBase);
    const gz0 = Math.floor((rz - r) / stepBase), gz1 = Math.floor((rz + r) / stepBase);

    for (let gz = gz0; gz <= gz1 && activeVignettes.size < BUDGET.maxVignettes; gz++) {
      for (let gx = gx0; gx <= gx1 && activeVignettes.size < BUDGET.maxVignettes; gx++) {
        const cellKey = gx + ',' + gz;
        if(activeVignettes.has(cellKey)||destroyed.has(cellKey))continue;
        const h1 = hash2(gx, gz), h2 = hash2(gx + 19, gz - 31);
        const cx = gx * stepBase + Math.floor(h1 * (stepBase - 4)) + 2;
        const cz = gz * stepBase + Math.floor(h2 * (stepBase - 4)) + 2;
        if (Math.hypot(cx - rx, cz - rz) > r) continue;
        const distObj = CITY3D.districtAt(cx, cz);
        const style = (distObj && DISTRICT_STYLE[distObj.id]) || { step: 20, pool: ['plaza_node', 'alley_clutter'] };
        // 现代整洁区略降密度、烟火老城/商业区高密度
        const keepProb = style.step <= 16 ? 0.88 : style.step <= 18 ? 0.72 : 0.52;
        if (hash2(gx * 3 + 7, gz * 5 - 11) > keepProb) continue;
        if (!validVignetteSpot(cx, cz)) continue;
        const kind = style.pool[Math.floor(hash2(gx * 11, gz * 17) * style.pool.length)];
        const yaw = Math.floor(hash2(gx * 23, gz * 29) * 4) * (Math.PI / 2);
        spawnVignetteAt(cellKey, cx, cz, kind, yaw);
      }
    }

    // 3) 对 34m 内的近处聚落挂载真实 Jolt 刚体散件
    for (const vig of activeVignettes.values()) {
      if (!vig.broken && !vig.looseSpawned && Math.hypot(vig.wx - rx, vig.wz - rz) <= BUDGET.looseActiveRadius) {
        spawnLooseForVignette(vig);
      }
    }
  }

  function supportAt(wx,wz,baseY,curJumpY,jumpVy){
    if(G.floor||TideSewer.active())return null;
    if(G.inBuilding)return TideIndoorSystems.supportAt(wx,wz,baseY,curJumpY,jumpVy);
    return ItemPlatforms.supportAt(activeVignettes,wx,wz,baseY,curJumpY,jumpVy);
  }

  // 检测老鼠是否钻在摊位桌底隐蔽
  function updateUnderCover() {
    if ((rat.jumpY || 0) > 0.12) {
      rat.underCover = false;
      return;
    }
    const wx = rat.x / T, wz = rat.y / T;
    let covered = false;
    for (const vig of activeVignettes.values()) {
      if (Math.abs(vig.wx - wx) > 2.2 || Math.abs(vig.wz - wz) > 2.2) continue;
      for (const pl of vig.platforms) {
        if (!pl.coverUnder) continue;
        if (Math.abs(wx - pl.x) <= pl.hw && Math.abs(wz - pl.z) <= pl.hd) {
          covered = true; break;
        }
      }
      if (covered) break;
    }
    rat.underCover = covered;
    if (covered) rat.hidden = Math.max(rat.hidden || 0, 0.25);
  }

  function disruptVignette(vig, mode = 'use') {
    if(vig.disturbed)return false;
    vig.disturbed = true;
    disturbed.add(vig.key);
    if(!vig.broken)vig.counter.geometry=StallModels.build(vig.kind,true).geometry;
    const def = vig.def;
    const pt = { x: vig.wx, z: vig.wz, base: vig.baseY, y: vig.baseY + 0.45, scope: 'street' };

    if (def.food) TideWorldSystems.dropRealFood(vig.x, vig.y, def.food, mode === 'dash' ? 3 : 2);
    if (def.effect === 'oil') {
      CITYDAMAGE.addOilZone(pt, true, { r: 2.9, scale: 'medium', flammable: false });
      addText(vig.x, vig.y - 36, vig.hasGasCylinder ? '大排档热油翻了一地！（旁边有红煤气罐，遇明火才会炸）' : '大排档热油火锅翻了！地面超级打滑！', '#ffae5c', 15);
    } else if (def.effect === 'cement') {
      CITYDAMAGE.addCementZone(pt, 3.6, 26);
      addText(vig.x, vig.y - 36, '水泥袋破了！形成湿水泥陷坑黏住追兵！', '#d6dde2', 15);
    } else if (def.effect === 'water' || def.effect === 'fish_wet' || def.effect === 'coffee_spill') {
      CITYDAMAGE.addWetZone(pt, 3.6, 20);
      TideWorldSystems.onWetSpread(vig.wx, vig.wz, vig.baseY, 3.6, 'street', true);
      addText(vig.x, vig.y - 36, def.effect === 'fish_wet' ? '活鱼盆打翻！满地腥水和滑溜活鱼！' : '水桶与饮品洒成一大片湿滑水洼！', '#88ddff', 15);
    } else {
      addText(vig.x, vig.y - 36, def.name + '被翻了个底朝天！', '#ffe192', 14);
    }
    // 冲飞附近所有刚体散件
    for (const o of TideDynamics.nearProps(vig.wx, vig.baseY, vig.wz, 2.8, 'street')) {
      const a = Math.atan2(o.z - vig.wz, o.x - vig.wx) || Math.random() * Math.PI * 2;
      TideDynamics.impulse(o, Math.cos(a) * 3.8, 1.8, Math.sin(a) * 3.8, 6, true, false);
    }
    bookIncident('stallCrash', null, { at: pt });
    AU.emit('knock', { x: vig.x, y: vig.y, gain: 0.6 });
    G.shake = Math.max(G.shake || 0, 0.35); G.shakeT = 0.09;
    return true;
  }

  function offer() {
    if (rat.bayTunnel || G.inBuilding || G.floor || TideSewer.active()) return null;
    let best = null, bestD = 2.4 * T;
    for (const vig of activeVignettes.values()) {
      if (vig.disturbed||vig.broken) continue;
      const d = Math.hypot(vig.x - rat.x, vig.y - rat.y);
      if (d < bestD) {
        bestD = d;
        best = {
          kind: 'vignette', ref: vig, x: vig.x, y: vig.y, r: 2.4 * T,
          label: vig.def.label, button: 'E',
          anchor: { x: vig.wx, z: vig.wz, base: vig.baseY, r: 0.9, h: 0.85 }
        };
      }
    }
    return best;
  }

  function use(t) {
    return disruptVignette(t.ref);
  }
  function update(dt){
    if(!(dt>0)||!G.running||G.over)return;
    const available=!rat.bayTunnel&&!G.inBuilding&&!G.floor&&!TideSewer.active();
    if(root)root.visible=WorldManager.streetVisible()&&!rat.bayTunnel&&!TideSewer.active();
    if(!available){rat.underCover=false;return;}

    if (G.t - lastScan >= BUDGET.scanInterval) {
      lastScan = G.t;
      streamAroundPlayer();
    }
    updateUnderCover();

    // Shift 冲刺直接撞翻微场景摊位
    if (rat.dashT > 0) {
      for (const vig of activeVignettes.values()) {
        if (!vig.broken && !vig.disturbed && Math.hypot(vig.x - rat.x, vig.y - rat.y) < 1.65 * T) {
          disruptVignette(vig, 'dash');
          break;
        }
      }
    }

    // 少数带醒目红煤气罐的夜宵摊：仅被真实明火（G.fires）烤到时引爆，纯冲撞绝不炸！
    if(G.fires.length) {
      for (const vig of activeVignettes.values()) {
        if (!vig.hasGasCylinder || vig.gasExploded || vig.broken) continue;
        for (const f of G.fires) {
          if (f.scope!=='street'||f.life<=0||f.r<10||Math.abs((f.base||0)-vig.baseY)>.86)continue;
          if (Math.hypot((f.x || 0) / T - vig.wx, (f.y || 0) / T - vig.wz) < 2.6) {
            vig.gasExploded = true;
            breakStand(vig);
            vig.gasMesh.removeFromParent();
            CITYDAMAGE.detonate({ x: vig.wx, z: vig.wz, base: vig.baseY, scope: 'street', fromRat: true }, 4.2, 1.35);
            addText(vig.x, vig.y - 40, '夜宵摊红煤气罐被明火引爆了！', '#ff6b35', 18);
            break;
          }
        }
      }
    }
  }
  function reset(){
    for(const key of activeVignettes.keys())removeVignette(key);
    lastScan=-9;
    taken.clear();destroyed.clear();disturbed.clear();
    root?.removeFromParent();root=null;
  }
  function stats() {
    return {
      activeVignettes: activeVignettes.size,
      streamedLoose: looseRegistry.length,
      budget: { ...BUDGET }
    };
  }

  return {
    update, reset, offer, use, supportAt, stats,
    destroyed:key=>destroyed.has(key),activeVignettes: () => activeVignettes
  };
})();
