function indoorEffects({used,mark,recordCeilingDrop}){
  const T=TILE;
  function triggerLandmark(lm, ctx) {
    if (!lm || lm.used) return false;
    lm.used = true;
    const pt = { x: lm.wx, z: lm.wz, base: lm.baseY, y: lm.baseY + 0.5, scope: lm.scope };
    LandmarkModel.pose(lm.mesh);

    if (lm.effect === 'ins_vault') {
      TideWorldSystems.spawnCashRush(lm.wx, lm.baseY, lm.wz, lm.scope, lm, 18);
      TideWorldSystems.triggerElectricShort(lm, lm.wx, lm.baseY, lm.wz, lm.scope, '理赔总服务器进纸短路烧毁！');
      bookIncident('networkOutage', null, { at: pt });
      addText(lm.x, lm.y - 40, '「零拒赔」碎纸雪崩 + 总服务器烧毁！', '#7ee8ff', 17);
    } else if (lm.effect === 'mega_pyramid') {
      TideWorldSystems.spawnLoose('can', lm.wx, lm.baseY, lm.wz, lm.scope, 5, 3.8);
      TideWorldSystems.dropRealFood(lm.x, lm.y, 'soda', 3);
      CITYDAMAGE.addWetZone(pt, 5.2, 22);
      bookIncident('shelfDomino', null, { at: pt });
      addText(lm.x, lm.y - 40, '促销金字塔轰然倒塌！汽水罐滚满整个中庭！', '#ffaa55', 17);
    } else if (lm.effect === 'champagne_tower') {
      TideWorldSystems.spawnLoose('bottle', lm.wx, lm.baseY, lm.wz, lm.scope, 4, 3.4);
      CITYDAMAGE.addOilZone(pt, true, { r: 5.0, scale: 'medium', flammable: false });
      bookIncident('prankBuffet', null, { at: pt });
      addText(lm.x, lm.y - 40, '五层香槟塔全塌了！大堂变超滑酒池！', '#ffe17d', 17);
    } else if (lm.effect === 'suite_flood') {
      CITYDAMAGE.addWetZone(pt, 6.2, 28);
      if (ctx.level > 0) CITYDAMAGE.addCrossFloorLeak(ctx.building.id, ctx.level - 1, lm.wx, lm.wz, 45, true);
      addText(lm.x, lm.y - 40, '套房总阀爆喷！水已经渗穿到楼下了！', '#88ddff', 17);
    } else if (lm.effect === 'fish_tank') {
      CITYDAMAGE.addGeyser(pt, true, 12);
      CITYDAMAGE.addWetZone(pt, 6.5, 25);
      TideWorldSystems.dropRealFood(lm.x, lm.y, 'fish', 5);
      for (const c of G.cats) {
        if (!c.dead && c.floor === G.floor) lureCat(c, lm.x, lm.y, 7);
      }
      bookIncident('hydrantFlood', null, { at: pt });
      addText(lm.x, lm.y - 40, '活鱼池泄洪！满地蹦跳活鱼把猫全引来了！', '#7ee8ff', 17);
    } else if (lm.effect === 'cryo_valve') {
      CITYDAMAGE.addWetZone(pt, 5.5, 24);
      TideWorldSystems.spawnLoose('drum', lm.wx, lm.baseY, lm.wz, lm.scope, 2, 3.2);
      TideWorldSystems.dropRealFood(lm.x, lm.y, 'ice', 2);
      addText(lm.x, lm.y - 40, '冷库阀门爆开！冰雾弥漫且油桶滚满通道！', '#a8f0ff', 17);
    } else if (lm.effect === 'dino_stand') {
      CITYDAMAGE.addDustZone(pt, true, { r: 4.2, scale: 'large', color: 0xe6d4b0, life: 26, flammable: false });
      TideWorldSystems.spawnLoose('crate', lm.wx, lm.baseY, lm.wz, lm.scope, 3, 3.0);
      bookIncident('broken', null, { at: pt });
      addText(lm.x, lm.y - 40, '化石展台震塌！千年灰尘滚滚，千万理赔预定！', '#f0d8a8', 17);
    }
    AU.emit('crash', { x: lm.x, y: lm.y, gain: 0.72 });
    G.shake = Math.max(G.shake || 0, 0.75); G.shakeT = 0.18;
    return true;
  }

  // 执行 16 类室内业态专属家具机制
  function triggerProgramObject(o, hook, ctx) {
    if (o.broken || used(o)) return false;
    mark(o);
    const wx = o.x + (o.w || 1) * 0.5, wz = o.y + (o.h || 1) * 0.5;
    const px = wx * T, py = wz * T;
    const pt = { x: wx, z: wz, base: ctx.baseY, y: ctx.baseY + 0.45, scope: ctx.scope };

    switch (hook.action) {
      case 'network_outage': {
        CITYDAMAGE.addElectricZone(pt, true, { r: 2.8, life: 9, highVoltage: false });
        bookIncident('networkOutage', null, { at: pt });
        for (const n of G.npcs) {
          if (!n.dead && n.floor === G.floor && Math.hypot(n.x - px, n.y - py) < 10 * T) {
            npcStartle(n, 1.0);
            n.bubble = { text: Math.random() < 0.5 ? '我写了一天的文档没保存！！' : '整排电脑都蓝屏了谁咬的线？！', life: 3.4, max: 3.4 };
          }
        }
        addText(px, py - 36, '咬断工位总电源！整排电脑集体蓝屏！', '#7ee8ff', 16);
        break;
      }
      case 'server_short': {
        CITYDAMAGE.addElectricZone(pt, true, { r: 4.5, life: 14, highVoltage: true });
        if (ctx.level > 0) {
          CITYDAMAGE.addFloorBreach(ctx.building.id, ctx.level, wx, wz, 1.45, false);
          recordCeilingDrop(ctx.building.id, ctx.level - 1, wx, wz);
        }
        bookIncident('electricShort', null, { at: pt });
        addText(px, py - 38, '机房服务器连锁短路炸响！天价账单！', '#6be0ff', 17);
        break;
      }
      case 'retail_domino': {
        if (o.kind === 'freezer' || o.kind === 'fridge') {
          CITYDAMAGE.addWetZone(pt, 3.8, 20);
          TideWorldSystems.dropRealFood(px, py, 'ice', 2);
          addText(px, py - 34, '冰柜大开！化冰水洼淹了过道！', '#8ee6ff', 15);
        } else {
          // 货架多米诺：顺带掀翻邻近 3.5m 内的同类货架并滚落刚体和食材！
          let chain = 1;
          for (const other of ctx.plan.objs) {
            if (other === o || other.broken || used(other) || other.kind !== 'shelf') continue;
            const ox = other.x + (other.w || 1) * 0.5, oz = other.y + (other.h || 1) * 0.5;
            if (Math.hypot(ox - wx, oz - wz) <= 3.6) {
              mark(other);
              chain++;
              CITYDAMAGE.damage(other, 6, true, true, { x: ox, z: oz, base: ctx.baseY, scope: ctx.scope });
            }
          }
          CITYDAMAGE.damage(o, 6, false, true, pt);
          TideWorldSystems.spawnLoose('can', wx, ctx.baseY, wz, ctx.scope, Math.min(4, chain + 1), 3.4);
          TideWorldSystems.dropRealFood(px, py, Math.random() < 0.5 ? 'banana' : 'soda', 2);
          bookIncident('shelfDomino', null, { at: pt });
          addText(px, py - 36, '货架多米诺！连倒 ' + chain + ' 排商品滚满地！', '#ffba5a', 16);
        }
        break;
      }
      case 'kitchen_oil': {
        CITYDAMAGE.addOilZone(pt, true, { r: 3.4, scale: 'medium', flammable: false });
        TideWorldSystems.dropRealFood(px, py, Math.random() < 0.5 ? 'chili' : 'fish', 2);
        TideWorldSystems.spawnLoose('bottle', wx, ctx.baseY, wz, ctx.scope, 2, 2.8);
        bookIncident('oilFire', null, { at: pt });
        addText(px, py - 36, '热油/饮品泼满地板！全员打滑！', '#ffae5c', 15);
        break;
      }
      case 'bath_overflow': {
        CITYDAMAGE.addWetZone(pt, 4.6, 28);
        if (ctx.level > 0) {
          CITYDAMAGE.addCrossFloorLeak(ctx.building.id, ctx.level - 1, wx, wz, 42, true);
          addText(px, py - 38, '水漫浴室！已经开始向 ' + ctx.level + 'F 天花板渗水！', '#7ee8ff', 16);
        } else {
          addText(px, py - 34, '水龙头拧爆！一楼地面全淹了！', '#7ee8ff', 15);
        }
        TideWorldSystems.onWetSpread(wx, wz, ctx.baseY, 4.6, ctx.scope, true);
        bookIncident('ceilingLeak', null, { at: pt });
        break;
      }
      case 'gym_chaos': {
        CITYDAMAGE.addDustZone(pt, true, { r: 3.2, scale: 'medium', color: 0xf7e8c8, life: 22, flammable: true });
        TideWorldSystems.spawnLoose('ball', wx, ctx.baseY, wz, ctx.scope, 2, 4.2);
        bookIncident('broken', null, { at: pt });
        addText(px, py - 34, '蛋白粉雾弥漫 + 健身器械满地滚！', '#ffe6b0', 15);
        break;
      }
      case 'medical_spill': {
        CITYDAMAGE.addWetZone(pt, 3.6, 20);
        TideWorldSystems.dropRealFood(px, py, 'glow', 2);
        TideWorldSystems.spawnLoose('bottle', wx, ctx.baseY, wz, ctx.scope, 2, 2.8);
        bookIncident('broken', null, { at: pt });
        addText(px, py - 34, '配药车翻倒！消毒水淌满走廊，滚出荧光试剂！', '#7ef5d8', 15);
        break;
      }
      case 'industrial_valve':
      case 'parking_fuel': {
        if (hook.action === 'parking_fuel' || o.kind === 'tank') {
          CITYDAMAGE.addOilZone(pt, true, { r: 3.8, scale: 'large', flammable: true });
          TideWorldSystems.spawnLoose('drum', wx, ctx.baseY, wz, ctx.scope, 1, 3.2);
          addText(px, py - 36, '燃油管道泄漏！一丁点火星就能轰爆整层！', '#ff9842', 16);
        } else {
          CITYDAMAGE.addGeyser(pt, true, 12);
          if (ctx.level > 0) CITYDAMAGE.addCrossFloorLeak(ctx.building.id, ctx.level - 1, wx, wz, 36, true);
          addText(px, py - 36, '高压水汽阀爆喷！追兵根本靠不近！', '#9eeaff', 15);
        }
        bookIncident('broken', null, { at: pt });
        break;
      }
      case 'school_chalk': {
        CITYDAMAGE.addDustZone(pt, true, { r: 3.2, scale: 'small', color: 0xdff4eb, life: 20, flammable: false });
        TideWorldSystems.spawnLoose('carton', wx, ctx.baseY, wz, ctx.scope, 2, 2.6);
        addText(px, py - 34, '漫天粉笔灰！师生全在疯狂咳嗽！', '#e6f7f0', 14);
        break;
      }
      case 'vent_drop': {
        if (ctx.level > 0 && CITYGAME.dropFloor) {
          CITYGAME.dropFloor(wx, wz);
        } else {
          CITYDAMAGE.addWetZone(pt, 3.0, 14);
          addText(px, py - 34, '天台水箱放水了！', '#88ddff', 14);
        }
        break;
      }
      default: {
        addNoise(28, px, py);
        for (const n of G.npcs) {
          if (!n.dead && n.floor === G.floor && Math.hypot(n.x - px, n.y - py) < 12 * T) npcStartle(n, 1.0);
        }
        bookIncident('broken', null, { at: pt });
        addText(px, py - 34, '大堂警报响彻全层！人群乱成一团！', '#ffd87a', 15);
      }
    }
    AU.emit('crash', { x: px, y: py, gain: 0.6 });
    G.shake = Math.max(G.shake || 0, 0.42); G.shakeT = 0.10;
    return true;
  }
  return {triggerLandmark,triggerProgramObject};
}
