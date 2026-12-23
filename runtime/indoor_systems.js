// 阶段三B：室内 16 类业态深度专属机制、6 类重点地标楼精修装置、室内家具跳跃支撑与跨层破坏联动。
const TideIndoorSystems = (() => {
  'use strict';

  const T = typeof TILE !== 'undefined' ? TILE : 40;
  const now = () => (typeof G !== 'undefined' && G ? G.t || 0 : 0);

  // 室内可跳跃家具高度表（米）
  const FURNITURE_TOP = {
    chair: 0.46, barstool: 0.62, bench: 0.46, crate: 0.52, boxes: 0.48, pallet: 0.34,
    sofa: 0.56, bed: 0.62, coffee: 0.45,
    desk: 0.76, table: 0.76, diningtable: 0.76, meeting: 0.76, counter: 0.92,
    reception: 0.98, island: 0.92, workstation: 0.80, hoststand: 1.02,
    treadmill: 0.42, weights: 0.54, tub: 0.68, sink: 0.86,
    shelf: 1.32, cabinet: 1.05, freezer: 0.94, fridge: 1.56
  };

  // 16 种业态的标志家具交互规则（不替换原有房间，而是给现有家具注入真正的机制）
  const PROGRAM_HOOKS = {
    office: {
      kinds: ['workstation', 'desk', 'meeting'],
      label: '咬断工位线槽（整排蓝屏！）',
      action: 'network_outage'
    },
    data: {
      kinds: ['server', 'rack'],
      label: '咬破服务器水冷/线缆（机房短路！）',
      action: 'server_short'
    },
    retail: {
      kinds: ['shelf', 'freezer', 'fridge'],
      label: '撞倒货架触发多米诺 / 撬开冰柜',
      action: 'retail_domino'
    },
    restaurant: {
      kinds: ['counter', 'table', 'fridge', 'sink'],
      label: '掀翻后厨油锅与餐桌',
      action: 'kitchen_oil'
    },
    club: {
      kinds: ['counter', 'barstool', 'table', 'minibar'],
      label: '打翻吧台酒水（超级打滑！）',
      action: 'kitchen_oil'
    },
    hotel: {
      kinds: ['tub', 'sink', 'bed', 'luggage'],
      label: '堵死排水开满水龙头（跨层渗水！）',
      action: 'bath_overflow'
    },
    apartment: {
      kinds: ['tub', 'sink', 'fridge', 'bed'],
      label: '开水漫浴室（渗到楼下！）',
      action: 'bath_overflow'
    },
    gym: {
      kinds: ['weights', 'treadmill', 'locker'],
      label: '推滚重哑铃与打翻蛋白粉桶',
      action: 'gym_chaos'
    },
    medical: {
      kinds: ['counter', 'shelf', 'bed', 'sink'],
      label: '撞翻配药车（消毒水 + 荧光药剂）',
      action: 'medical_spill'
    },
    industrial: {
      kinds: ['tank', 'pipe', 'crate', 'pallet'],
      label: '拧开工业阀门（蒸汽喷涌 / 燃油外泄）',
      action: 'industrial_valve'
    },
    mechanical: {
      kinds: ['tank', 'pipe', 'server', 'rack'],
      label: '拉爆设备层主水汽阀（跨层渗漏！）',
      action: 'industrial_valve'
    },
    parking: {
      kinds: ['tank', 'pipe', 'crate', 'locker'],
      label: '撞破车库油桶引燃油迹',
      action: 'parking_fuel'
    },
    school: {
      kinds: ['whiteboard', 'desk', 'shelf'],
      label: '掀翻粉笔槽与讲台（粉尘云！）',
      action: 'school_chalk'
    },
    lobby: {
      kinds: ['reception', 'counter', 'planter'],
      label: '乱按大堂总控台广播警报',
      action: 'lobby_alarm'
    },
    observatory: {
      kinds: ['telescope', 'counter', 'table'],
      label: '撞歪观景望远镜与饮品台',
      action: 'obs_tilt'
    },
    roof: {
      kinds: ['tank', 'pipe', 'planter'],
      label: '撬开天台通风管道（速降下层！）',
      action: 'vent_drop'
    }
  };

  let runOwner = null;
  let landmarkRoot = null;
  let lastScopeKey = '';
  let activeLandmark = null;
  const triggeredObjs = new WeakSet();
  const ceilingDebris = []; // { buildingId, level, x, z, done }

  function currentCtx() {
    if (typeof G === 'undefined' || !G.inBuilding || typeof CITYGAME === 'undefined' || !CITYGAME.current) return null;
    const cur = CITYGAME.current();
    if (!cur || !cur.plan || cur.plan.airport) return null;
    return {
      building: cur.building,
      level: cur.level,
      plan: cur.plan,
      scope: cur.building.id + ':' + cur.level,
      baseY: CITYGAME.floorBaseY ? CITYGAME.floorBaseY() : 0
    };
  }

  // 室内家具跳跃支撑（由 TideStreetEcology.supportAt 转发调用）
  function supportAt(wx, wz, baseY, curJumpY, jumpVy) {
    const ctx = currentCtx();
    if (!ctx || !ctx.plan.objs) return null;
    if(ctx.plan.newBay&&ctx.level===2&&!G.inBuilding.riding&&!CITYGAME.onStairs()){
      const {x,z,seat,seatTop,soil,soilTop}=newBayTree;
      const radius=Math.hypot(wx-x,wz-z);
      if(radius<=seat+.08){
        const top=(radius<=soil+.04?soilTop:seatTop)-ctx.plan.surfaceY;
        if(curJumpY>=top-.075&&jumpVy<=.8)return {top,moving:false,platform:true};
      }
    }
    let best = null;
    for (const o of ctx.plan.objs) {
      if (o.broken) continue;
      const topY = FURNITURE_TOP[o.kind];
      if (!topY) continue;
      const x0 = o.x, z0 = o.y, x1 = o.x + (o.w || 1), z1 = o.y + (o.h || 1);
      if (wx < x0 - 0.14 || wx > x1 + 0.14 || wz < z0 - 0.14 || wz > z1 + 0.14) continue;
      if (curJumpY >= topY - 0.18 && (jumpVy <= 0.6 || curJumpY >= topY - 0.06)) {
        if (!best || topY > best.top) {
          best = { top: topY, moving: false, car: null, platform: o };
        }
      }
    }
    return best;
  }

  // 判断当前楼层是否属于首批 6 类精修地标建筑，生成专属 3D 机关核心
  function detectLandmark(ctx) {
    const b = ctx.building, prog = ctx.plan.program, dist = b.district || '', name = b.name || '';
    if (ctx.level === 0 && (dist === 'downtown' || /保险|金融|环贸/.test(name)) && (prog === 'lobby' || prog === 'office')) {
      return {
        id: 'ins_vault', name: '「零拒赔」碎纸墙与理赔主服务器',
        label: '塞爆碎纸机并短路理赔服务器',
        color: 0x39c6d8, accent: 0xff5e5e,
        effect: 'ins_vault'
      };
    }
    if (ctx.level === 0 && (prog === 'retail' || b.complex || /商场|购物|超市/.test(name))) {
      return {
        id: 'mega_pyramid', name: '中庭促销汽水罐金字塔',
        label: '抽走底罐轰塌全场促销山',
        color: 0xff884d, accent: 0xffe16a,
        effect: 'mega_pyramid'
      };
    }
    if (prog === 'hotel' || /酒店|宾馆/.test(name)) {
      return {
        id: 'champagne_tower', name: ctx.level === 0 ? '大堂五层香槟塔' : '总统套房总水阀',
        label: ctx.level === 0 ? '撞翻五层香槟塔造全厅滑冰场' : '拧爆套房水阀淹穿楼下吊顶',
        color: 0xffd26a, accent: 0x9ef0ff,
        effect: ctx.level === 0 ? 'champagne_tower' : 'suite_flood'
      };
    }
    if (dist === 'waterfront' && (prog === 'retail' || prog === 'industrial' || /鱼|港|海鲜/.test(name))) {
      return {
        id: 'fish_tank', name: '巨型活鱼拍卖蓄水池',
        label: '放闸泄洪！活鱼倾泻招满街野猫',
        color: 0x45b8e6, accent: 0xffb84d,
        effect: 'fish_tank'
      };
    }
    if (dist === 'industrial' && (prog === 'industrial' || prog === 'mechanical')) {
      return {
        id: 'cryo_valve', name: '冷库液氨总阀与油桶架',
        label: '拧爆冷排泄出滑冰水雾与油桶',
        color: 0x7be0ff, accent: 0xf2a93b,
        effect: 'cryo_valve'
      };
    }
    if (dist === 'civic-park' || /博物|展馆|文化/.test(name)) {
      return {
        id: 'dino_stand', name: '镇馆巨型化石展台',
        label: '撞松底座引发千年尘雾与警报',
        color: 0xd9c298, accent: 0xff6b52,
        effect: 'dino_stand'
      };
    }
    return null;
  }

  function clearLandmark() {
    if (landmarkRoot) {
      if (typeof CITYPARTS !== 'undefined' && CITYPARTS.unregisterGroup) CITYPARTS.unregisterGroup(landmarkRoot);
      while (landmarkRoot.children.length) landmarkRoot.remove(landmarkRoot.children[0]);
      if (typeof R3 !== 'undefined' && R3.scene) R3.scene.remove(landmarkRoot);
      landmarkRoot = null;
    }
    activeLandmark = null;
  }

  function mountLandmark(ctx) {
    clearLandmark();
    const spec = detectLandmark(ctx);
    if (!spec || typeof THREE === 'undefined' || typeof RIG === 'undefined' || typeof R3 === 'undefined' || !R3.scene) return;
    // 在本层安全空地里挑选靠近中部的摆放点
    const free = MAP[0]?.free || [];
    const cx = ctx.plan.x0 + ctx.plan.w * 0.5, cz = ctx.plan.y0 + ctx.plan.h * 0.5;
    let spot = null, bestD = Infinity;
    for (const f of free) {
      if (f.x <= ctx.plan.x0 + 1 || f.y <= ctx.plan.y0 + 1 || f.x >= ctx.plan.x0 + ctx.plan.w - 2 || f.y >= ctx.plan.y0 + ctx.plan.h - 2) continue;
      if (Math.hypot((f.x + 0.5) * T - rat.x, (f.y + 0.5) * T - rat.y) < 2.2 * T) continue;
      const d = Math.hypot(f.x - cx, f.y - cz);
      if (d < bestD) { bestD = d; spot = f; }
    }
    if (!spot) return;

    const wx = spot.x + 0.5, wz = spot.y + 0.5;
    landmarkRoot = new THREE.Group();
    landmarkRoot.name = '地标精修机关 · ' + spec.id;
    landmarkRoot.position.set(wx, ctx.baseY, wz);

    const parts = [];
    const box = (c, x, y, z, w, h, d) => RIG.addPart(parts, RIG.boxG(w, h, d), c, x, y, z, 0, 0, 0);
    const cyl = (c, x, y, z, r, h) => RIG.addPart(parts, RIG.cylG(r, r, h, 12), c, x, y, z, 0, 0, 0);

    if (spec.id === 'mega_pyramid') {
      // 四层汽水罐金字塔
      for (let row = 0; row < 4; row++) {
        const span = 4 - row;
        for (let i = 0; i < span; i++) {
          cyl(row % 2 ? spec.color : spec.accent, (i - (span - 1) * 0.5) * 0.24, 0.14 + row * 0.26, 0, 0.10, 0.24);
        }
      }
      box(0x8a6440, 0, 0.04, 0, 1.15, 0.08, 0.72);
    } else if (spec.id === 'champagne_tower') {
      cyl(0xf4efe4, 0, 0.36, 0, 0.62, 0.72);
      for (let row = 0; row < 4; row++) {
        cyl(0xffe89e, 0, 0.80 + row * 0.22, 0, 0.44 - row * 0.09, 0.18);
      }
    } else if (spec.id === 'fish_tank') {
      box(0x285675, 0, 0.45, 0, 1.55, 0.90, 1.05);
      box(0x7be0ff, 0, 0.86, 0, 1.42, 0.12, 0.92);
      cyl(0xff5a36, 0.82, 0.35, 0, 0.14, 0.12); // 泄洪红阀
    } else {
      // 服务器机柜/碎纸机/冷排/展台通用精修造型
      box(0x2b333d, 0, 0.95, 0, 1.25, 1.90, 0.78);
      box(spec.color, 0, 1.35, 0.41, 0.98, 0.65, 0.05);
      box(spec.accent, 0, 0.58, 0.41, 0.72, 0.22, 0.06);
    }

    const mesh = new THREE.Mesh(RIG.bake(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
    landmarkRoot.add(mesh);
    R3.scene.add(landmarkRoot);

    activeLandmark = {
      ...spec, wx, wz, x: wx * T, y: wz * T, baseY: ctx.baseY,
      scope: ctx.scope, used: false, mesh
    };
    if (typeof CITYPARTS !== 'undefined' && CITYPARTS.registerGroup) {
      CITYPARTS.registerGroup(landmarkRoot, {
        type: spec.id === 'ins_vault' ? 'server' : spec.id === 'dino_stand' ? 'fossilStand' : 'counter',
        scope: ctx.scope,
        beforeBreak: () => {
          if (activeLandmark && !activeLandmark.used) triggerLandmark(activeLandmark, ctx);
        }
      });
    }
  }

  function triggerLandmark(lm, ctx) {
    if (!lm || lm.used) return false;
    lm.used = true;
    const pt = { x: lm.wx, z: lm.wz, base: lm.baseY, y: lm.baseY + 0.5, scope: lm.scope };
    if (lm.mesh) { lm.mesh.rotation.z = 0.35; lm.mesh.position.y -= 0.08; }

    if (lm.effect === 'ins_vault') {
      if (typeof TideWorldSystems !== 'undefined') {
        TideWorldSystems.spawnCashRush(lm.wx, lm.baseY, lm.wz, lm.scope, lm, 18);
        TideWorldSystems.triggerElectricShort({ type: 'server', highVoltage: true, name: lm.name }, lm.wx, lm.baseY, lm.wz, lm.scope, '理赔总服务器进纸短路烧毁！');
      }
      if (typeof bookIncident === 'function') bookIncident('networkOutage', 18000, null, { at: pt });
      addText(lm.x, lm.y - 40, '「零拒赔」碎纸雪崩 + 总服务器烧毁！', '#7ee8ff', 17);
    } else if (lm.effect === 'mega_pyramid') {
      if (typeof TideWorldSystems !== 'undefined') {
        TideWorldSystems.spawnLoose('can', lm.wx, lm.baseY, lm.wz, lm.scope, 5, 3.8);
        TideWorldSystems.dropRealFood(lm.x, lm.y, 'soda', 3);
      }
      if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 5.2, 22);
      if (typeof bookIncident === 'function') bookIncident('shelfDomino', 3200, null, { at: pt });
      addText(lm.x, lm.y - 40, '促销金字塔轰然倒塌！汽水罐滚满整个中庭！', '#ffaa55', 17);
    } else if (lm.effect === 'champagne_tower') {
      if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.spawnLoose('bottle', lm.wx, lm.baseY, lm.wz, lm.scope, 4, 3.4);
      if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addOilZone(pt, true, { r: 5.0, scale: 'medium', flammable: false });
      if (typeof bookIncident === 'function') bookIncident('prankBuffet', 6800, null, { at: pt });
      addText(lm.x, lm.y - 40, '五层香槟塔全塌了！大堂变超滑酒池！', '#ffe17d', 17);
    } else if (lm.effect === 'suite_flood') {
      if (typeof CITYDAMAGE !== 'undefined') {
        CITYDAMAGE.addWetZone(pt, 6.2, 28);
        if (ctx.level > 0) CITYDAMAGE.addCrossFloorLeak(ctx.building.id, ctx.level - 1, lm.wx, lm.wz, 45, true);
      }
      addText(lm.x, lm.y - 40, '套房总阀爆喷！水已经渗穿到楼下了！', '#88ddff', 17);
    } else if (lm.effect === 'fish_tank') {
      if (typeof CITYDAMAGE !== 'undefined') {
        CITYDAMAGE.addGeyser(pt, true, 12);
        CITYDAMAGE.addWetZone(pt, 6.5, 25);
      }
      if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.dropRealFood(lm.x, lm.y, 'fish', 5);
      for (const c of G.cats || []) {
        if (!c.dead && c.floor === G.floor) lureCat(c, lm.x, lm.y, 7);
      }
      if (typeof bookIncident === 'function') bookIncident('hydrantFlood', 4200, null, { at: pt });
      addText(lm.x, lm.y - 40, '活鱼池泄洪！满地蹦跳活鱼把猫全引来了！', '#7ee8ff', 17);
    } else if (lm.effect === 'cryo_valve') {
      if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 5.5, 24);
      if (typeof TideWorldSystems !== 'undefined') {
        TideWorldSystems.spawnLoose('drum', lm.wx, lm.baseY, lm.wz, lm.scope, 2, 3.2);
        TideWorldSystems.dropRealFood(lm.x, lm.y, 'ice', 2);
      }
      addText(lm.x, lm.y - 40, '冷库阀门爆开！冰雾弥漫且油桶滚满通道！', '#a8f0ff', 17);
    } else if (lm.effect === 'dino_stand') {
      if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addDustZone(pt, true, { r: 4.2, scale: 'large', color: 0xe6d4b0, life: 26, flammable: false });
      if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.spawnLoose('crate', lm.wx, lm.baseY, lm.wz, lm.scope, 3, 3.0);
      if (typeof bookIncident === 'function') bookIncident('broken', 12000, null, { at: pt });
      addText(lm.x, lm.y - 40, '化石展台震塌！千年灰尘滚滚，千万理赔预定！', '#f0d8a8', 17);
    }
    if (typeof AU !== 'undefined' && AU.playEvent) AU.playEvent('crash', { x: lm.x, y: lm.y, gain: 0.72 });
    G.shake = Math.max(G.shake || 0, 0.75); G.shakeT = 0.18;
    return true;
  }

  // 执行 16 类室内业态专属家具机制
  function triggerProgramObject(o, hook, ctx) {
    if (!o || triggeredObjs.has(o)) return false;
    triggeredObjs.add(o);
    const wx = o.x + (o.w || 1) * 0.5, wz = o.y + (o.h || 1) * 0.5;
    const px = wx * T, py = wz * T;
    const pt = { x: wx, z: wz, base: ctx.baseY, y: ctx.baseY + 0.45, scope: ctx.scope };

    switch (hook.action) {
      case 'network_outage': {
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addElectricZone(pt, true, { r: 2.8, life: 9, highVoltage: false });
        if (typeof bookIncident === 'function') bookIncident('networkOutage', 3800, null, { at: pt });
        for (const n of G.npcs || []) {
          if (!n.dead && n.floor === G.floor && Math.hypot(n.x - px, n.y - py) < 10 * T) {
            npcStartle(n, 1.0);
            n.bubble = { text: Math.random() < 0.5 ? '我写了一天的文档没保存！！' : '整排电脑都蓝屏了谁咬的线？！', life: 3.4, max: 3.4 };
          }
        }
        addText(px, py - 36, '咬断工位总电源！整排电脑集体蓝屏！', '#7ee8ff', 16);
        break;
      }
      case 'server_short': {
        if (typeof CITYDAMAGE !== 'undefined') {
          CITYDAMAGE.addElectricZone(pt, true, { r: 4.5, life: 14, highVoltage: true });
          if (ctx.level > 0) {
            CITYDAMAGE.addFloorBreach(ctx.building.id, ctx.level, wx, wz, 1.45, false);
            recordCeilingDrop(ctx.building.id, ctx.level - 1, wx, wz);
          }
        }
        if (typeof bookIncident === 'function') bookIncident('electricShort', 28000, null, { at: pt });
        addText(px, py - 38, '机房服务器连锁短路炸响！天价账单！', '#6be0ff', 17);
        break;
      }
      case 'retail_domino': {
        if (o.kind === 'freezer' || o.kind === 'fridge') {
          if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 3.8, 20);
          if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.dropRealFood(px, py, 'ice', 2);
          addText(px, py - 34, '冰柜大开！化冰水洼淹了过道！', '#8ee6ff', 15);
        } else {
          // 货架多米诺：顺带掀翻邻近 3.5m 内的同类货架并滚落刚体和食材！
          let chain = 1;
          for (const other of ctx.plan.objs) {
            if (other === o || other.broken || triggeredObjs.has(other) || other.kind !== 'shelf') continue;
            const ox = other.x + (other.w || 1) * 0.5, oz = other.y + (other.h || 1) * 0.5;
            if (Math.hypot(ox - wx, oz - wz) <= 3.6) {
              triggeredObjs.add(other);
              chain++;
              if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.damage(other, 6, true, true, { x: ox, z: oz, base: ctx.baseY, scope: ctx.scope });
            }
          }
          if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.damage(o, 6, false, true, pt);
          if (typeof TideWorldSystems !== 'undefined') {
            TideWorldSystems.spawnLoose('can', wx, ctx.baseY, wz, ctx.scope, Math.min(4, chain + 1), 3.4);
            TideWorldSystems.dropRealFood(px, py, Math.random() < 0.5 ? 'banana' : 'soda', 2);
          }
          if (typeof bookIncident === 'function') bookIncident('shelfDomino', 1200 * chain, null, { at: pt });
          addText(px, py - 36, '货架多米诺！连倒 ' + chain + ' 排商品滚满地！', '#ffba5a', 16);
        }
        break;
      }
      case 'kitchen_oil': {
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addOilZone(pt, true, { r: 3.4, scale: 'medium', flammable: false });
        if (typeof TideWorldSystems !== 'undefined') {
          TideWorldSystems.dropRealFood(px, py, Math.random() < 0.5 ? 'chili' : 'fish', 2);
          TideWorldSystems.spawnLoose('bottle', wx, ctx.baseY, wz, ctx.scope, 2, 2.8);
        }
        if (typeof bookIncident === 'function') bookIncident('oilFire', 1200, null, { at: pt });
        addText(px, py - 36, '热油/饮品泼满地板！全员打滑！', '#ffae5c', 15);
        break;
      }
      case 'bath_overflow': {
        if (typeof CITYDAMAGE !== 'undefined') {
          CITYDAMAGE.addWetZone(pt, 4.6, 28);
          if (ctx.level > 0) {
            CITYDAMAGE.addCrossFloorLeak(ctx.building.id, ctx.level - 1, wx, wz, 42, true);
            addText(px, py - 38, '水漫浴室！已经开始向 ' + ctx.level + 'F 天花板渗水！', '#7ee8ff', 16);
          } else {
            addText(px, py - 34, '水龙头拧爆！一楼地面全淹了！', '#7ee8ff', 15);
          }
        }
        if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.onWetSpread(wx, wz, ctx.baseY, 4.6, ctx.scope, true);
        if (typeof bookIncident === 'function') bookIncident('ceilingLeak', 1800, null, { at: pt });
        break;
      }
      case 'gym_chaos': {
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addDustZone(pt, true, { r: 3.2, scale: 'medium', color: 0xf7e8c8, life: 22, flammable: true });
        if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.spawnLoose('ball', wx, ctx.baseY, wz, ctx.scope, 2, 4.2);
        if (typeof bookIncident === 'function') bookIncident('broken', 980, null, { at: pt });
        addText(px, py - 34, '蛋白粉雾弥漫 + 健身器械满地滚！', '#ffe6b0', 15);
        break;
      }
      case 'medical_spill': {
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 3.6, 20);
        if (typeof TideWorldSystems !== 'undefined') {
          TideWorldSystems.dropRealFood(px, py, 'glow', 2);
          TideWorldSystems.spawnLoose('bottle', wx, ctx.baseY, wz, ctx.scope, 2, 2.8);
        }
        if (typeof bookIncident === 'function') bookIncident('broken', 1400, null, { at: pt });
        addText(px, py - 34, '配药车翻倒！消毒水淌满走廊，滚出荧光试剂！', '#7ef5d8', 15);
        break;
      }
      case 'industrial_valve':
      case 'parking_fuel': {
        if (hook.action === 'parking_fuel' || o.kind === 'tank') {
          if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addOilZone(pt, true, { r: 3.8, scale: 'large', flammable: true });
          if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.spawnLoose('drum', wx, ctx.baseY, wz, ctx.scope, 1, 3.2);
          addText(px, py - 36, '燃油管道泄漏！一丁点火星就能轰爆整层！', '#ff9842', 16);
        } else {
          if (typeof CITYDAMAGE !== 'undefined') {
            CITYDAMAGE.addGeyser(pt, true, 12);
            if (ctx.level > 0) CITYDAMAGE.addCrossFloorLeak(ctx.building.id, ctx.level - 1, wx, wz, 36, true);
          }
          addText(px, py - 36, '高压水汽阀爆喷！追兵根本靠不近！', '#9eeaff', 15);
        }
        if (typeof bookIncident === 'function') bookIncident('broken', 2200, null, { at: pt });
        break;
      }
      case 'school_chalk': {
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addDustZone(pt, true, { r: 3.2, scale: 'small', color: 0xdff4eb, life: 20, flammable: false });
        if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.spawnLoose('carton', wx, ctx.baseY, wz, ctx.scope, 2, 2.6);
        addText(px, py - 34, '漫天粉笔灰！师生全在疯狂咳嗽！', '#e6f7f0', 14);
        break;
      }
      case 'vent_drop': {
        if (ctx.level > 0 && typeof CITYGAME !== 'undefined' && CITYGAME.dropFloor) {
          CITYGAME.dropFloor(wx, wz);
        } else {
          if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 3.0, 14);
          addText(px, py - 34, '天台水箱放水了！', '#88ddff', 14);
        }
        break;
      }
      default: {
        addNoise(28, px, py);
        for (const n of G.npcs || []) {
          if (!n.dead && n.floor === G.floor && Math.hypot(n.x - px, n.y - py) < 12 * T) npcStartle(n, 1.0);
        }
        if (typeof bookIncident === 'function') bookIncident('broken', 680, null, { at: pt });
        addText(px, py - 34, '大堂警报响彻全层！人群乱成一团！', '#ffd87a', 15);
      }
    }
    if (typeof AU !== 'undefined' && AU.playEvent) AU.playEvent('crash', { x: px, y: py, gain: 0.6 });
    G.shake = Math.max(G.shake || 0, 0.42); G.shakeT = 0.10;
    return true;
  }

  function recordCeilingDrop(buildingId, level, x, z) {
    if (!buildingId || level < 0) return;
    ceilingDebris.push({ buildingId, level, x, z, done: false });
    if (ceilingDebris.length > 24) ceilingDebris.shift();
  }

  function offer() {
    const ctx = currentCtx();
    if (!ctx) return null;
    // 1) 优先提示本层地标精修大机关
    if (activeLandmark && !activeLandmark.used && activeLandmark.scope === ctx.scope) {
      if (Math.hypot(activeLandmark.x - rat.x, activeLandmark.y - rat.y) < 2.3 * T) {
        return {
          kind: 'indoorLandmark', ref: activeLandmark, x: activeLandmark.x, y: activeLandmark.y,
          r: 2.3 * T, label: activeLandmark.label, button: 'E',
          anchor: { x: activeLandmark.wx, z: activeLandmark.wz, base: activeLandmark.baseY, r: 0.85, h: 1.1 }
        };
      }
    }
    // 2) 16 类业态专属家具机制
    const hook = PROGRAM_HOOKS[ctx.plan.program];
    if (!hook || !ctx.plan.objs) return null;
    let best = null, bestD = 2.1 * T;
    for (const o of ctx.plan.objs) {
      if (o.broken || triggeredObjs.has(o) || !hook.kinds.includes(o.kind)) continue;
      const wx = o.x + (o.w || 1) * 0.5, wz = o.y + (o.h || 1) * 0.5;
      const d = Math.hypot(wx * T - rat.x, wz * T - rat.y);
      if (d < bestD) {
        bestD = d;
        best = {
          kind: 'indoorProgram', ref: { o, hook }, x: wx * T, y: wz * T, r: 2.1 * T,
          label: hook.label, button: 'E',
          anchor: { x: wx, z: wz, base: ctx.baseY, r: 0.65, h: 0.9 }
        };
      }
    }
    return best;
  }

  function use(t) {
    const ctx = currentCtx();
    if (!ctx || !t) return false;
    if (t.kind === 'indoorLandmark') return triggerLandmark(t.ref, ctx);
    if (t.kind === 'indoorProgram' && t.ref) return triggerProgramObject(t.ref.o, t.ref.hook, ctx);
    return false;
  }

  function update(dt) {
    const owner = typeof G !== 'undefined' ? G.pursuit : null;
    if (owner && owner !== runOwner) { reset(); runOwner = owner; }
    if (!(dt > 0) || !G.running || G.over) return;

    const ctx = currentCtx();
    if (!ctx) {
      if (lastScopeKey) { clearLandmark(); lastScopeKey = ''; }
      return;
    }

    if (ctx.scope !== lastScopeKey) {
      lastScopeKey = ctx.scope;
      mountLandmark(ctx);
      // 检查楼上是否炸穿或坍塌过：进入楼下时真实掉落碎屑刚体！
      for (const cd of ceilingDebris) {
        if (!cd.done && cd.buildingId === ctx.building.id && cd.level === ctx.level) {
          cd.done = true;
          if (typeof TideWorldSystems !== 'undefined') {
            TideWorldSystems.spawnLoose('carton', cd.x, ctx.baseY + 1.8, cd.z, ctx.scope, 3, 2.2);
          }
          if (typeof WRECK3 !== 'undefined') {
            WRECK3.plume({ x: cd.x, z: cd.z, base: ctx.baseY, y: ctx.baseY + 2.4, scope: ctx.scope }, 'dust', 1.4, 1.5);
          }
          addText(cd.x * T, cd.z * T - 36, '楼上炸穿的碎砖与杂物砸了下来！', '#ffd48a', 16);
        }
      }
    }

    // Shift 冲刺直接撞翻室内货架多米诺或精修大机关
    if (typeof rat !== 'undefined' && rat.dashT > 0) {
      if (activeLandmark && !activeLandmark.used && Math.hypot(activeLandmark.x - rat.x, activeLandmark.y - rat.y) < 1.7 * T) {
        triggerLandmark(activeLandmark, ctx);
        return;
      }
      const hook = PROGRAM_HOOKS[ctx.plan.program];
      if (hook && ctx.plan.objs) {
        for (const o of ctx.plan.objs) {
          if (o.broken || triggeredObjs.has(o) || !hook.kinds.includes(o.kind)) continue;
          const wx = o.x + (o.w || 1) * 0.5, wz = o.y + (o.h || 1) * 0.5;
          if (Math.hypot(wx * T - rat.x, wz * T - rat.y) < 1.35 * T) {
            triggerProgramObject(o, hook, ctx);
            break;
          }
        }
      }
    }
  }

  function reset() {
    clearLandmark();
    lastScopeKey = '';
    ceilingDebris.length = 0;
    runOwner = typeof G !== 'undefined' ? G.pursuit : null;
  }

  return {
    update, reset, offer, use, supportAt, recordCeilingDrop,
    PROGRAM_HOOKS, activeLandmark: () => activeLandmark
  };
})();

if (typeof window !== 'undefined') window.TideIndoorSystems = TideIndoorSystems;
