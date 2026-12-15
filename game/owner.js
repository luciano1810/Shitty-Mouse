/* =========================================================
   owner —— 主人
   ---------------------------------------------------------
   他原来只是床上的一团被子。现在他是会爬起来追你的。

   状态机：
     sleep   睡着。动静到门槛就醒，越脏门槛越低。
     wake    坐起来、抓拖鞋、找手电。这一秒半你还跑得掉。
     patrol  拎着手电在屋里找。手电是一个扇形光锥，
             照到你 → 升级成 chase。
     chase   直线追。路上踩到屎会滑倒（这是个反击点）。
     slip    滑倒，躺一会儿。这时你从他身上拉一坨最值钱。
     mop     地上太脏他会先去拖，一边骂一边拖。
     return  拖完/追丢，走回床边躺下。

   他不穿墙，走格子，和猫共用 findPath。
   ========================================================= */

function ownerChaseSpeed(o){
  o = o || G.owner;
  const rage = 1 + o.anger*0.18;
  return (o.anger > 0.55 ? CFG.owner.rageSpeed : CFG.owner.chaseSpeed) * rage;
}

/* 主人是否看得见老鼠：取决于他朝向的扇形 + 手电 + 视线 */
function ownerSeesRat(o){
  o = o || G.owner;
  if (!peopleCanHunt() || o.floor !== G.floor) return false;
  if (G.inHole || G.inPipe || rat.hidden > 0) return false;

  const d = dist(o.x, o.y, rat.x, rat.y);
  const sight = CFG.owner.sight * (0.55 + o.torch*0.55) * (G.tvT > 0 ? 1.2 : 1);
  if (d > sight) return false;
  if (!lineOfSight(o.x, o.y, rat.x, rat.y)) return false;

  const angTo = Math.atan2(rat.y - o.y, rat.x - o.x);
  let da = Math.abs(((angTo - o.ang - (o.scan||0) + Math.PI) % TAU + TAU) % TAU - Math.PI);
  // 贴着身边时不用正对着也能察觉
  const near = d < 46;
  return near || da < CFG.owner.fov;
}

/* =========================================================
   每个主人自己的听觉
   ---------------------------------------------------------
   入睡后能否被吵醒取决于两件事：

     1. 他这一户听到了多少（o.heardRaw，由 addNoise 按距离投递）
     2. 自己屋里有多脏（附近屎越多，睡越浅）

   所以：在他床边拉一坨，他立刻醒；
         在三条街外放炮，他睡得很沉。
   ========================================================= */

/* 他家门口这一片现在有多脏（0..1） */
function ownerLocalMess(o){
  if (!o.box) return G.mess / 100;
  let area = 0;
  const x0 = o.box.x0*TILE - 60, x1 = (o.box.x1+1)*TILE + 60;
  const y0 = o.box.y0*TILE - 60, y1 = (o.box.y1+1)*TILE + 60;
  for (const p of G.poops){
    if (p.floor !== 0) continue;
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    const sp = p.r*(0.85 + (p.runny||0)*0.55);
    area += sp*sp / 1400;
  }
  return clamp(area*0.28, 0, 1);
}

function updateOwnerHearing(o, dt){
  // 声音自然消失：越久没人出声，他睡得越回去
  o.heardRaw = Math.max(0, (o.heardRaw || 0) - dt * HEAR_DECAY);
  // 自己屋里的味道也会让他睡不好：底噪抬高
  const mess = ownerLocalMess(o);
  o.roomNoise = mess;
  const base = mess * 34;
  o.heard = clamp((o.heardRaw + base) / CFG.owner.wakeNeed, 0, 1.6);

  // 快醒的人会翻身、皱眉
  o.stir = o.heard > 0.45 ? clamp((o.heard - 0.45) / 0.55, 0, 1) : 0;

  // 有人吵到他：头顶冒一个"嗯？"
  if (o.state === 'sleep' && o.heard > 0.34 && (o.heardT || -9) > (o.mutterT || -9) + 2.4){
    o.mutterT = o.heardT;
    o.mutter = { txt: pick(['嗯？','……谁','（翻身）','什么声音']), life: 1.6, max: 1.6 };
  }
  if (o.mutter){
    o.mutter.life -= dt;
    if (o.mutter.life <= 0) o.mutter = null;
  }
}

