// 设施的单次效果。水、电、粉尘等持续影响统一交给环境与破坏系统。
function fixtureActions({tell,sfxAt,bookClaim,queueRepair,spawnCashRush,dropRealFood,spawnLoose,addAttract,
                        evacScopes,currentBase,currentScope,onWetSpread}){
  const T=TILE,now=()=>G.t;
  const {ACTIVITY_PROFILE,foodForCityAct}=WorldActivities;
  function triggerElectricShort(rec, wx, baseY, wz, scope, reason = '电器短路漏电！') {
    if(rec.shorted)return false;
    rec.shorted=true;
    const pt = { x: wx, z: wz, base: baseY, y: baseY + 0.45, scope };
    const isLarge = (rec.type === 'atm' || rec.variant?.key === 'reboot' || rec.type === 'vending' || rec.type === 'server' || rec.highVoltage);
    const highVoltage = !!((rec.variant?.key === 'reboot' || rec.type === 'server' || rec.highVoltage));
    CITYDAMAGE.addElectricZone(pt, true, { r: isLarge ? 3.8 : 2.6, life: isLarge ? 13 : 9, tripRadius: 28, highVoltage });
    WRECK3.scatter(pt, 'fire', 9, 1.05);
    sfxAt('spark', wx * T, wz * T, 0.72);
    const fee = bookClaim('electricShort', reason, rec, wx, baseY, wz, scope);
    tell(wx * T, wz * T, reason + (fee ? ' ' + fee : ''), '#7ee8ff', 16);
    queueRepair(rec, 'electric', '电路抢修', 5.2);
    return true;
  }

  // 强风吹飞附近屎迹/粉尘/猫/轻刚体
  function triggerGust(wx, baseY, wz, scope, rec) {
    const px = wx * T, py = wz * T;
    const dirA = Math.atan2(py - rat.y, px - rat.x);
    let blown = 0;
    for (const p of G.poops) {
      if (!p || p.floor !== G.floor) continue;
      if (Math.hypot(p.x - px, p.y - py) < 4.5 * T) {
        p.x += Math.cos(dirA) * 2.4 * T;
        p.y += Math.sin(dirA) * 2.4 * T;
        p.r = Math.min(48, (p.r || 20) * 1.35);
        p.smear = Math.max(p.smear || 0, 0.9);
        blown++;
      }
    }
    for (const c of G.cats) {
      if (c.floor !== G.floor || c.dead) continue;
      if (Math.hypot(c.x - px, c.y - py) < 5.5 * T) {
        c.stun = Math.max(c.stun || 0, 1.35);
        const a = Math.atan2(c.y - py, c.x - px);
        if (CONTACT3.ready) CONTACT3.move(c, Math.cos(a) * 65, Math.sin(a) * 65, 13);
        else { c.x += Math.cos(a) * 65; c.y += Math.sin(a) * 65; }
      }
    }
    {
      for (const o of TideDynamics.nearProps(wx, baseY, wz, 4.5, scope)) {
        const a = Math.atan2(o.z - wz, o.x - wx);
        TideDynamics.impulse(o, Math.cos(a) * 4.2, 1.6, Math.sin(a) * 4.2, 7, true, false);
      }
    }
    tell(px, py, blown ? '强风把污迹吹得满墙满地都是！' : '呼——狂风卷起满地碎屑！', '#a8e6ff', 15);
    if (blown) bookClaim('prankFan', '强风吹散污物污染周边', rec, wx, baseY, wz, scope);
  }

  // 主入口：响应 CITYACT 按 E 交互（同时兼容 Shift 冲撞传入 mode='dash'）
  function onCityActUse(rec, opts = {}) {
    if (!rec || rec.broken) return null;
    const mode = opts.mode || 'use';
    const scope = rec.indoor ? currentScope() : 'street';
    const baseY = rec.indoor ? currentBase() : (rec.baseY || 0);
    const wx = rec.px / T, wz = rec.py / T;
    const pt = { x: wx, z: wz, base: baseY, y: baseY + 0.4, scope };

    // 已经坏掉且正在等 NPC 修理的战术设备：按真实逻辑不再凭空生效！
    if (rec.shorted) {
      tell(rec.px, rec.py, '已经短路烧坏了，等市政/维修员来修', '#9bc7e6', 13);
      return { msg: '已短路损坏 · 等待维修' };
    }
    if (rec.sprinklered && rec.type === 'fireCabinet') {
      tell(rec.px, rec.py, '喷淋已经全开了，正满层下雨呢！', '#88ddff', 13);
      return { msg: '喷淋运行中' };
    }

    // 1) 57 种商店/室内活动台
    if (rec.type === 'activity') {
      const k = rec.variant?.key || '';
      const prof = ACTIVITY_PROFILE[k] || { proto: 'knock', scale: 'small', loose: 'carton', label: rec.label };
      const wetHere = CITYDAMAGE.wetAt(wx, wz, baseY, scope);

      if (prof.proto === 'water') {
        CITYDAMAGE.addWetZone(pt, prof.scale === 'medium' ? 4.2 : 2.8, 18);
        if (rec.indoor && G.inBuilding?.level > 0) {
          CITYDAMAGE.addCrossFloorLeak(G.inBuilding.id, G.inBuilding.level - 1, wx, wz, 28, true);
        }
        if (prof.food) dropRealFood(rec.px, rec.py, prof.food, 1);
        onWetSpread(wx, wz, baseY, 4.2, scope, true);
        bookClaim('broken', prof.label, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '拖干积水', 3.4);
        tell(rec.px, rec.py, prof.label, '#84dbff', 14);
        return { msg: prof.label };
      }

      if (prof.proto === 'dust') {
        CITYDAMAGE.addDustZone(pt, true, { r: prof.scale === 'medium' ? 3.2 : 2.2, scale: prof.scale, color: prof.color, life: 24, flammable: !!prof.flammable });
        if (prof.food) dropRealFood(rec.px, rec.py, prof.food, mode === 'dash' ? 2 : 1);
        bookClaim('broken', prof.label, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '清扫粉尘', 3.6);
        tell(rec.px, rec.py, prof.label, '#fff0c8', 14);
        return { msg: prof.label };
      }

      if (prof.proto === 'oil') {
        CITYDAMAGE.addOilZone(pt, true, { r: prof.scale === 'medium' ? 3.2 : 2.3, scale: prof.scale, flammable: !!prof.flammable });
        if (prof.food) dropRealFood(rec.px, rec.py, prof.food, mode === 'dash' ? 2 : 1);
        bookClaim('broken', prof.label, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '清理油污', 4.0);
        tell(rec.px, rec.py, prof.label, '#ffbe6b', 14);
        return { msg: prof.label };
      }

      if (prof.proto === 'cash') {
        if (rec.cashDrained) {
          tell(rec.px, rec.py, '点钞机已经吐空了', '#a8d6b4', 13);
          return { msg: '钞票已吐空' };
        }
        rec.cashDrained = true;
        spawnCashRush(wx, baseY, wz, scope, rec, 16);
        queueRepair(rec, 'cleanup', '收拾散落钞票', 4.5);
        return { msg: prof.label };
      }

      if (prof.proto === 'electric' || prof.proto === 'paper_elec') {
        if (mode === 'dash' || wetHere > 0.35 || rec.bashed) {
          triggerElectricShort(rec, wx, baseY, wz, scope, rec.name + '短路冒火花！');
          return { msg: rec.name + '短路漏电！' };
        }
        rec.bashed = true; // 下次再撞或泼水直接短路
        if (prof.proto === 'paper_elec') {
          spawnLoose('carton', wx, baseY, wz, scope, 1, 2.0);
          bookClaim(k === 'copy' ? 'prankCopy' : 'broken', prof.label, rec, wx, baseY, wz, scope);
          for (const n of G.npcs) {
            if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 6 * T) npcStartle(n, 0.8);
          }
          queueRepair(rec, 'cleanup', '整理散落单据', 3.2);
        } else {
          triggerElectricShort(rec, wx, baseY, wz, scope, prof.label);
        }
        tell(rec.px, rec.py, prof.label, '#9ad8ff', 14);
        return { msg: prof.label };
      }

      if (prof.proto === 'gust') {
        triggerGust(wx, baseY, wz, scope, rec);
        return { msg: prof.label };
      }

      if (prof.proto === 'crowd' || prof.proto === 'alarm') {
        addNoise(prof.proto === 'alarm' ? 32 : 24, rec.px, rec.py);
        if (prof.proto === 'alarm') {
          if (rec.indoor) evacScopes.set(scope, now() + 14);
          for (const n of G.npcs) {
            if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 12 * T) npcPanic(n, 1, true);
          }
        } else {
          addAttract(wx, wz, scope, 'music', 15, 12, prof.label);
          for (const c of G.cats) {
            if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 14 * T) lureCat(c, rec.px, rec.py, 5);
          }
        }
        bookClaim('broken', prof.label, rec, wx, baseY, wz, scope);
        tell(rec.px, rec.py, prof.label, '#ffd978', 15);
        return { msg: prof.label };
      }

      if (prof.proto === 'food') {
        const cnt = mode === 'dash' ? 3 : 1;
        dropRealFood(rec.px, rec.py, prof.food || 'cheese', cnt);
        if (mode === 'dash') {
          spawnLoose('can', wx, baseY, wz, scope, 2, 2.8);
          bookClaim('stallCrash', '撞翻' + rec.name, rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '收拾货台', 3.8);
        } else {
          bookClaim('broken', prof.label, rec, wx, baseY, wz, scope);
        }
        tell(rec.px, rec.py, prof.label, '#ffdf85', 14);
        return { msg: prof.label };
      }

      // knock（物理推倒 + 真刚体 + 计入理赔 + NPC收拾）
      spawnLoose(prof.loose || 'carton', wx, baseY, wz, scope, mode === 'dash' ? 2 : 1, 2.6);
      if (prof.food) dropRealFood(rec.px, rec.py, prof.food, 1);
      if (k === 'wrap') {
        CITYDAMAGE.addWetZone(pt, 2.4, 12);
      }
      bookClaim('broken', prof.label, rec, wx, baseY, wz, scope);
      queueRepair(rec, 'cleanup', '扶起并整理' + rec.name, 3.5);
      tell(rec.px, rec.py, prof.label, '#ffd48a', 14);
      return { msg: prof.label };
    }

    // 2) 室外 / 室内高频标准设施
    switch (rec.type) {
      case 'hydrant': {
        if (rec.flooding) {
          tell(rec.px, rec.py, '消防栓还在狂喷！水洼已经漫到路上了', '#84dbff', 13);
          return { msg: '消防栓持续喷涌中' };
        }
        rec.flooding = true;
        CITYDAMAGE.addGeyser(pt, true, 16);
        CITYDAMAGE.addWetZone(pt, 6.2, 24);
        onWetSpread(wx, wz, baseY, 6.2, scope, true);
        G.washT = Math.max(G.washT || 0, 8);
        const fee = bookClaim('hydrantFlood', '拧爆街头消防栓', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'hydrant', '关闭消防栓阀门', 4.6);
        tell(rec.px, rec.py, '消防栓爆喷！路面水滑且冲飞追兵！' + (fee ? ' ' + fee : ''), '#7ee8ff', 16);
        return { msg: '消防栓爆喷 · 路面水滑' };
      }

      case 'waterDispenser': {
        rat.stamina = Math.min(CFG.staminaMax, (rat.stamina || 0) + 28);
        if (mode === 'dash' || rec.bashed) {
          CITYDAMAGE.addWetZone(pt, 3.4, 18);
          if (rec.indoor && G.inBuilding?.level > 0) {
            CITYDAMAGE.addCrossFloorLeak(G.inBuilding.id, G.inBuilding.level - 1, wx, wz, 28, true);
          }
          onWetSpread(wx, wz, baseY, 3.4, scope, true);
          spawnLoose('bucket', wx, baseY, wz, scope, 1, 2.2);
          bookClaim('broken', '撞翻饮水机水桶溢水', rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '扶起饮水机并拖地', 3.8);
          tell(rec.px, rec.py, '饮水机撞翻！满地积水！', '#84dbff', 15);
          return { msg: '饮水机打翻积水' };
        }
        rec.bashed = true;
        CITYDAMAGE.addWetZone(pt, 2.0, 10);
        tell(rec.px, rec.py, '咕嘟咕嘟喝水回体力 · 水撒了一滩', '#84dbff', 13);
        return { msg: '回体力并洒出水洼' };
      }

      case 'atm': {
        if (mode === 'dash' || (CITYDAMAGE.wetAt(wx, wz, baseY, scope) > 0.35)) {
          triggerElectricShort(rec, wx, baseY, wz, scope, 'ATM 受潮撞击短路漏电！');
          if (!rec.cashDrained) { rec.cashDrained = true; spawnCashRush(wx, baseY, wz, scope, rec, 20); }
          return { msg: 'ATM 短路并狂吐钞票！' };
        }
        if (rec.cashDrained) {
          tell(rec.px, rec.py, 'ATM 钞箱空了，等运钞/维修员来补', '#9bc7e6', 13);
          return { msg: 'ATM 钞箱已空' };
        }
        rec.cashDrained = true;
        spawnCashRush(wx, baseY, wz, scope, rec, 18);
        queueRepair(rec, 'electric', '检修ATM并回收散落钞票', 5.4);
        return { msg: 'ATM 疯吐钞票引发路人疯抢！' };
      }

      case 'fireCabinet': {
        if (rec.indoor) {
          rec.sprinklered = true;
          CITYDAMAGE.addSprinklerZone(pt, true, { r: 12, life: 18, buildingId: G.inBuilding?.id, level: G.inBuilding?.level ?? 0 });
          evacScopes.set(scope, now() + 18);
          for (const n of G.npcs) {
            if (!n.dead && n.floor === G.floor) npcPanic(n, 1, true);
          }
          const fee = bookClaim('fireSprinkler', '拉响楼层火警触发全层喷淋', rec, wx, baseY, wz, scope);
          queueRepair(rec, 'hydrant', '复位消防报警与关闭喷淋', 5.5);
          tell(rec.px, rec.py, '火警拉响！全层喷淋开启 + 人群疏散！' + (fee ? ' ' + fee : ''), '#ff7b54', 16);
          return { msg: '全层消防喷淋开启！' };
        }
        spawnLoose('can', wx, baseY, wz, scope, 2, 2.5);
        bookClaim('broken', '破坏室外消防箱', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '整理消防箱', 3.5);
        return { msg: '消防箱弹开' };
      }

      case 'trash':
      case 'plantPot': {
        if (rec.toppled) {
          tell(rec.px, rec.py, '已经翻倒了，正等保洁来收拾', '#c9bda6', 12);
          return { msg: '已翻倒 · 等待保洁' };
        }
        rec.needsNpcRepair = true;
        const looseKind = rec.type === 'trash' ? 'can' : 'bucket';
        spawnLoose(looseKind, wx, baseY, wz, scope, 2, 2.8);
        if (rec.type === 'trash') {
          spawnLoose('bottle', wx, baseY, wz, scope, 1, 2.4);
          const f = foodForCityAct(rec);
          if (f) dropRealFood(rec.px, rec.py, f, 1);
          if (!rec.indoor) {
            const ob = CITYDAMAGE.addFallenObstacle(pt, true, { r: 1.15, heavy: false, life: 140 });
            rec.obstacleId = ob.id;
          }
        }
        bookClaim('broken', '撞翻' + rec.name, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '扶起并清扫' + rec.name, 3.4);
        addNoise(18, rec.px, rec.py);
        for (const n of G.npcs) {
          if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 4.5 * T) {
            if (n.kind === 'staff' || n.kind === 'guard' || n.siteWorker || n.persona?.mop) continue;
            npcStartle(n, 0.9);
          }
        }
        return { msg: rec.name + '翻倒一地狼藉！' };
      }

      case 'cone':
      case 'barrier': {
        if (rec.toppled) return { msg: '路障已移位' };
        rec.needsNpcRepair = true;
        spawnLoose(rec.type === 'cone' ? 'cone' : 'crate', wx, baseY, wz, scope, rec.type === 'barrier' ? 2 : 1, 3.6);
        if (!rec.indoor) {
          const ob = CITYDAMAGE.addFallenObstacle(pt, true, { r: rec.type === 'barrier' ? 1.85 : 1.1, heavy: rec.type === 'barrier', life: 160 });
          rec.obstacleId = ob.id;
        }
        bookClaim('broken', '踢飞' + rec.name + '阻挡通道', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '重新摆好' + rec.name, 3.2);
        tell(rec.px, rec.py, rec.type === 'barrier' ? '路障被撞上车道！来车要急刹打滑！' : '路锥滚出去了！', '#ffaa55', 14);
        return { msg: '已滚出挡路' };
      }

      case 'bike': {
        rec.needsNpcRepair = true;
        if (!rec.indoor) {
          const ob = CITYDAMAGE.addFallenObstacle(pt, true, { r: 1.55, heavy: false, life: 150 });
          rec.obstacleId = ob.id;
        }
        addAttract(wx, wz, scope, 'bell', 14, 7, '车铃叮当乱响');
        for (const c of G.cats) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 13 * T) lureCat(c, rec.px, rec.py, 4.5);
        }
        bookClaim('broken', '撞倒路边共享单车', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '扶起共享单车', 3.0);
        return { msg: '车铃狂响 · 单车倒地挡路' };
      }

      case 'vending':
      case 'vendingIndoor':
      case 'foodStall':
      case 'coffeeCounter': {
        const wetHere = CITYDAMAGE.wetAt(wx, wz, baseY, scope);
        if (wetHere > 0.35 && rec.type !== 'foodStall') {
          triggerElectricShort(rec, wx, baseY, wz, scope, rec.name + '进水短路漏电！');
          return { msg: rec.name + '进水短路！' };
        }
        const f = foodForCityAct(rec);
        if (rec.variant?.key === 'umbrella') {
          rat.hidden = Math.max(rat.hidden || 0, 5.0);
          G.quietT = Math.max(G.quietT || 0, 8.0);
          tell(rec.px, rec.py, '撑起应急伞 · 潜行隐蔽！', '#d3b8ff', 14);
          return { msg: '应急伞隐蔽' };
        }
        const count = mode === 'dash' ? 3 : 1;
        if (f) dropRealFood(rec.px, rec.py, f, count);
        if (rec.type === 'coffeeCounter' || rec.type === 'foodStall') {
          rat.stamina = Math.min(CFG.staminaMax, (rat.stamina || 0) + 18);
        }
        if (mode === 'dash') {
          spawnLoose(rec.type === 'foodStall' ? 'bottle' : 'can', wx, baseY, wz, scope, 3, 3.2);
          if (rec.type === 'foodStall') {
            CITYDAMAGE.addOilZone(pt, true, { r: 2.5, scale: 'small', flammable: false });
          }
          bookClaim('stallCrash', '猛撞' + rec.name + '震落一地货', rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '收拾散落货品', 4.0);
          for (const n of G.npcs) {
            if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 6 * T) npcStartle(n, 1.0);
          }
          tell(rec.px, rec.py, '咣当！撞出一整批' + (FOOD[f]?.name || '食材') + '！', '#ffd56a', 15);
        } else {
          tell(rec.px, rec.py, '顺走了一份' + (FOOD[f]?.name || '补给') + '！', '#ffe694', 13);
        }
        return { msg: '掉出真实食材' };
      }

      case 'phone': {
        addAttract(wx, wz, scope, 'phone', 18, 12, '电话亭铃声大作');
        addNoise(20, rec.px, rec.py);
        for (const c of G.cats) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 13 * T) lureCat(c, rec.px, rec.py, 4.5);
        }
        tell(rec.px, rec.py, '叮铃铃——附近路人和猫正循声走来接电话！', '#ffe08a', 14);
        return { msg: '铃声引来路人与猫' };
      }

      case 'piano': {
        addAttract(wx, wz, scope, 'music', 20, 14, '街头独奏');
        addNoise(26, rec.px, rec.py);
        for (const c of G.cats) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 15 * T) lureCat(c, rec.px, rec.py, 5.5);
        }
        tell(rec.px, rec.py, '叮咚乱弹一曲！路人停步围观，猫也凑过来了！', '#ffe8a8', 14);
        return { msg: '吸引人群围观与猫' };
      }

      case 'powerBank': {
        const wetHere = CITYDAMAGE.wetAt(wx, wz, baseY, scope);
        if (mode === 'dash' || wetHere > 0.35 || rec.bashed) {
          triggerElectricShort(rec, wx, baseY, wz, scope, '充电宝机柜过载短路漏电！');
          return { msg: '充电宝机柜短路！' };
        }
        rec.bashed = true;
        rat.dashCd = 0;
        rat.stamina = CFG.staminaMax;
        tell(rec.px, rec.py, '满电蓄能！体力回满、冲刺立刻就绪！', '#8cffb5', 14);
        return { msg: '满电回满体力' };
      }

      case 'parcel':
      case 'drawerUnit':
      case 'mailbox':
      case 'newsstand':
      case 'newsRack': {
        spawnLoose(rec.type === 'parcel' ? 'carton' : 'can', wx, baseY, wz, scope, mode === 'dash' ? 2 : 1, 2.5);
        const f = foodForCityAct(rec);
        if (f) dropRealFood(rec.px, rec.py, f, 1);
        if (mode === 'dash' || rec.type === 'parcel' || rec.type === 'newsstand') {
          bookClaim('broken', '弄乱' + rec.name, rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '整理' + rec.name, 3.2);
        }
        return { msg: f ? '翻出' + FOOD[f].name + '与包裹！' : '散落一地' };
      }

      case 'busStop':
        if(opts.earned)G.quietT=Math.max(G.quietT,5);
        break;
      case 'manhole':
      case 'doorButton':
      case 'elevatorButton':
        if(opts.earned)CityFixtures.signal(rec.type,rec.px,rec.py);
        break;
      case 'deskBell': {
        addAttract(wx, wz, scope, 'bell', 14, 9, '前台狂按铃');
        addNoise(22, rec.px, rec.py);
        for (const c of G.cats) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 13 * T) lureCat(c, rec.px, rec.py, 4.5);
        }
        return { msg: '铃声引来值班员和猫' };
      }
    }
    return null;
  }
  return {triggerElectricShort,onCityActUse};
}
