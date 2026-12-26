// 协调场所交互、环境连锁和本局维修任务。
const TideWorldSystems=(()=>{
  const T=TILE,now=()=>G.t,currentScope=WorldManager.layer;
  const currentBase=WorldManager.playerBase;
  const {ACTIVITY_PROFILE,isElectricalRec}=WorldActivities;
  const tell = (x, y, s, col = '#ffe192', sz = 14) => {
    if (Math.hypot(x - rat.x, y - rat.y) < 26 * T) {
      addText(x, y - 32, s, col, sz);
    }
  };
  const sfxAt = (id, x, y, gain = 0.56) => {
    AU.emit(id, { x, y, gain });
  };

  // 可调预算：配合阶段二实机压测调参
  const BUDGET = {
    maxSpawnedLoose: 20,
    maxRepairTasks: 24,
    maxCashPiles: 10,
    maxAttractZones: 8,
    looseReclaimDist: 44
  };

  // 状态容器（新局 reset 清空）
  const repairTasks = [];      // { id, rec, x, y, wx, wz, base, scope, kind, label, claimer, progress, dur, born }
  const cashPiles = [];        // { id, x, y, wx, wz, base, scope, life, maxLife, mesh, bills, grabbers }
  const attractZones = [];     // { id, x, y, wx, wz, scope, kind, life, r, label }
  const evacScopes = new Map();// scope -> untilTime
  const dashHitCooldown = new WeakMap();
  let seq = 1;

  const drops=fixtureDrops(BUDGET,()=>++seq);
  const {dropRealFood,spawnLoose}=drops;
  const {moveNpc,releaseTask,workOnTask}=npcService({repairTasks,cashPiles,attractZones,evacScopes,currentScope,
    getPlan:()=>CITYGAME.current()?.plan,safety:NpcSafety,steerNpcToward,completeRepair});
  const {triggerElectricShort,onCityActUse,openHydrant,signal}=fixtureActions({tell,sfxAt,bookClaim,queueRepair,spawnCashRush,
    dropRealFood,spawnLoose,addAttract,evacScopes,currentBase,currentScope,onWetSpread});

  function forgetPile(p){
    for(const n of p.grabbers)n._wsCash=null;
    p.mesh?.removeFromParent();
  }
  function reset(){
    for(const c of cashPiles)forgetPile(c);
    for(const t of repairTasks.slice())if(t.st)cancelStationRepair(t);
    cashPiles.length=repairTasks.length=attractZones.length=0;
    evacScopes.clear();
    drops.reset();
  }
  function bookClaim(key, label, rec, wx, baseY, wz, scope) {
    const at = { x: wx, z: wz, base: baseY, scope };
    const cause = Evidence.begin('impact', label || rec?.name || '设施破坏', rec || at, at);
    return Evidence.within(cause, () => bookIncident(key, null, { at, asset: rec }));
  }

  // 注册一个需要真实 NPC 前来扶正/清扫/关阀/抢修的任务
  function queueRepair(rec, kind, label, dur = 3.6, site = null) {
    if (!rec) return null;
    const existing = repairTasks.find(t => t.rec === rec);
    if (existing) {
      existing.kind = kind;
      existing.label = label;
      existing.progress=0;existing.born=now();existing.dur=dur;
      return existing;
    }
    if(repairTasks.length>=BUDGET.maxRepairTasks){
      // 站内实物必须现场修复，不能被后一张工单提前复位。
      const oldest=repairTasks.find(t=>!t.st);
      if(oldest)completeRepair(oldest,null,false);
    }
    const scope = site ? 'metro' : rec.indoor ? currentScope() : 'street';
    const base = site?.base ?? (rec.indoor ? currentBase() : (rec.baseY || 0));
    const x=site?.x??rec.px,y=site?.y??rec.py;
    const task = {
      id: 'rep:' + (++seq),
      ...site,rec, kind, label,x,y,
      wx: x / T, wz: y / T, base, scope,
      claimer: null, progress: 0, dur, born: now()
    };
    rec.needsNpcRepair = true;
    rec.repairTask = task;
    repairTasks.push(task);
    return task;
  }

  function queueStationRepair(rec,st){
    const site=stationRepairSite(st,rec.stationEquipment);
    const control=rec.type==='platformKiosk';
    const task=queueRepair(rec,'station',control?'抢修站台控制柜':'维修车站设施',control?8:5,site);
    // 正常完工、外部复位和重开局都会经过原构件的撤销回调。
    return ()=>cancelStationRepair(task);
  }
  function cancelStationRepair(task){
    task.clearMark?.();
    if(task.claimer)releaseTask(task.claimer);
    EventNPCs.clear(task);
    NpcRoster.remove(repairTasks,task);
    if(task.rec.repairTask===task){
      task.rec.repairTask=null;
      task.rec.needsNpcRepair=false;
    }
  }

  // 制造真实的“满地钞票堆”，吸引附近最多 8 位路人冲过来疯抢形成人墙
  function spawnCashRush(wx, baseY, wz, scope, rec, amount = 18) {
    if(cashPiles.length>=BUDGET.maxCashPiles)forgetPile(cashPiles.shift());
    const mesh=CashView.add(R3.scene,wx,baseY,wz,amount);
    const pile = {
      id: 'cash:' + (++seq),
      x: wx * T, y: wz * T, wx, wz, base: baseY, scope,
      life: 18, maxLife: 18, mesh, grabbers: new Set()
    };
    cashPiles.push(pile);
    const fee = bookClaim('cashRush', '钞票满地引发路人疯抢', rec, wx, baseY, wz, scope);
    tell(wx * T, wz * T, '钞票飞满地！路人冲过来疯抢！' + (fee ? ' ' + fee : ''), '#8bff9c', 16);
    Comedy.emit('cashRush',{at:{x:wx*T,y:wz*T}});
    return pile;
  }
  function addAttract(wx, wz, scope, kind, r = 16, life = 11, label = '') {
    if (attractZones.length >= BUDGET.maxAttractZones) attractZones.shift();
    attractZones.push({ id: 'att:' + (++seq), x: wx * T, y: wz * T, wx, wz, scope, kind, r, life, label, visitors: new Set() });
  }

  function fixturesIn(scope){
    if(scope==='street')return CITYACT.outdoorRecs();
    return G.inBuilding&&scope===currentScope()?CITYACT.indoorRecs():[];
  }
  // 当水洼/喷泉/喷淋蔓延到某区域时，自动检查附近电器是否短路导电！
  function onWetSpread(wx, wz, baseY, r, scope, fromRat = true) {

    const list = fixturesIn(scope);
    for (const rec of list) {
      if (rec.broken || Math.abs((rec.baseY??0)-baseY)>.86 || rec.shorted || !isElectricalRec(rec)) continue;
      const rx = rec.px / T, rz = rec.py / T;
      if (Math.hypot(rx - wx, rz - wz) <= r + 1.1) {
        triggerElectricShort(rec, rx, baseY, rz, scope, '积水蔓延导致' + rec.name + '短路！');
      }
    }
    // 室内家具里的 server / workstation / tv 遇到大水洼也会短路！
    if (G.inBuilding&&scope===currentScope()) {
      const plan = CITYGAME.current()?.plan;
      if (plan?.objs) {
        for (const o of plan.objs) {
          if (o.broken || o._shorted) continue;
          if (!/^(server|workstation|tv|fridge|freezer|rack)$/i.test(o.kind || '')) continue;
          const ox = o.x + (o.w || 1) * 0.5, oz = o.y + (o.h || 1) * 0.5;
          if (Math.hypot(ox - wx, oz - wz) <= r + 0.9) {
            o._shorted = true;
            CITYDAMAGE.addElectricZone({ x: ox, z: oz, base: baseY, scope }, fromRat, { r: o.kind === 'server' ? 4.2 : 2.6, life: 12, highVoltage: /^(server|rack)$/i.test(o.kind || '') });
            bookClaim('electricShort', '积水烧毁室内' + o.kind, o, ox, baseY, oz, scope);
            tell(ox * T, oz * T, o.kind === 'server' ? '服务器机柜进水短路！巨额赔付！' : '设备进水冒烟短路！', '#7ee8ff', 16);
          }
        }
      }
    }
  }

  // 响应排便落地：湿/稀屎短路电器、辣椒屎点燃粉尘/油/食摊、榴莲屎熏散摊位与抢钱人群
  function onPoop(p) {
    if (!p || p.debris || p.floor !== G.floor) return;
    const scope = currentScope();
    const baseY = currentBase();
    const px = p.x / T, pz = p.y / T;
    const isWet = p.type === 'milk' || p.type === 'chilmilk' || p.type === 'glowmilk' || p.type === 'latte' || (p.runny || 0) >= 0.65;
    const isChili = spicyStain(p);
    const isDurian = p.type === 'durian';
    const isSticky = p.type === 'rice' || p.type === 'fishrice';

    {
      const list = fixturesIn(scope);
      for (const rec of list) {
        if(rec.broken||Math.abs((rec.baseY??0)-baseY)>.86)continue;
        const rx = rec.px / T, rz = rec.py / T;
        if (Math.hypot(rx - px, rz - pz) > 2.0) continue;
        if (isWet && isElectricalRec(rec) && !rec.shorted) {
          triggerElectricShort(rec, rx, baseY, rz, scope, '稀屎渗入' + rec.name + '引发短路！');
        } else if (isChili && rec.type === 'foodStall') {
          CITYDAMAGE.addOilZone({ x: rx, z: rz, base: baseY, scope }, true, { r: 2.6, scale: 'small', flammable: false });
          tell(rec.px, rec.py, '辣椒屎溅进食摊油锅！油滑一地呛得直咳嗽！', '#ffaa55', 14);
        } else if (isSticky && (rec.type === 'atm' || rec.type === 'vending' || rec.type === 'vendingIndoor')) {
          tell(rec.px, rec.py, '糯米黏屎糊死了取物口！', '#f5dca0', 13);
          queueRepair(rec, 'cleanup', '清理卡住的机口', 3.5);
        }
      }
    }
    if (isDurian) {
      // 榴莲毒气瞬间熏散附近正在抢钱或围观的人群
      for (const pile of cashPiles) {
        if (pile.scope === scope && Math.hypot(pile.wx - px, pile.wz - pz) < 6) {
          pile.life = Math.min(pile.life, 0.5);
          tell(pile.x, pile.y, '榴莲味太冲！抢钱人群捂鼻四散！', '#b8f066', 15);
        }
      }
    }
  }

  // Shift 冲刺直接撞翻/撞响附近的 CITYACT（无需停下来按 E！）
  function checkDashHits() {
    if (!(rat.dashT > 0)) return;
    const scope=currentScope(),baseY=currentBase();
    const list=fixturesIn(scope);
    const t = now();
    for (const rec of list) {
      if(rec.broken||rec._hidden||Math.abs((rec.baseY??0)-baseY)>.86||rec.type === 'manhole' || rec.type === 'elevatorButton' || rec.type === 'doorButton') continue;
      if (Math.hypot(rec.px - rat.x, rec.py - rat.y) > 1.35 * T) continue;
      if ((dashHitCooldown.get(rec) || 0) > t) continue;
      dashHitCooldown.set(rec, t + 1.4);
      const dir = rat.x < rec.px ? 1 : -1;
      if (['trash', 'plantPot', 'cone', 'barrier', 'bike'].includes(rec.type) && !rec.toppled) {
        CITYACT.toppleRec(rec, dir);
      }
      onCityActUse(rec, { mode: 'dash' });
      sfxAt('knock', rec.px, rec.py, 0.62);
      G.shake = Math.max(G.shake || 0, 0.32); G.shakeT = 0.08;
      break;
    }
  }

  function completeRepair(task,npc,announce=true){
    const {rec,claimer}=task;
    if(task.st){
      // 角色可穿过损毁后的缺口，等他让开以后再恢复原碰撞。
      const s=Tide.railState(),b=rec.box,x=rat.x/T,z=rat.y/T;
      if(s?.st===task.st&&Math.abs(s.y-task.base)<.8&&b&&
         x>b.x0-.5&&x<b.x1+.5&&z>b.z0-.5&&z<b.z1+.5)return;
      if(CITYPARTS.repair(rec)){
        TideDynamics.invalidate();
        if(s?.st===task.st&&announce)tell(task.x,task.y,'车站设施已修复','#a8e6b8',12);
      }
      return;
    }
    repairTasks.splice(repairTasks.indexOf(task),1);
    if(claimer)releaseTask(claimer);
    if(rec.obstacleId){
      CITYDAMAGE.removeFallenObstacle(rec.obstacleId);
      rec.obstacleId=null;
    }
    rec.repairTask=null;
    if(rec.broken)return;
    CITYACT.restoreRec(rec);
    if(npc)npc.bubble={txt:'总算收拾好了！',life:2.2,max:2.2};
    if(announce)tell(task.x,task.y,'NPC 已'+task.label+'完毕','#a8e6b8',12);
  }
  // 每帧更新
  function update(dt) {
    if (!(dt > 0) || !G.running || G.over) return;

    if(R3.scene)CITYPARTS.updateGroups(R3.scene);
    checkDashHits();

    // 更新钞票堆生命周期
    for (let i = cashPiles.length - 1; i >= 0; i--) {
      const p = cashPiles[i];
      p.life -= dt;
      CashView.update(p,currentScope());
      if(p.life<=0){
        forgetPile(p);
        cashPiles.splice(i, 1);
      }
    }

    // 更新声光吸引区
    for (let i = attractZones.length - 1; i >= 0; i--) {
      attractZones[i].life -= dt;
      if (attractZones[i].life <= 0) attractZones.splice(i, 1);
    }

    // 清理已失去认领者（死亡/离场）的维修任务，并回收远离玩家的旧刚体
    for (let i = repairTasks.length - 1; i >= 0; i--) {
      const rt = repairTasks[i];
      if(rt.st){
        if(rt.st._ruined||!rt.rec.broken){cancelStationRepair(rt);continue;}
        // 失足或受阻后可能无法原路返回，改派同层近处的检修员，保留已完成的工时。
        if(rt.claimer&&(rt.claimer.dead||!rt.claimer.eventNpc||now()-rt.lastWorkAt>9)){
          releaseTask(rt.claimer);EventNPCs.clear(rt);
          rt.from=rt.work;
          rt.born=now();
        }
        if(!rt.claimer&&i<BUDGET.maxRepairTasks&&now()-rt.born>=2)stationRepairCrew(rt,workOnTask);
        continue;
      }
      if(rt.rec.broken){completeRepair(rt,null,false);continue;}
      if(rt.claimer&&(rt.claimer.dead||rt.scope===currentScope()&&!G.npcs.includes(rt.claimer))){
        releaseTask(rt.claimer);
      }
      // 极久未有人修（比如玩家早已跑远 3 分钟以上）才安静归位，避免泄漏
      if (now() - rt.born > 180 && Math.hypot(rt.x - rat.x, rt.y - rat.y) > 55 * T) {
        completeRepair(rt,null,false);
      }
    }
    drops.retire();
  }

  function emit(kind, data = {}) {
    if (kind === 'reset') { reset(); return; }
    if (kind === 'drop' && data.p) onPoop(data.p);
  }

  function stats() {
    return {
      repairTasks: repairTasks.length,
      cashPiles: cashPiles.length,
      attractZones: attractZones.length,
      spawnedLoose:drops.count(),
      budget: { ...BUDGET }
    };
  }

  return {
    onCityActUse, onWetSpread, onPoop, moveNpc, releaseTask, update, emit, reset,
    spawnCashRush, spawnLoose, queueRepair, queueStationRepair, triggerElectricShort, dropRealFood,
    openHydrant, signal, stats, ACTIVITY_PROFILE
  };
})();