/* 醒来的判定：他自己听到的够不够 + 自己屋里脏不脏 */
function ownerWakeTest(o){
  o = o || G.owner;
  if (o.state !== 'sleep') return;
  // 屋里越脏，需要的动静越小（脏到 100 时门槛只剩 35%）
  const need = 1 - o.roomNoise * 0.65;
  if (o.heard >= need) wakeOwner(o, 'noise');
}

function wakeOwner(o, reason){
  if (!peopleCanHunt()) return;
  o = o || G.owner;
  if (o.state === 'wake' || o.state === 'patrol' || o.state === 'chase') return;
  // 他在二楼睡，一楼的响动也能把他吵下来
  o.state = 'wake';
  o.t = 0;
  o.awakeT = 0;
  o.torch = 1;
  o.anger = clamp(o.anger + (reason === 'noise' ? 0.10 : 0), 0, 1);
  G.lampOn = true; G.lamp = CFG.lampDur;
  G.noise = Math.max(40, G.noise * 0.4);

  questTick('wake', 1);
  sfx.ownerWake();
  popText(o.x, o.y - 30, '谁啊！', '#ffb894', 22);
  addText(o.x, o.y - 46,
    o.roomNoise > 0.4 ? o.name + ' 被这屋的味道熏醒了' : o.name + ' 被吵醒了',
    '#e2c98f', 12);
  // 他醒了，整条街都该知道是哪一家
  G.wokeHouse = { x:o.home.x, y:o.home.y, t:2.4 }
  for (const c of G.cats){ c.alert = 1; }
}

/* 主人踩到屎：滑倒 */
function ownerSlipCheck(o){
  o = o || G.owner;
  const p = stepOnPoop(o);
  if (!p) return;
  p.smear = clamp((p.smear||0) + 0.28, 0, 1);

  const a = (Math.hypot(o.vx, o.vy) > 30) ? Math.atan2(o.vy, o.vx) : o.ang;
  o.vx = o.vy = 0;
  Antics.humanSlip(o,p);
  o.state = 'slip'; o.t = 0;
  o.slipT = CFG.owner.slipStun*(POO[p.type]?.sticky?1.33:1);
  if(p.fromRat)o.ratIncidentUntil=G.t+o.slipT;
  o.slipVx = Math.cos(a) * 340;
  o.slipVy = Math.sin(a) * 340;
  Comedy.slip(o,p);
  o.torch = 0.2;
  o.path = [];
  G.ownerSlips++;
  questTick('ownerslip', 1);

  const gain = 120 + Math.round(G.mess * 4);
  Evidence.attach(o,p);
  Mischief.beginSlide(o,p);
  const fee = bookIncident('ownerSlips',gain,null,{source:p});
  popText(o.x, o.y - 40, '滑倒 ' + fee, '#ffd08a', 24);
  addText(o.x, o.y - 58, '主人趴在地上了', '#e8c48f', 12);
  ring(p.x, p.y, POO[p.type].light, 8, 90, 0.5);
  burst(o.x, o.y, 12, POO[p.type].light, 220);
  sfx.ownerSlip();
  G.shake = Math.max(G.shake, 0.7); G.shakeT = 0.12;
  G.hitStop = 0.035;
}

