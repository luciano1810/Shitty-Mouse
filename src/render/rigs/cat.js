// 耳、髋和尾巴分关节运动。左右眼合批，尾巴在摆姿后贴地。
const RIGCAT = (function(){
  const {
    smooth, ACTIONS, ACT_MAP, STATE_IDS, ACTS, KEYS, RATE, resetPose,
    warnNaN, sanitizePose
  }=CatMotion;
  const {
    V3, Q4, M4, TAU3, clamp, num, boxG, sphG,
    cylG, coneG, addPart, meshOf, matFur, matGlow, makeModel, damp,
    rand, blink, lag1, wrapPi
  }=RIG;

  const TAU = TAU3;
  function create(cat){
    const {
      def, bodyC, darkC, S, seed, HEAD_Y, root, pose,
      spine, bodyMesh, coat, band, sootMat, bodySoot, headPivot, headMesh, headSoot,
      jawPivot, jawMesh, pupils, eyeMesh, lidMesh, earMesh, glowMat, eyeGlow,
      LEGS, legMesh, knots, radii, hide, tailMesh, blob
    }=catBody(cat);
    let tailThickness=1;
    const support={legs:legMesh,base:new Float32Array(64),grounded:true};

    /* ---------------- 复用对象（每帧不 new） ---------------- */
    const _eA = new THREE.Euler(0, 0, 0, 'XYZ');

    const _eI = new THREE.Euler(0, 0, 0, 'XYZ');
    const _qI = new Q4();
    const _vA = new V3(), _vI = new V3();
    const _sI = new V3();
    const _mI = new M4();

    function instAt(mesh, i, x, y, z, rx, ry, rz, sx, sy, sz){
      _eI.set(rx, ry, rz, 'XYZ');
      _qI.setFromEuler(_eI);
      _vI.set(x, y, z);
      _sI.set(sx, sy, sz);
      _mI.compose(_vI, _qI, _sI);
      mesh.setMatrixAt(i, _mI);
    }

    /* ---------------- 动作状态 ---------------- */
    const P = {}, C = {};
    resetPose(P);
    for (let i = 0; i < KEYS.length; i++) C[KEYS[i]] = P[KEYS[i]];

    let t = 0, phase = 0;
    let previewId = null, previewT = 0;
    let onceId = null, onceT = 0, onceDur = 0;
    let stateNow = 'patrol';

    /* ---- 反应层：视线锁定 / 受惊炸毛 / 滑倒三段 ---- */
    const gaze = lag1(0, 50);        // 8Hz 低通：τ≈20ms
    let gazeYaw = 0;
    let prevAlert = 0, prevSlide = false;
    let scareT = 0, scarePuff = 0;
    let slipOn = false, slipClock = 0, slipStageNow = -1;
    const SLIP_T1 = 0.25, SLIP_T2 = 0.55, SLIP_T3 = 0.90;

    /* ---- 燃烧 / 焦尸 / 抛飞（读 sim 字段，不写模拟数据） ---- */
    let burnK = 0, charK = 0, launchK = 0;
    let launchZ = 0, launchAng = 0;

    /* 巡逻时的待机小动作：每隔 2~6 秒挑一个，stop 是"顺便放慢脚步"的权重 */
    const MINI = [
      { id: 'blink', dur: 1.6, stop: 0 },
      { id: 'earFlick', dur: 1.8, stop: 0 },
      { id: 'lookAround', dur: 3.6, stop: 0.30 },
      { id: 'headTilt', dur: 2.8, stop: 0.26 },
      { id: 'tailLash', dur: 1.6, stop: 0.10 },
      { id: 'scratch', dur: 3.0, stop: 0.75 }
    ];
    let miniId = null, miniT = 0, miniDur = 0;
    let miniNext = 1.2 + rand(seed * 7) * 2.6;

    function miniTick(dt, state, dead, stun, slide){
      if (dead || stun || slide || state === 'chase' || state === 'lured'){
        miniId = null;
        return null;
      }
      if (miniId){
        miniT += dt;
        if (miniT >= miniDur){
          miniId = null;
          miniNext = 2.0 + rand((seed + ((t * 97) | 0)) | 0) * 3.6;
          return null;
        }
      } else {
        miniNext -= dt;
        if (miniNext <= 0){
          const pick = MINI[(rand((seed + ((t * 131) | 0)) | 0) * MINI.length) | 0];
          miniId = pick.id; miniDur = pick.dur; miniT = 0;
        }
      }
      if (!miniId) return null;
      let stop = 0;
      for (const m of MINI) if (m.id === miniId) stop = m.stop;
      return { id: miniId, p: clamp(miniT / miniDur, 0, 1), stop };
    }

    /* ---------------- 滑倒三段：打滑(0.25) → 侧翻(0.30) → 爬起(0.35) ----------------
       三段姿态差得开：先站着重心后坐、四腿往前蹬；再整只侧翻、四肢摊到一边；
       最后前爪撑地、后腿收回来翻正。总时长 0.90s，到最后一段末尾正好回到常态。 */
    function slipPose(P, sc){
      sc = clamp(num(sc, 0), 0, SLIP_T3);
      /* 所有段共用的紧张感（耳后压、嘴微张） */
      P.arch = 0.02;
      P.jaw = 0.22;
      P.lid = 0.18;

      if (sc < SLIP_T1){
        /* ① 打滑：还站着，但重心已经飞到脚前面 */
        const k = sc / SLIP_T1;
        P.crouch = 0.072;
        P.pitch = 0.10 + 0.06 * k;
        P.slide = 0.45;
        P.legAmp = 0; P.legRate = 0;
        P.frontExt = 0.95;
        P.hindBend = 0.55;
        P.headPitch = -0.30;             // 头抬高，惊
        P.headRoll = 0.10 + 0.06 * k;
        P.earLBack = 0.9; P.earRBack = 0.9;
        P.tailAx = 0.40;
        P.tailAz = -0.35;
        P.tailBx = 0.35;
        P.tailBz = 0.28 * Math.sin(sc * 30);
        P.lid = 0.08;
        P.jaw = 0.35;
        slipStageNow = 0;
        return;
      }

      if (sc < SLIP_T2){
        /* ② 侧翻：整只翻到侧面，四肢摊向一边，头侧垂。
           前 0.14s 就翻到位，后面保持 —— 两段之间才看得出“翻过去了” */
        const k = smooth((sc - SLIP_T1) / 0.14);
        P.lie = k;
        P.slide = 0.80;
        P.crouch = 0.020;
        P.pitch = 0.05;
        P.legAmp = 0; P.legRate = 0;
        P.frontExt = 0.55 * k;
        P.headPitch = 0.10 + 0.18 * k;
        P.headRoll = 0.50 * k;
        P.headYaw = 0.10 * k;
        P.earLBack = 1.10; P.earRBack = 0.65;
        P.tailAx = 0.10;
        P.tailAz = 0.55 * k;
        P.tailBz = 0.45 * k;
        P.lid = 0.55;
        P.jaw = 0.18;
        slipStageNow = 1;
        return;
      }

      /* ③ 爬起：前爪撑地 → 后腿收回 → 翻正，末尾归零 */
      const k = smooth((sc - SLIP_T2) / (SLIP_T3 - SLIP_T2));
      P.lie = 1 - k;
      P.slide = 0.65 * (1 - k);
      P.crouch = 0.055 * (1 - k);
      P.pitch = 0.05 * (1 - k);
      P.frontExt = 0.60 * (1 - k);
      P.frontLiftL = 0.22 * Math.sin(k * Math.PI);
      P.frontLiftR = 0.16 * Math.sin(k * Math.PI + 0.6);
      P.hindBend = 0.60 * (1 - k);
      P.hindPush = 0.35 * k;
      P.headPitch = 0.10 * (1 - k) - 0.06 * k;
      P.headRoll = 0.30 * (1 - k);
      P.earLBack = 0.60 * (1 - k);
      P.earRBack = 0.60 * (1 - k);
      P.tailAx = -0.72 + 0.30 * k;
      P.tailAz = 0.25 * (1 - k);
      P.tailBx = 0.95;
      P.tailBz = 0.15 * k;
      P.lid = 0.35 * (1 - k);
      P.legAmp = 0.12 * k;
      P.legRate = 6;
      slipStageNow = 2;
    }

    /* 状态驱动的姿态 */
    function statePose(P, ctx){
      const tt = ctx.t;
      const speedK = ctx.speedK;

      /* 所有状态共用：慢摆的尾巴 + 一点呼吸（seed 错开，整队不同步） */
      P.arch = 0.03 + 0.03 * Math.sin(tt * 1.3 + seed);
      P.tailAx = -0.72 + Math.sin(tt * 1.4) * 0.05;
      P.tailBx = 0.95;
      P.tailBz = Math.sin(tt * 1.6) * 0.22;
      P.jaw = 0.02;

      /* 抛飞：整只翻滚，四肢摊开，尾巴甩成鞭 */
      if (ctx.launched){
        P.lie = 0.32;
        P.slide = 0.55;
        P.crouch = 0.010;
        P.pitch = 0.04;
        P.legAmp = 0;
        P.legRate = 0;
        P.frontExt = 0.95;
        P.hindBend = 0.45;
        P.frontLiftL = 0.35 + 0.25 * Math.sin(tt * 21);
        P.frontLiftR = 0.30 + 0.25 * Math.cos(tt * 19);
        P.earLBack = 1.05; P.earRBack = 1.05;
        P.jaw = 0.55;
        P.lid = 0.10;
        P.headPitch = -0.22;
        P.headRoll = 0.35 * Math.sin(tt * 9);
        P.tailAx = 0.15;
        P.tailAz = 0.80 * Math.sin(tt * 16);
        P.tailBx = 0.45;
        P.tailBz = 0.90 * Math.sin(tt * 13 + 1.2);
        P.puff = 1.25;
        return;
      }

      /* 焦尸：蜷缩、头埋进前爪，尾巴裹住身体 */
      if (ctx.charK > 0.45 && ctx.dead){
        P.arch = 0;
        P.lie = 1;
        P.crouch = 0.025;
        P.pitch = 0.08;
        P.roll = 0.10;
        P.legAmp = 0;
        P.legRate = 0;
        P.tuck = 0.85;
        P.frontLiftL = 0.55; P.frontLiftR = 0.55;
        P.hindBend = 0.65;
        P.headPitch = 0.52;
        P.headYaw = 0.35;
        P.headRoll = 0.28;
        P.jaw = 0.03;
        P.lid = 1;
        P.earLBack = 0.85; P.earRBack = 0.85;
        P.tailAx = 0.45;
        P.tailAz = 1.15;
        P.tailBx = 0.85;
        P.tailBz = 0.55;
        P.puff = 0.92;
        return;
      }

      /* 着火：炸毛、弓背、四腿乱蹬、尾巴抽成鞭 */
      if (ctx.burnK > 0.12 && !ctx.dead){
        const bk = clamp(ctx.burnK, 0, 1);
        P.arch = (0.82 + 0.10 * Math.sin(tt * 9)) * bk;
        P.crouch = 0.045 * bk;
        P.pitch = -0.04 * bk;
        P.roll = Math.sin(tt * 13 + seed) * 0.10 * bk;
        P.puff = 1 + 1.45 * bk;
        P.legAmp = (0.70 + 0.28 * Math.sin(tt * 11)) * bk;
        P.legRate = (17 + Math.sin(tt * 7) * 5) * bk;
        P.frontExt = 0.35 * bk;
        P.headPitch = -0.30 * bk;
        P.headYaw = Math.sin(tt * 19 + seed) * 0.45 * bk;
        P.headRoll = Math.sin(tt * 15) * 0.24 * bk;
        P.earLBack = 1.10 * bk; P.earRBack = 1.10 * bk;
        P.jaw = 0.55 * bk;
        P.lid = 0.05;
        P.tailAx = -0.18;
        P.tailAz = Math.sin(tt * 23) * 1.00 * bk;
        P.tailBx = 0.20;
        P.tailBz = Math.sin(tt * 19 + 1.4) * 1.05 * bk;
        return;
      }

      if (ctx.dead){
        P.arch = 0;                        /* 死的猫不呼吸 */
        P.lie = 1;
        P.lid = 0.96;
        P.jaw = 0.20;
        P.legAmp = 0;
        P.legRate = 0;
        P.tailAx = 0.35;
        P.tailAz = 0.15;
        P.tailBz = 0.40;
        P.earLBack = 0.55;
        P.earRBack = 0.55;
        P.headRoll = 0.12 * Math.sin(tt * 0.8 + seed);
        P.headPitch = 0.10;
        return;
      }

      /* 滑倒三段优先于“晕”：爬起来的 0.35s 不能被晕倒姿态顶掉 */
      if (ctx.slipOn){
        slipPose(P, ctx.slipClock);
        return;
      }

      if (ctx.stun){
        P.arch = 0.02;
        P.lie = 0.9;
        P.lid = 0.55;
        P.jaw = 0.05;
        P.legAmp = 0;
        P.legRate = 0;
        P.tailAx = 0.35;
        P.tailAz = 0.15;
        P.tailBz = 0.40;
        P.earLBack = 0.55;
        P.earRBack = 0.55;
        P.headRoll = 0.12 * Math.sin(tt * 0.8 + seed);
        P.headPitch = 0.10;
        return;
      }

      if (ctx.slide){
        /* 没拿到滑倒时钟时的兜底：保持原来的一次性滑行姿态 */
        P.arch = 0;
        P.slide = 1;
        P.legAmp = 0;
        P.legRate = 0;
        /* 惯性：耳朵被甩到后面、尾巴拖在身后 */
        P.earLBack = 0.90;
        P.earRBack = 0.90;
        P.tailAx = 0.20;
        P.tailAz = -0.20;
        P.tailBz = Math.sin(tt * 9) * 0.35;
        P.lid = 0.50;
        P.jaw = 0.25;
        P.headPitch = -0.12;
        P.headRoll = 0.10 * Math.sin(tt * 7);
        return;
      }

      if (ctx.chase){
        P.crouch = 0.028;
        P.pitch = 0.05;
        P.legAmp = 0.55 + speedK * 0.18;
        P.legRate = 9 + speedK * 8;
        P.headPitch = 0.08;
        P.earLBack = -0.10;
        P.earRBack = -0.10;
        P.tailAx = -0.35;
        P.tailBx = 0.30;
        P.tailBz = Math.sin(tt * 8) * 0.35;
        P.lid = 0.16;
        P.headYaw = 0.05 * Math.sin(tt * 2.3);
        return;
      }

      if (ctx.lured){
        P.legAmp = 0.42 + speedK * 0.15;
        P.legRate = 7 + speedK * 6;
        P.crouch = 0.012;
        P.tailAx = -0.50;
        P.tailBx = 0.60;
        P.tailBz = Math.sin(tt * 3.4) * 0.30;
        P.headPitch = 0.02;
        P.lid = 0.10;
        P.earLBack = -0.05;
        P.earRBack = -0.05;
        return;
      }

      /* patrol：慢走；被挡住或停下来张望时步幅收小、身子蹲一点 */
      const stop = ctx.stopK;
      P.legAmp = (0.18 + speedK * 0.50) * (1 - 0.78 * stop);
      P.legRate = (2.2 + speedK * 9) * (1 - 0.80 * stop);
      P.crouch = 0.035 * stop;
      P.pitch = 0.02 * stop;
      P.headYaw = Math.sin(tt * 0.5 + seed) * 0.14;
      P.headPitch = 0.02 + 0.03 * stop;
      P.earLOut = 0.06;
      P.earROut = 0.06;
      P.tailAz = Math.sin(tt * 1.1 + seed) * 0.22;
      P.lid = 0.05 * stop;
    }

    /* 展厅里预览"状态"时，用一份假 ctx，不接模拟层 */
    function forceCtx(id, base){
      const x = {
        state: id, dead: false, stun: false, slide: false, chase: false, lured: false,
        speedK: 0, t: base.t, seed: base.seed, stopK: 0
      };
      if (id === 'dead') x.dead = true;
      else if (id === 'stun') x.stun = true;
      else if (id === 'slide'){
        x.slide = true;
        x.slipOn = true;
        x.slipClock = (base.t || 0) % SLIP_T3;   // 展厅里按 0.9s 循环演三段
      }
      else if (id === 'chase'){ x.chase = true; x.speedK = 1.1; }
      else if (id === 'lured'){ x.lured = true; x.speedK = 0.8; }
      else x.speedK = 0.55;
      return x;
    }

    /* ---------------- 每帧：把目标值阻尼 + 写进骨架 ---------------- */
    // 翻滚后局部 Y 不再是地面法向。按当前姿态的脚掌、腹部和头部最低点抬起骨架。
    const localPose=new M4(),backToSpine=new M4();
    function supportSlip(body,puff){
      pose.updateMatrix();spine.updateMatrix();
      let low=0;
      function underside(mesh,m){
        const a=mesh.geometry.attributes.position;
        const e=m.elements;
        for(let i=0;i<a.count;i++){
          low=Math.min(low,e[1]*a.getX(i)+e[5]*a.getY(i)+e[9]*a.getZ(i)+e[13]);
        }
      }
      for(let i=0;i<4;i++){
        legMesh.getMatrixAt(i,_mI);
        underside(legMesh,_mI.premultiply(pose.matrix));
      }
      localPose.multiplyMatrices(pose.matrix,spine.matrix);
      bodyMesh.updateMatrix();headPivot.updateMatrix();
      underside(bodyMesh,_mI.multiplyMatrices(localPose,bodyMesh.matrix));
      underside(headMesh,_mI.multiplyMatrices(localPose,headPivot.matrix));
      pose.position.y-=low;
      localPose.elements[13]-=low;
      backToSpine.copy(localPose).invert();
      // 尾巴柔性弯曲，不让尾尖把整只猫托起来。
      for(let i=1;i<knots.length;i++){
        const v=knots[i].applyMatrix4(localPose),r=radii[i]*puff;
        v.y=Math.max(v.y,r);
        if(body){
          const x=v.x+body.offset/S,z=v.z-clamp(v.z,-body.reach/S,body.reach/S);
          const d=Math.hypot(x,z),limit=body.radius/S-r;
          if(d>limit){v.x-=x*(1-limit/d);v.z-=z*(1-limit/d);}
        }
        v.applyMatrix4(backToSpine);
      }
    }
    function applyPose(ctx,slideBody){
      const lie = C.lie, slide = C.slide;

      /* 抛飞时整个 pose 组翻滚：rot 由 CX 累计，这里只读 */
      pose.rotation.z = lie * 1.35 + slide * 0.35 + launchAng * 1.25 * launchK;
      pose.rotation.x = slide * -0.12 + launchAng * 0.85 * launchK;
      pose.position.y = lie * 0.145 + slide * (1 - lie * 0.55) * 0.082 + C.lift + launchZ * launchK;

      spine.position.y = -C.crouch;
      spine.position.x = Math.sin(t * 41 + seed) * 0.006 * burnK;
      spine.rotation.x = C.pitch;
      spine.rotation.z = C.roll + Math.sin(t * 33 + seed) * 0.035 * burnK;

      bodyMesh.position.y = Math.abs(Math.sin(phase * 2)) * 0.004 * (0.4 + ctx.speedK);
      bodyMesh.rotation.x = slide * 0.10;
      bodyMesh.scale.set(1 + C.arch * 0.03, 1 + C.arch * 0.16, 1 + C.stretch);

      headPivot.position.y = HEAD_Y - C.arch * 0.010;
      headPivot.rotation.set(C.headPitch, clamp(C.headYaw + gazeYaw, -1.22, 1.22), C.headRoll);

      jawPivot.rotation.x = C.jaw * 0.72;

      lidMesh.scale.y = 0.10 + C.lid * 0.92;
      lidMesh.visible = C.lid > 0.22;

      /* 耳根矩阵：后压 = 绕 X 负向倒，外张 = 绕 Z 向外；抖动直接叠加 */
      for (let s = 0; s < 2; s++){
        const side = s === 0 ? 1 : -1;
        const back = s === 0 ? C.earLBack : C.earRBack;
        const out  = s === 0 ? C.earLOut : C.earROut;
        const tw   = s === 0 ? C.earLTw : C.earRTw;
        instAt(earMesh, s, side * 0.046, 0.078, 0.037,
          0.10 - back * 1.25 + tw * 0.45,
          0,
          side * (0.26 - out * 0.90) + tw * 0.35,
          1, 1, 1);
      }
      earMesh.instanceMatrix.needsUpdate = true;

      const puff=clamp(C.puff+scarePuff,.82,1.72);
      knots[0].set(0,.18*bodyMesh.scale.y,-.214*bodyMesh.scale.z);
      for(let i=1;i<knots.length;i++){
        const u=i/20;
        _eA.set(C.tailAx+u*u*C.tailBx-.85*(1-u)+.26*u,0,C.tailAz+C.tailBz*u*u,'XYZ');
        _vA.set(0,.0155,0).applyEuler(_eA);
        knots[i].copy(knots[i-1]).add(_vA);
        knots[i].y=Math.max(C.crouch+radii[i]*puff,knots[i].y);
      }
      tailThickness=puff;

      /* 腿：对角步态 + 抬爪/前伸/后腿蓄力/揣手，晕倒与滑行时按权重瘫开 */
      const legScaleY = clamp(1 - C.crouch / 0.132, 0.42, 1);
      for (let i = 0; i < 4; i++){
        const L = LEGS[i];
        let rx = Math.sin(phase + L.ph) * C.legAmp;
        let rz = 0;

        if (L.front){
          // 前爪从肩窝向前探，后脚向后蹬。frontExt 也由原来的抓扑和惊跳驱动。
          rx-=C.frontExt*1.32;
          const lift = i === 0 ? C.frontLiftL : C.frontLiftR;
          const wipe = i === 0 ? C.wipeL : C.wipeR;
          rx += -2.0 * lift + wipe * 1.6;
          rz += L.side * (0.30 * lift + Math.abs(wipe) * 0.5);
        } else {
          rx += C.hindBend * .64 + C.hindPush * .98;
          rz += L.side * C.hindBend * 0.12;
          if (i === 2 && C.scratch > 0.001){
            /* 左后腿挠脖子：抬到大腿贴着脖子，再快速小幅抖 */
            rx += -2.05 * C.scratch + Math.sin(t * 17) * 0.18 * C.scratch;
            rz += L.side * 0.62 * C.scratch;
          }
        }
        rx += C.tuck * (L.front ? 1.55 : -1.30);
        rz += L.side * C.tuck * (L.front ? -0.12 : 0.10);

        if (lie > 0.001){
          rx = rx * (1 - lie) + (i % 2 ? 0.9 : -0.6) * lie;
          rz = rz * (1 - lie) + (i < 2 ? 1 : -1) * lie * 0.5;
        }
        if (slide > 0.001){
          rx = rx * (1 - slide) + (i % 2 ? 1.1 : -1.1) * slide;
          rz = rz * (1 - slide) + (i < 2 ? 0.4 : -0.4) * slide;
        }

        const foot=Math.max(0,.136*legScaleY*Math.cos(rx)+.053*Math.sin(rx)-(.137-C.crouch));
        instAt(legMesh,i,L.x,.137-C.crouch+foot*(1-lie),L.z,rx,0,rz,
          L.front?.91:1.12,legScaleY,L.front?.94:1.12);
      }
      legMesh.instanceMatrix.needsUpdate = true;
      support.base.set(legMesh.instanceMatrix.array);
      support.grounded=!ctx.dead&&launchK<.01&&lie<.08&&slide<.08;
      if((ctx.slipOn||slide>.001||slideBody||C.crouch>.033||C.pitch>.14)&&!ctx.dead&&launchK<.01)
        supportSlip(slideBody,puff);
      band.visible=charK<.81&&Math.hypot(root.position.x-rat.x/TILE,root.position.z-rat.y/TILE)<13;
      hide.reshape(knots,puff);

      /* 焦黑壳：charK 淡入；焦尸不反光，只剩一层黑 */
      const sootA = charK * 0.94;
      if (Math.abs(sootMat.opacity - sootA) > 0.002) sootMat.opacity = sootA;
      const sootOn = charK > 0.015;
      if (bodySoot.visible !== sootOn){ bodySoot.visible = sootOn; headSoot.visible = sootOn; }

      /* 眼辉：追逐更亮；闭眼/烧焦时压暗 */
      const gp = 0.066 + (ctx.chase ? 0.17 : 0) + Math.sin(t * 3.1 + seed) * 0.024;
      glowMat.opacity = gp * (1 - 0.92 * C.lid) * (1 - charK * 0.95);
      glowMat.size = .066 + (ctx.chase ? .038 : 0);

      blob.scale.set(1 + lie * 0.35, 1, 1 + lie * 0.75);
    }

    // Only actors actually playing a gag allocate a prop. Each prop is a
    // single baked mesh, attached to the same rig as the tail or the mouth.
    let carton,fish,duck,slipper,sock,tufts,tongue,driftYaw=0;
    function fluff(count){
      if(count>=2&&!tufts){
        const parts=[];
        for(let i=0;i<7;i++){
          const z=.123-i*.046;
          addPart(parts,coneG(.039,.106,6),i%3?bodyC:darkC,0,.021,z,-.48,0,0);
          for(const s of [-1,1])addPart(parts,coneG(.032,.093,5),bodyC,.055*s,.002,z,-.47,0,-.54*s);
        }
        tufts=meshOf(parts,matFur());tufts.name='cat:ruffled';tufts.position.y=.234;
        bodyMesh.add(tufts);
      }
      if(tufts){
        tufts.visible=count>=2;
        tufts.scale.y=.17+.29*count;
      }
    }
    function makeCarton(){
      const parts=[];
      addPart(parts,boxG(.392,.376,.555),'#cb8b4f',0,.193,.03);
      for(const side of [-1,1]){
        addPart(parts,boxG(.183,.015,.56),'#e4b374',side*.101,.388,.03,0,0,side*.052);
        addPart(parts,boxG(.012,.039,.134),'#63452c',side*.196,.286,.025);
        addPart(parts,boxG(.126,.022,.009),'#6d492d',side*.087,.071,.312);
      }
      addPart(parts,boxG(.061,.008,.561),'#ebca89',0,.395,.03);
      addPart(parts,boxG(.143,.085,.012),'#fff4d6',.074,.206,.31);
      for(let i=0;i<6;i++)addPart(parts,boxG(.006+i%3*.003,.044,.006),'#3c2c2b',.025+i*.019,.205,.32);
      carton=meshOf(parts,RIG.matBody());carton.name='cat:carton';root.add(carton);
    }
    function makeFish(){
      const parts=[];
      for(let i=0;i<3;i++){
        const a=TAU*i/3,x=.192*Math.sin(a),z=.192*Math.cos(a);
        addPart(parts,sphG(1,8,6),i===1?'#ffd16c':'#8ce9ed',x,0,z,0,a,0,.071,.043,.023);
        addPart(parts,coneG(.038,.062,5),'#ff9758',x-.077*Math.cos(a),0,z+.077*Math.sin(a),0,a,-1.57);
        addPart(parts,sphG(.009,6,4),'#192630',x+.032*Math.cos(a)+.021*Math.sin(a),.011,z-.032*Math.sin(a)+.021*Math.cos(a));
      }
      fish=meshOf(parts,matGlow());fish.name='cat:fish';root.add(fish);
    }
    function makeDuck(){
      const parts=[];
      addPart(parts,sphG(1,10,6),'#ffcc27',0,-.06,0,0,0,0,.078,.044,.05);
      addPart(parts,sphG(.043,10,6),'#fff04a',.053,-.011,0);
      addPart(parts,boxG(.045,.013,.041),'#ff8142',.098,-.016,0);
      for(const s of [-1,1])addPart(parts,sphG(.008,6,4),'#281814',.07,-.003,s*.037);
      duck=meshOf(parts,RIG.matBody());duck.name='cat:wrong-catch';
      duck.position.set(0,-.016,.148);headPivot.add(duck);
    }
    function makeSlipper(){
      const parts=[];
      addPart(parts,FORM3.loft('z',[
        [-.129,.024,.009,0,0],[-.107,.045,.014,0,0],[-.054,.044,.014,0,0],
        [.064,.056,.014,0,0],[.116,.051,.014,0,0],[.144,.027,.009,0,.007]
      ],14,.72),'#ffe3b6',0,0,0,0,Math.PI/2);
      addPart(parts,sphG(1,12,7),'#df493a',.078,.026,0,0,0,0,.073,.046,.057);
      addPart(parts,sphG(1,10,6),'#842f32',.016,.025,0,0,0,0,.026,.024,.048);
      addPart(parts,boxG(.019,.013,.113),'#ffe9cf',.041,.063,0,0,0,.35);
      slipper=meshOf(parts,RIG.matBody());slipper.name='cat:slipper';
      slipper.position.set(.015,-.045,.165);headPivot.add(slipper);
    }
    function makeSock(){
      const parts=[];
      addPart(parts,cylG(.031,.027,.122,10),'#faf3df',0,-.056,0);
      for(const h of [-.011,-.032])addPart(parts,cylG(.032,.032,.011,10),'#da514b',0,h,0);
      addPart(parts,sphG(1,12,7),'#faf3df',-.032,-.109,0,0,0,-.11,.067,.029,.031);
      addPart(parts,sphG(1,10,6),'#507fbf',-.084,-.104,0,0,0,0,.027,.025,.029);
      sock=meshOf(parts,RIG.matBody());sock.name='cat:sock';
      sock.position.set(0,-.008,.166);headPivot.add(sock);
    }
    function comicPose(k,ctx,forced,dt){
      const now=G.t,elapsed=stamp=>stamp==null?Infinity:now-stamp;
      const active=!ctx.dead&&!k.onFire&&!k.launched&&!k.jetLift;
      const on=active&&!forced;
      const boxed=active&&(!forced||forced==='bite'&&!previewId)&&(k.boxUntil>now||k.boxCatchAt!=null);
      const glass=on?elapsed(k.glassAt):Infinity;
      const toy=on&&!ctx.slide&&!ctx.stun?elapsed(k.toyAt):Infinity;
      fluff(on&&k.huffUntil>now+18?k.huffs:0);
      if(tongue)tongue.visible=false;
      if(boxed&&!carton)makeCarton();
      if(carton){
        carton.visible=!!boxed;
        carton.rotation.z=now<k.boxStill?.018*Math.sin(27*t):.054*Math.sin(phase*2);
        carton.position.y=now<k.boxStill?0:Math.abs(Math.sin(phase))*.026;
      }
      const peeking=boxed&&(forced==='bite'||toy<1.45);
      bodyMesh.visible=legMesh.visible=!boxed;
      headPivot.visible=!boxed||peeking;
      const catchKind=toy<1.45?k.wrongCatch||'duck':null;
      if(catchKind==='duck'&&!duck)makeDuck();
      if(catchKind==='slipper'&&!slipper)makeSlipper();
      if(catchKind==='sock'&&!sock)makeSock();
      if(duck){duck.visible=catchKind==='duck';duck.rotation.z=.19*Math.sin(t*10);}
      if(slipper){slipper.visible=catchKind==='slipper';slipper.rotation.z=-.36+.13*Math.sin(t*10);}
      if(sock){sock.visible=catchKind==='sock';sock.rotation.z=.32*Math.sin(t*11);}
      const stars=on&&!boxed?elapsed(k.fishAt):Infinity;
      if(stars<1.32&&!fish)makeFish();
      if(fish){
        fish.visible=stars<1.32;
        fish.position.y=.517+.03*Math.sin(12*t)+(glass<1?.43*(1-glass):0);
        fish.rotation.set(.15,t*6.3,.09);
        fish.scale.setScalar(stars<1.32?clamp((1.32-stars)*3,0,1):0);
      }
      const flat=glass>=0&&glass<1?Math.sin(Math.PI*Math.min(1,glass/.98))**.42:0;
      headPivot.scale.set(1+.47*flat,1+.24*flat,1-.72*flat);
      headPivot.position.z=peeking?.324:.168+.093*flat;
      const skid=on&&ctx.chase&&elapsed(k.driftAt)<.45?Math.sin(elapsed(k.driftAt)*Math.PI/.45)*k.drift:0;
      driftYaw=damp(driftYaw,skid,22,dt);
      pose.rotation.y=-.95*driftYaw;
      if(!on)return;
      if(boxed&&!peeking){
        resetPose(P);
        P.tailAx=-.32;P.tailAz=.42*Math.sin(t*9);P.tailBx=.72;
        P.legRate=10;P.puff=1.42;
        return;
      }
      if(k.huffUntil>now){
        P.puff=Math.max(P.puff,1+.17*k.huffs);
        P.arch+=k.huffs*.043;
        P.earLBack+=k.huffs*.085;P.earRBack+=k.huffs*.085;
        if(ctx.chase)P.lid=Math.max(P.lid,k.huffs*.11);
      }
      const hiss=elapsed(k.hissAt),sniff=elapsed(k.sniffAt),groom=elapsed(k.groomAt);
      const windowAge=k.waiting?elapsed(k.windowAt):Infinity;
      if(windowAge<1.42&&!ctx.slide&&!ctx.stun){
        const lift=smooth(windowAge/.23)*(1-smooth((windowAge-1.03)/.38));
        P.legAmp=0;P.pitch=-.94*lift;P.headPitch=.99*lift;
        P.lift=.36*lift;P.stretch=.3*lift;gazeYaw=0;
        P.frontLiftL=P.frontLiftR=lift;
        P.wipeL=.29*Math.sin(16*t)*lift;P.wipeR=-P.wipeL;
        P.jaw=.13*lift;P.earLBack=P.earRBack=.68*lift;
      }else if(glass<1){
        P.lie=P.slide=P.legAmp=0;P.lift=.49*(1-smooth(glass));P.crouch=.062*flat;
        P.pitch=-.48*flat;P.headPitch=.48*flat;P.stretch=.19*flat;
        P.frontLiftL=P.frontLiftR=.81*flat;P.jaw=.41;P.lid=.58;
      }else if(hiss>=0&&hiss<.83){
        P.lie=P.slide=P.legAmp=0;P.headPitch=.12;P.earLBack=P.earRBack=1;
        P.arch=.8;P.puff=1.68;P.jaw=hiss>.19?.78:.04;P.lid=.3;gazeYaw=0;
      }else if(ctx.slide||ctx.slipOn)return;
      else if(k.robotSeat){
        P.legAmp=P.legRate=0;P.lift=.147;P.crouch=.042;P.tuck=.69;
        P.lid=.65;P.headPitch=-.09;P.tailAz=.39*Math.sin(t*2.2);
      }else if(sniff<.64&&!ctx.stun){
        const hop=clamp((sniff-.14)/.34,0,1);
        P.lift=.175*Math.sin(hop*Math.PI);P.pitch=sniff<.14?.3:-.36;
        P.headPitch=sniff<.14?.51:-.28;P.arch=.68;P.earLBack=P.earRBack=1.13;
        P.jaw=.4;P.puff=1.63;
        for(const iris of pupils)iris.scale.x*=.31;
      }else if(toy<1.45){
        P.lift=.14*Math.sin(Math.min(1,toy/.32)*Math.PI);
        P.headRoll=toy<.37?0:.46*Math.sin((toy-.37)*4.9);
        P.headPitch=.21;P.earLBack=.67;P.jaw=.24;P.lid=.32;
      }else if(skid){
        P.roll=.23*skid;P.legRate=24;P.legAmp=.9;P.headYaw=skid*.72;P.tailAz=-.75*skid;
      }else if((ctx.stun&&k.cleanPaw)||groom<1.06){
        // Look left, look right, then pretend that washing was the whole plan.
        const age=ctx.stun?0:groom;
        P.lie=P.slide=0;P.headPitch=.13;gazeYaw=0;
        if(age<.42){P.headYaw=.87*Math.sin(15*age+.54);P.earLBack=.45;P.lid=.14;}
        else{
          const wipe=Math.sin((age-.42)*Math.PI/.64);
          P.frontLiftL=.96*wipe;P.wipeL=Math.sin(t*29)*.22*wipe;
          P.headPitch=.36*wipe;P.headYaw=-.27;P.headRoll=.19;P.lid=.54;
          P.jaw=wipe*(.12+.1*Math.sin(t*25));
          if(!tongue){
            const parts=[];
            addPart(parts,sphG(1,10,7),'#ff8495',0,0,.014,0,0,0,.017,.007,.033);
            tongue=meshOf(parts,matFur());tongue.name='cat:tongue';jawPivot.add(tongue);
            tongue.position.set(0,-.004,.049);tongue.rotation.x=.44;
          }
          tongue.visible=wipe>.16;tongue.scale.z=wipe*(.86+.39*Math.sin(t*25));
        }
      }
    }

    function update(cat2, dt){
      /* dt 也可能来自模拟层的 undefined/NaN 帧，先夹住再说别的 */
      dt = Math.min(0.06, num(dt, 0.016));
      t += dt;

      const k = cat2 || {};
      /* 读 sim 字段一律过 num：模拟层字段可能缺失，也可能被别处写成字符串/NaN。
         state/dead 是枚举与布尔，用不着数值化。 */
      const state = k.state || 'patrol';
      const dead = !!k.dead;
      if(coat)coat.visible=!dead&&Math.hypot(root.position.x-rat.x/40,root.position.z-rat.y/40)<5.5;
      for(const iris of pupils)iris.scale.x=.58+1.26*(DAY3.view.lamps);
      const stun = num(k.stun, 0) > 0.05;
      const slide = num(k.slideT, 0) > 0.02;

      /* 燃烧 / 焦尸 / 抛飞：字段由 CX 维护，这里只读并做视觉过渡 */
      const onFire = !!k.onFire || num(k.burnT, 0) > 0;
      const isCharred = !!k.charred;
      const launched = k.launched || null;
      burnK = damp(burnK, (onFire && !dead) ? 1 : 0, 9, dt);
      charK = damp(charK, isCharred ? 1 : 0, 6, dt);
      launchK = damp(launchK, launched ? 1 : 0, 12, dt);
      if (launched){
        launchZ = damp(launchZ, clamp(num(launched.z, 0), 0, 3.2), 18, dt);
        launchAng = damp(launchAng, num(launched.rot, 0), 14, dt);
      }

      /* 受惊：alert 的上升沿（刚发现老鼠 / 被主人吵醒）→ 炸毛 0.4s */
      const alertV = num(k.alert, 0);
      if (!dead && !stun && !slide && alertV > 0.5 && prevAlert <= 0.15) scareT = 0.4;
      prevAlert = alertV;

      /* 滑倒：从踩中屎的那一帧开始计时，自己跑完 0.9s 的三段 */
      if (slide && !prevSlide){ slipOn = true; slipClock = 0; }
      prevSlide = slide;
      if (slipOn){
        slipClock += dt;
        if (slipClock >= SLIP_T3) slipOn = false;
      }
      if (!slipOn) slipStageNow = -1;
      if (scareT > 0) scareT = Math.max(0, scareT - dt);
      scarePuff = 0.55 * (scareT / 0.4);
      const chase = state === 'chase';
      const lured = state === 'lured';
      const sp = Math.hypot(num(k.vx, 0), num(k.vy, 0));
      /* 分母也要消毒：cats 表里 speed 缺失时退回 160，写 0 也当 160 用，免得除出 Infinity */
      const spd = num(def.speed, 160) || 160;
      const speedK = clamp(sp / spd, 0, 1.4);
      stateNow = dead ? 'dead' : (slide ? 'slide' : (stun ? 'stun' : (chase ? 'chase' : (lured ? 'lured' : 'patrol'))));

      if (stun && onceId==='bite') onceId=null;
      const boxBite=k.boxCatchAt!=null&&!previewId;
      const forced = boxBite?'bite':onceId || previewId;
      const forcedState = !!(forced && STATE_IDS[forced]);

      const ctx = { state, dead, stun, slide, chase, lured, speedK, t, seed, stopK: 0,
                    slipOn, slipClock,
                    burnK: forced ? 0 : burnK,
                    charK: forced ? 0 : charK,
                    launched: forced ? null : launched };
      /* 演示通道只演动作，不掺模拟层的追逐/晕倒 */
      if (forced && !forcedState){
        ctx.dead = false; ctx.stun = false; ctx.slide = false;
        ctx.slipOn = false;
        ctx.chase = false; ctx.lured = false; ctx.speedK = 0.45;
      }

      resetPose(P);

      if (boxBite){
        onceId=null;
        ACTS.bite(P,clamp((G.t-k.boxCatchAt)/1.2,0,1),t,ctx);
      } else if (onceId){
        onceT += dt;
        const act = ACT_MAP[onceId];
        const dur = onceDur || (act && act.dur) || 1.5;
        const p = clamp(onceT / dur, 0, 1);
        if (STATE_IDS[onceId]) statePose(P, forceCtx(onceId, ctx));
        else if (ACTS[onceId]) ACTS[onceId](P, p, t, ctx);
        if (onceT >= dur) onceId = null;
      } else if (previewId){
        previewT += dt;
        const act = ACT_MAP[previewId];
        const dur = (act && act.dur) || 1;
        const p = (previewT / dur) % 1;
        if (STATE_IDS[previewId]) statePose(P, forceCtx(previewId, ctx));
        else if (ACTS[previewId]) ACTS[previewId](P, p, t, ctx);
      } else {
        /* 状态驱动：巡逻时叠加待机小动作 */
        const mini = miniTick(dt, state, dead, stun, slide);
        ctx.stopK = clamp((speedK < 0.18 ? 1 : 0) + (mini ? mini.stop : 0), 0, 1);
        statePose(P, ctx);
        if (mini && ACTS[mini.id]) ACTS[mini.id](P, mini.p, t, ctx);
        P.lid = Math.max(P.lid, blink(t, seed));
      }

      /* ---- 反应层：受惊炸毛 0.4s + 头部锁定老鼠（±70°，8Hz 低通） ---- */
      if (!boxBite && !previewId && !onceId){
        if (scareT > 0){
          const e = scareT / 0.4;
          P.arch = Math.max(P.arch, 0.55 * e);
          P.earLBack = Math.max(P.earLBack, 1.05 * e);
          P.earRBack = Math.max(P.earRBack, 1.05 * e);
          P.crouch = Math.max(P.crouch, 0.030 * e);
          P.jaw = Math.max(P.jaw, 0.30 * e);
          P.tailAx = Math.min(P.tailAx, -0.85 * e);
          P.lid = Math.max(P.lid, 0.10 * e);
        }

        let gazeTarget = null;
        if (!dead && !stun && !slipOn && !slide && state !== 'lured' && !ctx.dead &&
            burnK < 0.2 && launchK < 0.2){
          const dx = num(rat.x, 0) - num(k.x, 0);
          const dy = num(rat.y, 0) - num(k.y, 0);
          const dCells = Math.sqrt(dx * dx + dy * dy) / 40;
          if (dCells > 0.35 && dCells < 20 && num(rat.hidden, 0) <= 0){
            /* 模型局部 +Z 是朝向：世界角 t 对应局部 yaw = ang - t */
            gazeTarget = clamp(-wrapPi(Math.atan2(dy, dx) - num(k.ang, 0)), -1.22, 1.22);
          }
        }
        /* 锁定时用 8Hz 低通跟过去；松开时慢一点，不甩头 */
        gazeYaw = gaze.step(gazeTarget === null ? 0 : gazeTarget, dt,
                            gazeTarget === null ? 10 : 50);
        if (gazeTarget !== null) P.headYaw = 0;
      } else {
        gazeYaw = gaze.step(0, dt, 10);
      }

      /* 写姿态通道之前统一消毒：后面的骨架计算只会拿到有限数 */
      comicPose(k,ctx,forced,dt);
      sanitizePose(P);

      for (let i = 0; i < KEYS.length; i++){
        const key = KEYS[i];
        const rate = num(RATE[key], 8);
        let v = damp(num(C[key], 0), P[key], rate, dt);
        /* damp 自己也可能吐 NaN（dt 异常时 1-exp(-rate*dt) 会坏）：
           兜底归零，让姿态停在上一帧附近而不是传染给整棵子树 */
        if (!isFinite(v)){ warnNaN('C.' + key); v = 0; }
        C[key] = v;
      }

      phase += dt * C.legRate * (0.55 + ctx.speedK * 0.6);
      if (!isFinite(phase)) phase = 0;   /* 步态相位是累加量，同样不能留 NaN */

      /* 验收/截图用的状态名：燃烧、焦尸、抛飞优先级更高 */
      if (!previewId && !onceId){
        if (isCharred && dead) stateNow = 'charred';
        else if (launched) stateNow = 'launched';
        else if (onFire && !dead) stateNow = 'burn';
      }

      applyPose(ctx,k.cabinSlide?.body);
    }

    /* ---------------- 演示通道 ---------------- */
    function preview(id){
      if (id === null || id === undefined){
        previewId = null; previewT = 0;
        return true;
      }
      if (!ACT_MAP[id]) return false;
      previewId = id; previewT = 0;
      onceId = null; onceT = 0;
      /* 展厅通道不继承上一轮的滑倒/受惊状态 */
      slipOn = false; slipClock = 0; slipStageNow = -1; scareT = 0; scarePuff = 0;
      return true;
    }

    function playOnce(id, dur){
      if (!ACT_MAP[id]) return false;
      onceId = id; onceT = 0;
      onceDur = Math.max(0.08, num(dur, ACT_MAP[id].dur || 1.5));
      return true;
    }

    function playing(){
      if (onceId) return { id: onceId, t: onceT, dur: onceDur };
      if (previewId) return { id: previewId, t: previewT, dur: (ACT_MAP[previewId] && ACT_MAP[previewId].dur) || 1 };
      return null;
    }

    function poseId(){
      if (onceId) return onceId;
      if (previewId) return previewId;
      return stateNow;
    }

    function actionIds(){
      const out = [];
      for (const a of ACTIONS) out.push(a.id);
      return out;
    }

    /* ---------------- 部件自检 ----------------
       验收脚本用：返回每个可动件的 {name, visible, finiteMatrix}。
       finiteMatrix 同时检查物体矩阵与实例矩阵 —— 耳朵/腿/尾巴全是
       InstancedMesh，物体矩阵一直是单位阵，NaN 只会出现在实例矩阵里，
       只看物体矩阵会漏报。
       visible 是"有效可见"（含祖先），因为 headPivot 这类轴心本身没有几何，
       真正决定是否出现在画面上的是它的子网格。 */
    function debugParts(){
      root.updateMatrixWorld(true);
      const rows = [];
      function push(name, obj){
        if (!obj) return;
        let finite = true;
        const e = obj.matrixWorld.elements;
        for (let i = 0; i < 16; i++){
          if (!isFinite(e[i])){ finite = false; break; }
        }
        if (finite && obj.isInstancedMesh && obj.instanceMatrix){
          const a = obj.instanceMatrix.array;
          for (let i = 0; i < a.length; i++){
            if (!isFinite(a[i])){ finite = false; break; }
          }
        }
        let vis = obj.visible;
        for (let p = obj.parent; vis && p; p = p.parent) if (!p.visible) vis = false;
        rows.push({ name, visible: vis, finiteMatrix: finite });
      }
      push('body', bodyMesh);
      push('head', headMesh);
      push('jaw', jawMesh);
      push('eye', eyeMesh);
      push('lid', lidMesh);       /* 睁眼时按设计隐藏，能省一次 draw call */
      push('ear', earMesh);
      push('eyeGlow', eyeGlow);
      push('tail', tailMesh);
      push('legs', legMesh);
      push('shadow', blob);
      push('bodySoot', bodySoot);
      push('headSoot', headSoot);
      push('headPivot', headPivot);
      push('jawPivot', jawPivot);
      push('spine', spine);
      push('pose', pose);
      return rows;
    }

    /* 先摆一帧：模型进场景时腿/耳/尾的实例矩阵不能是单位阵 */
    applyPose({ speedK: 0.45, chase: false });

    root.scale.setScalar(S);

    /* 验收/调试读数：视线锁定角、炸毛余量、滑倒段号与时钟 */
    function reactInfo(){
      return {
        gazeYaw: +gazeYaw.toFixed(4),
        scare: +(scareT / 0.4).toFixed(4),
        puff: +(1 + scarePuff).toFixed(4),
        slipStage: slipStageNow,
        slipClock: +slipClock.toFixed(3),
        slipOn,
        headYaw: +headPivot.rotation.y.toFixed(4),
        lie: +C.lie.toFixed(4),
        slide: +C.slide.toFixed(4),
        burn: +burnK.toFixed(3),
        charred: +charK.toFixed(3),
        launched: +launchK.toFixed(3),
        launchZ: +launchZ.toFixed(3),
        launchAng: +launchAng.toFixed(3),
        puff: +(1 + scarePuff + (C.puff - 1)).toFixed(3)
      };
    }

    return makeModel(root, update, {
      preview, playOnce, playing, poseId, actionIds, debugParts, reactInfo,
      fitTail(fit){fit(root,spine,knots,radii,hide,tailThickness,.016,support);},
      joints: { cat:true,pose,head:headPivot,headPivot,jawPivot,earMesh,lidMesh,eyeMesh,legMesh,tailMesh,spine,
        legs:LEGS,tail:{points:knots,refresh:()=>hide.reshape(knots,tailThickness)} }
    });
  }

  /* 模块级入口：RIGCAT.debugParts(model)，内部转调模型自己的方法 */
  function debugParts(mdl){
    return (mdl && mdl.debugParts) ? mdl.debugParts() : [];
  }

  return { create, ACTIONS, debugParts };
})();
