// 阶段一 + 阶段二 + 阶段三综合自动化验证（由 tools/checks/verify_wildlife.cjs 加载执行）
(() => {
  'use strict';
  const T = TILE;
  const setRat = (wx, wz) => Object.assign(rat, {
    x: wx * T, y: wz * T, ang: 0, vx: 0, vy: 0,
    jumpY: 0, jumpVy: 0, onCar: false, onPlatform: false, ride: null, underCover: false, dashT: 0
  });
  const stepAll = (frames = 1, dt = 1 / 60) => {
    for (let i = 0; i < frames; i++) {
      G.t += dt;
      CITYDAMAGE.update(dt);
      TideFire.tick(dt);
      TideWorldSystems.update(dt);
      TideStreetEcology.update(dt);
      TideSewer.update(dt);
      TideIndoorSystems.update(dt);
      for (const n of G.npcs) TideWorldSystems.moveNpc(n, dt, false);
    }
  };

  function run() {
    R3.init();
    G3.started = true; G3.paused = false;
    Object.assign(G, {
      running: true, over: false, t: 10, floor: 0, inBuilding: null, inHole: false, fall: false,
      poops: [], npcs: [], owners: [], items: [], cats: [], foods: [], cars: [], fires: [], news: [],
      killfeed: [], parts: [], texts: [], rings: [], total: 0, chain: 0, evt: null, quest: null,
      washT: 0, quietT: 0, weather: { rain: 0, wetness: 0, wind: { x: 0, y: 0 } }
    });
    Object.assign(rat, {
      hero: 'rat', stairway: null, deck: null, pushed: null, spray: null, charging: false,
      dashT: 0, slipT: 0, hidden: 0, gut: 100, stamina: 100, inv: 0
    });

    PURSUIT.reset(); Evidence.reset(); CITYDAMAGE.reset(); TideDynamics.reset();
    TideWorldSystems.reset(); TideStreetEcology.reset(); TideSewer.reset(); TideIndoorSystems.reset();
    const sc = R3.scene;
    FX3.init(sc, new THREE.PerspectiveCamera());
    CITYACT.init(sc, CITY3D);

    // =========================================================================
    // 阶段一验证：真实水/电/粉尘/油连锁 + 钞票人墙 + NPC 收拾/维修闭环
    // =========================================================================
    assert.ok(Object.keys(TideWorldSystems.ACTIVITY_PROFILE).length >= 50, '57 种商店操作台已完整映射至真实系统原型');

    // 1.1 消防栓喷泉 + 水洼蔓延 -> 附近 ATM 短路导电 + 产生真实理赔
    const hydRec = { id: 't-hyd', type: 'hydrant', name: '消防栓', label: '拧开消防栓', px: 160 * T, py: 82 * T, baseY: 0, indoor: false, variant: { key: 'spray' }, parts: {} };
    const atmRec = { id: 't-atm', type: 'atm', name: 'ATM', label: '取点现金', px: 162.5 * T, py: 82 * T, baseY: 0, indoor: false, variant: { key: 'cash' }, parts: {} };
    CITYACT.outdoorRecs().push(hydRec, atmRec);
    setRat(160, 82);
    const lossBefore = G.pursuit.loss;
    TideWorldSystems.onCityActUse(hydRec);
    assert.ok(CITYDAMAGE.stats().geysers >= 1, '消防栓生成真实 geyser');
    assert.ok(hydRec.needsNpcRepair, '消防栓进入等待 NPC 关阀状态');
    assert.ok(atmRec.shorted, '水洼蔓延自动触发相邻 ATM 短路导电');
    assert.ok(CITYDAMAGE.stats().electricZones >= 1, '生成真实 electricZone');
    assert.ok(G.pursuit.loss > lossBefore + 1000, '消防栓+短路真实计入理赔定损');

    // 1.2 粉尘/食用油/易燃物分级与火焰平衡验证
    // (a) 不可燃食用油与粉笔灰：接触明火/辣椒屎绝不引燃
    const boilRec = { id: 't-boil', type: 'activity', name: '火锅台', label: '掀翻火锅', px: 168 * T, py: 82 * T, baseY: 0, indoor: false, variant: { key: 'boil', effect: 'oil' }, parts: {} };
    const chalkRec = { id: 't-chk', type: 'activity', name: '粉笔槽', label: '掀翻粉笔槽', px: 166 * T, py: 82 * T, baseY: 0, indoor: false, variant: { key: 'chalk', effect: 'dust' }, parts: {} };
    setRat(168, 82);
    TideWorldSystems.onCityActUse(boilRec);
    TideWorldSystems.onCityActUse(chalkRec);
    const firesBeforeNonFlam = G.fires.length;
    G.poops.push({ x: 168 * T, y: 82 * T, type: 'chili', floor: 0, fromRat: true, fresh: 1, r: 24, life: 0 });
    G.poops.push({ x: 166 * T, y: 82 * T, type: 'chili', floor: 0, fromRat: true, fresh: 1, r: 24, life: 0 });
    stepAll(20);
    assert.equal(G.fires.length, firesBeforeNonFlam, '食用油和粉笔灰遇辣椒屎绝不引燃');

    // (b) 有机面粉粉尘：辣椒屎按 20% 概率判定，明火必闪燃（中等规模，不引发大爆炸）
    const flourRec = { id: 't-fl', type: 'activity', name: '面粉袋', label: '咬破面粉袋', px: 170 * T, py: 82 * T, baseY: 0, indoor: false, variant: { key: 'flour', effect: 'dust' }, parts: {} };
    setRat(170, 82);
    TideWorldSystems.onCityActUse(flourRec);
    assert.ok(CITYDAMAGE.stats().dustZones >= 1, '面粉袋生成真实 dustZone');
    const origRand = Math.random;
    const lossBeforeDustMiss = G.pursuit.loss;
    try {
      Math.random = () => 0.20; // 边界值不命中
      G.poops.push({ x: 170.5 * T, y: 82 * T, type: 'chili', floor: 0, fromRat: true, fresh: 1, r: 24, life: 0 });
      stepAll(15);
      assert.equal(G.pursuit.loss, lossBeforeDustMiss, '辣椒屎未命中 20% 概率时不引燃面粉云');
      Math.random = () => 0.19999; // 略低于 20% 时命中
      stepAll(15);
      assert.equal(G.pursuit.loss, lossBeforeDustMiss, "同一坨辣椒屎未命中后不会逐帧重试");
      G.poops.push({ x: 170.2 * T, y: 82 * T, type: 'chili', floor: 0, fromRat: true, fresh: 1, r: 24, life: 0 });
      stepAll(25);
      assert.ok(G.pursuit.loss > lossBeforeDustMiss, '辣椒屎命中 20% 概率时触发面粉云闪燃并入账');
    } finally {
      Math.random = origRand;
    }

    // (c) 车辆纯冲撞不爆炸，咬破油箱漏油 + 辣椒屎引燃
    const legacyCar = { x: 178 * T, y: 82 * T, w: 4.2 * T, h: 1.9 * T, dir: 0, speed: 0, deckY: 0, crashed: true, burning: 0, exploded: false, dead: false };
    G.cars.push(legacyCar);
    setRat(178, 82);
    const uOffer = TrafficContact.underCarOffer();
    assert.ok(uOffer && /漏油/.test(uOffer.label), '车底破坏提示为咬破油箱漏油');
    TrafficContact.sabotageUnderCar(uOffer.ref);
    assert.equal(legacyCar.fuelLeaking, true, '咬破油箱后标记漏油而非立刻起火爆炸');
    assert.equal(legacyCar.burning, 0, '咬破油箱当下不直接自燃');
    G.poops.push({ x: 178 * T, y: 82 * T, type: 'chili', floor: 0, fromRat: true, fresh: 1, r: 24, life: 0 });
    stepAll(25);
    assert.ok(legacyCar.burning > 0 || legacyCar.exploded, '咬破油箱后拉辣椒屎成功引燃车辆');
    G.cars.length = 0;

    // (d) 少数带红煤气罐的夜宵摊：纯冲撞不炸，仅遇明火引爆
    const vigMap = TideStreetEcology.activeVignettes();
    const fakeNight = {
      key: 'test-night', kind: 'night_stall',
      def: { name: '大排档夜宵摊', label: '掀翻', food: 'chili', effect: 'oil', claim: 680, loose: [], platforms: [] },
      tx: 186, tz: 82, wx: 186.5, wz: 82.5, x: 186.5 * T, y: 82.5 * T, baseY: 0, yaw: 0,
      group: new THREE.Group(), counter: StallModels.build('night_stall'), gasMesh: StallModels.gas(),
      hasGasCylinder: true, gasExploded: false,
      platforms: [], disturbed: false, broken: false, looseSpawned: true
    };
    fakeNight.group.add(fakeNight.counter, fakeNight.gasMesh);
    const upright = fakeNight.counter.geometry;
    vigMap.set('test-night', fakeNight);
    setRat(186.5, 82.5);
    rat.dashT = 0.25;
    stepAll(10);
    rat.dashT = 0;
    assert.ok(fakeNight.disturbed && fakeNight.counter.geometry !== upright, '碰撞后柜台应已翻倒');
    assert.equal(fakeNight.gasExploded, false, '纯冲撞带红煤气罐夜宵摊绝不引爆');
    TideFire.light({ x: 186.5, z: 82.5, base: 0, scope: 'street' }, 18, true);
    stepAll(5);
    assert.equal(fakeNight.gasExploded, true, '带红煤气罐夜宵摊被真实明火烤到时成功引爆');
    vigMap.delete('test-night');
    G.fires.length = 0;

    // 1.3 ATM 钞票疯抢 -> 附近路人主动跑来抢钱形成人墙
    const atm2 = { id: 't-atm2', type: 'atm', name: 'ATM', label: '取点现金', px: 225.5 * T, py: 87.5 * T, baseY: 0, indoor: false, variant: { key: 'cash' }, parts: {} };
    setRat(225.5, 87.5);
    const ped1 = spawnNPC('walker', 230, 87);
    const ped2 = spawnNPC('shopper', 220, 87);
    // 第三人隔着一排实体障碍，接到同一任务也不能穿过去。
    const behindWall=spawnNPC('walker',225,92);
    G.npcs.push(ped1,ped2,behindWall);
    const d1Before = Math.hypot(ped1.x - atm2.px, ped1.y - atm2.py);
    TideWorldSystems.onCityActUse(atm2);
    assert.ok(TideWorldSystems.stats().cashPiles >= 1, 'ATM 生成真实钞票堆');
    stepAll(45);
    const d1After = Math.hypot(ped1.x - atm2.px, ped1.y - atm2.py);
    assert.ok(d1After < d1Before - 15, '路人被钞票吸引主动跑向钞票堆形成人墙');

    assert.ok(behindWall._wsCash && behindWall.y>=92*T+12 && !isBlockedAt(behindWall.x,behindWall.y,12),
      '被钞票吸引时仍遵守行人碰撞半径');

    // 1.4 垃圾桶翻倒 + 真刚体 + NPC 走来真实扶起恢复（非自动神奇复原）
    const trashRec = { id: 't-tr', type: 'trash', name: '垃圾桶', label: '撞翻垃圾桶', px: 246.5 * T, py: 92.5 * T, baseY: 0, indoor: false, variant: { key: 'bin' }, parts: {} };
    setRat(246.5, 92.5);
    const cleaner = spawnNPC('staff', 248, 92);
    G.npcs.push(cleaner);
    TideWorldSystems.onCityActUse(trashRec);
    assert.ok(trashRec.needsNpcRepair, '垃圾桶标记需 NPC 收拾');
    assert.ok(TideWorldSystems.stats().spawnedLoose >= 1, '翻倒垃圾桶生成真 Jolt 刚体');
    assert.ok(CITYDAMAGE.stats().fallenObstacles >= 1, '倒地设施登记为车流障碍');
    stepAll(260); // ~4.3s 足够 staff 走到并扶起
    assert.equal(trashRec.needsNpcRepair, false, 'NPC 真实走过去完成扶起收拾，恢复设施');

    // =========================================================================
    // 阶段二验证：微场景聚落流式生成 + 跳跃立体平台支撑 + 桌底隐蔽
    // =========================================================================
    setRat(150, 82); // 骑楼街市（烟火密集区）
    stepAll(30);
    const ecoStats = TideStreetEcology.stats();
    assert.ok(ecoStats.activeVignettes >= 1, '街头流式生成微场景聚落 (got ' + ecoStats.activeVignettes + ')');
    const firstVig = TideStreetEcology.activeVignettes().values().next().value;
    // 验证雨棚/桌台跳跃支撑
    const awningPl = firstVig.platforms[firstVig.platforms.length - 1];
    const sup = TideStreetEcology.supportAt(awningPl.x, awningPl.z, firstVig.baseY, awningPl.top + 0.05, -0.5);
    assert.ok(sup && Math.abs(sup.top - awningPl.top) < 0.05, '支持鼠视角跳上摊位台面/雨棚平台');
    const topFood=firstVig.food||ItemStore.dropFood({x:awningPl.x*T,y:awningPl.z*T,floor:0,
      deckY:awningPl.base+awningPl.top,type:'cheese'});
    setRat(awningPl.x,awningPl.z);
    updateFoods(1/60);
    assert.ok(G.foods.includes(topFood),'站在雨棚下不能隔着平台吃到高处的食物');
    rat.jumpY=sup.top;updateFoods(1/60);
    assert.ok(!G.foods.includes(topFood),'跳到同一平台后可以进食');
    assert.equal(eat(topFood,G.foods.indexOf(topFood)),false,'失效的拾取不能再次进食');
    rat.jumpY=0;

    const bucket=TideDynamics.spawn('eco/bucket','bucket',firstVig.wx,firstVig.baseY,firstVig.wz,'street');
    TideDynamics.release(bucket);
    assert.ok(!bucket.broken&&!bucket.poured,'卸载摊位不会打碎水桶或洒水');
    const restored=TideDynamics.spawn('eco/bucket','bucket',firstVig.wx,firstVig.baseY,firstVig.wz,'street');
    TideDynamics.destroy(restored);
    assert.ok(restored.broken&&restored.poured,'重新加载后打碎水桶才洒水');
    assert.ok(!TideDynamics.spawn('eco/bucket','bucket',firstVig.wx,firstVig.baseY,firstVig.wz,'street'),
      '已毁的散件不能通过离开再回来刷新');
    // 验证桌底隐蔽
    const coverPl = firstVig.platforms.find(p => p.coverUnder);
    if (coverPl) {
      setRat(coverPl.x, coverPl.z);
      stepAll(2);
      assert.equal(rat.underCover, true, '钻到摊位桌底自动进入隐蔽状态');
    }

    setRat(awningPl.x,awningPl.z);
    rat.jumpY=sup.top;
    playerSupport(sup);
    dribble();
    const stain=G.poops.at(-1);
    assert.ok(stain.onSupport&&Math.abs(stain.deckY-awningPl.top-awningPl.base)<.01,'污迹应落在雨棚上');
    CITYDAMAGE.damage(firstVig.partRef,100,false,true);
    ageStain(stain,1/60);
    assert.ok(firstVig.broken&&stain.deckY==null&&!stain.onSupport,'拆掉摊位后污迹应随食物落地');
    playerSupport();

    // =========================================================================
    // 阶段三A验证：全城地下水道管网、斜向移动、井盖与建筑地漏
    // =========================================================================
    setRat(36.5,27.5);
    const entered = TideSewer.enterAt(36.5,27.5);
    assert.equal(entered, true, '成功触发进入下水道淡出');
    stepAll(8);
    assert.ok(TideSewer.fadeAlpha() > 0.1 && TideSewer.transitioning(), '进入下水道淡出阶段 fadeAlpha 正常上升');
    stepAll(20);
    assert.equal(TideSewer.active(), true, '淡出至全黑后自动切入真实地下水道');
    stepAll(25);
    assert.equal(TideSewer.fadeAlpha(), 0, '进入下水道后平滑淡入完成');
    assert.ok(G.washT >= 15, '进下水道立即洗净警犬追踪气味');
    const network=TideSewer.mapData(), ox=rat.x/T, oz=rat.y/T;
    assert.equal(network.entry,0);
    const underground=sc.getObjectByName('潮湾地下水道管网');
    assert.ok(underground&&underground.visible&&sc.getObjectByName('sewerBuddy:hamster'),'伙伴随管网挂载');
    setRat(ox-1.55,oz-9.5);
    rat.gut=10;
    stepAll(6);
    assert.equal(rat.gut,44,'同一朵荧光菇只拾取一次');
    const reached=new Set([0]);
    const destinations=new Set(TideSewer.exits().map(e=>CITY3D.districtAt(e.tx,e.tz)?.id));
    for(const d of CITY3D.districts)assert.ok(destinations.has(d.id),'缺少出口 '+d.name);
    const plantExit=TideSewer.exits().find(e=>e.sign===TIDE_SITE.plant.name);
    assert.ok(plantExit&&TIDE_SITE.plantZone(plantExit.tx,plantExit.tz),'厂区保留检修口');
    assert.equal(CITY3D.districtAt(plantExit.tx,plantExit.tz).id,'sail-north');
    for(const ex of TideSewer.exits()){
      setRat(ox+ex.lx,oz+ex.lz);
      assert.equal(TideSewer.offer()?.ref,ex,'梯子可用 '+ex.sign);
    }
    for(const _ of network.nodes)for(const [i,j] of network.links){
      if(reached.has(i)||reached.has(j)){reached.add(i);reached.add(j);}
    }
    assert.equal(reached.size,network.nodes.length,'全网连通');
    let diagonals=0;
    for(const [i,j] of network.links){
      const [x,z]=network.nodes[i], [u,v]=network.nodes[j];
      if(x!==u && z!==v)diagonals++;
      setRat(ox+x,oz+z);
      rat.vx=(u-x)*T;rat.vy=(v-z)*T;
      for(let k=0;k<100;k++)TideSewer.move(rat,.01);
      assert.ok(Math.hypot(rat.x/T-ox-u,rat.y/T-oz-v)<.001,'步行通过 '+i+' → '+j);
    }
    assert.ok(diagonals>network.links.length*.7);
    assert.ok(network.links.length>=network.nodes.length,'管网含环路');
    setRat(ox,oz);
    // 验证修复 1：地上的猫无法在下水道看到、追逐或抓到主角
    const surfCat = { x: rat.x, y: rat.y, floor: 0, state: 'chase', dead: false, stun: 0, vx: 0, vy: 0, ang: 0, path: [], def: CATS.orange };
    G.cats.push(surfCat);
    assert.equal(Senses.sees(surfCat, 0), false, '地上猫在下水道中无法看到主角');
    assert.equal(Capture.catchCat(surfCat), false, '地上猫在下水道中无法抓到主角');
    updateCat(surfCat, 1 / 60);
    assert.equal(surfCat.state, 'patrol', '地上猫失去地下目标并退出追逐');
    assert.equal(Senses.status(), '', '地下不显示地上追逐状态');
    // 验证修复 2：CONTACT3.fitPose 不再把地下主角模型拉回地面 y=0
    const dummyRat = new THREE.Group();
    dummyRat.position.set(rat.x / T, TideSewer.height(), rat.y / T);
    CONTACT3.fitPose(dummyRat);
    assert.ok(dummyRat.position.y < -5.0, '地下主角 3D 位置保持在 -6.2m，不再被拉回地面导致隐身');
    // 验证修复 3：地下防穿墙镜头保持在拱顶砖墙内部且离主角有清晰视距
    const camPos = new THREE.Vector3();
    const camArm = TideSewer.clampCamera(new THREE.Vector3(rat.x / T, TideSewer.height() + 0.35, rat.y / T), camPos, 0, 2.6, 0.35);
    assert.ok(camArm >= 1.5 && camPos.y < TideSewer.height() + 3.1, '地下镜头清晰拍摄主角且不穿顶/不穿墙');
    // 从轨道往回钻，主角已经进入圆厅时，身后的镜头仍须压在洞顶之下。
    setRat(ox+TideSewer.railDoor.x+1,oz);
    const drainY=TideSewer.height();
    setRat(ox,oz);
    for(const pitch of [.22,.58]){
      for(const side of [-.25,0,.25]){
        const pivot=new THREE.Vector3(ox-33.6,drainY+.32,oz+side);
        TideSewer.clampCamera(pivot,camPos,-Math.PI/2,3,pitch);
        assert.ok(camPos.x<ox-35 && camPos.y<=drainY+.55,'回程镜头不钻进砖券');
        pivot.x=ox-29;
        TideSewer.clampCamera(pivot,camPos,-Math.PI/2,3,pitch);
        assert.ok(camPos.y>drainY+.8,'出洞后恢复跟随高度');
      }
    }
    // 模拟在下水道北支道行走
    rat.vx = 0; rat.vy = -380;
    const yStart = rat.y;
    for (let i = 0; i < 60; i++) TideSewer.move(rat, 1 / 60);
    assert.ok(rat.y < yStart - 8 * T, '主角可在地下拱顶走廊真实行走');
    // 模拟撞走廊东侧砖墙不穿出
    rat.vx = 500; rat.vy = 0;
    for (let i = 0; i < 60; i++) TideSewer.move(rat, 1 / 60);
    assert.ok(Math.abs(rat.x / T - ox) <= 2.1, '走廊砖墙碰撞牢靠不穿模');
    // 先摸锁，再逆序开阀。重复按键和过期提示不能重复领补给。
    const station = (x,z) => {
      setRat(ox+x,oz+z);
      const action=TideSewer.offer();
      assert.equal(action?.kind,'sewerAction');
      assert.ok(TideSewer.use(action));
      return action;
    };
    const crew = [station(-1.1,9.2),station(1.2,9.5)];
    assert.deepEqual(crew.map(t=>t.ref.hero.id),HERO3.roster.filter(h=>h.id!==rat.hero).map(h=>h.id));
    rat.gut=42;
    station(-6.4,1.4);
    assert.equal(rat.gut,42);
    const east=station(6.4,-1.5);
    assert.equal(TideSewer.use(east),false);
    station(-6.4,1.4);
    assert.equal(rat.gut,42,'只开一侧阀门时补给箱仍上锁');
    station(-1.5,-6.4);
    rat.stamina=12;
    const cache=station(-6.4,1.4);
    assert.equal(rat.stamina,CFG.staminaMax);
    assert.equal(rat.gut,82);
    assert.equal(TideSewer.use(cache),false);
    // 从跨区干线爬出
    const trunk = TideSewer.exits().find(e => e.id === 'trunk');
    TideSewer.exitVia(trunk);
    stepAll(8);
    assert.ok(TideSewer.fadeAlpha() > 0.1, '爬出下水道先淡出');
    stepAll(45);
    assert.equal(TideSewer.active(), false, '淡出后成功从跨区干线井盖爬出地面');
    assert.ok(G.washT>29 && G.quietT>29, '补给效果从出井时开始计时');
    assert.equal(TideSewer.use(cache),false);
    assert.equal(underground.parent,null,'离开管网移除整个地下场景');
    assert.equal(TideSewer.fadeAlpha(), 0, '爬出地面后平滑淡入完成');
    assert.ok(Math.hypot(rat.x / T - trunk.tx, rat.y / T - trunk.tz) < 1, '爬出后主角位于目标大片区井盖坐标');

    // =========================================================================
    // 阶段三B验证：室内业态机制 + 跨层渗水联动 + 室内家具跳跃支撑
    // =========================================================================
    assert.equal(Object.keys(TideIndoorSystems.PROGRAM_HOOKS).length, 15, '其余 15 类室内业态均有专属交互机制');
    assert.equal(TideIndoorSystems.PROGRAM_HOOKS.retail, undefined, '零售业态不再覆盖货架翻找互动');
    const multiBld = CITY3D.allBuildings.find(b => !b.airport && b.floors && b.floors.length >= 2 && b.entrance);
    assert.ok(multiBld, '找到多层可进建筑用于测试室内与跨层联动');
    // 模拟 2F 浴室溢水触发 1F 跨层渗水
    CITYDAMAGE.addCrossFloorLeak(multiBld.id, 0, multiBld.x0 + 3, multiBld.y0 + 3, 30, true);
    assert.ok(CITYDAMAGE.stats().crossFloorLeaks >= 1, '2F 溢水成功登记跨层渗水到 1F');

    // =========================================================================
    // 局部旋转、父层移动与移除必须同时作用于碰撞和受击区域。
    setRat(152, 82);
    const stand = new THREE.Group();
    sc.add(stand);
    const teaTest = new THREE.Group();
    teaTest.name = 'story:ch2_tea_booth';
    teaTest.position.set(152, 0, 82);
    const teaBox = new THREE.Mesh(RIG.boxG(0.68, 0.86, 1.58), new THREE.MeshLambertMaterial({ color: 0x1b4e6e }));
    teaBox.position.set(0, 0.43, 0);
    teaTest.add(teaBox);
    stand.add(teaTest);
    teaTest.rotation.y = Math.PI / 4;
    const dynTea = CITYPARTS.registerGroup(teaTest);
    const touches = (x, z) => CITYPARTS.query(x, 0, z, .03, 1).includes(dynTea);
    assert.ok(touches(152.5, 82.5), '茶摊长轴端部可被击中');
    assert.ok(!touches(152.5, 81.5), '斜放茶摊外接框空角须保持可通行');
    stand.position.x = 12;
    CITYPARTS.updateGroups(sc);
    assert.ok(!touches(152, 82) && touches(164, 82), '父层移动后不残留旧碰撞');
    stand.visible = false;
    CITYPARTS.updateGroups(sc);
    assert.ok(!touches(164, 82), '隐藏父层时不能破坏茶摊');
    stand.visible = true;
    stand.position.x = 0;
    CITYPARTS.updateGroups(sc);
    assert.ok(CITYPARTS.query(152, 0, 82, 0.8, 1.0, 'street').includes(dynTea), '可被 CITYDAMAGE 冲撞/爆炸/火焰精准查询命中');
    if (CONTACT3.ready) {
      assert.equal(CONTACT3.blocked(152 * T, 82 * T, 11, 0, 0.34), true, '独立 3D 模型具备实心碰撞，不会穿模');
    }
    const lossBeforeSmash = G.pursuit.loss;
    CITYDAMAGE.damage(dynTea, 10, false, true);
    assert.equal(dynTea.broken, true, '冲撞/爆炸伤害可彻底击碎独立 3D 模型');
    assert.equal(teaTest.visible, false, '击碎后模型消失并产生飞散碎片');
    assert.ok(G.pursuit.loss > lossBeforeSmash, '击碎动态模型正常计入理赔定损');
    sc.remove(stand);
    CITYPARTS.updateGroups(sc);
    assert.ok(!CITYPARTS.dynamicSolids().includes(dynTea), '场景移除后同步注销子件');

    // 清理现场
    TideWorldSystems.reset(); TideStreetEcology.reset(); TideSewer.reset(); TideIndoorSystems.reset(); CITYDAMAGE.reset();
  }

  run();
})();