/* ---------- 每帧 ---------- */
function updateOwner(dt, o){
  o = o || G.owner;
  if (!o) return;
  /* 被炸死/烧死的主人：不再行动，留焦尸 */
  if (o.dead){
    o.vx = 0; o.vy = 0; o.torch = 0;
    return;
  }
  /* 着火：手电丢掉，趴在地上烧；火灭/烧死由 CX 判 */
  if (o.onFire){
    o.torch *= 0.9;
    o.vx *= 0.9; o.vy *= 0.9;
    if (o.state !== 'downed'){
      o.state = 'downed'; o.t = 0; o.downT = 99; o.path = [];
    }
  }
  const stepPX = o.x, stepPY = o.y;
  o.scan=0;
  o.bob += dt * (o.state === 'chase' ? 11 : 5);
  o.caughtCd = Math.max(0, o.caughtCd - dt);
  updateOwnerHearing(o, dt);
  if(typeof DAILY3!=='undefined')DAILY3.ownerTime(o);

  // 手电亮度的平滑
  const wantTorch = (o.state === 'patrol' || o.state === 'chase' || o.state === 'wake') ? 1 : 0;
  o.torch += (wantTorch - o.torch) * Math.min(1, 4*dt);

  /* 灯：每个主人自己开自己的（drawOwnerLamp 里按 o 画）。
     全局的 G.lampGlow 只用来给整张地图加一点点环境亮度，
     等于"这条街上亮着的窗户有多少"，不再代表某一户。 */

  // 醒着太久会累：气消一点，回去睡
  if (o.state !== 'sleep' && o.state!=='routine' && o.state!=='slip'){
    o.awakeT += dt;
    if (o.awakeT > CFG.owner.awakeMax && o.state !== 'chase'){
      o.anger = Math.max(0, o.anger - 0.3);
      setOwnerState(o, 'return');
    }
  }

  if(Antics.step(o,dt)){ownerSlipCheck(o);return;}
  switch (o.state){
    case 'routine': DAILY3.ownerStep(o,dt);break;
    case 'sleep': {
      o.t += dt;
      // 被吵到会翻身；睡沉了偶尔也动一下
      if (o.stir > 0.3 && Math.random() < dt*(1.2 + o.stir*2.4)){
        o.ang += rnd(-0.28, 0.28);
      } else if (Math.random() < dt*0.5){
        o.ang += rnd(-0.18, 0.18);
      }
      ownerWakeTest(o);
      break;
    }

    case 'wake': {
      o.t += dt;
      o.vx *= 0.86; o.vy *= 0.86;
      if (o.t > 1.4){
        // 起来之后先判断：脏得过分就先拖地，否则找人
        if (ownerLocalMess(o) > 0.42 || (G.mess > 55 && G.poops.length > 6)) setOwnerState(o, 'mop');
        else setOwnerState(o, 'patrol');
      }
      break;
    }

    case 'patrol': {
      o.t += dt;
      if(!o.path.length)o.scan=.67*Math.sin(o.t*3.7);
      // 找人：看得见就追
      if (ownerSeesRat(o)){
        setOwnerState(o, 'chase');
        sfx.ownerSpot();
        popText(o.x, o.y - 34, '在那儿！', '#ffc9a0', 20);
        break;
      }
      /* 巡逻：只在自己家里找。
         他的世界就这一户，听得见屋里/门口的动静，
         不会为了追你横穿整个街区。 */
      // 先走到巡查点，再停下来观察。受到刺激时仍由追逐状态立刻接管。
      const sound=o.sound;
      const heard=sound && G.t-sound.t<5 && sound.t>(o.checkedAt??-1) &&
        (!o.box || (sound.x>o.box.x0*TILE-30 && sound.x<(o.box.x1+1)*TILE+30 &&
          sound.y>o.box.y0*TILE-30 && sound.y<(o.box.y1+1)*TILE+30));
      o.pathT=Math.max(0,o.pathT-dt);
      if((heard && (o.checkedAt==null || G.t-o.checkedAt>.68)) || (!o.path.length && !o.pathT)){
        o.pathT=rnd(.55,1.4);
        let gx, gy;
        if(heard){
          gx=sound.x;gy=sound.y;o.checkedAt=G.t;
        } else {
          // 平时在自家屋里和院子里转，绝不走到马路上
          const cx=Math.floor(o.x/TILE),cy=Math.floor(o.y/TILE);
          const box=o.box || {x0:cx-4,x1:cx+4,y0:cy-4,y1:cy+4};
          const candidates=[];
          for(let y=box.y0-1;y<=box.y1+2;y++)for(let x=box.x0-1;x<=box.x1+1;x++){
            const ch=MAP[o.floor].grid[y]?.[x];
            if(!ch || BLOCK.has(ch) || ch==='pit' || ch==='w2' || isRoadCell(x,y))continue;
            if(Math.hypot(x-cx,y-cy)<2 || typeof CONTACT3!=='undefined' && CONTACT3.ready && CONTACT3.aiBlocked(x,y,o.floor))continue;
            candidates.push({x,y});
          }
          const spot=candidates.length?pick(candidates):{x:cx,y:cy};
          gx=(spot.x+.5)*TILE;gy=(spot.y+.5)*TILE;
        }
        o.path = findPath(o.x, o.y, gx, gy, o.floor, true) || [];
      }
      ownerWalkAlongPath(o, dt, CFG.owner.patrolSpeed * (1 + o.anger*0.12));
      ownerSlipCheck(o);
      if (o.state==='slip') break;

      // 自己屋里太脏了会忍不住去拖
      if (ownerLocalMess(o) > 0.5 && o.t > 3){ setOwnerState(o, 'mop'); }
      if (o.awakeT > CFG.owner.awakeMax*0.65) setOwnerState(o, 'return');
      break;
    }

    case 'chase': {
      o.t += dt;

      /* ---- 归属半径：他只管自家门口这一片 ----
         追到马路边就不再往前，站在路边喊两句就回去。
         想让他被车撞，只能靠"他自己滑倒摔到马路上"。
         ------------------------------------------------ */
      /* 出不了自家门：以自家四壁为界，最多追到门口那圈院墙外面一点 */
      const homeDist = o.box
        ? Math.max(0,
            o.box.x0*TILE - 70 - o.x, o.x - ((o.box.x1+1)*TILE + 70),
            o.box.y0*TILE - 70 - o.y, o.y - ((o.box.y1+1)*TILE + 70))
        : dist(o.x, o.y, o.home.x, o.home.y) - CFG.owner.range;
      if (homeDist > 0){
        o.anger = Math.max(0, o.anger - dt*0.25);
        if (!o.warned){
          o.warned = true;
          addText(o.x, o.y - 28, '算了，不追了', '#c8b8a0', 11);
        }
        setOwnerState(o, 'return');
        break;
      }
      o.warned = false;

      if(o.lostT>0 && Math.hypot(o.lastX-o.x,o.lastY-o.y)<17)o.scan=.92*Math.sin(o.lostT*3.8);
      const sees=ownerSeesRat(o);
      if (!sees){
        o.lostT = (o.lostT || 0) + dt;
        if (o.lostT > 2.4){
          o.lostT = 0;
          questTick('escape', 1);Casebook.event('lost');
          addText(o.x, o.y - 30, '跟丢了', '#9fb8d8', 11);
          setOwnerState(o, 'patrol');
          break;
        }
      } else {
        o.lastX=rat.x;o.lastY=rat.y;o.lostT=0;
      }

      // 丢失视线后只能走到最后看见的位置，停下扫视，不隔墙锁定新位置。
      let gx=o.lastX??o.x,gy=o.lastY??o.y;
      if(!sees && Math.hypot(gx-o.x,gy-o.y)<17){
        o.vx=o.vy=0;o.scan=.92*Math.sin(o.lostT*3.8);
        break;
      }
      if (!lineOfSight(o.x,o.y,gx,gy)){
        o.pathT -= dt;
        if (o.pathT <= 0){
          o.pathT = 0.5;
          o.path = findPath(o.x, o.y, gx, gy, o.floor, true) || [];
        }
        if (o.path.length){
          const p = o.path[0];
          gx = p.x; gy = p.y;
          if (dist(o.x, o.y, p.x, p.y) < 14) o.path.shift();
        }
      } else {
        o.path = [];
      }
      const sp = sees?ownerChaseSpeed(o):Math.min(ownerChaseSpeed(o)*.76,Math.sqrt(620*dist(gx,gy,o.x,o.y)));
      moveToward(o, gx, gy, sp, dt, 10);
      ownerSlipCheck(o);
      if(sees && o.state!=='slip')ownerCatchTest(o);
      // 他在马路上也会被你害（见 cars.js 的 carHitActors）
      break;
    }

    case 'slip': {
      o.t += dt;
      o.slipVx *= Math.pow(0.02, dt);
      o.slipVy *= Math.pow(0.02, dt);
      o.x += o.slipVx*dt; o.y += o.slipVy*dt;
      resolveTile(o, 13, o.x-o.slipVx*dt, o.y-o.slipVy*dt);
      Mischief.slideHuman(o,stepPX,stepPY);
      o.x = clamp(o.x, minWorldX()+13, W-TILE-13);
      o.y = clamp(o.y, minWorldY()+13, H-TILE-13);
      if (o.t > (o.slipT||CFG.owner.slipStun)){
        o.anger = clamp(o.anger + 0.22, 0, 1);   // 摔一次更气
        setOwnerState(o, ownerSeesRat(o) ? 'chase' : 'patrol');
        o.torch = 1;
      }
      break;
    }

    case 'mop': {
      o.t += dt;
      o.mopScan -= dt;
      // 找最近的一坨去拖
      if (!o.mopTarget || o.mopTarget.gone){
        o.mopTarget = null;
        let best = null, bd = o.box ? 560 : 1e9;
        for (const p of G.poops){
          if (p.floor !== o.floor || p.debris || p.deckY!=null) continue;
          // 别人的屎他不管，只管自己家这一片
          if (o.box){
            if (p.x < o.box.x0*TILE - 60 || p.x > (o.box.x1+1)*TILE + 60) continue;
            if (p.y < o.box.y0*TILE - 60 || p.y > (o.box.y1+1)*TILE + 60) continue;
          }
          const d = dist(o.x, o.y, p.x, p.y);
          if (d < bd){ bd = d; best = p; }
        }
        o.mopTarget = best;
        if (!best){ setOwnerState(o, 'return'); break; }
      }
      const tgt = o.mopTarget;
      if (dist(o.x, o.y, tgt.x, tgt.y) > Math.max(30, humanSlipRadius(tgt)+8)){
        if (!o.path.length || o.mopScan <= 0){
          o.mopScan = 0.8;
          o.path = findPath(o.x, o.y, tgt.x, tgt.y, o.floor, true) || [];
        }
        ownerWalkAlongPath(o, dt, CFG.owner.returnSpeed);
      } else {
        o.vx *= 0.8; o.vy *= 0.8;
        tgt.mopT = (tgt.mopT || 0) + dt;
        if (tgt.mopT > CFG.owner.mopTime){
          // 拖掉一坨：屋子变干净，但你没分
          const i = G.poops.indexOf(tgt);
          if (i >= 0){G.poops.splice(i, 1);Antics.mopped(o,tgt);}
          o.mopCount = (o.mopCount || 0) + 1;
          addText(tgt.x, tgt.y - 22, '拖掉了', '#a8c0d8', 11);
          burst(tgt.x, tgt.y, 6, '#9fc0e0', 90);
          sfx.mop();
          G.noise = Math.min(CFG.noiseMax, G.noise + 3);
          o.mopTarget = null;
          if (o.mopCount >= CFG.owner.mopKeep) setOwnerState(o, 'return');
        } else {
          // 拖把动作的可视化靠 draw 里的 mopT
        }
      }
      ownerSlipCheck(o);
      break;
    }

    case 'downed': {
      // 被车撞了：躺地上，手电也掉了
      o.t += dt;
      o.vx *= 0.8; o.vy *= 0.8;
      o.torch *= 0.9;
      if (o.t > o.downT){
        o.anger = 0;
        o.awakeT = 0;
        // 爬起来先骂两句，然后回去睡
        setOwnerState(o, 'return');
        addText(o.x, o.y - 26, '他扶着腰站起来了', '#e8c48f', 12);
        sfx.ownerWake();
      }
      break;
    }

    case 'return': {
      o.t += dt;
      const d = dist(o.x, o.y, o.home.x, o.home.y);
      if (d < 26 || o.t > 18){
        setOwnerState(o, 'sleep');
        o.anger = Math.max(0, o.anger - 0.5);
        o.awakeT = 0;
        o.torch = 0;
        o.mopCount = 0;
        popText(o.x, o.y - 30, 'zzz', '#9aa8c0', 16);
        break;
      }
      if (!o.path.length || Math.random() < dt*1.4){
        o.path = findPath(o.x, o.y, o.home.x, o.home.y, o.floor, true) || [];
      }
      // 回床路上也躲车
      if (onRoad(o.x, o.y)){
        const sp2 = nearestFreeSpot(o.x, o.y, o.floor);
        if (sp2 && !onRoad(sp2.x, sp2.y)){
          o.x += (sp2.x - o.x) * Math.min(1, 3*dt);
          o.y += (sp2.y - o.y) * Math.min(1, 3*dt);
        }
      }
      ownerWalkAlongPath(o, dt, CFG.owner.returnSpeed);
      ownerSlipCheck(o);
      break;
    }
  }

  // 收尾：夹在墙里就推出来
  if (o.state !== 'sleep') unstick(o, 13);
  o.x = clamp(o.x, minWorldX()+13, W-TILE-13);
  o.y = clamp(o.y, minWorldY()+13, H-TILE-13);
  o.walkSpeed=dt>0?Math.hypot(o.x-stepPX,o.y-stepPY)/dt:0;
  if(o.state!=='sleep')humanStride(o,o.state==='slip'||o.onFire?0:o.walkSpeed*dt/TILE,dt);
  if(o.walkSpeed>8 && o.state!=='slip' && o.state!=='sleep'){
    const da=Math.atan2(o.y-stepPY,o.x-stepPX)-o.ang;
    o.ang+=Math.atan2(Math.sin(da),Math.cos(da))*(1-Math.exp(-dt*(o.state==='chase'?18:9)));
  }

  /* ---- 音频埋点：主人脚步（同一实体 >=0.18s，限距离） ----
     只看实际位移，站着/睡着不出声；冲刺、滑倒另有声音，不叠脚步。 */
  const osp = Math.hypot(o.vx, o.vy);
  const omoved = Math.hypot(o.x - stepPX, o.y - stepPY);
  if (o.footfall && omoved>.25 && osp>24 &&
      o.state !== 'slip' && o.state !== 'sleep' &&
      dist(o.x, o.y, rat.x, rat.y) < 900){
    auEmit('footstep', {
      x:o.x, y:o.y,
      surface:surfaceAt(o.x, o.y, o.floor),
      speed:osp
    });
  }
}

