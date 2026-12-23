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
    if (p.floor !== (o.floor || 0) || p.debris || p.expired || p.deckY != null) continue;
    if (!G.inBuilding && isRoadPoint(p.x, p.y)) continue;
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
  if (o.bubble){
    if (!Number.isFinite(o.bubble.life)) o.bubble = null;
    else {
      o.bubble.life -= dt;
      if (o.bubble.life <= 0) o.bubble = null;
    }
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
  if (typeof TideStory !== 'undefined' && TideStory.onAction){
    TideStory.onAction('ownerWake', o.x, o.y, o.floor || 0, { wokeOwner: true });
  }
  if (typeof OpeningScene !== 'undefined' && OpeningScene.onPlayerEvent && o.houseLabel === '你自己的窝'){
    OpeningScene.onPlayerEvent('ownerWake');
  }
  sfx.ownerWake();
  popText(o.x, o.y - 30, '谁啊！', '#ffb894', 22);
  addText(o.x, o.y - 46,
    o.roomNoise > 0.4 ? o.name + ' 被这屋的味道熏醒了' : o.name + ' 被吵醒了',
    '#e2c98f', 12);
  // 他醒了，只惊动附近同层的猫，不惊动整座 20× 城市
  G.wokeHouse = { x:o.home.x, y:o.home.y, t:2.4 }
  for (const c of G.cats){
    if (c.floor === o.floor && dist(c.x, c.y, o.x, o.y) < 16 * TILE) c.alert = 1;
  }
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
  if (typeof TideSewer !== 'undefined' && TideSewer.active()){
    o.vx = 0; o.vy = 0;
    if (o.state === 'chase' || o.state === 'search'){ o.state = 'patrol'; o.path = []; }
    return;
  }
  /* 被炸死/烧死的主人：不再行动，留焦尸 */
  if (o.dead){
    o.vx = 0; o.vy = 0; o.torch = 0;
    return;
  }
  /* 着火：手电丢掉，趴在地上烧；火灭/烧死由 CX 判 */
  if (o.onFire){
    const damp = Math.exp(-6 * dt);
    o.torch *= damp;
    o.vx *= damp; o.vy *= damp;
    if (o.state !== 'downed'){
      o.state = 'downed'; o.t = 0; o.downT = 99; o.path = [];
    }
  } else if (o.state === 'downed' && o.downT > 20){
    // 火被雨淋灭后不再永久瘫倒 99 秒
    o.downT = Math.min(o.downT, o.t + 1.4);
  }
  const stepPX = o.x, stepPY = o.y;
  o.scan=0;
  o.bob += dt * (o.state === 'chase' ? 11 : 5);
  o.caughtCd = Math.max(0, o.caughtCd - dt);
  updateOwnerHearing(o, dt);
  if (o.state === 'sleep' && typeof F3 !== 'undefined' && F3.restPlace && !F3.restPlace(o)){
    o.anger = clamp((o.anger || 0) + 0.65, 0, 1);
    wakeOwner(o, 'noise');
    if (o.state !== 'sleep') popText(o.x, o.y - 36, '我的床呢？！', '#ff9a6a', 22);
  }
  if(typeof DAILY3!=='undefined')DAILY3.ownerTime(o);

  // 手电亮度的平滑
  const wantTorch = (o.state === 'patrol' || o.state === 'chase' || o.state === 'wake') ? 1 : 0;
  o.torch += (wantTorch - o.torch) * Math.min(1, 4*dt);

  /* 灯：每个主人自己开自己的（drawOwnerLamp 里按 o 画）。
     全局的 G.lampGlow 只用来给整张地图加一点点环境亮度，
     等于"这条街上亮着的窗户有多少"，不再代表某一户。 */

  // 醒着太久会累：气消一点，回去睡（倒地/着火期间不强切）
  if (o.state !== 'sleep' && o.state!=='routine' && o.state!=='slip' && o.state!=='downed' && o.state!=='poopBuried' && o.state!=='poopFaint'){
    o.awakeT += dt;
    if (o.awakeT > CFG.owner.awakeMax && o.state !== 'chase'){
      o.anger = Math.max(0, o.anger - 0.3);
      setOwnerState(o, 'return');
    }
  }
  if (o.poopCoat > 0 && o.state !== 'poopBuried' && o.state !== 'poopFaint' && o.state !== 'slip' && o.state !== 'downed'){
    const oldCh = !G.inBuilding && !o.floor ? tileFloorKindStatic(Math.floor(o.x/TILE), Math.floor(o.y/TILE)) : null;
    const inHouse = G.inBuilding || o.floor > 0 || (oldCh && '.wbh2k2rb2c2'.includes(oldCh));
    const washRate = (!inHouse && (G.weather?.type === 'rain' || G.weather?.type === 'storm')) ? 0.28 : 0.062;
    o.poopCoat = Math.max(0, o.poopCoat - washRate * dt);
    if (o.poopCoat <= 0.01){ o.poopCoat = 0; o.poopHits = 0; o.poopShameUntil = 0; }
  }

  // 屋主主动避开明火与着火的同伴；睡梦中家里起火或大范围砸家具会立刻惊醒。
  if (o.state === 'sleep'){
    const houseFire = ownerHouseFire(o);
    if (houseFire || ownerHouseSmashed(o)){
      o.anger = clamp((o.anger || 0) + 0.45, 0, 1);
      wakeOwner(o, houseFire ? 'fire' : 'noise');
      if (o.state !== 'sleep'){
        popText(o.x, o.y - 36, houseFire ? '屋里着火了！' : '谁在砸我家东西？！', '#ff9a6a', 22);
      }
    }
  } else if (o.state !== 'slip' && o.state !== 'downed' && o.state !== 'poopBuried' && o.state !== 'poopFaint' && ownerAvoidFire(o, dt)){
    unstick(o, 13);
    o.x = clamp(o.x, minWorldX()+13, W-TILE-13);
    o.y = clamp(o.y, minWorldY()+13, H-TILE-13);
    o.walkSpeed=dt>0?Math.hypot(o.x-stepPX,o.y-stepPY)/dt:0;
    humanStride(o,o.walkSpeed*dt/TILE,dt);
    if(o.walkSpeed>8)o.ang=Math.atan2(o.y-stepPY,o.x-stepPX);
    return;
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
        o.scriptGoal = null;
        setOwnerState(o, 'chase');
        sfx.ownerSpot();
        popText(o.x, o.y - 34, '在那儿！', '#ffc9a0', 20);
        break;
      }
      // 剧情脚本巡查目标（例如第 1 章老宅房东闻到客厅异味亲自冲进客厅查看）
      if (o.scriptGoal){
        const sg = o.scriptGoal;
        const sd = Math.hypot(o.x - sg.x, o.y - sg.y);
        if (sd < 2.2 * TILE){
          o.scriptGoal = null;
          if (!G.inBuilding && G.floor === 0 && !G.inHole && Math.hypot(o.x - rat.x, o.y - rat.y) < 11 * TILE){
            setOwnerState(o, 'chase');
            o.bubble = { txt: '我的地毯！！臭老鼠别跑，喂潮湾保险吗？！', life: 3.8, max: 3.8 };
            sfx.ownerSpot();
            break;
          }
        } else {
          o.pathT = Math.max(0, o.pathT - dt);
          if (!o.path.length || o.pathT <= 0){
            o.path = findPath(o.x, o.y, sg.x, sg.y, o.floor, true) || [];
            o.pathT = 0.7;
          }
          ownerWalkAlongPath(o, dt, CFG.owner.patrolSpeed * 1.38);
          ownerSlipCheck(o);
          if (o.state === 'slip') o.scriptGoal = null;
          break;
        }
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

      if(o.lostT>0 && Math.hypot(o.lastX-o.x,o.lastY-o.y)<22)o.scan=.98*Math.sin(o.lostT*4.4);
      const sees=ownerSeesRat(o);
      if (!sees){
        o.lostT = (o.lostT || 0) + dt;
        if (o.lostT > 3.2){
          o.lostT = 0; o.searchPt = null; o.searchSaid = false;
          questTick('escape', 1);Casebook.event('lost');
          addText(o.x, o.y - 30, '跟丢了', '#9fb8d8', 11);
          setOwnerState(o, 'patrol');
          break;
        }
      } else {
        o.lastX=rat.x;o.lastY=rat.y;o.lostT=0;o.searchPt=null;o.searchSaid=false;
      }

      // 丢失视线后先赶到最后目击点，再向侧方/门口探一步左右扫视，不隔墙锁定新位置。
      let gx=o.lastX??o.x,gy=o.lastY??o.y;
      if(!sees && Math.hypot(gx-o.x,gy-o.y)<20){
        if(!o.searchSaid){
          o.searchSaid=true;
          addText(o.x, o.y - 32, '躲哪去了……', '#d8c49a', 11);
        }
        if(o.lostT>0.9 && !o.searchPt){
          const side=(o.ang||0)+(o.id%2?1.2:-1.2);
          for(const a of [o.ang, side, o.ang+Math.PI/2, o.ang-Math.PI/2]){
            const sx=o.x+Math.cos(a)*46, sy=o.y+Math.sin(a)*46;
            if(!isBlockedAt(sx,sy,13) && !onRoad(sx,sy) && lineOfSight(o.x,o.y,sx,sy)){
              o.searchPt={x:sx,y:sy}; break;
            }
          }
          if(!o.searchPt)o.searchPt={x:o.x,y:o.y};
        }
        if(o.searchPt && dist(o.x,o.y,o.searchPt.x,o.searchPt.y)>12){
          gx=o.searchPt.x; gy=o.searchPt.y;
        } else {
          o.vx*=0.7;o.vy*=0.7;o.scan=.98*Math.sin(o.lostT*4.4);
          break;
        }
      }
      o._chaseStuck = o.walkSpeed < 10 ? (o._chaseStuck || 0) + dt : 0;
      const directClear = o._chaseStuck < 0.28 && lineOfSight(o.x, o.y, gx, gy) &&
        !(typeof npcClearPath === 'function' && !npcClearPath(o, { x: gx, y: gy }));
      if (!directClear){
        o.pathT -= dt;
        if (o.pathT <= 0 || !o.path.length){
          o.pathT = 0.5;
          o.path = findPath(o.x, o.y, gx, gy, o.floor, true) || [];
          if (o.path.length) o._chaseStuck = 0;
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
      if (o.floor === 0 && !G.inBuilding && !onRoad(o.x, o.y) && onRoad(gx, gy)){
        o.vx *= Math.exp(-10 * dt); o.vy *= Math.exp(-10 * dt);
      } else {
        moveToward(o, gx, gy, sp, dt, 10);
      }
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

    case 'poopBuried': {
      o.t += dt;
      o.vx *= Math.exp(-14 * dt); o.vy *= Math.exp(-14 * dt);
      o.poopBuriedT = (o.poopBuriedT || 0) + dt;
      o.stinkUntil = Math.max(o.stinkUntil || 0, G.t + 2.5);
      if (!o._buriedFlingDone && o.poopBuriedT >= 0.85){
        o._buriedFlingDone = true;
        burst(o.x, o.y, 9, o.poopTint || '#7a4d1e', 135);
      }
      if (o.poopWillFaint && o.poopBuriedT >= 1.55){
        o.state = 'poopFaint'; o.t = 0; o.poopFaintT = 0; o.poopFaintDur = 9.0; o.torch = 0;
        const fee = bookIncident('ownerSlips', 320, null, { source: o });
        popText(o.x, o.y - 52, '屋主被熏晕过去了！ ' + fee, '#d8f07a', 28);
        o.bubble = { txt: '喘不过气了……眼前发黑……', life: 2.2, max: 2.2 };
        burst(o.x, o.y, 12, '#a6df66', 100);
        break;
      }
      if (o.poopBuriedPhase < 1 && o.poopBuriedT >= 1.4){
        o.poopBuriedPhase = 1;
        o.bubble = { txt: '我要把你做成鼠干！！', life: 2.2, max: 2.2 };
        burst(o.x, o.y, 7, '#8ec85a', 85);
      }
      if (!o._buriedGagDone && o.poopBuriedT >= 2.25){
        o._buriedGagDone = true;
        G.shake = Math.max(G.shake || 0, 0.35);
        burst(o.x, o.y, 8, '#c8a882', 120);
      }
      if (o.poopBuriedT >= 3.5){
        o.poopShameUntil = G.t + 15;
        o.poopCoat = 1; o.poopHits = 0; o.anger = 1; o.torch = 1;
        setOwnerState(o, ownerSeesRat(o) ? 'chase' : 'patrol');
        o.bubble = { txt: '你完蛋了！！给我站住！！', life: 2.4, max: 2.4 };
      }
      break;
    }

    case 'poopFaint': {
      o.t += dt;
      o.vx *= Math.exp(-16 * dt); o.vy *= Math.exp(-16 * dt);
      o.torch *= 0.9;
      o.poopFaintT = (o.poopFaintT || 0) + dt;
      o.stinkUntil = Math.max(o.stinkUntil || 0, G.t + 2.5);
      if (o.poopFaintT >= (o.poopFaintDur || 9.0)){
        o.poopShameUntil = G.t + 15; o.poopCoat = 1;
        o.poopHits = 0; o.headPoopHits = 0; o.headBuried = false; o.poopWillFaint = false;
        o._poopKODone = false;
        o.anger = 1; o.torch = 1;
        setOwnerState(o, 'patrol');
        o.bubble = { txt: '咳咳……死老鼠……我刚才晕过去了？！', life: 2.6, max: 2.6 };
      }
      break;
    }

    case 'mop': {
      o.t += dt;
      o.mopScan -= dt;
      if (ownerSeesRat(o)){ setOwnerState(o, 'chase'); sfx.ownerSpot(); break; }
      if (o.t > 14){ o.mopTarget = null; setOwnerState(o, 'return'); break; }
      // 找最近的一坨去拖（实时检查 G.poops 是否还存在，避免对着空气空拖）
      if (!o.mopTarget || o.mopTarget.expired || G.poops.indexOf(o.mopTarget) < 0 || (!G.inBuilding && isRoadPoint(o.mopTarget.x, o.mopTarget.y))){
        o.mopTarget = null;
        let best = null, bd = o.box ? 560 : 1e9;
        for (const p of G.poops){
          if (p.floor !== o.floor || p.debris || p.expired || p.deckY!=null) continue;
          if (!G.inBuilding && isRoadPoint(p.x, p.y)) continue;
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
          if (!o.path.length){ o.mopTarget = null; setOwnerState(o, 'return'); break; }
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
        const hasBed = d < 26 && (typeof F3 === 'undefined' || !F3.restPlace || !!F3.restPlace(o));
        o.anger = Math.max(0, o.anger - 0.5);
        o.awakeT = 0;
        o.torch = 0;
        o.mopCount = 0;
        if (hasBed){
          setOwnerState(o, 'sleep');
          popText(o.x, o.y - 30, 'zzz', '#9aa8c0', 16);
        } else {
          setOwnerState(o, 'routine');
        }
        break;
      }
      if (!o.path.length || Math.random() < dt*1.4){
        o.path = findPath(o.x, o.y, o.home.x, o.home.y, o.floor, true) || [];
      }
      // 回床路上若误入马路，向最近人行道靠边撤离且走碰撞解析
      if (onRoad(o.x, o.y)){
        const sp2 = typeof npcNearestSidewalk === 'function' ? npcNearestSidewalk(o) : nearestFreeSpot(o.x, o.y, o.floor);
        if (sp2 && !onRoad(sp2.x, sp2.y)){
          const ox = o.x, oy = o.y;
          o.x += (sp2.x - o.x) * Math.min(1, 3*dt);
          o.y += (sp2.y - o.y) * Math.min(1, 3*dt);
          resolveTile(o, 13, ox, oy);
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

/* 沿路径走：给个目标和速度，别抖；非清理状态下避开脚前污迹 */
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
  let gx=p.x, gy=p.y;
  if (o.state!=='mop' && o.state!=='chase' && G.poops && G.poops.length){
    const ddx=gx-o.x, ddy=gy-o.y, dn=Math.hypot(ddx,ddy)||1;
    const ux=ddx/dn, uy=ddy/dn;
    for (const stain of G.poops){
      if (stain.floor!==o.floor || stain.debris || stain.expired || stain.rail || stain.deckY!=null) continue;
      const sx=stain.x-o.x, sy=stain.y-o.y, d=Math.hypot(sx,sy);
      if (d>96 || !lineOfSight(o.x,o.y,stain.x,stain.y)) continue;
      o.stinkUntil=Math.max(o.stinkUntil||0,G.t+.8);
      o.stinkFrom={x:stain.x,y:stain.y};
      const front=sx*ux+sy*uy, lat=sy*ux-sx*uy;
      let cx=gx, cy=gy;
      if (d<54){
        const away=d>1?Math.atan2(-sy,-sx):o.ang+Math.PI;
        cx=o.x+Math.cos(away)*52; cy=o.y+Math.sin(away)*52;
      } else if (front>0 && Math.abs(lat)<44){
        const side=lat>0?-1:1;
        cx=o.x+(ux*.65-uy*side*.9)*52; cy=o.y+(uy*.65+ux*side*.9)*52;
      }
      if (!isBlockedAt(cx, cy, 13) && !onRoad(cx, cy)){ gx=cx; gy=cy; }
      break;
    }
  }
  moveToward(o,gx,gy,speed,dt,7);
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

function ownerHouseFire(o){
  if (!G.fires || !G.fires.length) return false;
  for (const f of G.fires){
    if (f.sceneryOnly || f.floor !== o.floor || (typeof TideFire !== 'undefined' && !TideFire.local(f))) continue;
    if (o.box){
      if (f.x >= o.box.x0*TILE - 40 && f.x <= (o.box.x1+1)*TILE + 40 &&
          f.y >= o.box.y0*TILE - 40 && f.y <= (o.box.y1+1)*TILE + 40) return true;
    }
    if (dist(o.x, o.y, f.x, f.y) < 260) return true;
  }
  return false;
}
function ownerHouseSmashed(o){
  if (!o.box || !G.items || !G.items.length) return false;
  let broken = 0;
  for (const it of G.items){
    if (!it.broken || it.floor !== o.floor) continue;
    if (it.x >= o.box.x0*TILE - 20 && it.x <= (o.box.x1+1)*TILE + 20 &&
        it.y >= o.box.y0*TILE - 20 && it.y <= (o.box.y1+1)*TILE + 20) broken++;
  }
  if (o._seenBroken == null){ o._seenBroken = broken; return false; }
  if (broken >= o._seenBroken + 2){ o._seenBroken = broken; return true; }
  if (broken < o._seenBroken) o._seenBroken = broken;
  return false;
}
function ownerAvoidFire(o, dt){
  let rx = 0, ry = 0, hits = 0, closest = null, minD = Infinity;
  if (G.fires && G.fires.length){
    for (const f of G.fires){
      if (f.sceneryOnly || f.floor !== o.floor || (typeof TideFire !== 'undefined' && !TideFire.local(f))) continue;
      const r = 135 + (f.r || 18);
      const dx = o.x - f.x, dy = o.y - f.y, d = Math.hypot(dx, dy);
      if (d >= r) continue;
      const w = 1 / Math.max(18, d);
      rx += (d > 1 ? dx/d : -Math.cos(o.ang)) * w;
      ry += (d > 1 ? dy/d : -Math.sin(o.ang)) * w;
      hits++;
      if (d < minD){ minD = d; closest = f; }
    }
  }
  for (const n of G.npcs || []){
    if (n.dead || n.floor !== o.floor || (!n.burning && !n.onFire)) continue;
    const dx = o.x - n.x, dy = o.y - n.y, d = Math.hypot(dx, dy);
    if (d >= 125) continue;
    const w = 1 / Math.max(18, d);
    rx += (d > 1 ? dx/d : -Math.cos(o.ang)) * w;
    ry += (d > 1 ? dy/d : -Math.sin(o.ang)) * w;
    hits++;
    if (d < minD){ minD = d; closest = n; }
  }
  if (!hits || !closest) return false;
  if (o.state === 'mop' || o.state === 'routine') setOwnerState(o, 'patrol');
  o.anger = clamp((o.anger || 0) + dt * 0.25, 0, 1);
  if ((o.avoidFireSayCd || 0) < G.t){
    o.avoidFireSayCd = G.t + 6;
    const txt = pick(['屋里着火了！','好烫，快避开！','着火了！快离远点！']);
    o.bubble = { txt, life: 2.0, max: 2.0 };
    addText(o.x, o.y - 34, txt, '#ff9a6a', 12);
  }
  const baseAng = Math.hypot(rx, ry) > 1e-4 ? Math.atan2(ry, rx) : (o.ang + Math.PI);
  let bestAng = null, bestScore = -1e9;
  for (const off of [0, .5, -.5, 1.0, -1.0, 1.5, -1.5, 2.2, -2.2, Math.PI]){
    const a = baseAng + off, tx = o.x + Math.cos(a) * 28, ty = o.y + Math.sin(a) * 28;
    const blocked = (typeof CONTACT3 !== 'undefined' && CONTACT3.ready)
      ? CONTACT3.blocked(tx, ty, 13, o.floor || 0, 1.42) : isBlockedAt(tx, ty, 13);
    if (blocked || onRoad(tx, ty)) continue;
    if (o.box && !G.inBuilding && (tx < o.box.x0*TILE - 40 || tx > (o.box.x1+1)*TILE + 40 ||
        ty < o.box.y0*TILE - 40 || ty > (o.box.y1+1)*TILE + 40)) continue;
    const sc = Math.hypot(tx - closest.x, ty - closest.y) - Math.abs(off) * 14;
    if (sc > bestScore){ bestScore = sc; bestAng = a; }
  }
  if (bestAng != null){
    const gx = o.x + Math.cos(bestAng) * 56, gy = o.y + Math.sin(bestAng) * 56;
    moveToward(o, gx, gy, CFG.owner.patrolSpeed * 1.45, dt, 12);
  }
  ownerSlipCheck(o);
  return true;
}
function ownerAlertFromWitness(o, x, y){
  if (!o || o.dead || o.onFire || ['downed','slip','poopBuried','poopFaint'].includes(o.state)) return false;
  let tx = x, ty = y;
  if (o.box && !G.inBuilding){
    tx = clamp(tx, o.box.x0*TILE + 20, (o.box.x1+1)*TILE - 20);
    ty = clamp(ty, o.box.y0*TILE + 20, (o.box.y1+1)*TILE - 20);
  }
  o.sound = { x: tx, y: ty, t: G.t };
  o.anger = clamp((o.anger || 0) + 0.25, 0, 1);
  if (o.state === 'sleep'){
    o.heardRaw = Math.max(o.heardRaw || 0, CFG.owner.wakeNeed);
    wakeOwner(o, 'noise');
  } else if (o.state === 'routine' || o.state === 'return'){
    setOwnerState(o, 'patrol');
  }
  if (o.state === 'patrol'){
    o.path = findPath(o.x, o.y, tx, ty, o.floor, true) || [];
    o.checkedAt = G.t;
  }
  return true;
}

function ownerTriggerPoopBuried(o, p){
  if (!o || o.dead) return;
  o.state = 'poopBuried'; o.t = 0; o.poopBuriedT = 0; o.poopBuriedPhase = 0;
  o._buriedExtraDone = false; o._buriedFlingDone = false; o._buriedGagDone = false;
  o.vx = o.vy = o.slipVx = o.slipVy = 0;
  o.poopCoat = 1; o.anger = 1; o.path = []; o.pathT = 0;
  if (o.headBuried){
    let ch = .65;
    if (p?.type === 'durian' || p?.type === 'glow' || p?.type === 'chili') ch += .25;
    if ((o.headPoopHits || 0) >= 5) ch = 1;
    o.poopWillFaint = Math.random() < ch;
  } else o.poopWillFaint = false;
  const col = (typeof POO !== 'undefined' && POO[p?.type]?.light) || '#8c5e2a';
  const fee = bookIncident('ownerSlips', 460, null, { source: p });
  popText(o.x, o.y - 48, o.headBuried ? '屋主头被埋住了！ ' + fee : '屋主被彻底埋了！ ' + fee, '#ffe066', 30);
  burst(o.x, o.y, 18, col, 185);
  ring(o.x, o.y, '#9cd86a', 8, 96, 0.55);
  G.shake = Math.max(G.shake || 0, 0.7); G.shakeT = 0.14;
  if (typeof sfx !== 'undefined' && sfx.ownerSlip) sfx.ownerSlip();
  if (typeof Comedy !== 'undefined' && Comedy.emit) Comedy.emit('buried', { x: o.x, y: o.y, actor: o });
  o.bubble = { txt: o.headBuried ? '喘不过气了！！死老鼠！！' : '我嘴里进了！！你这死老鼠！！', life: 2.2, max: 2.2 };
}
function ownerPoopKO(o, p){
  if (!o || o.dead || o._poopKODone) return;
  o._poopKODone = true;
  o.poopFaintDur = 14; o.poopFaintT = 0; o.torch = 0;
  const fee = bookIncident('ownerSlips', 600, null, { source: p });
  popText(o.x, o.y - 56, '屋主被彻底熏昏死了！ ' + fee, '#ff9e66', 32);
  ring(o.x, o.y, '#9cd86a', 10, 115, 0.65);
  o.bubble = { txt: '……', life: 2.4, max: 2.4 };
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
