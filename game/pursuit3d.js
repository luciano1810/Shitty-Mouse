/* 本局损失账本和分级追捕。账本随整局保留，追兵只存在于当前可步行的场景。 */
const PURSUIT = (function(){
  'use strict';

  const tiers = [
    { level:1, min:0,       role:'cat',     name:'家猫',       hint:'在身后留一坨，让猫滑倒' },
    { level:2, min:50000,   role:'broom',   name:'扫把住户',   hint:'绕到背后，避开横扫' },
    { level:3, min:180000,  role:'vacuum',  name:'吸尘器保洁', hint:'横向冲刺，脱离吸力' },
    { level:4, min:450000,  role:'thrower', name:'花盆邻居',   hint:'花盆落地前跑出圆圈' },
    { level:5, min:800000,  role:'agent',   name:'保险理赔员', hint:'急转弯躲网，被抓后立刻反抗' },
    { level:6, min:1600000, role:'army',    name:'军队围捕',   hint:'士兵落笼配坦克炮击，躲开红圈诱爆沿街目标' }
  ];
  const extras = {
    tank: {
      level:6, role:'tank', name:'围捕坦克', short:'坦克',
      warning:'坦克正在瞄准！快跑！',
      hint:'躲开红色炮击圈，可把炮弹引向建筑和车辆'
    }
  };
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
    army:    {speed:255, range:325, radius:72,      windup:.92, active:.56, cooldown:3.1, lead:.32},
    tank:    {speed:145, range:560, minRange:96, radius:128, windup:1.35, active:.55, cooldown:3.3, lead:.48}
  };

  function reset(){
    G.pursuit = {
      regions:new Map(), peak:1, incidents:[], recent:[], recentSeq:0, loss:0, level:1, tier:tiers[0], next:tiers[1], latest:null,
      ledger:Object.create(null), paid:new WeakMap(), nearCats:0, catSerial:0, escapes:0, escapeUntil:0, directBroken:0, directWalls:0,
      units:[], map:null, spawnIn:0, nextAttack:0, markUntil:0, tankAnnounced:false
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
    return PATROL3.roles[role] || extras[role] || tiers.find(t=>t.role===role);
  }
  function label(tier){
    const extra=Object.values(PATROL3.roles).find(r=>r.level===tier.level)
      || Object.values(extras).find(r=>r.level===tier.level);
    return extra?tier.name+'·'+extra.short:tier.name;
  }
  function unlocked(role){
    const tier=info(role);
    return !!tier && G.pursuit.level>=tier.level && (G.pursuit.region?.heat??G.pursuit.loss)>=tiers[tier.level-1].min;
  }

  function record(key, kind, {indirect=false,asset,at,source}={}){
    const p = G.pursuit;
    if (!p || !G.running || G.over || !G3.started) return;
    asset=asset?.claimAsset ?? asset;
    const [price,label] = VALUATION3.quote(key,kind,asset);
    // 连带物损不打折，按全额入账；同一辆车报废或同一栋楼坍塌时，抵扣已入账的打滑或破墙费用。
    const paid = asset ? p.paid.get(asset) || 0 : 0;
    const totalLoss = key==='carCrashes' || (key==='broken' && kind==='building');
    const amount = Math.round(price) - (totalLoss ? paid : 0);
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
    PursuitRegions.record(p,amount,at,indirect,key);
    p.loss += amount;
    CITY_NEWS.claim(key,kind,amount,label,at,Evidence.of(source)||Evidence.active);
    // 物损按发生处的世界坐标显示，金额采用抵扣后的实际入账值，并给近身破坏/撞车/滑倒补足打击感微震与粒子。
    if(at && typeof FX3!=='undefined'){
      const dAt=Math.hypot(at.x-rat.x/TILE,at.z-rat.y/TILE);
      if(dAt<28){
        FX3.text(at.x,at.z,'+¥'+amount.toLocaleString('zh-CN'),'#ffda91',21,at.base??at.y);
      }
      if(dAt<22){
        const prox=Math.pow(1-dAt/22,1.6);
        const heavy=key==='carCrashes'||key==='train'||key==='rail'||(key==='broken'&&kind==='building');
        const crack=key==='wallsBroken'||(key==='broken'&&amount>=600);
        const slip=key==='carSlips'||key==='npcSlips'||key==='catSlips'||key==='ownerSlips';
        if(heavy){
          if(typeof C3!=='undefined'&&C3.kick)C3.kick(Math.min(1.05,0.42+0.62*prox),0.26);
          if(FX3.burst)FX3.burst(at.x,at.z,0xffa43b,Math.round(8+10*prox),0.8+0.6*prox);
        }else if(crack){
          if(typeof C3!=='undefined'&&C3.kick)C3.kick(Math.min(0.55,0.18+0.34*prox),0.16);
          if(FX3.burst&&dAt<14)FX3.burst(at.x,at.z,0xffe094,Math.round(5+6*prox),0.45+0.4*prox);
        }else if(slip&&dAt<13){
          if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.14+0.14*prox,0.12);
          if(FX3.burst)FX3.burst(at.x,at.z,0xfff2a8,4,0.35);
        }
      }
    }
    Evidence.record(key,kind,amount,source,at,indirect,asset);
    const liveChain = typeof Evidence!=='undefined' && Evidence.live ? Evidence.live() : null;
    const chainN = liveChain ? (liveChain[1] || 1) : 1;
    const entryLabel = (indirect?'连带':'')+label;
    p.latest = {amount, label:entryLabel, t:G.t};
    const topRecent = p.recent[0];
    if(topRecent && topRecent.label===entryLabel && topRecent.at!=null && G.t-topRecent.at<1.5){
      topRecent.amount += amount;
      topRecent.count = (topRecent.count || 1) + 1;
      topRecent.t = G.livedTime;
      topRecent.at = G.t;
      topRecent.big = true;
      topRecent.chain = Math.max(topRecent.chain || 1, chainN);
    }else{
      p.recent.unshift({
        ...p.latest, t:G.livedTime, at:G.t, id:++p.recentSeq, count:1,
        big:amount>=2000 || chainN>=2, chain:chainN
      });
      if(p.recent.length>4)p.recent.pop();
    }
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
    return (role==='army' || role==='tank') && area==='street';
  }
  function tankTileFree(tx,tz){
    const ix=Math.floor(tx), iz=Math.floor(tz);
    if(CITY3D.isSea?.(ix,iz) || TIDE_SITE.airfield(ix,iz) || TIDE_SITE.sanctuary(ix,iz))return false;
    if(CITY3D.railBedAt?.(ix,iz) || CITY3D.bridgeAt?.(ix,iz) || CITY3D.railMarginAt?.(ix,iz))return false;
    if(CITY3D.worksite?.contains?.(ix,iz,0))return false;
    const b=CITY3D.buildingAt?.(ix,iz);
    if(b && !CITYBREACH.ruined(b.id))return false;
    const ch=tileFloorKind(ix,iz);
    return ch!=='#' && ch!=='~' && ch!=='w2' && ch!=='V' && ch!=='w' && ch!=='X';
  }
  function tankClear(x,y,r=54,ang=null){
    const cx=x/TILE, cz=y/TILE;
    if(!tankTileFree(Math.floor(cx),Math.floor(cz)))return false;
    if(ang!=null){
      const ca=Math.cos(ang), sa=Math.sin(ang);
      const hl=2.15, hw=1.35;
      for(const [u,v] of [[hl,hw],[hl,-hw],[-hl,hw],[-hl,-hw],[hl,0],[-hl,0],[0,hw],[0,-hw]]){
        if(!tankTileFree(Math.floor(cx+ca*u-sa*v),Math.floor(cz+sa*u+ca*v)))return false;
      }
      return true;
    }
    const rm=r/TILE;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      if(!tankTileFree(Math.floor(cx+Math.cos(a)*rm),Math.floor(cz+Math.sin(a)*rm)))return false;
    }
    return true;
  }
  function arrivalTank(p,target){
    const cx=Math.floor(target.x/TILE), cy=Math.floor(target.y/TILE);
    let best=null, score=-Infinity;
    for(let dy=-18;dy<=18;dy+=2){
      for(let dx=-18;dx<=18;dx+=2){
        const r2=dx*dx+dy*dy;
        if(r2<36 || r2>324)continue;
        const x=(cx+dx+.5)*TILE, y=(cy+dy+.5)*TILE;
        if(!tankClear(x,y,62))continue;
        if(typeof CL3!=='undefined' && CL3.anyCarNear && CL3.anyCarNear(x/TILE,y/TILE,3.6))continue;
        if(p.units.some(u=>dist(x,y,u.x,u.y)<2.8*TILE))continue;
        const road=onRoad(x,y);
        if(!road && location(x,y)!=='street')continue;
        const d=Math.sqrt(r2);
        const hidden=CITYCATS.inView(x,y)?0:2.2;
        const v=-Math.abs(d-11.5)+(road?4.2:0)+hidden+1.1*Math.cos(Math.atan2(y-rat.y,x-rat.x)-rat.ang);
        if(v>score){score=v;best={x,y};}
      }
    }
    return best;
  }
  function arrival(p, slot, area, target){
    const cx = Math.floor(target.x/TILE), cy = Math.floor(target.y/TILE);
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
      const d = dist(target.x,target.y,x,y);
      if (d < 3*TILE || isBlockedAt(x,y,12) || p.units.some(u => dist(x,y,u.x,u.y)<1.4*TILE)) continue;
      if (location(x,y)!==area || CITYCATS.inView(x,y))continue;
      if (area==='street' && (onRoad(x,y) || STREET_SPACE.clearway(x/TILE,y/TILE)))continue;
      const value = -Math.abs(d/TILE-8) + 1.8*Math.cos(Math.atan2(y-rat.y,x-rat.x)-angle)
        - (onRoad(x,y) ? 1 : 0) - .12*cell.steps;
      if (value > score){ score=value; best={x,y}; }
    }
    return best;
  }

  function dispatch(p,target){
    // 执勤者与原有增援共用人数上限。没有对应场所时空出名额。
    const count=PATROL3.capacity(p);
    if(p.units.length>=count)return;
    const area=location(target.x,target.y);
    if(!area)return;
    // 六级街面优先调派一辆主战坦克（占用 6 号位），与 5 号位军队步兵配合围捕。
    if(area==='street' && unlocked('tank') && !p.units.some(u=>u.role==='tank' || u.slot===6)){
      const spot=arrivalTank(p,target);
      if(spot){
        p.spawnIn=.85;
        const ang=Math.atan2(target.y-spot.y,target.x-spot.x);
        const tank={
          ...spot, slot:6, seed:186, role:'tank', name:extras.tank.name, floor:0,
          vx:0, vy:0, ang, turretAng:ang, pitchKick:0, recoil:0, muzzleT:0,
          trackDist:0, crushT:0, shell:null, shots:0,
          bob:0, state:'chase', path:[], pathT:0, stuck:0, slipT:0, cooldown:1.4, attack:null
        };
        tank.last={x:target.x,y:target.y};
        p.units.push(tank);
        if(!p.tankAnnounced){
          p.tankAnnounced=true;
          if(typeof CITY_NEWS!=='undefined' && CITY_NEWS.breaking){
            const where=typeof CITY3D!=='undefined'&&CITY3D.districtAt?CITY3D.districtAt(spot.x/TILE,spot.y/TILE)?.name||'潮湾市':'潮湾市';
            CITY_NEWS.breaking('主战坦克已驶入街区！','军队出动重装围捕一只老鼠，沿街商户连夜买保险',{
              topic:'tankDeploy',kind:'chaos',color:'#ff7a5a',where
            });
          }else if(typeof CITY_NEWS!=='undefined' && CITY_NEWS.special){
            CITY_NEWS.special('tankDeploy',{x:spot.x,y:spot.y,floor:0});
          }
        }
        return;
      }
    }
    if(area==='street'&&p.level<5){
      if(!p.region.seen||p.units.some(u=>u.borderUntil>G.t))PATROL3.investigate(p,target);
      return;
    }
    for (let slot=1; slot<=count; slot++){
      if (p.units.some(u => u.slot === slot)) continue;
      const tier = tiers[Math.min(slot,tiers.length-1)];
      if (!unlocked(tier.role) || !serves(tier.role,area)) continue;
      const spot = arrival(p,slot,area,target);
      p.spawnIn = .85;
      if (!spot) return;
      p.units.push({
        ...spot, last:{x:target.x,y:target.y}, slot, seed:slot*31, role:tier.role, name:tier.name, floor:G.floor, vx:0, vy:0,
        ang:Math.atan2(target.y-spot.y,target.x-spot.x), bob:0, state:'chase',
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
    }else if (u.stuck > .16 || (typeof npcClearPath==='function' && !npcClearPath(u,rat))){
      if (u.pathT<=0 || !u.path.length){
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
      const minSep = v.role==='tank' ? 115 : 36;
      if (gap>=minSep || !gap) continue;
      const push = (minSep-gap)/(gap*(v.role==='tank'?14:23));
      dx += (u.x-v.x)*push; dy += (u.y-v.y)*push;
    }
    // 接近同伴会逐渐放慢或错开，拐角实测位移带动步幅，撞到墙时不会原地跑。
    const factor=clear?1:(u.state==='search'?.72:.48);
    const k=factor*def.speed/Math.max(1,Math.hypot(dx,dy)),response=1-Math.exp(-dt*13);
    u.vx+=(dx*k-u.vx)*response;u.vy+=(dy*k-u.vy)*response;
    const px=u.x, py=u.y;
    u.x += u.vx*dt; u.y += u.vy*dt;
    resolveTile(u,12,px,py);
    if(!G.inBuilding && !G.floor && (CITY3D.isSea?.(u.x/TILE,u.y/TILE) || CITY3D.railBedAt?.(u.x/TILE,u.y/TILE))){
      u.x=px; u.y=py;
    }
    const distance=dist(px,py,u.x,u.y);
    u.stuck=distance<def.speed*dt*.2?u.stuck+dt:0;
    u.walkSpeed=dt?distance/dt:0;
    humanStride(u,distance/TILE,dt);
    const angle=Math.atan2(dy,dx)-u.ang;
    u.ang+=Math.atan2(Math.sin(angle),Math.cos(angle))*response;
    u.bob=u.stepPhase||0;
  }

  function wrapAng(a){
    return Math.atan2(Math.sin(a),Math.cos(a));
  }
  function tankGroundY(x,y){
    return window.CITYGAME?.groundYAt?.(x,y) ?? CITY3D.walkHeightAt?.(x/TILE,y/TILE) ?? 0;
  }
  function tankSees(u,d){
    if(G.inHole || G.inPipe || rat.hidden>0 || rat.inv>0 || u.floor!==G.floor)return false;
    if(d>18*TILE)return false;
    const steps=Math.max(1,Math.ceil(d/20));
    for(let i=1;i<steps;i++){
      const t=i/steps;
      const mx=Math.floor((u.x+(rat.x-u.x)*t)/TILE), mz=Math.floor((u.y+(rat.y-u.y)*t)/TILE);
      const b=CITY3D.buildingAt?.(mx,mz);
      if(b && !CITYBREACH.ruined(b.id))return false;
      if(tileFloorKind(mx,mz)==='#')return false;
    }
    return true;
  }
  function updateTurret(u,dt){
    const q=u.attack||u.last;
    const goal=q?Math.atan2(q.y-u.y,q.x-u.x):u.ang;
    const diff=wrapAng(goal-(u.turretAng??u.ang));
    u.turretAng=(u.turretAng??u.ang)+clamp(diff,-2.35*dt,2.35*dt);
    u.recoil=Math.max(0,(u.recoil||0)-dt*1.55);
    u.muzzleT=Math.max(0,(u.muzzleT||0)-dt);
    u.pitchKick=Math.max(0,(u.pitchKick||0)-dt*2.4);
  }
  function crushAhead(u,dt){
    u.crushT=(u.crushT||0)-dt;
    if(u.crushT>0 || (u.walkSpeed||0)<24)return;
    u.crushT=.20;
    const bx=(u.x+Math.cos(u.ang)*74)/TILE, bz=(u.y+Math.sin(u.ang)*74)/TILE;
    const by=tankGroundY(u.x,u.y);
    const at={x:bx,z:bz,y:by+.52,base:by,scope:'street'};
    if(!u.crushEvidence)u.crushEvidence=Evidence.begin('tank','坦克碾压误损',u,at);
    const hits=Evidence.within(u.crushEvidence,()=>
      CITYDAMAGE.area(at,1.85,true,{amount:18,cars:true,guards:true}));
    if(hits>0){
      u.pitchKick=Math.max(u.pitchKick||0,.32);
      WRECK3.scatter(at,'metal',8,1.15);
      WRECK3.plume(at,'dust',.9,1.05);
      if(dist(u.x,u.y,rat.x,rat.y)<22*TILE){
        sfx.hitBreak();
        G.shake=Math.max(G.shake||0,.35);G.shakeT=Math.max(G.shakeT||0,.1);
        if(Math.random()<.35)addText(bx*TILE,bz*TILE-30,'坦克碾过去了！','#ffd080',14);
      }
    }
  }
  function chaseTank(u,def,dt,clear,d){
    u.state=clear?'chase':'search';
    // 停稳开炮：进入最佳炮击距离且有视线时刹车瞄准。
    if(clear && d<def.range*.66 && d>def.minRange){
      const drag=Math.exp(-dt*7);
      u.vx*=drag;u.vy*=drag;
      u.walkSpeed=Math.hypot(u.vx,u.vy);
      return;
    }
    const q=clear?rat:u.last;
    if(!q||!clear&&dist(u.x,u.y,q.x,q.y)<2*TILE){stop(u);return;}
    let gx=q.x, gy=q.y;
    if(!clear || u.stuck>.45){
      u.pathT-=dt;
      if(u.pathT<=0){
        u.pathT=.65;
        u.path=findPath(u.x,u.y,gx,gy,0,false,(tx,tz)=>!tankTileFree(tx,tz),640)||[];
      }
      while(u.path.length && dist(u.x,u.y,u.path[0].x,u.path[0].y)<44)u.path.shift();
      if(u.path.length){gx=u.path[0].x;gy=u.path[0].y;}
    }else{
      u.path.length=0;u.pathT=0;
    }
    const want=Math.atan2(gy-u.y,gx-u.x);
    let diff=wrapAng(want-u.ang);
    // 前方贴墙时往空侧偏转，避免卡死在建筑转角。
    const probeDist=86;
    if(!tankClear(u.x+Math.cos(u.ang)*probeDist,u.y+Math.sin(u.ang)*probeDist,54,u.ang)){
      const leftOk=tankClear(u.x+Math.cos(u.ang+.75)*probeDist,u.y+Math.sin(u.ang+.75)*probeDist,54,u.ang+.75);
      const rightOk=tankClear(u.x+Math.cos(u.ang-.75)*probeDist,u.y+Math.sin(u.ang-.75)*probeDist,54,u.ang-.75);
      if(leftOk && !rightOk)diff=1.1;
      else if(rightOk && !leftOk)diff=-1.1;
      else diff=diff>=0?1.2:-1.2;
    }
    u.ang=wrapAng(u.ang+clamp(diff,-1.65*dt,1.65*dt));
    const align=Math.max(0,Math.cos(diff));
    const targetSpeed=def.speed*(.25+.75*align);
    const accel=1-Math.exp(-dt*4.5);
    u.vx+=(Math.cos(u.ang)*targetSpeed-u.vx)*accel;
    u.vy+=(Math.sin(u.ang)*targetSpeed-u.vy)*accel;
    const px=u.x, py=u.y;
    const nx=px+u.vx*dt, ny=py+u.vy*dt;
    if(tankClear(nx,ny,54,u.ang)){
      u.x=nx;u.y=ny;
    }else if(tankClear(nx,py,54,u.ang)){
      u.x=nx;u.vy*=-.2;
    }else if(tankClear(px,ny,54,u.ang)){
      u.y=ny;u.vx*=-.2;
    }else{
      u.vx*=.2;u.vy*=.2;
    }
    const moved=dist(px,py,u.x,u.y);
    u.walkSpeed=dt?moved/dt:0;
    u.trackDist=(u.trackDist||0)+moved/TILE;
    u.stuck=moved<def.speed*dt*.12?u.stuck+dt:0;
    crushAhead(u,dt);
  }
  function fireTankShell(u,a){
    const ang=u.turretAng??u.ang;
    const gY=tankGroundY(u.x,u.y);
    // 炮管路径检测：若炮管穿入紧贴的薄墙，炮弹直接从墙体表面引爆，不穿墙打出。
    let muzzleD=168;
    for(let md=60;md<=168;md+=24){
      const bx=Math.floor((u.x+Math.cos(ang)*md)/TILE), bz=Math.floor((u.y+Math.sin(ang)*md)/TILE);
      const b=CITY3D.buildingAt?.(bx,bz);
      if(b && !CITYBREACH.ruined(b.id)){ muzzleD=md; break; }
    }
    const sx=u.x+Math.cos(ang)*muzzleD, sy=u.y+Math.sin(ang)*muzzleD, sz=gY+1.68;
    const tz=tankGroundY(a.x,a.y)+.25;
    const dM=Math.max(2,dist(sx,sy,a.x,a.y)/TILE);
    const dur=clamp(dM/26,.14,.74);
    const arc=Math.min(1.75,dM*.065);
    const ev=Evidence.begin('tank','坦克炮击误损',null,{x:a.x/TILE,z:a.y/TILE});
    u.shell={
      x:sx, y:sy, z:sz,
      x0:sx, y0:sy, z0:sz,
      tx:a.x, ty:a.y, tz,
      t:0, dur, arc, ang,
      vx:(a.x-sx)/dur, vy:(a.y-sy)/dur, vz:0,
      evidence:ev
    };
    u.recoil=1;u.muzzleT=.24;u.pitchKick=1;u.shots=(u.shots||0)+1;
    const mAt={x:sx/TILE,z:sy/TILE,y:sz,base:gY,scope:'street',dx:Math.cos(ang),dz:Math.sin(ang)};
    if(typeof WRECK3!=='undefined'){
      WRECK3.scatter(mAt,'fire',18,1.6);
      WRECK3.plume(mAt,'dust',1.45,1.4);
    }
    burst(sx,sy,14,'#ffb84d',260);
    if(typeof sfx!=='undefined')(sfx.tankFire?sfx.tankFire(u.x,u.y):sfx.carExplode());
    addNoise(72,u.x,u.y);
    if(dist(u.x,u.y,rat.x,rat.y)<30*TILE){
      G.shake=Math.max(G.shake||0,.82);G.shakeT=Math.max(G.shakeT||0,.22);
      if(typeof C3!=='undefined' && C3.kick)C3.kick(.72,.22);
      popText(u.x,u.y-48,'开炮！','#ff8c42',21);
    }
  }
  function detonateTankShell(u,s,hitKind){
    const px=s.x, py=s.y, wx=px/TILE, wz=py/TILE;
    const base=tankGroundY(px,py);
    const wy=Math.max(base+.45,s.z);
    const at={x:wx,z:wz,y:wy,base,scope:'street',fromRat:true};
    const prevBroken=G.broken||0, prevWalls=G.wallsBroken||0, prevCars=G.carCrashes||0;
    const prevLoss=G.pursuit?.loss||0;
    Evidence.within(s.evidence,()=>{
      const scale=.90+Math.random()*.28;
      if(typeof WRECK3!=='undefined'){
        WRECK3.carBlast(at,5.8*scale,false);
        WRECK3.scatter(at,'fire',Math.round(34*scale),2.05*scale);
        WRECK3.scatter(at,'stone',Math.round(26*scale),1.85*scale);
        WRECK3.plume(at,'wreck',6.2*scale,2.25*scale);
      }
      window.TideDynamics?.emit('blast',{...at,shockRadius:13.5*scale},30,5.2*scale);
      CX.blast(px,py,0,{R:Math.round(215*scale),power:2.1,ignite:true,from:'tank',source:{ratCrash:true},lethal:92,base});
      if(hitKind==='building' && typeof CITYBREACH!=='undefined'){
        CITYBREACH.impact(at,4.2*scale,true,3);
      }
    });
    // 友军误伤：爆心附近尚未被炸死或抛飞的其他地面追兵会被冲击波掀翻。
    for(const v of G.pursuit?.units||[]){
      if(v===u || v.altitude || v.role==='tank' || v.dead || v.launched || v.burning || v.onFire)continue;
      const d=dist(px,py,v.x,v.y);
      if(d>215)continue;
      const a=Math.atan2(v.y-py,v.x-px);
      stop(v);
      v.state='slip';v.slipT=2.5;v.attack=null;v.cooldown=3.0;
      v.slipVx=Math.cos(a)*290;v.slipVy=Math.sin(a)*290;
      v.ratIncidentUntil=G.t+v.slipT;
      if(dist(v.x,v.y,rat.x,rat.y)<24*TILE)popText(v.x,v.y-28,'友军误伤！','#ffe08a',17);
    }
    if(dist(px,py,rat.x,rat.y)<32*TILE){
      if(typeof sfx!=='undefined')sfx.carExplode();
      if(typeof C3!=='undefined' && C3.kick)C3.kick(1.42,.36);
    }
    const collateral=(G.broken||0)-prevBroken+(G.wallsBroken||0)-prevWalls+(G.carCrashes||0)-prevCars;
    const deltaLoss=(G.pursuit?.loss||0)-prevLoss;
    if(!G.over && (collateral>0 || deltaLoss>=2000)){
      if(dist(px,py,rat.x,rat.y)<28*TILE){
        const label=deltaLoss>0?'炮弹打偏！误损 +¥'+deltaLoss.toLocaleString('zh-CN'):'误炸沿街设施！';
        popText(px,py-42,label,'#ffca6a',20);
      }
      if(typeof CITY_NEWS!=='undefined' && CITY_NEWS.special)CITY_NEWS.special('tankFire',{x:px,y:py,floor:0});
    }
  }
  function stepShell(u,dt){
    const s=u.shell;
    if(!s)return;
    const prevT=s.t;
    s.t=Math.min(s.dur,s.t+dt);
    const steps=Math.max(1,Math.ceil(dist(s.tx,s.ty,s.x0,s.y0)*(s.t-prevT)/(s.dur*26)));
    for(let i=1;i<=steps;i++){
      const ft=prevT+(s.t-prevT)*i/steps;
      const f=ft/s.dur;
      const nx=s.x0+(s.tx-s.x0)*f;
      const ny=s.y0+(s.ty-s.y0)*f;
      const nz=s.z0+(s.tz-s.z0)*f+4*s.arc*f*(1-f);
      s.vz=(nz-s.z)/Math.max(.001,(s.t-prevT)/steps);
      s.x=nx;s.y=ny;s.z=nz;
      const flown=dist(s.x0,s.y0,nx,ny);
      if(flown>12){
        const tx=Math.floor(nx/TILE), tz=Math.floor(ny/TILE);
        const b=CITY3D.buildingAt?.(tx,tz);
        if(b && !CITYBREACH.ruined(b.id) && nz<=(b.height||10)+.45){
          u.shell=null;detonateTankShell(u,s,'building');return;
        }
        // 检查是否半途砸中过路车辆！
        let hitCar=false;
        if(nz<2.25 && typeof CL3!=='undefined' && CL3.impactCars){
          CL3.impactCars(nx/TILE,nz,ny/TILE,2.2,(c,mesh)=>{
            if(!hitCar && mesh && !c.effect?.exploded &&
               CONTACT3.carHit(nx/TILE-c.x,ny/TILE-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(c.effect?.skid||0),.65)){
              hitCar=true;
            }
          });
        }
        if(hitCar){
          u.shell=null;detonateTankShell(u,s,'car');return;
        }
      }
      const gY=tankGroundY(nx,ny);
      if(f>=1 || nz<=gY+.08){
        s.z=Math.max(gY+.1,nz);
        u.shell=null;detonateTankShell(u,s,'ground');return;
      }
    }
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
    if(rat.bayTunnel)return false;
    if(u.borderUntil!=null)return u.borderUntil>G.t;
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
    if (u.role==='tank'){
      // 坦克炮手过于热情地预判走位并带一点炮术散布，老鼠一变向就会打偏炸毁沿街目标。
      const tx=x+rat.vx*def.lead, ty=y+rat.vy*def.lead;
      const scatterAng=(u.shots||0)*2.399+G.t*3.7;
      const scatterR=16+(Math.hypot(rat.vx,rat.vy)>40?24:10);
      x=tx+Math.cos(scatterAng)*scatterR;
      y=ty+Math.sin(scatterAng)*scatterR;
      u.vx=u.vy=u.walkSpeed=0;
      u.attack={phase:'windup',progress:0,x,y,range:def.range,radius:def.radius,halfAngle:0};
      p.nextAttack=.95;
      sfx.warn();
      return;
    }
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
    if (u.role!=='drone' && ((rat.jumpY||0)>.48 || rat.rideCar)) return;
    const dx=rat.x-u.x, dy=rat.y-u.y, d=Math.hypot(dx,dy);
    if (a.halfAngle){
      if (d>a.range || dx*Math.cos(u.ang)+dy*Math.sin(u.ang)<d*Math.cos(a.halfAngle)) return;
    } else if (dist(a.x,a.y,rat.x,rat.y)>a.radius) return;
    if (u.role==='drone'){
      a.hit=true;
      G.pursuit.markUntil=G.t+4;
      PursuitRegions.spot(G.pursuit);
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
      if (u.role==='tank'){
        a.hit=true;
        fireTankShell(u,a);
        return;
      }
      if (u.role==='thrower' || u.role==='army'){
        burst(a.x,a.y,12,u.role==='army'?'#d6e2ab':'#de8954',160);
        sfx.hitBreak();
      } else if(!u.altitude)sfx.npcSwat(u.role==='broom' ? 'sweep' : 'grab');
    }
    if (a.phase==='active' && u.role!=='tank'){
      if(u.role==='dog' && !a.hit)PATROL3.pounce(u,a,dt);
      strike(u,a,dt);
    }
  }

  function update(dt, walkable){
    const p=G.pursuit;
    if (!p || G.over || !G.running || !dt) return;
    PursuitRegions.begin(p);
    updateUnits(p,dt,walkable);
    if(G3.catchState()&&p.level>1)PursuitRegions.spot(p);
    PursuitRegions.advance(p,dt);
  }
  function updateUnits(p,dt,walkable){
    // The road below the plaza shares street coordinates but has no patrol
    // routes. Retire any pending street strike at the ramp, like a map change.
    const map=walkable&&!rat.bayTunnel ? MAP[G.floor] : null;
    if (p.map!==map){
      if(map&&p.map&&p.region.lastSeen>=G.t-dt-.001&&p.level>1)PursuitRegions.respond(p);
      PATROL3.recall(p,true);
      p.map=map; p.units.length=0; p.spawnIn=1; p.nextAttack=0;
    }
    const hidden=rat.bayTunnel || G.inPipe || G.inHole || rat.hidden>0 || (typeof TideSewer!=='undefined' && TideSewer.active());
    if(hidden)p.response=null;
    if(map && !hidden && !G3.catchState())p.spawnIn=Math.max(0,p.spawnIn-dt);
    PATROL3.update(p,dt,!!map && !G.inBuilding && !G.floor,hidden);
    if (!map || G.inPipe || G3.catchState() || (typeof TideSewer!=='undefined' && TideSewer.active())){
      for (const u of p.units){
        if (u.slipT>0 || u.dead || PATROL3.isIncapacitated(u) || u.attack?.hit && G3.catchState()) continue;
        stop(u); u.state='idle'; u.attack=null;
        if (!map || G.inPipe || (typeof TideSewer!=='undefined' && TideSewer.active())) u.shell=null;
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
      if(u.dead || (u.role==='police' && PATROL3.isIncapacitated(u))){
        u.attack=null;u.engaged=false;
        p.units.splice(i,1);
        continue;
      }
      if(u.launched){
        u.attack=null;
        continue;
      }
      const isTank=u.role==='tank';
      if(isTank){
        updateTurret(u,dt);
        if(u.shell)stepShell(u,dt);
        if(G.over)return;
      }
      if (!eligible(u) || d>(isTank?36:26)*TILE || u.stuck>(isTank?7:3)){
        if(u.duty)PATROL3.release(u);
        p.units.splice(i,1); p.spawnIn=Math.max(p.spawnIn,1.55);
        continue;
      }
      u.cooldown-=dt;
      if(!u.altitude && !isTank && checkSlip(u,dt))continue;
      if(u.duty && PATROL3.recoil(u,dt))continue;
      u.activity=null;
      if(G.inHole||rat.hidden>0)u.attack=null;
      if(!u.attack && Antics.inspect(u,dt))continue;
      const clear=u.duty?!hidden&&d<def.sight*TILE&&PATROL3.sees(u):
        isTank?tankSees(u,d):u.attack?Senses.sees(u,d,true):Senses.human(u,d,dt);
      if(clear){
        u.last={x:rat.x,y:rat.y};
        if(!u.altitude)PursuitRegions.spot(p);
      }
      if (u.attack){
        attack(u,def,dt);
        if (G3.catchState()) return;
        continue;
      }
      const aimed=!isTank || Math.abs(wrapAng(Math.atan2(rat.y-u.y,rat.x-u.x)-(u.turretAng??u.ang)))<.52;
      const inRange=d<def.range && (!def.minRange || d>def.minRange);
      if (clear && inRange && aimed && u.cooldown<=0 && !u.shell && (isTank || p.nextAttack<=0) && rat.inv<=0){
        windup(u,def,p);
      } else if(u.duty){
        if(!PATROL3.chase(u,p,dt,clear,d)){
          PATROL3.release(u);p.units.splice(i,1);
        }
      } else if(isTank){
        chaseTank(u,def,dt,clear,d);
      } else {
        chase(u,def,dt,clear,d);
        if (clear && d<def.range) u.ang=Math.atan2(rat.y-u.y,rat.x-u.x);
      }
    }
    const call=p.response;
    if(!hidden&&p.spawnIn<=0&&p.level>1&&(p.region.seen||call?.map===map&&call.until>G.t)){
      dispatch(p,p.region.seen?rat:call);
      p.response=null;
    }
  }

  return {tiers, rates:VALUATION3.rates, reset, record, info, label, unlocked, eligible, checkSlip, update};
})();