function setOwnerState(o, st){
  if (typeof o === 'string'){ st = o; o = G.owner; }
  if (o.state === st) return;
  o.state = st;
  o.goal=null;o.activity=null;
  o.t = 0;
  o.path = [];
  o.pathT = 0;
  if (st === 'mop') o.mopCount = 0;
  if (st === 'chase'){
    o.lastX=rat.x;o.lastY=rat.y;o.lostT=0;
    o.anger=clamp(o.anger+.06,0,1);
  }
}

/* 沿路径走：给个目标和速度，别抖 */
function ownerWalkAlongPath(o, dt, speed){
  o = o || G.owner;
  if (o.path.length){
    const p = o.path[0];
    if(dist(o.x,o.y,p.x,p.y)<(o.path.length>1?12:7)){
      o.path.shift();
      if(!o.path.length && o.state==='patrol')o.pathT=rnd(.55,1.4);
    }
  }
  const p = o.path[0];
  if (!p){ o.vx *= 0.9; o.vy *= 0.9; return; }
  if(o.path.length===1 && o.state!=='chase')speed=Math.min(speed,Math.sqrt(520*dist(o.x,o.y,p.x,p.y)));
  moveToward(o,p.x,p.y,speed,dt,7);
}

function moveToward(o, gx, gy, speed, dt, acc){
  const dx = gx - o.x, dy = gy - o.y;
  const n = Math.hypot(dx, dy) || 1;
  const tvx = dx/n*speed, tvy = dy/n*speed;
  o.vx += (tvx - o.vx) * Math.min(1, acc*dt);
  o.vy += (tvy - o.vy) * Math.min(1, acc*dt);
  o.x += o.vx*dt; o.y += o.vy*dt;
  const bx = o.x, by = o.y;
  resolveTile(o, 13, o.x-o.vx*dt, o.y-o.vy*dt);
  if (Math.hypot(o.x-bx, o.y-by) > 1.2){
    o.stuck = (o.stuck||0) + dt;
    if (o.stuck > 0.6){ o.path = []; o.stuck = 0; }
  } else o.stuck = 0;
}

