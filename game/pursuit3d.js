/* 本局损失账本和分级追捕。账本随整局保留，追兵只存在于当前可步行的场景。 */
const PURSUIT = (function(){
  'use strict';

  const tiers = [
    { level:1, min:0,       role:'cat',     name:'家猫',       hint:'在身后留一坨，让猫滑倒' },
    { level:2, min:400000,  role:'broom',   name:'扫把住户',   hint:'绕到背后，避开横扫' },
    { level:3, min:1500000, role:'vacuum',  name:'吸尘器保洁', hint:'横向冲刺，脱离吸力' },
    { level:4, min:3000000, role:'thrower', name:'花盆邻居',   hint:'花盆落地前跑出圆圈' },
    { level:5, min:5000000, role:'agent',   name:'保险理赔员', hint:'急转弯躲网，被抓后立刻反抗' },
    { level:6, min:8000000, role:'army',    name:'军队围捕',   hint:'两人轮流落笼，留好冲刺体力' }
  ];
  // 旧城未配置耐久的物件沿用原来的冲撞次数，调价不改变手感。
  const sturdy = new Set(['desk','sofa','wardrobe','cabinet','tv','fridge','washer','tree','hydrant',
    'freezer','vending','trafficlight','parkedcar','parkedcar2','container','bus','forklift','truck',
    'boxcar','building','beacon','gantry','transformer','turnstile','lamp']);
  const speed = {
    ...PATROL3.roles,
    // speed, trigger distance, windup, active duration, recovery. Distances in simulation pixels.
    broom:   {speed:236, range:81,  halfAngle:1.15, windup:.46, active:.24, cooldown:1.65},
    vacuum:  {speed:195, range:166, halfAngle:.57,  windup:.56, active:1.1, cooldown:2.25},
    thrower: {speed:190, range:274, radius:54,      windup:.85, active:.32, cooldown:2.6, lead:.16},
    agent:   {speed:292, range:94,  radius:43,      windup:.47, active:.32, cooldown:1.65, lead:.09},
    army:    {speed:255, range:325, radius:72,      windup:.92, active:.56, cooldown:3.1, lead:.32}
  };

  function reset(){
    G.pursuit = {
      incidents:[], recent:[], loss:0, level:1, tier:tiers[0], next:tiers[1], latest:null,
      ledger:Object.create(null), paid:new WeakMap(), nearCats:0, catSerial:0, escapes:0, escapeUntil:0, directBroken:0, directWalls:0,
      units:[], map:null, spawnIn:0, nextAttack:0, markUntil:0
    };
    for (const m of [MAP.ground, MAP.attic]){
      for (const o of m.objs){
        if(['hole','stairs','pipe','sewer','elevator','manhole','parkingline','pond','pitmark','sand'].includes(o.kind)){
          o.breakable=false;
          continue;
        }
        if(o.breakable && o.hp>0 && o.hp<999)continue;
        o.breakable=true;
        o.maxHp=o.hp=sturdy.has(o.kind) ? 4 : 2;
      }
    }
  }

  function info(role){
    return PATROL3.roles[role] || tiers.find(t=>t.role===role);
  }
  function label(tier){
    const extra=Object.values(PATROL3.roles).find(r=>r.level===tier.level);
    return extra?tier.name+'·'+extra.short:tier.name;
  }
  function unlocked(role){
    const tier=info(role);
    return !!tier && G.pursuit.level>=tier.level && G.pursuit.loss>=tiers[tier.level-1].min;
  }

  function record(key, kind, {indirect=false,asset,at,source}={}){
    const p = G.pursuit;
    if (!p || !G.running || G.over || !G3.started) return;
    asset=asset?.claimAsset ?? asset;
    const [price,label] = VALUATION3.quote(key,kind,asset);
    // 连带物损按三成定损。同一辆车报废或同一栋楼坍塌时，抵扣已入账的打滑或破墙费用。
    const paid = asset ? p.paid.get(asset) || 0 : 0;
    const totalLoss = key==='carCrashes' || (key==='broken' && kind==='building');
    const amount = Math.round(price * (indirect ? .3 : 1)) - (totalLoss ? paid : 0);
    if (amount<=0) return 0;
    if (asset) p.paid.set(asset,paid+amount);
    const item = p.ledger[key] ??= {count:0, amount:0, lines:Object.create(null)};
    item.count++;
    item.amount += amount;
    // 行为统计按事件累计，明细按物品列出。单价只在本行每笔实收都相同时显示。
    const line = item.lines[label] ??= {key,label,count:0,amount:0,unit:amount};
    if(line.unit!==amount)line.unit=null;
    line.count++;
    line.amount+=amount;
    p.loss += amount;
    CITY_NEWS.claim(key,kind,amount,label,at,Evidence.of(source)||Evidence.active);
    // 物损按发生处的世界坐标显示，金额采用抵扣后的实际入账值。
    if(at && typeof FX3!=='undefined' && Math.hypot(at.x-rat.x/TILE,at.z-rat.y/TILE)<28){
      FX3.text(at.x,at.z,'+¥'+amount.toLocaleString('zh-CN'),'#ffda91',21,at.base??at.y);
    }
    p.latest = {amount, label:(indirect?'连带':'')+label, t:G.t};
    p.recent.unshift({...p.latest,t:G.livedTime});
    if(p.recent.length>3)p.recent.pop();
    if (p.next && p.loss >= p.next.min){
      while (p.next && p.loss >= p.next.min){
        p.tier = p.next;
        p.level = p.tier.level;
        p.next = tiers[p.level] || null;
      }
      p.spawnIn = Math.min(p.spawnIn,.55);
      sfx.warn();
    }
    Evidence.record(key,kind,amount,source,at,indirect,asset);
    return amount;
  }

  // 旧城的住宅和商场与马路共用地图。增援的出发点也要在对应场所内。
  function location(x,y){
    if(G.inBuilding){
      if(G.inBuilding.building?.airport || G.inBuilding.id===TIDE_SITE.terminal.id)return null;
      return CITYGAME.current()?.plan?.program;
    }
    if(G.floor)return 'apartment';
    const a=x/TILE,b=y/TILE;
    if(TIDE_SITE.airfield(a,b)||TIDE_SITE.sanctuary(a,b))return null;
    if(a>=0 && b>=0 && a<CITY3D.LEGACY.w && b<CITY3D.LEGACY.h){
      const i=CITY.blocksX.findIndex(([l,r])=>a>=l+1 && a<r);
      const j=CITY.blocksY.findIndex(([l,r])=>b>=l+1 && b<r);
      const lot=LOT_PLAN[j]?.[i];
      if(lot==='mall' || lot==='supermarket')return 'retail';
      if((i===0 && j===0 && b<HY(16)) ||
        RESIDENCES.some(r=>a>=r.bx0 && a<r.bx1+1 && b>=r.by0 && b<r.by1+1))return 'apartment';
    }
    return PATROL_POSTS.walkable(a,b)?'street':null;
  }
  const cleaned=new Set(['apartment','lobby','office','hotel','school','club','retail','restaurant','gym','medical']);
  function serves(role,area){
    if(!area)return false;
    if(role==='broom' || role==='thrower')return area==='apartment';
    if(role==='vacuum')return cleaned.has(area);
    if(role==='agent')return cleaned.has(area) || ['street','parking','industrial'].includes(area);
    return role==='army' && area==='street';
  }
  function arrival(p, slot, area){
    const cx = Math.floor(rat.x/TILE), cy = Math.floor(rat.y/TILE);
    const q = [{x:cx,y:cy,steps:0}], seen = new Set([0]);
    const angle = rat.ang + [0,.55,-1.1,1.5,-.65,2.3,-2.6][slot];
    let best = null, score = -Infinity;
    for (let i=0; i<q.length; i++){
      const cell = q[i];
      if (cell.steps < 12){
        for (let j=0; j<4; j++){
          const a = cell.x + [1,0,-1,0][j], b = cell.y + [0,1,0,-1][j];
          const k = (a-cx) + 32*(b-cy);
          if (seen.has(k) || isBlockedTile(a,b) || CONTACT3.aiBlocked(a,b,G.floor)) continue;
          seen.add(k);
          q.push({x:a, y:b, steps:cell.steps+1});
        }
      }
      const x = (cell.x+.5)*TILE, y = (cell.y+.5)*TILE;
      const d = dist(rat.x,rat.y,x,y);
      if (d < 3*TILE || isBlockedAt(x,y,12) || p.units.some(u => dist(x,y,u.x,u.y)<1.4*TILE)) continue;
      if (location(x,y)!==area || CITYCATS.inView(x,y))continue;
      if (area==='street' && (onRoad(x,y) || STREET_SPACE.clearway(x/TILE,y/TILE)))continue;
      const value = -Math.abs(d/TILE-8) + 1.8*Math.cos(Math.atan2(y-rat.y,x-rat.x)-angle)
        - (onRoad(x,y) ? 1 : 0) - .12*cell.steps;
      if (value > score){ score=value; best={x,y}; }
    }
    return best;
  }

  function dispatch(p){
    // 执勤者与原有增援共用人数上限。没有对应场所时空出名额。
    const count=PATROL3.capacity(p);
    if(p.units.length>=count)return;
    const area=location(rat.x,rat.y);
    if(!area)return;
    for (let slot=1; slot<=count; slot++){
      if (p.units.some(u => u.slot === slot)) continue;
      const tier = tiers[Math.min(slot,tiers.length-1)];
      if (!unlocked(tier.role) || !serves(tier.role,area)) continue;
      const spot = arrival(p,slot,area);
      p.spawnIn = .85;
      if (!spot) return;
      p.units.push({
        ...spot, slot, seed:slot*31, role:tier.role, name:tier.name, floor:G.floor, vx:0, vy:0,
        ang:Math.atan2(rat.y-spot.y,rat.x-spot.x), bob:0, state:'chase',
        path:[], pathT:0, stuck:0, slipT:0, cooldown:1.15, attack:null
      });
      return;
    }
  }

  function stop(u){
    u.vx = u.vy = 0;
    u.walkSpeed=u.stepWeight=u.runMix=0;
    u.path.length = 0;
    u.pathT = 0;
  }

  function chase(u, def, dt, clear, d){
    if(clear)u.state = 'chase';
    // 远程追兵保持距离，给近身角色留位置。
    if (clear && d < def.range * .67){ stop(u); return; }
    u.pathT -= dt;
    let x = rat.x, y = rat.y;
    if(!clear){
      if(!u.path.length){stop(u);u.activity='survey';u.activityPhase=(G.t%2)*.5;return;}
      x=u.path[0].x;y=u.path[0].y;
    }else if (u.stuck > .16){
      if (u.pathT<=0){
        u.pathT = .36;
        u.path = CITYCATS.humanRoute(u);
      }
      while (u.path.length && dist(u.x,u.y,u.path[0].x,u.path[0].y)<12) u.path.shift();
      if (u.path.length){ x = u.path[0].x; y = u.path[0].y; }
    } else {
      u.path.length = 0;
      u.pathT = 0;
    }
    let dx=x-u.x, dy=y-u.y;
    const norm = Math.max(1,Math.hypot(dx,dy));
    dx/=norm; dy/=norm;
    for (const v of G.pursuit.units){
      if (u===v || v.altitude) continue;
      const gap = dist(v.x,v.y,u.x,u.y);
      if (gap>=36 || !gap) continue;
      const push = (36-gap)/(gap*23);
      dx += (u.x-v.x)*push; dy += (u.y-v.y)*push;
    }
    // 接近同伴会逐渐放慢或错开，拐角实测位移带动步幅，撞到墙时不会原地跑。
    const factor=clear?1:(u.state==='search'?.72:.48);
    const k=factor*def.speed/Math.max(1,Math.hypot(dx,dy)),response=1-Math.exp(-dt*13);
    u.vx+=(dx*k-u.vx)*response;u.vy+=(dy*k-u.vy)*response;
    const px=u.x, py=u.y;
    u.x += u.vx*dt; u.y += u.vy*dt;
    resolveTile(u,12,px,py);
    const distance=dist(px,py,u.x,u.y);
    u.stuck=distance<def.speed*dt*.2?u.stuck+dt:0;
    u.walkSpeed=dt?distance/dt:0;
    humanStride(u,distance/TILE,dt);
    const angle=Math.atan2(dy,dx)-u.ang;
    u.ang+=Math.atan2(Math.sin(angle),Math.cos(angle))*response;
    u.bob=u.stepPhase||0;
  }

  function slip(u){
    const poo=stepOnPoop(u);
    if(!poo)return false;
    Evidence.attach(u,poo);
    const angle=Math.hypot(u.vx,u.vy)>30?Math.atan2(u.vy,u.vx):u.ang||0;
    Antics.humanSlip(u,poo);
    stop(u);
    u.state='slip'; u.slipT=POO[poo.type]?.sticky?2.75:2; u.attack=null; u.cooldown=2.6;
    if(poo.fromRat&&u.role!=='dog'){
      const speed=260+(poo.runny||0)*140;
      u.slipVx=Math.cos(angle)*speed;u.slipVy=Math.sin(angle)*speed;
      u.ratIncidentUntil=G.t+u.slipT;
      Mischief.beginSlide(u,poo);
    }
    Comedy.slip(u,poo);
    G.ownerSlips++;
    record('ownerSlips',null,{source:poo});
    questTick('ownerslip',1);
    sfx.slip();
    popText(u.x,u.y-22,'滑倒！','#ffe69a',18);
    return true;
  }

  function eligible(u){
    return unlocked(u.role) || !!u.duty && u.provokedUntil>G.t;
  }

  function checkSlip(u,dt){
    if (u.slipT>0){
      if(u.ratIncidentUntil>G.t&&Math.hypot(u.slipVx,u.slipVy)>1){
        const px=u.x,py=u.y,drag=Math.pow(.03,dt);
        u.slipVx*=drag;u.slipVy*=drag;
        u.x+=u.slipVx*dt;u.y+=u.slipVy*dt;
        resolveTile(u,12,px,py);
        Mischief.slideHuman(u,px,py);
      }
      u.slipT=Math.max(0,u.slipT-dt);
      return true;
    }
    return slip(u);
  }

  function windup(u, def, p){
    let x=rat.x, y=rat.y;
    if (def.lead){
      const tx=x+rat.vx*def.lead, ty=y+rat.vy*def.lead;
      if (!isBlockedAt(tx,ty,9) && lineOfSight(x,y,tx,ty) && lineOfSight(u.x,u.y,tx,ty)){
        x=tx; y=ty;
      }
    }
    stop(u);
    u.ang=Math.atan2(y-u.y,x-u.x);
    u.attack = {phase:'windup',progress:0,x,y,range:def.range,
      radius:def.radius || 0, halfAngle:def.halfAngle || 0};
    // 错开不同追兵的预警，避免两只笼子叠在一起。
    p.nextAttack = u.role==='army' ? .89 : u.duty ? .70 : .48;
    sfx.warn();
  }

  function strike(u,a,dt){
    if (a.hit || rat.inv>0 || rat.dashT>0 || !PATROL3.sees(u)) return;
    const dx=rat.x-u.x, dy=rat.y-u.y, d=Math.hypot(dx,dy);
    if (a.halfAngle){
      if (d>a.range || dx*Math.cos(u.ang)+dy*Math.sin(u.ang)<d*Math.cos(a.halfAngle)) return;
    } else if (dist(a.x,a.y,rat.x,rat.y)>a.radius) return;
    if (u.role==='drone'){
      a.hit=true;
      G.pursuit.markUntil=G.t+4;
      sfx.warn();
      return;
    }
    if (u.role==='dog' && d>HERO3.catchRange(u,30))return;
    if (u.role==='vacuum' && d>30){
      const k=Math.min(d-25,dt*245)/d;
      const px=rat.x, py=rat.y;
      rat.x-=dx*k; rat.y-=dy*k;
      resolveTile(rat,11,px,py);
      return;
    }
    a.hit=true;
    if (u.role==='broom' || u.role==='thrower'){
      const sweep=u.role==='broom';
      if (sweep){
        pushMouse(u.ang,60);
      }
      rat.dazed=sweep ? .55 : 1.05;
      rat.stamina=Math.max(0,rat.stamina-(sweep ? 24 : 36));
      rat.inv=.68;
      G.combo=0; G.comboT=0;
      G.shake=.85; G.shakeT=.15; G.flash=.14;
      popText(rat.x,rat.y-24,sweep ? '扫飞！' : '砸晕！','#ff9873',20);
      sfx.npcHitRat();
    } else {
      G3.catchPursuer(u);
    }
  }

  function attack(u, def, dt){
    const a=u.attack;
    a.progress += dt/(a.phase==='windup' ? def.windup : def.active);
    if (a.progress>=1){
      if (a.phase==='active'){
        u.attack=null; u.cooldown=def.cooldown;
        return;
      }
      a.phase='active'; a.progress=0;
      if (u.role==='thrower' || u.role==='army'){
        burst(a.x,a.y,12,u.role==='army'?'#d6e2ab':'#de8954',160);
        sfx.hitBreak();
      } else if(!u.altitude)sfx.npcSwat(u.role==='broom' ? 'sweep' : 'grab');
    }
    if (a.phase==='active'){
      if(u.role==='dog' && !a.hit)PATROL3.pounce(u,a,dt);
      strike(u,a,dt);
    }
  }

  function update(dt, walkable){
    const p=G.pursuit;
    if (!p || G.over || !G.running) return;
    const map=walkable ? MAP[G.floor] : null;
    if (p.map!==map){
      PATROL3.recall(p,true);
      p.map=map; p.units.length=0; p.spawnIn=1; p.nextAttack=0;
    }
    const hidden=G.inPipe || G.inHole || rat.hidden>0;
    if(map && !hidden && !G3.catchState())p.spawnIn=Math.max(0,p.spawnIn-dt);
    PATROL3.update(p,dt,!!map && !G.inBuilding && !G.floor,hidden);
    if(!dt)return;
    if (!map || G.inPipe || G3.catchState()){
      for (const u of p.units){
        if (u.slipT>0 || u.attack?.hit && G3.catchState()) continue;
        stop(u); u.state='idle'; u.attack=null;
        u.routine=DAILY3.at('guard',u.seed);
        u.activity=u.routine.id==='report'?'listen':u.routine.id==='watch'?'lookAround':'survey';
        u.activityPhase=((DAY3.elapsed+(u.slot??u.seed))%4)/4;
        u.cooldown=Math.max(.55,u.cooldown);
      }
      return;
    }
    p.nextAttack-=dt;
    for (let i=p.units.length-1;i>=0;i--){
      const u=p.units[i], def=speed[u.role], d=dist(u.x,u.y,rat.x,rat.y);
      if(u.jetLift)continue;
      if (!eligible(u) || d>26*TILE || u.stuck>3){
        if(u.duty)PATROL3.release(u);
        p.units.splice(i,1); p.spawnIn=Math.max(p.spawnIn,1.55);
        continue;
      }
      u.cooldown-=dt;
      if(!u.altitude && checkSlip(u,dt))continue;
      if(u.duty && PATROL3.recoil(u,dt))continue;
      u.activity=null;
      if(G.inHole||rat.hidden>0)u.attack=null;
      if(!u.attack && Antics.inspect(u,dt))continue;
      if (u.attack){
        attack(u,def,dt);
        if (G3.catchState()) return;
        continue;
      }
      const clear=u.duty?!hidden&&PATROL3.sees(u):Senses.human(u,d,dt);
      if (clear && d<def.range && u.cooldown<=0 && p.nextAttack<=0 && rat.inv<=0){
        windup(u,def,p);
      } else if(u.duty){
        if(!PATROL3.chase(u,p,dt,clear,d)){
          PATROL3.release(u);p.units.splice(i,1);
        }
      } else {
        chase(u,def,dt,clear,d);
        if (clear && d<def.range) u.ang=Math.atan2(rat.y-u.y,rat.x-u.x);
      }
    }
    if (!G.inHole && rat.hidden<=0 && p.spawnIn<=0 && p.level>1) dispatch(p);
  }

  return {tiers, rates:VALUATION3.rates, reset, record, info, label, unlocked, eligible, checkSlip, update};
})();
