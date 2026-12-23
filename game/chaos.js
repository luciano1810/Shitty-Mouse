/* =========================================================
   chaos —— 混乱核心
   ---------------------------------------------------------
   把“着火 / 烧死 / 爆炸抛飞 / 碎片 / 雷电 / 雨水灭火”收成一套规则：
     · 人、猫、主人、车都会着火，烧到一定程度会死并留下焦尸
     · 爆炸按半径给实体和物件一个抛飞初速，近处直接致命
     · 碎片有重力、落地反弹、摩擦，最后停在地上慢慢消失
     · 雷电是一发小爆炸 + 焦痕 + 引燃
     · 雨/雪会真的把露天火浇灭，并冒白汽
     · 所有死亡都进 G.killfeed（HUD 的击杀播报）

   本文件不直接画任何东西，只改模拟数据。
   3D 表现由 fx3d / actors3d / weather3d / ui3d 读取这些字段。
   ========================================================= */

const CX = (function(){
  const api = {};

  const MAX_DEBRIS = 240;
  const MAX_FEED = 8;
  const MAX_NEWS = 3;
  const MAX_SCORCH = 28;
  const MAX_BLASTS = 12;
  const GRAVITY = 18.0;          // 米/秒²，比真实重力夸张一点，落得干脆

  let uid = 1;
  let hotT = 0;                  // 火接触判定节流
  let lastLevel = 0;

  api.lastBlast = null;

  function now(){ return (typeof G !== 'undefined' && G.t) ? G.t : 0; }
  function wallNow(){
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }
  function rnd2(a, b){ return a + Math.random() * (b - a); }
  function pick2(a){ return a[Math.floor(Math.random() * a.length)]; }
  function clamp01(v){ return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function d2(ax, ay, bx, by){
    const dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function ensure(){
    if (typeof G === 'undefined') return false;
    if (!G.killfeed) G.killfeed = [];
    if (!G.news) G.news = [];
    if (!G.debris) G.debris = [];
    if (!G.scorch) G.scorch = [];
    if (!G.blasts) G.blasts = [];
    if (G.chaosKills === undefined) G.chaosKills = 0;
    if (G.chaosLevel === undefined) G.chaosLevel = 0;
    if (G.chaosLevelF === undefined) G.chaosLevelF = 0;
    if (!G.weather){
      G.weather = { type: 'clear', prev: 'clear', blend: 1, intensity: 0.12,
                    wind: { x: 0.35, y: 0.12 }, windSpeed: 0.35,
                    wetness: 0.04, snow: 0, temp: 20, label: '晴天' };
    }
    return true;
  }

  /* ---------- 小工具：调用模拟层已有函数，缺失时静默 ---------- */
  function evt(name, data){
    try{ if (typeof AU !== 'undefined' && AU && AU.emit) AU.emit(name, data || {}); }catch(e){}
  }
  function sayText(x, y, text, color, size){
    try{ if (typeof addText === 'function') addText(x, y, text, color || '#ffd0a0', size || 12); }catch(e){}
  }
  function pop(x, y, text, color, size){
    try{ if (typeof popText === 'function') popText(x, y, text, color || '#ffb070', size || 24); }catch(e){}
  }
  function spark(x, y, n, color, speed){
    try{ if (typeof burst === 'function') burst(x, y, n, color, speed); }catch(e){}
  }
  function ringFx(x, y, color, r0, r1, life){
    try{ if (typeof ring === 'function') ring(x, y, color, r0, r1, life); }catch(e){}
  }
  function fireAt(x, y, floor, r, fromRat){
    try{ if (typeof addFire === 'function') return addFire(x, y, floor || 0, r || 12, fromRat); }catch(e){}
    return null;
  }
  function shake(v){
    if (typeof G === 'undefined') return;
    G.shake = Math.max(G.shake || 0, v);
    G.shakeT = Math.max(G.shakeT || 0, 0.16);
  }
  function noise(v, x, y){
    try{ if (typeof addNoise === 'function') addNoise(v, x, y); }catch(e){}
  }
  function scoreAdd(v){
    if (typeof G === 'undefined') return;
    if (!G.pursuit) G.score += v;
    G.combo = (G.combo || 0) + 1;
    G.comboT = 3.2;
    G.maxCombo = Math.max(G.maxCombo || 0, G.combo);
    G.chaos = (G.chaos || 0) + 1;
  }

  /* ---------- 天气派生 ---------- */
  api.windAt = function(){
    const w = (typeof G !== 'undefined' && G.weather && G.weather.wind) ? G.weather.wind : null;
    if (!w) return { x: 0.35, y: 0.12 };
    return { x: w.x || 0, y: w.y || 0 };
  };

  api.exposed = function(x,y){
    if(G.inBuilding || G.floor)return false;
    const ch=tileFloorKind(Math.floor(x/TILE),Math.floor(y/TILE));
    return ch==='='||ch==='y'||ch==='c'||ch==='a'||ch==='z'||ch==='g'||ch==='o'||ch==='t';
  };
  api.wet = function(x, y){
    if (typeof G === 'undefined') return 0;
    const rain = api.exposed(x,y)?clamp01(G.weather?.wetness??(G.evtRain?.7:0)):0;
    const local = typeof CITYDAMAGE !== 'undefined' && CITYDAMAGE.wetAt ? CITYDAMAGE.wetAt(x / TILE, y / TILE) : 0;
    return Math.max(rain, local);
  };

  /* 雨/雪浇火：weather2 每帧可以调，fire.js 也会直接用它 */
  api.wetHit = function(x, y, amount){
    if (typeof G === 'undefined' || !G.fires) return 0;
    const wet = api.wet(x, y);
    if (wet < 0.05) return 0;
    let n = 0;
    for (let i = G.fires.length - 1; i >= 0; i--){
      const f = G.fires[i];
      if (!TideFire.local(f) || d2(f.x, f.y, x, y) > 70) continue;
      f.life -= (amount || 1) * wet;
      n++;
      if (f.life <= 0){
        G.fires.splice(i, 1);
        spark(f.x, f.y, 7, '#dfe8f0', 90);
      }
    }
    return n;
  };

  /* 对整个火场做一次降雨压制：返回熄灭数量 */
  api.rainOut = function(amount){
    if (typeof G === 'undefined' || !G.fires || !G.fires.length) return 0;
    const wet = (G.weather && G.weather.wetness) || 0;
    if (wet < 0.12) return 0;
    let out = 0;
    for (let i = G.fires.length - 1; i >= 0; i--){
      const f = G.fires[i];
      if (!TideFire.local(f)||!api.wet(f.x,f.y)) continue;
      if (f.rainProof && Math.random() < 0.72) continue;
      f.life -= (amount || 1) * wet * 0.65;
      if (Math.random() < 0.14 * wet){
        spark(f.x, f.y, 3, '#e6eef4', 60);
      }
      if (f.life <= 0){
        G.fires.splice(i, 1);
        spark(f.x, f.y, 10, '#e8f0f6', 110);
        out++;
      }
    }
    if (out){
      evt('steam', { n: out });
      G.steamPuff = Math.max(G.steamPuff || 0, 0.7);
    }
    return out;
  };

  api.fireNear = function(x, y, floor, r){
    if (typeof G === 'undefined' || !G.fires) return false;
    const R = r || 50;
    for (const f of G.fires){
      if (f.floor !== (floor || 0)||!TideFire.local(f)) continue;
      if (d2(f.x, f.y, x, y) < R + (f.r || 18)) return true;
    }
    return false;
  };

  /* =========================================================
     击杀播报 / 新闻
     ========================================================= */
  api.pushKill = function(text, sub, color, score, kind, x, y, floor){
    if (!ensure()) return null;
    const item = {
      id: uid++,
      t: now(),
      born: wallNow(),
      life: 4.6,
      maxLife: 4.6,
      kind: kind || 'burn',
      text: text || '无人生还',
      sub: sub || '',
      color: color || '#ff9a5a',
      score: G.pursuit ? 0 : score || 0,
      x: x || 0, y: y || 0, floor: floor || 0
    };
    if(G.pursuit)G.pursuit.incidents.push({time:Math.floor(G.time),text:item.text,sub:item.sub});
    G.killfeed.push(item);
    while (G.killfeed.length > MAX_FEED) G.killfeed.shift();
    return item;
  };

  api.news = function(text, sub, kind, color){
    if (!ensure()) return null;
    const item = {
      id: uid++, t: now(), born: wallNow(), life: 9.5, maxLife: 9.5, kind: kind || 'boom',
      text: text || '突发', sub: sub || '',
      color: color || '#ffb060', floor: (typeof G.floor === 'number' ? G.floor : 0)
    };
    G.news.push(item);
    while (G.news.length > MAX_NEWS) G.news.shift();
    return item;
  };

  function entityName(ent, cause){
    if (!ent) return '某个倒霉蛋';
    if (ent.name) return ent.name;
    if (ent.kind && ent.kind.name) return ent.kind.name;
    try{
      if (typeof NPC_KINDS !== 'undefined' && ent.kind && NPC_KINDS[ent.kind]){
        return NPC_KINDS[ent.kind].name;
      }
    }catch(e){}
    if (ent.id && ent.def) return '一只' + (ent.def.name || '猫');
    return cause === 'fire' ? '路人' : '倒霉蛋';
  }

  function deathText(ent, cause){
    const name = entityName(ent, cause);
    if (cause === 'fire') return { text: name + ' 被烧成了炭', color: '#ff8a4a', gain: 150 };
    if (cause === 'blast') return { text: name + ' 被炸飞了', color: '#ffd06a', gain: 190 };
    if (cause === 'lightning') return { text: name + ' 被雷劈了', color: '#a8d8ff', gain: 260 };
    if (cause === 'crush') return { text: name + ' 被砸扁了', color: '#d8c8a8', gain: 130 };
    return { text: name + ' 没了', color: '#e0d0b8', gain: 120 };
  }

  function policeTargets(){
    const out = typeof PATROL3 !== 'undefined' && PATROL3.policeList ? PATROL3.policeList().slice() : [];
    if (typeof G !== 'undefined' && G.pursuit?.units?.length){
      for (const u of G.pursuit.units){
        if (!u || u.role === 'tank' || u.altitude || out.includes(u)) continue;
        out.push(u);
      }
    }
    return out;
  }

  /* =========================================================
     着火 / 死亡
     ========================================================= */
  api.ignite = function(ent, opts){
    if (!ent || ent.dead || ent.charred) return false;
    if (ent.onFire) return false;
    opts = opts || {};
    /* 雨里仍有概率点不着，但不再压制大半起火 */
    const wet = api.wet(ent.x, ent.y);
    if (wet > 0.55 && (opts.src || 'fire') !== 'blast' && Math.random() < wet * 0.35) {
      sayText(ent.x, ent.y - 40, pick2(['太湿了点不着', '嗤……', '雨太大了']), '#a8c8d8', 11);
      return false;
    }
    /* 性能护栏：同时燃烧的活物最多 14 个。火场再大，多出来的人会被烟呛倒/烧死，
       但不需要每个都挂着完整的火舌骨架动画；爆炸/雷击仍然可以一次点着多人。 */
    if ((opts.src || 'fire') === 'fire'){
      let burningNow = 0;
      if (typeof G !== 'undefined'){
        for (const list of [G.npcs, G.cats, G.owners, policeTargets()]){
          if (!list) continue;
          for (const e of list) if (e && e.onFire) burningNow++;
        }
      }
      if (burningNow >= 14) return false;
    }
    const dur = opts.dur || rnd2(2.6, 4.6);
    ent.onFire = { t: 0, dur: dur, max: dur, src: opts.src || 'fire', power: opts.power || 1 };
    ent.burnT = 0;
    ent.charred = false;
    ent.scorch = true;
    if (ent.role === 'police' && typeof PATROL3 !== 'undefined' && PATROL3.disengage) PATROL3.disengage(ent);

    /* 情绪与姿态：具体动画由 npc / rig-human / rig-cat 读 onFire 决定 */
    if (ent.state !== undefined && !ent.launched){
      if (ent.state !== 'burn' && ent.state !== 'dead') ent.state = 'burn';
      ent.t = 0;
    }
    if (ent.fear !== undefined) ent.fear = Math.max(ent.fear || 0, 2.6);
    if (ent.mood !== undefined) ent.mood = 3;
    if (ent.path) ent.path = [];
    if (ent.pathT !== undefined) ent.pathT = 0;

    fireAt(ent.x + rnd2(-5, 5), ent.y + rnd2(-5, 5), ent.floor || 0, rnd2(9, 14));
    sayText(ent.x, ent.y - 44, pick2(['着火了！', '救命！', '啊啊啊——', '烫烫烫']), '#ffb060', 12);
    evt('ignite', { x: ent.x, y: ent.y, floor: ent.floor || 0 });
    return true;
  };

  api.killEnt = function(ent, cause, opts){
    if (!ent || ent.dead) return false;
    opts = opts || {};
    const info = deathText(ent, cause);
    const wasCat = !!(ent.def && ent.id);
    /* 主人有 houseId / box；NPC 也有 name/home/state，不能只靠 name 判断 */
    const wasOwner = !!(ent.houseId !== undefined || ent.box) && ent.kind === undefined && !ent.def;
    const respawn = (typeof opts.respawn === 'number')
      ? opts.respawn
      : (wasCat ? 16 : (wasOwner ? 999 : 13));
    ent.dead = true;
    ent.deadT = respawn;
    ent.deathKind = cause || 'blast';
    ent.deathAng = ent.deathAng || rnd2(0, Math.PI * 2);
    ent.charred = (cause === 'fire' || cause === 'lightning' || ent.charred === true);
    ent.onFire = null;
    ent.launched = null;
    ent.vx = 0; ent.vy = 0;
    if (ent.state !== undefined) ent.state = 'dead';
    ent.t = 0;
    if (ent.role === 'police' && typeof PATROL3 !== 'undefined' && PATROL3.disengage) PATROL3.disengage(ent);

    if (!opts.quiet){
      const gain = Math.round(info.gain * (1 + Math.min(1.5, (G.combo || 0) * 0.08)));
      scoreAdd(gain);
      const claimKey = cause === 'fire' ? 'casualtyFire' : cause === 'blast' ? 'casualtyBlast' : cause === 'crush' ? 'casualtyCrush' : 'casualtyOther';
      const fee = typeof bookIncident === 'function'
        ? bookIncident(claimKey, gain, null, { at: { x: ent.x / TILE, z: ent.y / TILE, base: ent.deckY || 0 } })
        : ('+' + gain);
      if (fee) pop(ent.x, ent.y - 48, fee, info.color, 24);
      api.pushKill(info.text, cause === 'fire' ? '烧死' : (cause === 'blast' ? '炸死' : '横死'),
                   info.color, gain, cause || 'blast', ent.x, ent.y, ent.floor || 0);
      spark(ent.x, ent.y, 16, cause === 'fire' ? '#ff9a4a' : '#ffd0a0', 210);
      ringFx(ent.x, ent.y, info.color, 6, 60, 0.45);
      evt('scream', { x: ent.x, y: ent.y, kind: wasCat ? 'cat' : 'human' });
    }
    G.chaosKills = (G.chaosKills || 0) + 1;
    if (wasCat){
      G.catHits = (G.catHits || 0) + 1;
      try{ if (typeof questTick === 'function') questTick('cathit', 1); }catch(e){}
    }
    try{ if (typeof hud === 'function') hud(); }catch(e){}
    return true;
  };

  /* =========================================================
     碎片
     ========================================================= */
  const DEBRIS_KINDS = {
    wood:  { colors: ['#8a6238', '#6a4a2a', '#a87a48'], size: [0.05, 0.16] },
    glass: { colors: ['#bfe0ee', '#8fc4d8', '#e8f6ff'], size: [0.03, 0.08] },
    metal: { colors: ['#8a9098', '#b0b8c0', '#6a7078'], size: [0.04, 0.11] },
    stone: { colors: ['#9a948a', '#7a746a', '#b8b0a4'], size: [0.06, 0.18] },
    flesh: { colors: ['#a83a30', '#7a2a24', '#c85a48'], size: [0.03, 0.07] }
  };

  api.blastDebris = function(x, y, floor, opts){
    if (!ensure()) return 0;
    opts = opts || {};
    const n = Math.min(70, opts.n || 20);
    const power = opts.power || 1;
    const kindHint = opts.kind;
    for (let i = 0; i < n; i++){
      if (G.debris.length >= MAX_DEBRIS) G.debris.shift();
      const kind = kindHint || pick2(['wood', 'glass', 'stone', 'metal', 'wood', 'stone']);
      const def = DEBRIS_KINDS[kind] || DEBRIS_KINDS.stone;
      const a = Math.random() * Math.PI * 2;
      const sp = rnd2(40, 240) * power;
      const size = rnd2(def.size[0], def.size[1]);
      G.debris.push({
        x: x + Math.cos(a) * rnd2(2, 14),
        y: y + Math.sin(a) * rnd2(2, 14),
        z: rnd2(0.15, 1.15),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: rnd2(3.0, 9.0) * (0.7 + power * 0.35),
        rot: rnd2(0, Math.PI * 2),
        rv: rnd2(-9, 9),
        size: size,
        kind: kind,
        color: pick2(def.colors),
        life: rnd2(7, 12), max: 12,
        floor: floor || 0,
        dead: false
      });
    }
    evt('debris', { x: x, y: y, n: n, power: power });
    return n;
  };

  /* =========================================================
     爆炸
     ========================================================= */
  // 地面和高架共用同一套致死圈与外围冲击波。坐标、半径均为像素。
  api.blastRat = function(x,y,R,power,opts){
    if(typeof rat==='undefined'||G.over||G.inHole)return;
    const d=d2(x,y,rat.x,rat.y);
    if(d>=R*1.8)return;
    if(opts.from==='car'&&opts.base!=null&&WRECK3.layer()==='street'&&
       Math.abs((rat.deck?.y??rat.siteY??CITYGAME.ratGroundY())-opts.base)>1.3)return;
    const lethal=opts.lethal??R*(opts.from==='car'?.8:.95);
    const evaded=opts.from==='tank' && (rat.dashT||0)>0;
    if(d<=lethal&&(rat.inv||0)<=0&&!evaded){
      ratDies(opts.from==='lightning'?'lightning':opts.from==='tank'?'tank':'explosion');
      return;
    }
    const a=Math.atan2(rat.y-y,rat.x-x);
    rat.vx+=Math.cos(a)*220*power;
    rat.vy+=Math.sin(a)*220*power;
    rat.dazed=Math.max(rat.dazed||0,.45);
  };

  api.blast = function(x, y, floor, opts){
    if (!ensure()) return null;
    opts = opts || {};
    floor = floor || 0;
    const fromRat = !!opts.source?.ratCrash;
    const R = opts.R || 120;
    const power = opts.power || 1;
    const out = { npcs: 0, cats: 0, owners: 0, cars: 0, objs: 0, walls: 0, debris: 0 };

    /* 爆点事件：破坏/装饰层每帧轮询这个队列，只做视觉，不重复算物理 */
    const blastRec = {
      id: uid++, x: x, y: y, floor: floor, R: R, power: power,
      t: now(), from: opts.from || 'blast'
    };
    G.blasts.push(blastRec);
    while (G.blasts.length > MAX_BLASTS) G.blasts.shift();
    api.lastBlast = blastRec;

    G.flash = Math.max(G.flash || 0, Math.min(1, 0.24 + power * 0.28));
    G.hitStop = Math.max(G.hitStop || 0, Math.min(0.14, 0.04 + power * 0.06));
    shake(1.1 + power * 0.7);
    noise(40 + power * 40, x, y);
    ringFx(x, y, '#ffd9a0', 8, R * 1.6, 0.7);
    spark(x, y, Math.round(18 + 18 * power), '#ffb060', 380);

    /* ---- 人（普通 NPC + 执勤警察） ---- */
    const humans = policeTargets();
    const peopleGroups = [];
    if (G.npcs) peopleGroups.push({ list: G.npcs, police: false });
    if (humans.length) peopleGroups.push({ list: humans, police: true });
    for (const grp of peopleGroups){
      for (const n of grp.list){
        if (n.dead || (n.floor||0)!==floor || n.deckY>.55) continue;
        // 坦克炮弹的友军误伤由 detonateTankShell 统一按冲击波掀翻（slipT）处理，避免直接秒杀跳过掀翻。
        if (opts.from === 'tank' && grp.police && n.role && n.role !== 'police') continue;
        const d = d2(x, y, n.x, n.y);
        if (d > R * 1.45) continue;
        const a = Math.atan2(n.y - y, n.x - x);
        const k = 1 - Math.min(1, d / (R * 1.45));
        if (grp.police && typeof PATROL3 !== 'undefined' && PATROL3.disengage) PATROL3.disengage(n);
        if (d < R * 0.62){
          api.killEnt(n, opts.from === 'lightning' ? 'lightning' : 'blast',
            grp.police ? { quiet: false, respawn: 11 } : { quiet: true });
          out.npcs++;
        } else {
          const imp = {
            vx: Math.cos(a) * (180 + 260 * power) * (0.4 + k),
            vy: Math.sin(a) * (180 + 260 * power) * (0.4 + k),
            vz: 2.4 + 5.2 * power * (0.4 + k),
            z: 0.2, spin: rnd2(-7, 7), rot: 0, t: 0
          };
          if (n.launched){
            n.launched.vx += imp.vx * 0.5;
            n.launched.vy += imp.vy * 0.5;
            n.launched.vz = Math.max(n.launched.vz, imp.vz);
          } else {
            n.launched = imp;
          }
          n.state = 'launched';
          n.t = 0;
          n.slipT = 0;
          n.fear = 3.2; n.mood = 3;
          n.culpritT = 4;
          n.deathKind = 'blast';
          if (grp.police && power >= 1.6 && d < R * 0.95) n._fatalLaunch = 1;
          out.npcs++;
          if (Math.random() < 0.55) api.ignite(n, { dur: rnd2(2.2, 4), src: 'blast' });
        }
      }
    }

    /* ---- 猫 ---- */
    if (G.cats){
      for (const c of G.cats){
        if (c.dead || (c.floor||0)!==floor || c.deckY>.55) continue;
        const d = d2(x, y, c.x, c.y);
        if (d > R * 1.35) continue;
        const a = Math.atan2(c.y - y, c.x - x);
        const k = 1 - Math.min(1, d / (R * 1.35));
        if (d < R * 0.58){
          api.killEnt(c, opts.from === 'lightning' ? 'lightning' : 'blast', { quiet: true });
          out.cats++;
        } else {
          const imp = {
            vx: Math.cos(a) * (220 + 300 * power) * (0.4 + k),
            vy: Math.sin(a) * (220 + 300 * power) * (0.4 + k),
            vz: 2.8 + 5.5 * power * (0.4 + k),
            z: 0.15, spin: rnd2(-10, 10), rot: 0, t: 0
          };
          if (c.launched){
            c.launched.vx += imp.vx * 0.5;
            c.launched.vy += imp.vy * 0.5;
            c.launched.vz = Math.max(c.launched.vz, imp.vz);
          } else {
            c.launched = imp;
          }
          c.state = 'launched';
          c.stun = Math.max(c.stun || 0, 1.6);
          c.deathKind = 'blast';
          out.cats++;
        }
      }
    }

    /* ---- 主人 ---- */
    if (G.owners){
      for (const o of G.owners){
        if (!o || o.dead || (o.floor||0)!==floor || o.deckY>.55) continue;
        const d = d2(x, y, o.x, o.y);
        if (d > R * 1.2) continue;
        if (d < R * 0.55){
          api.killEnt(o, opts.from === 'lightning' ? 'lightning' : 'blast', { quiet: true });
          out.owners++;
        } else {
          o.launched = { vx: (o.x - x) * 2.2, vy: (o.y - y) * 2.2, vz: 3.4,
                         z: 0.2, spin: rnd2(-5, 5), rot: 0, t: 0 };
          o.state = 'downed'; o.downT = 2.4; o.t = 0;
          o.torch = 0;
          out.owners++;
        }
      }
    }

    /* 在写入抛飞和清零车速前检查来源。环境爆炸不能借二次碰撞引发车祸。 */
    const hitCars=opts.from!=='lightning' && (!G.pursuit || fromRat);
    if (G.cars && !floor && !G.inBuilding && hitCars){
      for (const c of G.cars){
        if (c === opts.source || c.crashed || c.dead || c.exploded || c.deckY>.55) continue;
        const d = d2(x, y, c.x, c.y);
        if (d > R * 1.15) continue;
        const a = Math.atan2(c.y - y, c.x - x);
        const imp = {
          auto:false,vx: Math.cos(a) * (120 + 160 * power),
          vy: Math.sin(a) * (120 + 160 * power),
          vz: 2.0 + 4.4 * power * (1 - Math.min(1, d / (R * 1.5))),
          z: 0.1, spin: rnd2(-3, 3), rot: 0, t: 0
        };
        if (c.launched){
          c.launched.vx += imp.vx * 0.5;
          c.launched.vy += imp.vy * 0.5;
          c.launched.vz = Math.max(c.launched.vz, imp.vz);
        } else {
          c.launched = imp;
        }
        if (fromRat && !c.crashed) c.ratCrash=true;
        c.speed = 0; c.baseSpeed = 0;
        out.cars++;
        if (!c.crashed){
          try{ if (typeof crashCar === 'function') crashCar(c, 'boom'); }catch(e){}
          if (c.burning) c.burning = Math.min(c.burning, rnd2(0.55, 1.5));
        }
      }
    }

    // The same damage path owns the old grid, streamed props and walls.
    // Its return value also feeds the news ticker. A renderer never bills.
    if(floor===G.floor){
      const base=opts.base??(G.inBuilding?CITYGAME.floorBaseY():floor?FLOOR1_Y:rat.deck?.y??CITY3D.walkHeightAt(x/TILE,y/TILE)??0);
      const p={x:x/TILE,z:y/TILE,y:base+.42,base,scope:WRECK3.layer(),fromRat};
      // Only the detonation owns terrain damage. Lightning also uses the
      // area damage routine but has no ground-level explosion.
      if(opts.from!=='lightning')RoadDamage.blast(p,R/TILE,power);
      const objects=G.broken,walls=G.wallsBroken,cars=G.carCrashes;
      CITYDAMAGE.area(p,R/TILE,fromRat,{blast:power,source:opts.source,
        facades:opts.from==='lightning'?0:power>=1.85?3:power>=1.5?2:1,cars:hitCars?'traffic':false});
      out.objs=G.broken-objects;out.walls=G.wallsBroken-walls;
      out.cars+=G.carCrashes-cars;
      if(opts.ignite!==false)TideFire.burstAt(p,R/TILE,fromRat);
    }

    /* ---- 碎片 与 焦痕 ---- */
    out.debris = api.blastDebris(x, y, floor, {
      n: Math.round(14 + 22 * power), power: power,
      kind: opts.debrisKind
    });
    api.scorch(x, y, floor, Math.max(24, R * 0.55), opts.from === 'lightning' ? 'lightning' : 'blast');

    if(G.floor===floor)api.blastRat(x,y,R,power,opts);

    /* ---- 破坏得分：炸烂街具/墙也算战果 ---- */
    if (!G.pursuit && (out.objs || out.walls)){
      const dg = out.objs * 35 + out.walls * 50;
      scoreAdd(dg);
      pop(x, y - 70, '拆了 ' + (out.objs + out.walls) + ' 件 +' + dg, '#ffcf8a', 20);
    }

    /* ---- 连坐播报：一次炸死/炸飞多个人时给一条汇总，避免刷屏 ---- */
    const victimCount = out.npcs + out.cats + out.owners;
    if (victimCount > 0){
      scoreAdd(victimCount * 80);
      if (victimCount >= 2){
        api.pushKill('一次爆炸带走了 ' + victimCount + ' 个', '连环伤亡',
                     '#ffd06a', victimCount * 80, 'blast', x, y, floor);
      }
    }

    if (typeof CITY_NEWS!=='undefined' && (power>=1.2 || victimCount>=2 || opts.from==='lightning')){
      CITY_NEWS.blast(x,y,floor,out,opts.from==='lightning');
    }
    if (typeof npcBlastShock === 'function'){
      try{ npcBlastShock(x, y, floor, R, power); }catch(e){}
    }
    evt('blast', { x: x, y: y, power: power, R: R });

    /* ---- 3D 表现：只在这里触发一次，物理仍归 CX ---- */
    try{
      if (typeof FX3 !== 'undefined' && FX3 && FX3.blast){
        FX3.blast(x, y, floor, {
          R: R, power: power, ignite: opts.ignite !== false,
          from: opts.from || 'blast', source: opts.source || null
        });
      }
    }catch(e){}

    try{ if (typeof hud === 'function') hud(); }catch(e){}
    return out;
  };

  api.scorch = function(x, y, floor, r, kind){
    if (!ensure()) return;
    G.scorch.push({ x: x, y: y, floor: floor || 0, r: r || 40,
                    kind: kind || 'fire', life: 26, max: 26 });
    while (G.scorch.length > MAX_SCORCH) G.scorch.shift();
  };

  /* =========================================================
     雷电
     ========================================================= */
  api.lightning = function(x, y, floor){
    if (!ensure()) return;
    floor = floor || 0;
    G.flash = 1;
    G.hitStop = Math.max(G.hitStop || 0, 0.09);
    shake(2.4);
    noise(95, x, y);
    api.scorch(x, y, floor, 52, 'lightning');
    evt('thunder', { x: x, y: y, dist: 0 });
    evt('lightning', { x: x, y: y });
    const hit = api.blast(x, y, floor, {
      R: 76, power: 1.15, ignite: true, from: 'lightning', debrisKind: 'stone'
    });
    /* 雷击点正中：额外补一圈火和焦黑。暴雨里这几团火会被雨很快浇灭 */
    for (let i = 0; i < 3; i++){
      fireAt(x + rnd2(-18, 18), y + rnd2(-18, 18), floor, rnd2(14, 24));
    }
    spark(x, y, 30, '#cfe8ff', 420);
    ringFx(x, y, '#cfe8ff', 4, 130, 0.55);
    return hit;
  };

  /* =========================================================
     每帧
     ========================================================= */
  api.update = function(dt){
    if (!ensure()) return;
    if(!(dt>0))return;
    dt = Math.min(0.05, dt);

    /* ---- 着火实体 ---- */
    hotT -= dt;
    const contact = hotT <= 0;
    if (contact) hotT = 0.12;

    const lists = [];
    if (G.npcs) lists.push(G.npcs);
    if (G.cats) lists.push(G.cats);
    if (G.owners) lists.push(G.owners);
    const policeList = policeTargets();
    if (policeList.length) lists.push(policeList);

    /* ---- 着火的人/猫会点燃碰到的人（火人传播，含 NPC 与警察互传） ---- */
    if (contact && lists.length){
      const spreadGroups = [];
      if (G.npcs || policeList.length) spreadGroups.push([...(G.npcs || []), ...policeList]);
      if (G.cats) spreadGroups.push(G.cats);
      if (G.owners) spreadGroups.push(G.owners);
      for (const list of spreadGroups){
        for (const src of list){
          if (!src || !src.onFire || src.dead) continue;
          for (const dst of list){
            if (!dst || dst === src || dst.dead || dst.onFire || dst.charred) continue;
            if((dst.floor||0)!==(src.floor||0)||Math.abs((dst.deckY||0)-(src.deckY||0))>.86)continue;
            if (Math.abs(dst.x - src.x) + Math.abs(dst.y - src.y) > 26) continue;
            if (Math.random() < 0.16) api.ignite(dst, { src: 'fire' });
          }
        }
      }
    }

    /* ---- 火会点燃靠近的人 / 猫 / 主人 ----
       每 0.12s 判一次，避免每帧重复刷概率。湿透了的人不容易点着，
       这条规则由 ignite() 自己按 CX.wet() 决定。 */
    if (contact && G.fires && G.fires.length){
      for (const f of G.fires){
        if(f.sceneryOnly || !TideFire.local(f))continue;
        const rad = (f.r || 18) * 1.7 + 12;
        for (const list of lists){
          for (const e of list){
            if (!e || e.dead || e.onFire || e.charred) continue;
            if ((e.floor || 0) !== f.floor) continue;
            if(f.scope==='street' && Math.abs((e.deckY??e.deck?.y??0)-f.base)>.86)continue;
            if (d2(e.x, e.y, f.x, f.y) > rad) continue;
            if (Math.random() < 0.34) api.ignite(e, { src: 'fire' });
          }
        }
      }
    }

    for (const list of lists){
      for (const e of list){
        if (!e) continue;
        if (e.onFire && !e.dead){
          const f = e.onFire;
          /* 大雨能把人身上的火浇灭：烧到一半被雨救下来，只会熏黑 */
          const ew = api.wet(e.x, e.y);
          if (ew > 0.52 && Math.random() < dt * ew * 1.25){
            e.onFire = null;
            e.burnT = 0;
            e.charred = false;
            if (e.state === 'burn'){ e.state = 'flee'; e.t = 0; }
            sayText(e.x, e.y - 42, pick2(['火被雨浇灭了', '嗤——', '命大']), '#cfe0ea', 11);
            spark(e.x, e.y, 10, '#e8f0f6', 120);
            evt('steam', { x: e.x, y: e.y });
            continue;
          }
          f.t += dt;
          e.burnT = f.t;
          /* 每 0.12s 在身上补一小团火；上限由 addFire 自己控制 */
          if (contact && Math.random() < 0.75){
            fireAt(e.x + rnd2(-7, 7), e.y + rnd2(-7, 7), e.floor || 0, rnd2(8, 13));
          }
          if (f.t >= f.dur){
            api.killEnt(e, f.src === 'lightning' ? 'lightning' : 'fire', { quiet: false });
          }
        }
        /* 被烧死重生后清掉残留 */
        if (!e.dead && e.charred && !e.onFire){
          e.charred = false;
          e.deathKind = '';
          e.burnT = 0;
        }
        /* 抛飞物理 */
        if (e.launched && !e.dead){
          const L = e.launched;
          const prevX = e.x, prevY = e.y;
          L.t += dt;
          L.z += L.vz * dt;
          L.vz -= GRAVITY * dt;
          e.x += L.vx * dt;
          e.y += L.vy * dt;
          L.vx *= (1 - 1.1 * dt);
          L.vy *= (1 - 1.1 * dt);
          L.rot += L.spin * dt;
          try{ if (typeof resolveTile === 'function') resolveTile(e, 12, prevX, prevY); }catch(err){}
          if (L.z <= 0 && L.vz < 0){
            if (Math.abs(L.vz) > 3.2){
              L.z = 0; L.vz = -L.vz * 0.34;
              L.vx *= 0.55; L.vy *= 0.55;
              spark(e.x, e.y, 6, '#d8c8b0', 120);
              if (Math.abs(L.vz) > 4) shake(0.35);
            } else {
              L.z = 0; L.vz = 0;
              L.vx *= 0.6; L.vy *= 0.6;
              if (L.t > 1.5 && Math.hypot(L.vx, L.vy) < 26){
                e.launched = null;
                if (!e.dead){
                  if (e.state === 'launched') e.state = 'downed';
                  e.stun = Math.max(e.stun || 0, 1.2);
                  e.t = 0;
                  e.downT = 1.6;
                }
                if (Math.random() < 0.45){
                  sayText(e.x, e.y - 40, pick2(['哎哟……', '我的腰', '谁撞的我']), '#e0c8a8', 11);
                }
              }
            }
          }
          const minX = typeof minWorldX === 'function' ? minWorldX() + 12 : 36;
          const minY = typeof minWorldY === 'function' ? minWorldY() + 12 : 40;
          e.x = Math.max(minX, Math.min((typeof W !== 'undefined' ? W : 4000) - 36, e.x));
          e.y = Math.max(minY, Math.min((typeof H !== 'undefined' ? H : 3760) - 40, e.y));
        }
      }
    }

    /* ---- 被炸飞的车：空中翻滚，落地后成为残骸 ---- */
    if (G.cars){
      for (const c of G.cars){
        if (!c || !c.launched) continue;
        const L = c.launched;
        L.t = (L.t || 0) + dt;
        L.z = (L.z || 0) + (L.vz || 0) * dt;
        L.vz = (L.vz || 0) - GRAVITY * dt;
        c.x += (L.vx || 0) * dt;
        c.y += (L.vy || 0) * dt;
        L.vx *= (1 - 0.9 * dt);
        L.vy *= (1 - 0.9 * dt);
        L.rot = (L.rot || 0) + (L.spin || 0) * dt;
        if (L.z <= 0 && L.vz < 0){
          if (Math.abs(L.vz) > 3.2){
            L.z = 0; L.vz = -L.vz * 0.28;
            L.vx *= 0.5; L.vy *= 0.5;
            L.spin *= 0.6;
            spark(c.x, c.y, 10, '#c8b8a0', 160);
            shake(0.5);
          } else {
            L.z = 0; L.vz = 0;
            c.launched = null;
            c.landedT = 0.01;
            c.landTiltX = rnd2(0.06, 0.24);
            c.landTiltZ = rnd2(-0.45, 0.45);
            if (!c.crashed){
              try{ if (typeof crashCar === 'function') crashCar(c, 'boom'); }catch(e){}
            }
          }
        }
        c.x = Math.max(60, Math.min((typeof W !== 'undefined' ? W : 4000) - 60, c.x));
        c.y = Math.max(60, Math.min((typeof H !== 'undefined' ? H : 3760) - 60, c.y));
      }
    }
    for (const c of G.cars || []){
      if (c && c.landedT > 0) c.landedT += dt;
    }

    /* ---- 碎片 ---- */
    const wet = (G.weather && G.weather.wetness) || 0;
    for (let i = G.debris.length - 1; i >= 0; i--){
      const p = G.debris[i];
      p.life -= dt;
      if (p.life <= 0){ G.debris.splice(i, 1); continue; }
      p.z += p.vz * dt;
      p.vz -= GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rv * dt;
      if (p.z <= 0){
        p.z = 0;
        if (Math.abs(p.vz) > 1.1){
          p.vz = -p.vz * (p.kind === 'glass' ? 0.18 : 0.34);
          p.vx *= 0.62; p.vy *= 0.62;
          p.rv *= 0.55;
          if (Math.random() < 0.25) spark(p.x, p.y, 2, '#b8a888', 55);
        } else {
          p.vz = 0;
          p.vx *= (1 - 5.0 * dt);
          p.vy *= (1 - 5.0 * dt);
          p.rv *= (1 - 6.0 * dt);
          /* 湿地面让碎片更快停住 */
          if (wet > 0.4){ p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt); }
        }
        if (p.x < 36 || p.x > (typeof W !== 'undefined' ? W : 4000) - 36) p.vx *= -0.4;
        if (p.y < 40 || p.y > (typeof H !== 'undefined' ? H : 3760) - 40) p.vy *= -0.4;
        p.x = Math.max(36, Math.min((typeof W !== 'undefined' ? W : 4000) - 36, p.x));
        p.y = Math.max(40, Math.min((typeof H !== 'undefined' ? H : 3760) - 40, p.y));
      }
    }

    /* ---- 焦痕寿命 ---- */
    for (let i = G.scorch.length - 1; i >= 0; i--){
      G.scorch[i].life -= dt;
      if (G.scorch[i].life <= 0) G.scorch.splice(i, 1);
    }

    /* ---- 播报寿命：按真实时间走，暂停/掉帧也不会让播报一直挂在屏幕上 ---- */
    const wall = wallNow();
    for (let i = G.killfeed.length - 1; i >= 0; i--){
      const item = G.killfeed[i];
      if (typeof item.born === 'number') item.life = (item.maxLife || 4.6) - (wall - item.born) / 1000;
      else item.life -= dt;
      if (item.life <= 0) G.killfeed.splice(i, 1);
    }
    for (let i = G.news.length - 1; i >= 0; i--){
      const item = G.news[i];
      if (typeof item.born === 'number') item.life = (item.maxLife || 9.5) - (wall - item.born) / 1000;
      else item.life -= dt;
      if (item.life <= 0) G.news.splice(i, 1);
    }

    /* ---- 灾难等级：火场 + 燃烧的人 + 累计死亡 + 爆炸 ---- */
    let burning = 0;
    for (const list of lists) for (const e of list) if (e && e.onFire) burning++;
    let burningCars = 0;
    if (G.cars) for (const c of G.cars) if (c.burning > 0 || c.exploded) burningCars++;
    if (typeof CL3 !== 'undefined' && CL3.countBurning) burningCars += CL3.countBurning();
    const raw = Math.min(5, Math.max(0,
      (G.fires ? G.fires.length : 0) * 0.075 +
      burning * 0.42 +
      burningCars * 0.22 +
      Math.min(18, G.chaosKills || 0) * 0.075 +
      Math.min(8, G.carExplodes || 0) * 0.16
    ));
    G.chaosLevelF += (raw - G.chaosLevelF) * Math.min(1, 1.6 * dt);
    const lv = Math.max(0, Math.min(5, Math.round(G.chaosLevelF)));
    if (lv !== G.chaosLevel){
      G.chaosLevel = lv;
      if (lv >= 3 && lastLevel < 3){
        if (typeof CITY_NEWS!=='undefined') CITY_NEWS.alert();
        evt('siren', { level: lv });
      }
      lastLevel = lv;
    }

    // TideFire applies weather once, including elevated decks.
  };

  api.chaosLevel = function(){
    if (typeof G === 'undefined') return 0;
    return G.chaosLevel || 0;
  };

  api.stats = function(){
    if (!ensure()) return {};
    let burning = 0, launched = 0, charred = 0;
    const scan = (list) => {
      if (!list) return;
      for (const e of list){
        if (!e) continue;
        if (e.onFire) burning++;
        if (e.launched) launched++;
        if (e.charred) charred++;
      }
    };
    scan(G.npcs); scan(G.cats); scan(G.owners); scan(policeTargets());
    return {
      debris: G.debris.length,
      kills: G.chaosKills || 0,
      burning: burning,
      launched: launched,
      charred: charred,
      level: G.chaosLevel || 0,
      levelF: +(G.chaosLevelF || 0).toFixed(2),
      feed: G.killfeed.length,
      news: G.news.length,
      scorch: G.scorch.length,
      blasts: G.blasts.length
    };
  };

  api.burning = function(ent){ return !!(ent && ent.onFire); };
  api.dead = function(ent){ return !!(ent && ent.dead); };

  return api;
})();

window.CX = CX;