/* 抓到老鼠 */
function ownerCatchTest(o){
  o = o || G.owner;
  if (!peopleCanHunt() || o.caughtCd > 0) return;
  if (G.over || G.inHole || rat.hidden > 0 || rat.inv > 0) return;
  if (o.floor !== G.floor) return;
  const reach=typeof HERO3==='undefined'?CFG.owner.catchR:HERO3.catchRange(o,CFG.owner.catchR);
  if (dist(o.x, o.y, rat.x, rat.y) > reach) return;
  if (G.pursuit){
    if (!G.inPipe && lineOfSight(o.x,o.y,rat.x,rat.y)) G3.catchOwner(o);
    return;
  }

  o.caughtCd = 1.2;
  G.ownerCatches++;
  G.lives--;
  G.combo = 0; G.comboT = 0;
  rat.inv = 2.4;
  G.flash = 0.18;
  G.shake = 1.0; G.shakeT = 0.14;
  sfx.ownerCatch();
  popText(rat.x, rat.y - 34, '被拎起来了', '#ff9a7a', 26);

  o.state = 'patrol'; o.t = 0; o.path = [];
  G.noise = Math.min(CFG.noiseMax, G.noise + 20);

  rat.vx = rat.vy = 0;
  rat.inv = 2.4;

  hud();
  if (G.lives <= 0) gameOver(false, 'owner');
}

