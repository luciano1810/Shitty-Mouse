/* =========================================================
   RIGRAT —— 老鼠：四足、长尾、粉鼻
   ---------------------------------------------------------
   只摆姿态，不写模拟数据；group 的位置与 rotation.y 由 ActorModels 负责。

   骨架（2026-12 扩充）：
     pose ─┬ bodyMesh      躯干 + 臀部
           ├ headPivot     头 / 吻 / 腮 / 鼻 / 胡须 / 眼
           │   ├ earL/earR 耳轴（可单耳抖、可后压）
           │   ├ jawPivot  下颌（张嘴、啃、打哈欠）
           │   └ lidL/lidR 眼皮薄片（眨眼、眯眼）
           ├ fl/fr         前腿（肩轴 + 肘轴，可抬爪抹脸）
           ├ rl/rr         后腿
           └ tail          连续渐细的柔性尾巴（随身体和碰撞弯曲）

   动作层：状态驱动（跑/冲刺/蓄力/滑倒/晕）打底，
   再叠 preview / playOnce 的强制动作；所有通道都走 damp 过渡。
   ========================================================= */
const RIGRAT = (function(){
  const {ACTIONS, ACT, IDLE_MOVES, KEYS, poseObj, RATE, act}=PlayerMotion;
  const {clamp, num, makeModel, damp, rand, lag1, motionMeter}=RIG;

  const S = Math.sin, C = Math.cos, PI = Math.PI;
  // 所有可玩角色共享动作时序、交互事件与惯性，具体关节幅度由各骨架解释。
  function create(id='rat',scene){
    const root=new THREE.Group(),pose=new THREE.Group();
    root.add(pose);
    const rig=id==='rat'?buildRat(root,pose):RIGPETS.build(id,root,pose,scene);
    const {bodyMesh,headPivot,fitTail}=rig;
    for(const mesh of rig.soles)mesh.userData.sole=true;
    const shell=[rig.contact,...[id+':face','jaw','nose'].map(n=>headPivot.getObjectByName(n))].filter(o=>o?.geometry);
    const feet={soles:rig.soles,anchors:rig.anchors,shell,coat:pose.getObjectByName(id+':coat'),braced:false};
    const stride=id==='rat'?1:HERO3.get(id).stepRate;

    /* ---- 实例状态 ---- */
    const cur = poseObj();
    const tgt = poseObj();
    const lowered = poseObj();
    const seed = (rand((Date.now() & 0xffff) + (Math.random() * 9999) | 0) * 100000) | 0;

    let t = 0, phase = 0, pullPhase = 0, lastPose = 'idle';
    let portrait;
    let forced = null;       // preview 强制动作
    let oneShot = null;      // playOnce / 待机小动作
    let forcedClock = 0;

    /* ---- 惯性 / 反应层状态（全部复用到帧外，逐帧不 new） ----
       急停前倾 0.18s、撞墙/被撞回弹、落地压扁 0.12s、短暂失衡，
       以及耳朵/尾巴对加速度的一阶滞后。 */
    const meter = motionMeter();
    const tailLagX = lag1(0, 6), tailLagY = lag1(0, 5);
    const earLagX = lag1(0, 14), earLagY = lag1(0, 12);
    const tremor = { v: 0, hold: 0, target: 0, sign: 1 };

    let stopT = 0, stopAmp = 0, stopCd = 0;
    let bumpT = 0, bumpAmp = 0, bumpSide = 0, bumpDur = 0.20, bumpCd = 0;
    let loseT = 0, loseAmp = 0, loseDur = 0.42, loseSide = 1;
    let landT = 0, landAmp = 0;
    let blockedT = 0, prevDazed = 0, prevGy = 0, wallArmed = true;
    let prevActId = null, prevActK = 0, wasHeld = false;

    const react = {
      stop: 0, bump: 0, land: 0, loseRoll: 0, shake: 0, side: 0,
      tailX: 0, tailY: 0, earX: 0, earY: 0
    };

    /* 蓄力发抖：确定性脉冲串 → 一阶跟随。
       振幅 = charge² × 系数（0 时几乎不可见，1 时清楚但仍在骨架范围内），
       频率固定在 7–11Hz，不用 sin(t*高频) 直接写姿态。 */
    function tremorTick(dt, k, over){
      const kk = clamp(k, 0, 1);
      tremor.hold -= dt;
      if (tremor.hold <= 0){
        tremor.hold = 0.14 - kk * 0.05 - over*.035;
        tremor.sign = -tremor.sign;
        /* 幅度只用一条慢速确定性包络，不掷随机数：
           抖动的“频率”来自脉冲串本身，低通之后才是平滑的肌肉颤动 */
        const slow = 0.5 + 0.5 * S(t * 1.7 + (seed % 13));
        tremor.target = tremor.sign * (0.62 + 0.38 * slow);
      }
      tremor.v = damp(tremor.v, tremor.target, 16+over*10, dt);
      return tremor.v * kk * kk * (.085+over*.16);
    }

    /* 撞墙 / 被撞：记下回弹与失衡的时长、力度、侧向 */
    function bumpFrom(kind, power){
      bumpDur = kind === 'hit' ? 0.30 : 0.20;
      bumpT = bumpDur;
      bumpAmp = clamp(power, 0.2, 1);
      bumpSide = clamp(meter.out.accelL / 7000, -1, 1);
      loseDur = kind === 'hit' ? 0.55 : 0.42;
      loseT = loseDur;
      loseAmp = kind === 'hit' ? 1 : 0.7;
      loseSide = bumpSide >= 0 ? 1 : -1;
      stopT = 0;                                   // 顶墙不再叠“急停前倾”
    }

    function preview(id){
      forced = (id && ACT[id]) ? id : null;
      forcedClock = 0;
      if (forced) oneShot = null;
    }

    function playOnce(id, dur){
      if (!ACT[id]) return false;
      oneShot = { id, t: 0, dur: Math.max(0.08, num(dur, ACT[id].dur)) };
      return true;
    }

    function playing(){
      if (forced) return { id: forced, t: forcedClock, dur: ACT[forced].dur, forced: true };
      if (oneShot) return { id: oneShot.id, t: oneShot.t, dur: oneShot.dur, forced: false };
      return null;
    }

    function poseId(){
      if (forced) return forced;
      if (oneShot) return oneShot.id;
      return lastPose;
    }

    function update(r, dt){
      dt = Math.min(0.06, num(dt, 0.016));
      t += dt;
      r = r || {};

      const sp = Math.hypot(num(r.vx, 0), num(r.vy, 0));
      const speedK = clamp(sp / 380, 0, 1);
      const dash = num(r.dashT, 0) > 0 || !!r.spray;
      const live=r===rat;
      const charge=live&&r.charging?poopChargeInfo():null;
      const chargeK = charge ? charge.force : r.charging ? clamp(num(r.charge, 0) / .85, 0, 1) : 0;
      const visCharge = r.charging ? Math.max(chargeK, 0.28) : chargeK;
      const over=charge?.over||0;
      const straining=oneShot?.id==='strain'||forced==='strain';
      const pressure=live&&!straining&&!r.charging&&!root.userData.held&&!dash?
        clamp((r.gut/CFG.gutMax-.85)/.15,0,1)*(1-speedK*.8):0;
      const tired = clamp(num(r.tired, 0), 0, 1);
      // slipT 也用于排便减速。只有真正滑行才侧倾，站在污迹上不反复摔倒。
      const skid = live ? clamp((sp-15)/95,0,1) : 1;
      const slipK = r.spray || r.charging || straining ? 0 : skid*clamp(num(r.slipT, 0) / .20, 0, 1);
      const dazed = clamp(num(r.dazed, 0) / 0.9, 0, 1);

      /* ---- 1) 状态驱动的基础姿态 ---- */
      for (const k of KEYS) tgt[k] = 0;
      tgt.bsx = tgt.bsy = tgt.bsz = 1;
      tgt.tailPuff = 1;
      tgt.tARX = -0.12;
      tgt.tBRX = -0.34;         // 尾中段向下垂，别像一根天线
      tgt.tBRY = 0.18;
      tgt.lid = 0;

      phase += dt * stride * (3.2 + speedK * 21 + (dash ? 9 : 0)) * (1 - tired * 0.25);

      const bob = S(phase * 2) * 0.006 * speedK;
      const crouch = visCharge * .010;
      tgt.by = bob - crouch;
      tgt.bsx = 1 + visCharge * 0.04 + dazed * 0.05;
      tgt.bsy = 1 - visCharge * 0.10 + S(t * 2.4) * 0.012 - dazed * 0.08;
      tgt.bsz = 1 + visCharge * 0.03 + (dash ? 0.04 : 0) - slipK * 0.03;
      tgt.bz = -visCharge * 0.02;

      tgt.pry = S(t * 1.4) * .012 * speedK;
      tgt.prz = -slipK * 1.15;                       // 滑倒的侧翻交给惯性层缓动
      tgt.py = slipK * 0.075;
      tgt.prx = tired * .06 * speedK + slipK * .10;

      /* 头：跑动时压住视线，晕的时候绕圈 */
      tgt.hRX = -speedK * 0.06 + S(phase * 2) * 0.02 * speedK + slipK * 0.15;
      tgt.hRY = S(t * 0.6) * 0.06 * (1 - speedK);
      tgt.hRZ = dazed * S(t * 1.7) * 0.22;

      /* 四肢只在移动时摆动，静止时保留四个稳定落点。 */
      for (let i = 0; i < 4; i++){
        const isFront = i < 2;
        const ph = isFront ? (i === 0 ? 0 : PI) : (i === 2 ? PI * 0.5 : PI * 1.5);
        let swing;
        if (slipK > 0.02) swing = (isFront ? -1 : 1) * slipK * 1.1;
        else swing = S(phase + ph) * (.22 * clamp(sp/60,0,1) + speedK * .72) * (1 - tired * .35);
        if (isFront){
          if (i === 0) tgt.flRX = swing; else tgt.frRX = swing;
        } else {
          if (i === 2) tgt.rlRX = swing; else tgt.rrRX = swing;
        }
      }
      tgt.flRZ = slipK * .5;
      tgt.frRZ = -tgt.flRZ;
      tgt.rlRZ = -tgt.flRZ;
      tgt.rrRZ = -tgt.rlRZ;

      /* 尾巴 */
      if ((r.charging || chargeK > 0.01) && slipK < 0.1){
        const tailK = Math.max(chargeK, r.charging ? 0.28 : 0);
        tgt.tARX = 0.78 * tailK + 0.02;
        tgt.tARY = S(t * 2.8) * 0.12 * tailK;
      } else if (slipK > 0.1){
        tgt.tARX = 0.25; tgt.tARY = -0.4 * slipK;
      } else if (tired > 0.35){
        tgt.tARX = -0.22; tgt.tARY = S(t * 1.1) * 0.12;
      } else {
        tgt.tARX = -0.12 + speedK * -0.16;
        tgt.tARY = S(t * (2.1 + speedK * 2.4)) * (0.18 + speedK * 0.22);
        tgt.tARZ = S(t * 1.7) * 0.08;
      }

      /* 状态级眨眼与耳朵 */
      tgt.lid = Math.max(tgt.lid, blinkAmt(t, speedK, dazed));
      tgt.eLRX = dazed * 0.25 + slipK * 0.2;
      tgt.eRRX = tgt.eLRX;

      /* ---- 2) 强制动作 / 一次性动作 ---- */
      let actId = null, actK = 0, actT = 0;
      if (forced){
        forcedClock += dt;
        actId = forced;
        actT = forcedClock;
        actK = (forcedClock % ACT[forced].dur) / ACT[forced].dur;
      } else {
        if (oneShot){
          oneShot.t += dt;
          if (oneShot.t >= oneShot.dur) oneShot = null;
        }
        // 跑动时中止自动触发的站起、梳理等动作，不打断交互层安排的动作。
        if(oneShot?.idle && (sp>=22||dash||r.charging||pressure>.2||slipK>.05||dazed>.05))oneShot=null;
        /* 待机时随机挑一个小动作：移动、蓄力、滑倒、晕的时候不挑 */
        if (!oneShot && sp < 22 && !r.charging && pressure<=.2 && slipK < 0.05 && dazed < 0.05 && !dash){
          if (idleDue(dt)){
            let id = IDLE_MOVES[(rand((seed + (t * 97)) | 0) * IDLE_MOVES.length) | 0];
            // 低矮桌椅下只做低头动作，站起时耳朵不会探出桌面。
            if(live){
              const h=scene.clearance(r.x/TILE,r.y/TILE);
              if(h<HERO3.active.body.height+HERO3.active.body.reach*.76)id='sniff';
            }
            oneShot = { id, t: 0, dur: ACT[id].dur, idle:true };
          }
        }
        if (oneShot){
          actId = oneShot.id;
          actT = oneShot.t;
          actK = oneShot.t / oneShot.dur;
        }
      }

      if(!forced&&live&&scene.resting()){
        actId='sitUp';actK=.5;actT=t;
      }
      if (actId) act(tgt, actId, actK, actT);

      // 快憋不住时后脚内收，腰胯左右换重心，头部反向稳住视线。
      if(!actId&&pressure>0&&slipK<.05&&dazed<.05){
        const shift=S(t*(id==='hamster'?12:id==='capybara'?6:9))*pressure;
        const squeeze=pressure*(.72+.28*C(t*5));
        tgt.squeeze=squeeze;
        tgt.by-=.013*squeeze;
        tgt.bsx+=.075*squeeze;
        tgt.pry+=shift*.15;
        tgt.brz+=shift*.12;
        tgt.hRY-=shift*.11;
        tgt.rlRZ+=.32*squeeze;tgt.rrRZ-=.32*squeeze;
        tgt.tARX+=.35*squeeze;tgt.tARY-=shift*.42;
        tgt.lid=Math.max(tgt.lid,squeeze*.35);
      }
      if(!forced&&over>0){
        tgt.lid=Math.max(tgt.lid,.25+.62*over);
        tgt.tARX+=over*.35;
        tgt.brx-=over*.046;
      }
      if(!forced&&r.spray){
        tgt.prx=.14;tgt.hRX=-.16;
        tgt.tARX=.85;tgt.tARY=.12*S(t*18);
        tgt.eLRX=tgt.eRRX=.42;
      }

      /* 动作演到“扑击”落地帧（k≈0.68）也当成一次落地：
         交互演出不会把根节点高度传给模型，这里从动作相位拿时机。 */
      if (actId === 'leap' && actK >= 0.68 && (prevActId !== 'leap' || prevActK < 0.68)){
        landAmp = 0.9;
        landT = 0.12;
      }
      prevActId = actId;
      prevActK = actK;

      /* ---- 2.5) 惯性层：急停 / 撞墙 / 被撞 / 落地 / 蓄力发抖 ---- */
      const mo = meter.step(num(r.x, 0), num(r.y, 0), num(r.vx, 0), num(r.vy, 0),
                            num(r.ang, 0), dt);

      /* 被抓时 Capture 独占根节点高度与俯仰：这期间只保持 caught 关节姿态，
         不再叠急停/回弹/落地，避免和抓取演出打架。 */
      const baseY = G.floor === 1 ? FLOOR1_Y : 0;
      const rootY = num(root.position.y, 0);
      // 实机角色在站台、高架和楼内也会离地。抓取由游戏显式标识，独立预览仍可直接抬根节点。
      const held = actId === 'caught' || (root.userData.hero
        ? root.userData.held===true : rootY > baseY + 0.05);
      /* 演出比 playOnce 长时（抓住后还有黑幕/收尾），只要还在被拎着就继续保持
         被叼姿态，不要提前掉回待机。 */
      if (held && actId !== 'caught') act(tgt, 'caught', 0.5, t);

      /* 蓄力发抖：状态 charge 与“蓄力”动作预览共用同一套 */
      const chargeView = (actId === 'charge') ? S(clamp(actK, 0, 1) * PI) : 0;
      const shakeK = Math.max(chargeK, chargeView);
      /* 展厅里单独演“蓄力”也要看得到发抖；其它动作不受惯性层干扰 */
      const shake = (forced && forced !== 'charge') ? 0 : tremorTick(dt, shakeK,over);

      /* 急停：速度掉得够猛 → 身体前倾，0.18s 回正 */
      if (stopCd > 0) stopCd -= dt;
      if (!forced && !held && !mo.blocked && mo.decel > 3000 && mo.speed0 > 130 &&
          mo.speed < mo.speed0 && stopCd <= 0 && slipK < 0.2 && dazed < 0.05){
        stopAmp = clamp((mo.decel - 3000) / 9000, 0.28, 1);
        stopT = 0.18;
        stopCd = 0.30;
      }
      if (stopT > 0) stopT = Math.max(0, stopT - dt);
      const stopE = stopT > 0 ? Math.pow(stopT / 0.18, 0.7) * stopAmp : 0;

      /* 撞墙：速度还在、位移没了 → 回弹 + 失衡。
         顶着墙不放只磕一下：得真的重新跑起来才再次上膛。 */
      if (bumpCd > 0) bumpCd -= dt;
      if (mo.moved > 2) wallArmed = true;
      blockedT = mo.blocked ? blockedT + dt : Math.max(0, blockedT - dt * 2);
      if (!forced && !held && blockedT > 0.05 && wallArmed && bumpCd <= 0 && mo.speed > 110 &&
          chargeK < 0.05 && dazed < 0.1){
        bumpFrom('wall', clamp(mo.speed / 340, 0.35, 1));
        blockedT = 0;
        wallArmed = false;
        bumpCd = 0.55;
      }

      /* 被撞：模拟层给了一记硬直（dazed 从 0 直接跳到 0.9） */
      const dazedRaw = num(r.dazed, 0);
      if (!forced && !held && dazedRaw > 0.35 && prevDazed < 0.05){
        bumpFrom('hit', 1);
        blockedT = 0;
        bumpCd = 0.30;
      }
      prevDazed = dazedRaw;

      /* 落地：根节点被抛起后落回地面（扑人 / 下楼）→ 压扁 0.12s 回弹 */
      const gy = rootY;
      const gv = (gy - prevGy) / Math.max(1e-3, dt);
      if (!forced && !held && !wasHeld && prevGy > baseY + 0.035 &&
          gy <= baseY + 0.035 && gv < -0.8){
        landAmp = clamp(-gv / 4.0, 0.35, 1);
        landT = 0.12;
      }
      prevGy = gy;
      wasHeld = held;
      if (landT > 0) landT = Math.max(0, landT - dt);
      const landE = landT > 0 ? (landT / 0.12) * landAmp : 0;

      /* 回弹、失衡的包络 */
      if (bumpT > 0) bumpT = Math.max(0, bumpT - dt);
      const bumpE = bumpT > 0 ? Math.pow(bumpT / bumpDur, 1.25) * bumpAmp : 0;
      if (loseT > 0) loseT = Math.max(0, loseT - dt);
      const loseAge = loseT > 0 ? 1 - loseT / loseDur : 1;
      const loseE = loseT > 0 ? Math.exp(-2.6 * loseAge) * loseAmp : 0;
      const loseRoll = loseT > 0 ? S(loseAge * PI * 5.2) * 0.17 * loseE * loseSide : 0;

      /* 耳朵 / 尾巴：对加速度做一阶滞后（只吃运动量，不掺随机噪声） */
      const lagW = (forced || held) ? 0 : (1 - slipK * 0.8) * (1 - chargeK * 0.7);
      const af = clamp(mo.accelF / 5200, -1.8, 1.8);
      const al = clamp(mo.accelL / 5200, -1.8, 1.8);
      tailLagX.step(-af * 0.30, dt, 6);
      tailLagY.step(al * 0.36 + clamp(mo.speed / 380, 0, 1) * 0.05, dt, 5);
      earLagX.step(af * 0.20, dt, 14);
      earLagY.step(al * 0.14, dt, 12);

      react.stop = stopE;
      react.bump = bumpE;
      react.land = landE;
      react.loseRoll = loseRoll;
      react.shake = shake;
      react.side = bumpSide;
      react.tailX = tailLagX.v * lagW;
      react.tailY = tailLagY.v * lagW;
      react.earX = earLagX.v * lagW;
      react.earY = earLagY.v * lagW;

      lastPose = (held && !actId) ? 'caught'
        : actId || (slipK > 0.1 ? 'slip' : dazed > 0.1 ? 'daze' :
                 (r.charging || chargeK > 0.01) ? 'charge' : dash ? 'dash' : sp > 60 ? 'run' : 'idle');

      if(live&&!forced)scene.pose(tgt,react,sp,chargeK,act,actId);
      /* ---- 3) 统一阻尼 ---- */
      const chargeBoost = r.charging && chargeK < 0.25 ? 2.2 : 1;
      for (const k of KEYS){
        const rate = (RATE[k] || 12) * chargeBoost;
        cur[k] = damp(cur[k], tgt[k], rate, dt);
      }

      // 进入矮架时上一个站立动作可能仍在收势。按实际肩、吻下方的空间
      // 限制这帧的探身角和抬头量，不改动作时钟，离开后延续原有动作。
      let applied=cur;
      if(live&&!held&&scene&&(cur.prx<-.08||cur.py>.016||cur.hY>.019||react.bump>.3)){
        const b=HERO3.active.body,x=r.x/TILE,z=r.y/TILE;
        const ahead=b.neck;
        const top=Math.min(scene.clearance(x,z),scene.clearance(x+ahead*C(r.ang),z+ahead*S(r.ang)));
        const free=top-(r.jumpY||0)-b.height-.009;
        const angle=clamp(free/(b.reach+.62*b.back),0,1);
        if(angle<1){
          applied=Object.assign(lowered,cur);
          applied.prx=Math.max(cur.prx,-angle);
          applied.py=Math.min(cur.py,Math.max(0,free*.34));
          applied.hY=Math.min(cur.hY,Math.max(0,free*.17));
          react.bump=Math.min(react.bump,angle);
          applied.eLRX-=.43*(1-angle);
          applied.eRRX-=.43*(1-angle);
        }
      }
      let pulling=0;
      if(r.bite){
        const {n,o,door}=r.bite;
        const target=n||door;
        const dx=(target?target.x:o.x*TILE)-r.x,dz=(target?target.y:o.z*TILE)-r.y;
        const side=Math.sin(r.ang)*dx-Math.cos(r.ang)*dz;
        const ahead=Math.cos(r.ang)*dx+Math.sin(r.ang)*dz;
        applied=Object.assign(lowered,applied,{jaw:.34,hRX:.17,hRY:clamp(Math.atan2(side,ahead),-.68,.68)});
        if(door||n&&id==='capybara'){
          // 倒退时用实际后退距离推进步相，避免降速后四爪还在向前跑。
          const back=Math.max(0,-(C(r.ang)*num(r.vx,0)+S(r.ang)*num(r.vy,0))/TILE);
          pulling=clamp(back/.92,0,1);
          pullPhase-=dt*Math.min(23,back*18/Math.max(.35,pulling));
          applied.py-=.013*pulling;
          applied.hRX-=.09*pulling;
        }
      }
      // 只在四足站稳时允许高侧屈腿，不能把跳跃或主动抬起的爪拉回地面。
      feet.braced=live&&!held&&!dash&&!r.bite&&sp<15&&!slipK&&!r.carFling&&applied.feed<.01&&
        (!actId||actId==='strain'||actId==='charge')&&!(r.jumpY>0&&!r.onPlatform);
      rig.apply(applied,react,speedK,t,pulling?pullPhase:phase,lastPose,slipK,pulling);
      if(live&&id==='rat'&&scene.portrait){
        const yaw=scene.portrait();
        if(yaw!=null&&!portrait){
          portrait=scene.photoModel();
          portrait.scale.setScalar(1/root.scale.x);
          portrait.position.z=.045/root.scale.x;
          root.add(portrait);
        }
        if(portrait){
          portrait.visible=yaw!=null;pose.visible=!portrait.visible;
          if(portrait.visible)portrait.rotation.y=yaw;
        }
      }
    }

    /* 低频眨眼：不同实例相位不同 */
    function blinkAmt(tt, speedK, dazed){
      const period = 3.0 + (seed % 1000) / 400;
      const ph = (tt + (seed % 700) / 100) % period;
      if (ph < 0.13) return S((ph / 0.13) * PI);
      return dazed > 0.05 ? 0.45 * dazed : 0;
    }

    /* 待机调度：只要间隔到了就返回 true，选什么由上层的随机数决定。
       注意参数只有一个 dt —— 原先是 (g, dt) 却按 idleDue(dt) 调，
       dt 变成 undefined，idleWait 被减成 NaN，于是每帧都判到期，
       老鼠站着时会一刻不停地连播小动作。 */
    let idleWait = 2.0 + (seed % 500) / 250;
    function idleDue(dt){
      idleWait -= dt;
      if (idleWait > 0) return false;
      idleWait = 2.4 + (rand((seed + (t * 131)) | 0) * 3.6);
      return true;
    }

    /* 验收/调试读数：反应层的当前量，全部无量纲或弧度 */
    function reactInfo(){
      return {
        stop: +react.stop.toFixed(4),
        bump: +react.bump.toFixed(4),
        land: +react.land.toFixed(4),
        loseRoll: +react.loseRoll.toFixed(4),
        shake: +react.shake.toFixed(4),
        tailLagX: +react.tailX.toFixed(4),
        tailLagY: +react.tailY.toFixed(4),
        earLagX: +react.earX.toFixed(4),
        /* 直接读骨架：验收脚本量的是最终姿态，不是中间变量 */
        scaleY: +bodyMesh.scale.y.toFixed(4),
        scaleX: +bodyMesh.scale.x.toFixed(4),
        poseRX: +pose.rotation.x.toFixed(4),
        poseRZ: +pose.rotation.z.toFixed(4),
        headYaw: +headPivot.rotation.y.toFixed(4),
        tailX: +(rig.tailA?.x||0).toFixed(4)
      };
    }

    return makeModel(root, update, {
      joints:{pose,head:headPivot,legs:rig.legs,ears:rig.ears,jaw:rig.jaw,tail:rig.tail,body:bodyMesh},
      preview, playOnce, playing, poseId, reactInfo, fitTail, feet,
      /* 外部（交互/验收）也能显式触发一次落地压扁，power 0..1 */
      land(power){ landAmp = clamp(num(power, 0.8), 0.2, 1); landT = 0.12; },
      actionIds(){ return ACTIONS.map(a => a.id); }
    });
  }

  return { create, ACTIONS, ACT };
})();