/* 老鼠死（车碾 / 爆炸）：一次就结束，不扣血 */
function ratDies(cause){
  if (G.over || G.deathBy) return;
  G.deathBy = cause || 'car';
  G.lives = 0;
  G.flash = 0.4;
  G.shake = 1.7; G.shakeT = 0.3;
  sfx.carHit();
  gameOver(false, cause || 'car');
  burst(rat.x, rat.y, 22, cause === 'explosion' ? '#ff8a4a' : '#c86a5a', 300);
}

/* 当前离老鼠最近、而且已经醒着的那个主人（没有就用第一个） */
function nearestThreatOwner(){
  if (!G.owners || !G.owners.length) return G.owner;
  let best = null, bd = 1e18;
  for (const o of G.owners){
    if (o.floor !== G.floor) continue;
    if (o.state === 'sleep') continue;
    const d = dist(o.x, o.y, rat.x, rat.y);
    if (d < bd){ bd = d; best = o; }
  }
  if (best) return best;
  // 都睡着：返回离得最近的那个，HUD 才不会是空的
  let nearest = G.owners[0], nd = 1e18;
  for (const o of G.owners){
    if (o.floor !== G.floor) continue;
    const d = dist(o.x, o.y, rat.x, rat.y);
    if (d < nd){ nd = d; nearest = o; }
  }
  return nearest;
}
