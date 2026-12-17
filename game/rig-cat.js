/* =========================================================
   RIGCAT —— 猫：骨架化（头 / 耳 / 下颌 / 眼睑 / 两段尾 / 前爪）
   ---------------------------------------------------------
   只摆姿态，不写模拟数据；group 的位置与 rotation.y 由 game3d 负责。

   为什么要拆骨：原来头、口鼻、耳、下颌全烘在 bodyMesh 里，只能整体晃，
   眨眼、抖单只耳、哈气张嘴这些动作根本做不出来。现在轴心都落在关节处：
   颈根（headPivot）、耳根（earL/earR）、下颌铰链（jawPivot）、
   髋（frontL/frontR/hindL/hindR）、尾根与尾中（tailA/tailB）。

   画质与预算的折中：拆出这么多轴心，如果每块各一个 Mesh，
   单猫会到 13~14 个 draw call，超过契约的 ≤10。所以：
     · 四条腿、两只耳、两段尾用 InstancedMesh 合批（同几何同材质，1 次画完）
     · 两只眼睛的辉光合成一个 Points（屏幕上永远是朝向相机的加法光点，等价于精灵）
     · 眼睑只有闭合时才显示，平时那次 draw call 也省掉
   合起来单猫 9~10 次 draw call，和重构前持平。
   ========================================================= */
const RIGCAT = (function(){
  const R = RIG;
  const { V3, Q4, M4, TAU3, clamp, num, hexOf, colorOf, cachedGeo,
          boxG, sphG, sphCapG, cylG, coneG, torusG,
          addPart, addSeg, bake, meshOf,
          matFur, matCloth, matMetal, matGloss, matGlow, matSteam,
          makeModel, shadeHex, damp, pulse, rand, blink, lag1, wrapPi } = R;

  const TAU = TAU3;

  /* =========================================================
     猫：身长 0.62 / 发光眼 / 竖瞳 / 花色 / 两段尾
     ========================================================= */

  const CAT_FALLBACK = {
    orange: { body: '#e39a4c', dark: '#b3722e', eye: '#edd36b' },
    black:  { body: '#454152', dark: '#2b2736', eye: '#ebdc5e' },
    kitten: { body: '#ebe1d0', dark: '#bfaF99', eye: '#96c6db' },
    tabby:  { body: '#9e9583', dark: '#6e6759', eye: '#d9be5f' },
    white:  { body: '#ece8df', dark: '#bab5aa', eye: '#88b8d4' },
    fat:    { body: '#db9146', dark: '#a36829', eye: '#f2ca63' },
    gray:   { body: '#8c8a96', dark: '#615f6b', eye: '#b5cf67' }
  };

  function catScale(id){
    if (id === 'fat') return 1.14;
    if (id === 'kitten') return 0.82;
    return 1;
  }

  /* ---------------- 稳定种子 ----------------
     模拟层的猫把字符串 id 塞进 idx（game/init.js 里 `idx: id`，值是 'orange' 这种）。
     旧代码直接拿它做算术：('orange' + 1) * 37 是字符串拼接，结果是 'orange1' * 37 = NaN，
     取模还是 NaN，于是 seed = NaN。
     seed 进了 Math.sin(tt*1.3 + seed) 这种曲线里，姿态目标全变 NaN；
     damp(NaN) 是 NaN，下一帧还是 NaN，永久粘住。
     最后落到 headPivot.rotation 和 bodyMesh.scale 上，整棵头子树的矩阵变 NaN，
     GPU 会把这棵子树静默丢掉 —— 从任何角度看都是"头、耳、眼整块不见"。

     所以这里先按类型分流：数字仍走老公式（保证以前能动的猫姿态一帧不差），
     字符串走一个固定哈希（同一只猫每次启动种子相同，不引入随机变化）。 */
  function seedOf(c){
    const raw = (c && c.idx !== undefined && c.idx !== null) ? c.idx : (c && c.id);
    const len = (c && c.id) ? String(c.id).length : 3;
    /* 没有 id 也没有 idx：沿用老公式的默认种子，保证这类模型姿态不变 */
    if (raw === undefined || raw === null) return ((37 + len) % 997 + 997) % 997;
    if (typeof raw === 'number' && isFinite(raw)){
      return (((raw + 1) * 37 + len) % 997 + 997) % 997;
    }
    const s = String(raw);
    let h = 2166136261;                       /* FNV-1a：够散、稳定、无依赖 */
    for (let i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 997);
  }

  /* ---------------- 姿态曲线小工具 ---------------- */

  function smooth(k){ k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }

  /* 分段关键帧：给每个动作手写节奏，比拼三角函数好读也好调。
     pts = [[归一化时间, 值], ...]，段内用 smooth 过渡，端点外取端点值。 */
  function kf(p, pts){
    if (p <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++){
      if (p <= pts[i][0]){
        const a = pts[i - 1], b = pts[i];
        const k = (b[0] - a[0]) > 0.00001 ? (p - a[0]) / (b[0] - a[0]) : 1;
        return a[1] + (b[1] - a[1]) * smooth(k);
      }
    }
    return pts[pts.length - 1][1];
  }

  /* 窗口内的 0→1→0 隆起：眨一下、抖一下、挠两下 */
  function bump(p, a, b){
    if (p <= a || p >= b) return 0;
    return Math.sin((p - a) / (b - a) * Math.PI);
  }

  /* 把正弦压得更"抽"一点：尾巴、甩头这类动作要脆 */
  function snap(v, k){
    return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), k === undefined ? 0.6 : k);
  }

  /* ---------------- 眼辉贴图（模块级，所有猫共用） ---------------- */
  let _glowTex = null;
  function glowTex(){
    if (_glowTex) return _glowTex;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, 'rgba(255,255,255,.66)');
    gr.addColorStop(0.6, 'rgba(255,255,255,.16)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    _glowTex = new THREE.CanvasTexture(cv);
    return _glowTex;
  }

  /* =========================================================
     动作表
     ---------------------------------------------------------
     每个动作自己带时长与相位，不依赖模拟层，所以能在展厅里单独循环。
     dur 是"一个完整循环"的秒数，不是一次性动作。
     ========================================================= */
  const ACTIONS = [
    { id: 'blink',      label: '眨眼',      desc: '眼睑合上再睁开，耳朵跟着抖一下', dur: 1.6 },
    { id: 'earFlick',   label: '抖耳',      desc: '左右耳先后快速抽动，把耳边的灰甩掉', dur: 1.8 },
    { id: 'lookAround', label: '转头',      desc: '慢慢左右转头巡视，尾巴跟着反向摆', dur: 3.6 },
    { id: 'headTilt',   label: '歪头盯',    desc: '把头歪到一边盯住目标，一只眼眯起来', dur: 2.8 },
    { id: 'stalk',      label: '低伏潜行',  desc: '身体贴地、步频放慢，尾尖一下一下抽', dur: 2.4 },
    { id: 'pounce',     label: '扑击',      desc: '后腿蓄力下蹲 → 前扑腾空 → 落地缓冲', dur: 1.8 },
    { id: 'bite',       label: '叼住',      desc: '前身压低、头前伸、下巴贴近地面、尾巴僵直', dur: 1.0 },
    { id: 'groom',      label: '舔爪抹脸',  desc: '抬前爪到嘴边，来回抹脸，耳朵后压', dur: 3.6 },
    { id: 'knead',      label: '踩奶',      desc: '两只前爪交替按下去，眼睛半闭', dur: 2.4 },
    { id: 'loaf',       label: '揣手趴',    desc: '四肢收进身下，尾巴绕到身侧', dur: 5.0 },
    { id: 'tailLash',   label: '甩尾',      desc: '尾巴两段一起左右抽打，身体跟着轻晃', dur: 1.6 },
    { id: 'hiss',       label: '弓背哈气',  desc: '背拱起、毛炸开、耳朵压平、张嘴哈气', dur: 2.6 },
    { id: 'chatter',    label: '咬空气',    desc: '盯着猎物下颌快速开合，尾巴尖发抖', dur: 1.4 },
    { id: 'stretch',    label: '伸懒腰',    desc: '前爪前伸、胸口压低、后腿蹬直，顺带打哈欠', dur: 3.6 },
    { id: 'scratch',    label: '挠痒',      desc: '后腿抬起来挠脖子，头歪过去', dur: 3.0 },
    { id: 'doze',       label: '打盹',      desc: '趴低闭眼，头一点一点往下沉', dur: 6.0 },
    /* 五个原状态也放进展厅，方便对照"状态驱动"与"动作驱动" */
    { id: 'patrol',     label: '巡逻（状态）',  desc: '慢走 + 偶尔停下张望', dur: 4.0, state: true },
    { id: 'chase',      label: '追逐（状态）',  desc: '低伏冲刺，尾巴立起来', dur: 2.0, state: true },
    { id: 'lured',      label: '被引走（状态）', desc: '小跑跟着食物走', dur: 2.0, state: true },
    { id: 'slide',      label: '滑倒（状态）',  desc: '踩屎滑出去，四腿劈开', dur: 1.4, state: true },
    { id: 'stun',       label: '晕倒（状态）',  desc: '侧躺，耳朵贴地', dur: 2.0, state: true },
    { id: 'dead',       label: '被撞飞（状态）', desc: '瘫在地上，舌头微露', dur: 2.0, state: true }
  ];

  const ACT_MAP = Object.create(null);
  for (const a of ACTIONS) ACT_MAP[a.id] = a;

  const STATE_IDS = { patrol: 1, chase: 1, lured: 1, slide: 1, stun: 1, dead: 1 };

  /* =========================================================
     动作：只写自己关心的字段
     ---------------------------------------------------------
     没写的字段沿用默认值（预览时就是站着）或状态值（状态驱动时），
     所以"转头""抖耳"这类小动作可以直接叠在走路上播，不用停步。
     ========================================================= */
  const ACTS = {};

  ACTS.blink = function(P, p){
    const a = bump(p, 0.04, 0.13);
    const b = bump(p, 0.20, 0.29);
    P.lid = Math.max(a, b);
    P.headPitch = 0.02 * (a + b);
    P.earLTw = 0.30 * a;
    P.earRTw = -0.22 * b;
  };

  ACTS.earFlick = function(P, p){
    const f1 = bump(p, 0.05, 0.30);
    const f2 = bump(p, 0.42, 0.62);
    const f3 = bump(p, 0.68, 0.82);
    P.earLTw = (Math.sin(p * TAU * 9) * f1 + Math.sin(p * TAU * 11) * f3) * 0.45;
    P.earRTw = Math.sin(p * TAU * 10) * f2 * 0.45;
    P.earLBack = 0.12 * f1;
    P.earRBack = 0.12 * f2;
    P.headRoll = 0.05 * f1 - 0.04 * f2;
    P.lid = 0.22 * Math.max(f1, f2);
    P.tailBz = 0.12 * Math.sin(p * TAU);
  };

  ACTS.lookAround = function(P, p){
    const yaw = kf(p, [[0, 0], [0.16, 0.66], [0.40, 0.70], [0.54, -0.72],
                       [0.78, -0.76], [0.92, 0.12], [1, 0]]);
    P.headYaw = yaw;
    P.headPitch = -0.05;
    P.headRoll = 0.05 * Math.sin(p * TAU * 2);
    P.earLOut = 0.12 * Math.max(0, yaw) + 0.10;
    P.earROut = 0.12 * Math.max(0, -yaw) + 0.10;
    P.earLBack = -0.05;
    P.earRBack = -0.05;
    P.lid = 0.14;
    P.tailAz = -yaw * 0.30;
    P.tailBz = 0.18 * Math.sin(p * TAU * 2);
  };

  ACTS.headTilt = function(P, p){
    P.headRoll = kf(p, [[0, 0], [0.20, 0.50], [0.68, 0.54], [0.86, 0.12], [1, 0]]);
    P.headYaw = kf(p, [[0, 0], [0.28, -0.24], [0.72, -0.22], [1, 0]]);
    P.headPitch = -0.07;
    P.lid = 0.32 + 0.10 * Math.sin(p * TAU);
    P.earROut = 0.30;
    P.earLBack = 0.12;
    P.tailBz = 0.22 * Math.sin(p * TAU);
    P.tailAz = 0.10 * Math.sin(p * TAU);
  };

  ACTS.stalk = function(P, p){
    P.crouch = 0.052;
    P.pitch = 0.055;
    P.headPitch = 0.10;
    P.headYaw = 0.10 * Math.sin(p * TAU);
    P.legAmp = 0.32;
    P.legRate = 3.4;
    P.earLBack = -0.14;
    P.earRBack = -0.14;
    P.earLOut = 0.05;
    P.earROut = 0.05;
    P.lid = 0.24;
    P.tailAx = -0.25;
    P.tailBx = 0.30;
    /* 尾尖三拍：前两拍抽得狠，第三拍收着，像猫在数步子 */
    P.tailBz = 0.45 * snap(Math.sin(p * TAU * 3), 0.5);
    P.tailAz = 0.06 * Math.sin(p * TAU);
  };

  ACTS.bite = function(P, p, t){
    /* 叼住猎物：前身压低、头前伸贴地、尾巴僵直；
       中段有一记“咬紧”的小顿，展厅里两帧能看出头部在动。 */
    const tug = bump(p, 0.46, 0.60);
    /* 保持姿态不靠 p 归零重来：循环时若 settle 随 p 回 0，每圈会抽一下。
       进入/退出的过渡交给骨骼阻尼（damp）完成。 */
    const settle = 1;
    P.crouch = 0.075 * settle;
    P.pitch = 0.14 * settle + 0.020 * tug;
    P.frontExt = 0.12 * settle;
    P.hindBend = 0.20 * settle;
    P.headPitch = 0.44 * settle + 0.06 * tug + 0.015 * Math.sin(t * 3.2);
    P.headYaw = 0.05 * Math.sin(t * 2.2);
    P.headRoll = 0.03 * Math.sin(t * 2.7);
    P.jaw = 0.10 + 0.03 * Math.sin(t * 6.5);
    P.earLBack = 0.60 * settle;
    P.earRBack = 0.60 * settle;
    P.tailAx = -0.55;
    P.tailAz = 0.04 * Math.sin(t * 1.5);
    P.tailBx = 1.15;
    P.tailBz = 0.06 * Math.sin(t * 2.0 + 1);
    P.puff = 1.06;
    P.lid = 0.16;
    P.legAmp = 0.02;
    P.legRate = 2;
  };

  ACTS.pounce = function(P, p){
    P.crouch = kf(p, [[0, 0], [0.26, 0.070], [0.38, 0.082], [0.50, 0.004],
                      [0.64, 0.004], [0.78, 0.045], [1, 0]]);
    P.pitch = kf(p, [[0, 0], [0.30, 0.15], [0.44, 0.19], [0.56, -0.24],
                     [0.72, -0.06], [0.86, 0.08], [1, 0]]);
    P.lift = kf(p, [[0, 0], [0.50, 0], [0.60, 0.07], [0.74, 0.10], [0.86, 0], [1, 0]]);
    P.frontExt = kf(p, [[0, 0], [0.42, 0], [0.54, 1], [0.70, 0.95], [0.82, 0.25], [1, 0]]);
    P.hindBend = kf(p, [[0, 0], [0.30, 1], [0.44, 1], [0.56, 0], [1, 0]]);
    P.hindPush = kf(p, [[0, 0], [0.48, 0.25], [0.58, 1], [0.72, 0.55], [0.90, 0], [1, 0]]);
    P.headPitch = kf(p, [[0, 0], [0.30, 0.12], [0.55, -0.16], [0.78, 0.06], [1, 0]]);
    P.jaw = kf(p, [[0, 0], [0.46, 0], [0.56, 0.38], [0.72, 0.20], [0.86, 0], [1, 0]]);
    P.earLBack = kf(p, [[0, 0], [0.30, 0.42], [0.55, -0.15], [0.85, 0], [1, 0]]);
    P.earRBack = P.earLBack;
    P.tailAx = kf(p, [[0, -0.72], [0.30, -0.20], [0.55, 0.45], [0.80, -0.62], [1, -0.72]]);
    P.tailBx = kf(p, [[0, 0.95], [0.55, 0.35], [0.80, 1.40], [1, 0.95]]);
    P.lid = 0.15;
    P.legAmp = 0;
  };

  ACTS.groom = function(P, p){
    const upL = kf(p, [[0, 0], [0.07, 1], [0.44, 1], [0.52, 0], [1, 0]]);
    const upR = kf(p, [[0, 0], [0.52, 0], [0.60, 1], [0.94, 1], [1, 0]]);
    P.frontLiftL = upL;
    P.frontLiftR = upR;
    P.wipeL = Math.sin(p * TAU * 7) * upL * 0.22;
    P.wipeR = Math.sin(p * TAU * 7 + 1.6) * upR * 0.22;
    P.headPitch = 0.34 * Math.max(upL, upR) + 0.04;
    P.headYaw = -0.26 * upL + 0.26 * upR;
    P.headRoll = 0.10 * upL - 0.10 * upR;
    P.jaw = 0.10 * (upL + upR) * (0.5 + 0.5 * Math.sin(p * TAU * 7));
    P.lid = 0.44;
    P.earLBack = 0.28 * upL;
    P.earRBack = 0.28 * upR;
    P.tailAz = 0.22 * Math.sin(p * TAU);
    P.tailBz = 0.20 * Math.sin(p * TAU + 1);
    P.legAmp = 0.04;
    P.legRate = 2;
  };

  ACTS.knead = function(P, p){
    const a = Math.sin(p * TAU * 2);
    P.frontLiftL = 0.34 + 0.30 * a;
    P.frontLiftR = 0.34 - 0.30 * a;
    P.wipeL = 0.10 * a;
    P.wipeR = -0.10 * a;
    P.crouch = 0.020;
    P.headPitch = 0.10;
    P.lid = 0.58;
    P.roll = 0.03 * a;
    P.earLBack = 0.10;
    P.earRBack = 0.10;
    P.tailAz = 0.30 * Math.sin(p * TAU);
    P.tailBz = 0.28 * Math.sin(p * TAU + 1.2);
    P.legAmp = 0;
    P.legRate = 2;
  };

  ACTS.loaf = function(P, p){
    P.tuck = 1;
    P.crouch = 0.062;
    P.headPitch = -0.10;
    P.lid = 0.70;
    P.arch = 0.06 + 0.05 * Math.sin(p * TAU * 2);   /* 慢呼吸 */
    P.tailAx = -0.20;
    P.tailAz = -1.30;
    P.tailBz = 1.30;
    P.tailBx = 0.10;
    P.earLBack = 0.15;
    P.earRBack = 0.15;
    P.legAmp = 0;
    P.legRate = 1;
    P.earLTw = 0.35 * bump(p, 0.62, 0.70);
  };

  ACTS.tailLash = function(P, p){
    const a = snap(Math.sin(p * TAU * 2), 0.55);
    P.tailAx = -0.45;
    P.tailAz = 0.95 * a;
    P.tailBz = 1.15 * snap(Math.sin(p * TAU * 2 - 0.8), 0.55);
    P.tailBx = 0.85;
    P.roll = 0.04 * a;
    P.headYaw = 0.10 * a;
    P.earLBack = 0.12;
    P.earRBack = 0.12;
    P.lid = 0.26;
    P.legAmp = 0.02;
  };

  ACTS.hiss = function(P, p, t){
    P.arch = 1;
    P.crouch = 0.012;
    P.pitch = 0.10;
    P.headPitch = 0.20;
    P.jaw = 0.55 + 0.10 * Math.sin(t * 12);
    P.earLBack = 1.15 + 0.05 * Math.sin(t * 9);
    P.earRBack = 1.15 + 0.05 * Math.sin(t * 9 + 2.1);
    P.earLOut = 0.45;
    P.earROut = 0.45;
    P.puff = 1.45;
    P.tailAx = -0.45;
    P.tailBx = 0.25;
    P.tailBz = 0.12 * Math.sin(t * 3);
    P.lid = 0.14;
    P.frontExt = 0.18;
    P.headYaw = 0.05 * Math.sin(t * 2.2);
    P.legAmp = 0.03;
    P.legRate = 2;
  };

  ACTS.chatter = function(P, p, t){
    P.jaw = 0.22 + 0.22 * Math.max(0, Math.sin(t * 26));
    P.headPitch = 0.13;
    P.headYaw = 0.05 * Math.sin(t * 3.3);
    P.crouch = 0.034;
    P.tailBz = 0.35 * Math.sin(t * 7);
    P.earLBack = -0.18;
    P.earRBack = -0.18;
    P.lid = 0.18;
    P.frontExt = 0.10;
    P.legAmp = 0.05;
    P.legRate = 3;
  };

  ACTS.stretch = function(P, p){
    P.frontExt = kf(p, [[0, 0], [0.26, 1], [0.74, 1], [0.94, 0], [1, 0]]);
    P.pitch = kf(p, [[0, 0], [0.30, 0.16], [0.70, 0.17], [0.94, 0], [1, 0]]);
    P.crouch = kf(p, [[0, 0], [0.30, 0.018], [0.72, 0.018], [1, 0]]);
    P.stretch = kf(p, [[0, 0], [0.28, 0.10], [0.72, 0.11], [0.94, 0], [1, 0]]);
    P.hindBend = kf(p, [[0, 0], [0.30, 0.26], [0.72, 0.30], [0.94, 0], [1, 0]]);
    P.jaw = kf(p, [[0, 0], [0.34, 0], [0.44, 0.62], [0.62, 0.58], [0.76, 0], [1, 0]]);
    P.lid = kf(p, [[0, 0], [0.38, 0.05], [0.48, 0.88], [0.68, 0.82], [0.82, 0], [1, 0]]);
    P.headPitch = kf(p, [[0, 0], [0.30, 0.10], [0.46, -0.20], [0.70, -0.18], [0.90, 0], [1, 0]]);
    P.earLBack = kf(p, [[0, 0], [0.40, 0], [0.50, 0.45], [0.72, 0.40], [0.86, 0], [1, 0]]);
    P.earRBack = P.earLBack;
    P.tailAx = kf(p, [[0, -0.72], [0.40, -0.90], [0.75, -0.90], [1, -0.72]]);
    P.legAmp = 0;
  };

  ACTS.scratch = function(P, p){
    const s = kf(p, [[0, 0], [0.10, 1], [0.78, 1], [0.90, 0], [1, 0]]);
    P.scratch = s;
    P.headRoll = 0.30 * s;
    P.headYaw = -0.22 * s;
    P.headPitch = 0.10 * s;
    P.crouch = 0.020 * s;
    P.earLBack = 0.45 * s;
    P.earLTw = 0.25 * s * Math.sin(p * TAU * 18);
    P.lid = 0.40 * s;
    P.tailAz = -0.25 * s;
    P.legAmp = 0.03 * (1 - s);
  };

  ACTS.doze = function(P, p){
    P.crouch = 0.066;
    P.tuck = 0.55;
    P.headPitch = 0.20 + 0.05 * Math.sin(p * TAU);       /* 头一点一点 */
    P.headRoll = 0.08;
    P.lid = 0.90;
    P.earLBack = 0.25;
    P.earRBack = 0.25;
    P.tailAx = -0.20;
    P.tailAz = -1.15;
    P.tailBx = 0.15;
    P.tailBz = 1.20;
    P.arch = 0.05 + 0.04 * Math.sin(p * TAU * 2);         /* 呼吸 */
    P.jaw = 0.04;
    P.legAmp = 0;
    P.legRate = 1;
    P.earLTw = 0.30 * bump(p, 0.55, 0.62);
  };

  /* =========================================================
     姿态字段与阻尼速度
     ---------------------------------------------------------
     每个字段存的都是"目标值"，每帧用 RIG.damp 追上去：
     动作切换不会瞬跳，待机小动作也能直接叠在走路上面。
     ========================================================= */
  const KEYS = [
    'crouch', 'pitch', 'roll', 'arch', 'stretch',
    'headYaw', 'headPitch', 'headRoll',
    'earLBack', 'earRBack', 'earLOut', 'earROut', 'earLTw', 'earRTw',
    'jaw', 'lid',
    'tailAx', 'tailAz', 'tailBx', 'tailBz', 'puff',
    'legAmp', 'legRate', 'frontLiftL', 'frontLiftR', 'frontExt',
    'hindBend', 'hindPush', 'tuck', 'scratch', 'wipeL', 'wipeR',
    'lift', 'lie', 'slide', 'stopK'
  ];

  /* 眼睑、下颌要快（眨眼只有 0.1 秒级），尾巴要慢（两段有惯性） */
  const RATE = {
    crouch: 9, pitch: 8, roll: 9, arch: 7, stretch: 7,
    headYaw: 11, headPitch: 11, headRoll: 11,
    earLBack: 14, earRBack: 14, earLOut: 12, earROut: 12, earLTw: 22, earRTw: 22,
    jaw: 20, lid: 30,
    tailAx: 7, tailAz: 8, tailBx: 8, tailBz: 10, puff: 6,
    legAmp: 6, legRate: 5, frontLiftL: 10, frontLiftR: 10, frontExt: 9,
    hindBend: 11, hindPush: 12, tuck: 7, scratch: 9, wipeL: 14, wipeR: 14,
    lift: 12, lie: 10, slide: 10, stopK: 4
  };

  function resetPose(P){
    P.crouch = 0; P.pitch = 0; P.roll = 0; P.arch = 0; P.stretch = 0;
    P.headYaw = 0; P.headPitch = 0; P.headRoll = 0;
    P.earLBack = 0; P.earRBack = 0; P.earLOut = 0; P.earROut = 0;
    P.earLTw = 0; P.earRTw = 0;
    P.jaw = 0.02; P.lid = 0;
    P.tailAx = -0.72; P.tailAz = 0; P.tailBx = 0.95; P.tailBz = 0;
    P.puff = 1;
    P.legAmp = 0; P.legRate = 4;
    P.frontLiftL = 0; P.frontLiftR = 0; P.frontExt = 0;
    P.hindBend = 0; P.hindPush = 0; P.tuck = 0;
    P.scratch = 0; P.wipeL = 0; P.wipeR = 0;
    P.lift = 0; P.lie = 0; P.slide = 0; P.stopK = 0;
  }

  /* 姿态消毒：动作/状态曲线只要有一条吐了 NaN/undefined，这里统一压回 0。
     注意这是"兜底"而不是"掩盖"：真正的 NaN 源头（seedOf、sim 字段类型）
     是单独修掉的，这里只保证任何意外都不会再变成 GPU 丢整棵子树。
     兜底真的触发时留一条 console.warn（整个页面最多 3 条），
     免得出问题时所有字段都被悄悄归零，谁也不知道曲线里有 NaN。 */
  let _nanWarn = 0;
  function warnNaN(where){
    if (_nanWarn >= 3) return;
    _nanWarn++;
    try { console.warn('[RIGCAT] 姿态字段非法，已归零：' + where); } catch (e) {}
  }

  function sanitizePose(P){
    for (let i = 0; i < KEYS.length; i++){
      const k = KEYS[i];
      const v = num(P[k], 0);
      if (v !== P[k]) warnNaN('P.' + k);
      P[k] = v;
    }
  }

  /* =========================================================
     创建一只猫
     ========================================================= */
  function create(cat){
    const c = cat || {};
    const breed=typeof c.id==='string' && CAT_FALLBACK[c.id]?c.id:c.idx;
    const def = c.def || (typeof CATS !== 'undefined' && CATS[breed]) || CAT_FALLBACK[breed] || CAT_FALLBACK.orange;
    const bodyC = def.body || '#c98a4a';
    const darkC = def.dark || '#9d6830';
    const eyeC = def.eye || '#e0c86a';
    const muzzleC = shadeHex(bodyC, 1.22);
    const S = catScale(breed)*1.22;
    /* 每只猫一个稳定的小种子：眨眼、待机小动作错开，不要整队同步。
       seedOf 负责把字符串 id 也换算成有限整数，见函数上方说明。 */
    const seed = seedOf(c);

    const HEAD_Y = 0.198;   /* 颈根高度：歪头/弓背都绕这里转 */

    const root = new THREE.Group();
    const pose = new THREE.Group();     /* 整体倒地 / 滑行翻滚 */
    const spine = new THREE.Group();    /* 躯干下沉 / 俯仰 / 侧倾 */
    root.add(pose);
    pose.add(spine);

    /* ---------------- 躯干 ---------------- */
    const body = [];
    const loft=FORM3.loft,fur=R.colorOf(bodyC),stripe=R.colorOf(darkC);
    const shade=['r','g','b'].map(k=>clamp(stripe[k]/Math.max(.001,fur[k]),.19,.96));
    const trunk=[
      [-.238,.016,.025,0,.167],[-.227,.053,.058,0,.164],[-.203,.081,.08,0,.161],
      [-.17,.095,.091,0,.161],[-.145,.098,.094,0,.162],[-.129,.096,.091,0,.162],
      [-.104,.092,.088,0,.16],[-.078,.088,.086,0,.16],[-.057,.085,.084,0,.161],
      [-.029,.084,.082,0,.162],[.002,.086,.082,0,.165],[.018,.088,.084,0,.168],
      [.043,.09,.087,0,.168],[.071,.091,.089,0,.17],[.091,.091,.091,0,.171],
      [.117,.09,.092,0,.174],[.142,.082,.086,0,.18],[.17,.069,.07,0,.188],
      [.201,.053,.051,0,.199],[.214,.03,.034,0,.201]
    ];
    // 斑纹随体表和脊柱起伏，腹部柔和过渡到浅毛色。
    const patterned=({tabby:1,orange:.77,fat:.77,kitten:.59})[breed]??.18;
    const bibTint=[.34,.52,.67];
    const tabby=R.trunk(trunk,32,1,(i,x,y,j)=>{
      const phase=i*2.48+y*1.82+Math.sin(i*.89+x*3)+.8*x;
      const n=clamp((Math.cos(phase)-.22)*1.52,0,1)*clamp(y+.59+.16*Math.sin(x*5+i),0,1);
      const k=patterned*Math.max(n,clamp((y-.69)*2.4,0,.72));
      const bib=clamp((-y-.38+.27*clamp((i-13)*.24,0,1))*1.6,0,1);
      const a=.935+rand(i*42+j+seed)*.12;
      return shade.map((v,m)=>a*(1+(v-1)*k+bib*bibTint[m]));
    },breed==='fat'?.54:1.18);
    if(breed==='fat'){
      tabby.scale(1.09,1.065,1);
      tabby.translate(0,-.016,0);
    }
    addPart(body,tabby,bodyC);
    const bodyMesh = meshOf(body, matFur());
    const coat=window.SURFACE3?.coat(bodyMesh,.010,2100);
    spine.add(bodyMesh);

    /* ---------------- 焦黑外壳 ----------------
       材质是共享的（vertexColors 烘在几何里），不能逐只调色。
       焦尸用一层略大的深色壳：活着时 opacity=0，烧死后淡入。 */
    const sootMat = new THREE.MeshStandardMaterial({
      color: 0x2a221d, roughness: 0.98, metalness: 0,
      transparent: true, opacity: 0, depthWrite: false, flatShading: true
    });
    const bodySoot=new THREE.Mesh(bodyMesh.geometry,sootMat);
    bodySoot.scale.set(1.023,1.026,1.022);bodySoot.position.y=-.004;
    bodySoot.castShadow = false;
    bodySoot.receiveShadow = false;
    bodySoot.visible = false;
    bodySoot.renderOrder = 1;
    spine.add(bodySoot);

    /* ---------------- 头（颈根轴心） ---------------- */
    const headPivot = new THREE.Group();
    headPivot.position.set(0, HEAD_Y, 0.168);
    headPivot.rotation.order = 'YXZ';   /* 先转头再低头，歪头才不会跟着甩 */
    spine.add(headPivot);

    const head = [];
    addPart(head,loft('z',[
      [-.021,.029,.04,0,.033],[0,.056,.057,0,.04],[.033,.078,.071,0,.04],
      [.06,.085,.072,0,.04],[.085,.08,.065,0,.037],[.104,.068,.052,0,.033],
      [.118,.05,.039,0,.027],[.134,.026,.022,0,.017]
    ],28,.92,(i,x,y)=>{
      const notch=Math.abs(Math.abs(x)-.23-.11*Math.sin(i*1.42));
      const mark=clamp(1-notch*6,0,1)*clamp((y-.47)*2.5,0,1);
      const cheek=clamp((Math.abs(x)-.56)*3,0,1)*clamp((Math.cos(y*14+i*.96)-.19)*1.5,0,1);
      const k=patterned*Math.max(mark,cheek*.75);
      return shade.map(v=>1+(v-1)*k+Math.max(0,-y)*.34);
    }),bodyC);
    for(const s of [-1,1]){
      addPart(head,sphG(1,12,8),muzzleC,s*.021,.013,.122,0,0,0,.029,.021,.024);
      addPart(head,sphG(1,10,6),darkC,s*.035,.059,.112,0,s*.34,s*.27,.022,.016,.01);
      addPart(head,FORM3.tube([new V3(s*.014,.056,.126),new V3(s*.028,.068,.122),
        new V3(s*.044,.067,.117),new V3(s*.057,.06,.102)],[.001,.003,.003,.001],5),shadeHex(darkC,.56));
      addPart(head,FORM3.tube([new V3(0,.018,.146),new V3(s*.002,.009,.146),
        new V3(s*.012,.003,.143),new V3(s*.027,.004,.141)],[.001,.0015,.0014,.0006],5),'#633c3a');
      addPart(head,sphG(1,7,5),'#5b3434',s*.008,.027,.151,0,0,s*.25,.003,.0017,.0014);
      for(let i=0;i<4;i++){
        const y=.004+i*.005;
        addPart(head,FORM3.tube([new V3(s*.032,y,.137),new V3(s*.055,y+.008,.143),
          new V3(s*.091,y+.01,.154-i*.01),new V3(s*.128,y-.008+i*.007,.167-i*.021)],
          [.0011,.00075,.00048,.00018],4),'#efe4ce');
      }
    }
    addPart(head,loft('y',[[.017,.003,.004],[.028,.014,.007],[.033,.012,.004]],9),
      '#ba6a71',0,0,.145);
    const headMesh = meshOf(head, matFur());
    headPivot.add(headMesh);
    const headSoot=new THREE.Mesh(headMesh.geometry,sootMat);
    headSoot.scale.setScalar(1.024);
    headSoot.castShadow = false;
    headSoot.receiveShadow = false;
    headSoot.visible = false;
    headSoot.renderOrder = 1;
    headPivot.add(headSoot);

    /* 下颌：单独一块，绕铰链张开 */
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.006, 0.086);
    headPivot.add(jawPivot);
    const jaw = [];
    addPart(jaw,sphG(1,10,6),'#5a2f36',0,-.002,.03,0,0,0,.023,.008,.025);
    addPart(jaw,sphG(1,10,5),'#b36870',0,.0002,.039,0,0,0,.014,.006,.015);
    addPart(jaw, sphG(1,12,7), muzzleC, 0, -.014, .03,0,0,0,.029,.012,.028);     /* 下巴 */
    const jawMesh = meshOf(jaw, matFur());
    jawPivot.add(jawMesh);

    /* 虹膜外缘有深环，角膜接收场景光，追逐时的眼底反光仍由光点单独处理。 */
    const eyes = [],pupils=[];
    for (const s of [-1, 1]){
      addPart(eyes,sphG(1,12,8),'#2d231b',s*.031,.054,.117,0,s*.27,s*.15,.0177,.0145,.0108);
      addPart(eyes,sphG(1,16,9),eyeC,s*.031,.054,.119,0,s*.27,s*.15,.016,.013,.011);
      const iris=[];
      addPart(iris,sphG(1,10,7),'#110e0e',0,0,0,0,0,0,.0046,.011,.003);
      const slit=meshOf(iris,R.matCornea());
      slit.castShadow=false;slit.position.set(s*.031,.054,.129);slit.rotation.y=s*.2;
      headPivot.add(slit);pupils.push(slit);
      addPart(eyes,sphG(.0027,6,4),'#eaf7ef',s*.027,.059,.131);
    }
    const eyeMesh = meshOf(eyes,R.matCornea());
    eyeMesh.castShadow = false;
    eyeMesh.receiveShadow = false;
    headPivot.add(eyeMesh);

    /* 眼睑：竖瞳前一层薄片，锚在眼睛上沿，靠 scale.y 从"缝"长到盖住整只眼。
       睁开时只是一条线，干脆隐藏，省一次 draw call。 */
    const lids = [];
    for (const s of [-1, 1]){
      addPart(lids, sphG(0.0185, 8, 6), shadeHex(bodyC, 0.92), s * 0.031, -0.017, 0,
              0, 0, 0, 1, 1, 0.36);
    }
    const lidMesh = meshOf(lids, matFur());
    lidMesh.position.set(0,.0715,.13);
    lidMesh.scale.y = 0.10;
    lidMesh.visible = false;
    lidMesh.castShadow = false;
    headPivot.add(lidMesh);

    /* 耳朵：同一块几何实例化两次，单耳抖/双耳后压都靠每帧写矩阵 */
    const earParts = [];
    const shell=loft('y',[[0,.034,.023],[.019,.036,.018],[.043,.024,.012,0,.004],
      [.068,.009,.006,0,.007],[.075,.003,.003,0,.008]],16,1,(i,x,y)=>{
      const k=.76+.41*Math.abs(x)+.04*i;
      return [k,k,k];
    });
    // 正面内凹，侧缘向前卷，内耳沿凹面由根部肉色过渡到耳尖的短毛。
    const earPos=shell.attributes.position;
    for(let i=16;i<64;i++){
      const v=Math.max(0,-Math.sin(i*TAU/16));
      earPos.setZ(i,earPos.getZ(i)-v**4*(i<48?.011:.004));
    }
    shell.computeVertexNormals();
    addPart(earParts,shell,darkC);
    addPart(earParts,loft('y',[[.015,.021,.005,0,-.009],[.029,.021,.005,0,-.0065],
      [.047,.012,.004,0,.001],[.065,.002,.002,0,.004]],12,1,(i,x,y)=>{
      const k=.65+.115*i+.21*Math.abs(x);
      return [k,k,k];
    }),'#cf8f82');
    for(const s of [-1,1])addPart(earParts,FORM3.tube([new V3(s*.026,.014,.012),
      new V3(s*.021,.031,.009),new V3(s*.013,.048,.002),new V3(s*.004,.064,-.004)],
      [.005,.0037,.0026,.0007],5),shadeHex(bodyC,1.1));
    const earMesh = new THREE.InstancedMesh(bake(earParts), matFur(), 2);
    earMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    earMesh.castShadow = true;
    earMesh.receiveShadow = true;
    earMesh.frustumCulled = false;    /* 矩阵每帧变，包围球不可靠，干脆不剔 */
    headPivot.add(earMesh);

    /* 眼辉：两个加法光点合成一个 Points（等价于两颗精灵，只花一次 draw call） */
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -0.031, 0.054, 0.1316, 0.031, 0.054, 0.1316
    ]), 3));
    const glowMat = new THREE.PointsMaterial({
      map: glowTex(), color: eyeC, size: 0.26, sizeAttenuation: true,
      transparent: true, opacity: 0.24, depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const eyeGlow = new THREE.Points(glowGeo, glowMat);
    eyeGlow.frustumCulled = false;
    headPivot.add(eyeGlow);

    /* ---------------- 四条腿（实例化 ×4） ---------------- */
    const LEGS = [
      { x: 0.060, z: 0.120, side: 1, front: true, ph: 0 },
      { x: -0.060, z: 0.120, side: -1, front: true, ph: Math.PI },
      { x: 0.064, z: -0.120, side: 1, front: false, ph: Math.PI * 0.5 },
      { x: -0.064, z: -0.120, side: -1, front: false, ph: Math.PI * 1.5 }
    ];
    const legParts = [];
    addPart(legParts,loft('y',[[-.126,.016,.019,0,-.006],[-.102,.018,.018,0,-.002],
      [-.075,.019,.019,0,.008],[-.053,.022,.026,0,.01],[-.034,.026,.032],
      [0,.034,.042,0,-.006],[.037,.031,.039],[.055,.016,.02]],10,1,(i,x,y)=>{
        const k=(i===2||i===4) ? .62*patterned : 0;
        return shade.map(v=>1+(v-1)*k+.3*clamp(1-i*.63,0,1));
      }),bodyC);
    addPart(legParts,sphG(1,10,6),muzzleC,0,-.119,.015,0,0,0,.027,.017,.036);
    for(const k of [-1.5,-.5,.5,1.5])addPart(legParts,sphG(1,6,4),muzzleC,k*.011,-.126,.041-.003*k*k,0,k*.14,0,.009,.01,.014);
    addPart(legParts,sphG(1,8,4),shadeHex(darkC,.74),0,-.133,.014,0,0,0,.015,.0032,.013);
    const legMesh = new THREE.InstancedMesh(bake(legParts), matFur(), 4);
    legMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    legMesh.frustumCulled = false;
    pose.add(legMesh);

    // 复用顶点缓冲，以截面颜色表现尾环，末梢由圆弧收束。
    const knots=[],radii=[],bands=[],aCol=R.colorOf(bodyC),bCol=R.colorOf(darkC);
    for(let i=0;i<21;i++){
      knots.push(new V3(0,.19+.014*i,-.212));radii.push(i===20?.0005:i===19?.011:.024-.00048*i);
      const ink=aCol.clone().lerp(bCol,(i>=17||i%5===0||i%5===1)?patterned:0);
      for(let k=0;k<8;k++)bands.push(ink.r,ink.g,ink.b);
    }
    let tailThickness=1;
    const hide=FORM3.tube(knots,radii,8,true);
    hide.setAttribute('color',new THREE.Float32BufferAttribute(bands,3));
    const tailMesh=new THREE.Mesh(hide,matFur());
    tailMesh.frustumCulled=false;tailMesh.castShadow=true;tailMesh.receiveShadow=true;
    spine.add(tailMesh);

    const blob = shadowBlob(0.72, .82);
    root.add(blob);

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
    function applyPose(ctx){
      const lie = C.lie, slide = C.slide;

      /* 抛飞时整个 pose 组翻滚：rot 由 CX 累计，这里只读 */
      pose.rotation.z = lie * 1.35 + slide * 0.35 + launchAng * 1.25 * launchK;
      pose.rotation.x = slide * -0.12 + launchAng * 0.85 * launchK;
      pose.position.y = lie * 0.10 + C.lift + launchZ * launchK;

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
      hide.reshape(knots,puff);

      /* 腿：对角步态 + 抬爪/前伸/后腿蓄力/揣手，晕倒与滑行时按权重瘫开 */
      const legScaleY = clamp(1 - C.crouch / 0.132, 0.42, 1);
      for (let i = 0; i < 4; i++){
        const L = LEGS[i];
        let rx = Math.sin(phase + L.ph) * C.legAmp;
        let rz = 0;

        if (L.front){
          const lift = i === 0 ? C.frontLiftL : C.frontLiftR;
          const wipe = i === 0 ? C.wipeL : C.wipeR;
          rx += -2.0 * lift + wipe * 1.6;
          rz += L.side * (0.30 * lift + Math.abs(wipe) * 0.5);
        } else {
          rx += C.hindBend * 0.85 - C.hindPush * 1.05;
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
      carton=meshOf(parts,R.matBody());carton.name='cat:carton';root.add(carton);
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
      duck=meshOf(parts,R.matBody());duck.name='cat:wrong-catch';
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
      slipper=meshOf(parts,R.matBody());slipper.name='cat:slipper';
      slipper.position.set(.015,-.045,.165);headPivot.add(slipper);
    }
    function makeSock(){
      const parts=[];
      addPart(parts,cylG(.031,.027,.122,10),'#faf3df',0,-.056,0);
      for(const h of [-.011,-.032])addPart(parts,cylG(.032,.032,.011,10),'#da514b',0,h,0);
      addPart(parts,sphG(1,12,7),'#faf3df',-.032,-.109,0,0,0,-.11,.067,.029,.031);
      addPart(parts,sphG(1,10,6),'#507fbf',-.084,-.104,0,0,0,0,.027,.025,.029);
      sock=meshOf(parts,R.matBody());sock.name='cat:sock';
      sock.position.set(0,-.008,.166);headPivot.add(sock);
    }
    function comicPose(k,ctx,forced,dt){
      const now=G.t,elapsed=stamp=>stamp==null?Infinity:now-stamp;
      const on=!forced&&!ctx.dead&&!k.onFire&&!k.launched&&!k.jetLift;
      const boxed=on&&k.boxUntil>now;
      const glass=on?elapsed(k.glassAt):Infinity;
      const toy=on&&!boxed&&!ctx.slide&&!ctx.stun?elapsed(k.toyAt):Infinity;
      fluff(on&&k.huffUntil>now+18?k.huffs:0);
      if(tongue)tongue.visible=false;
      if(boxed&&!carton)makeCarton();
      if(carton){
        carton.visible=!!boxed;
        carton.rotation.z=now<k.boxStill?.018*Math.sin(27*t):.054*Math.sin(phase*2);
        carton.position.y=now<k.boxStill?0:Math.abs(Math.sin(phase))*.026;
      }
      bodyMesh.visible=headPivot.visible=legMesh.visible=!boxed;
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
      headPivot.position.z=.168+.093*flat;
      const skid=on&&ctx.chase&&elapsed(k.driftAt)<.45?Math.sin(elapsed(k.driftAt)*Math.PI/.45)*k.drift:0;
      driftYaw=damp(driftYaw,skid,22,dt);
      pose.rotation.y=-.95*driftYaw;
      if(!on)return;
      if(boxed){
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
      for(const iris of pupils)iris.scale.x=.58+1.26*(window.DAY3?.view.lamps??.5);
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
      const forced = onceId || previewId;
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

      if (onceId){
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
      if (!previewId && !onceId){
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
        const ratG = (typeof rat !== 'undefined') ? rat : null;
        if (ratG && !dead && !stun && !slipOn && !slide && state !== 'lured' && !ctx.dead &&
            burnK < 0.2 && launchK < 0.2){
          const dx = num(ratG.x, 0) - num(k.x, 0);
          const dy = num(ratG.y, 0) - num(k.y, 0);
          const dCells = Math.sqrt(dx * dx + dy * dy) / 40;
          if (dCells > 0.35 && dCells < 20 && num(ratG.hidden, 0) <= 0){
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

      applyPose(ctx);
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
      fitTail(){window.CONTACT3?.fitTail(root,spine,knots,radii,hide,tailThickness,.016);},
      joints: { headPivot, jawPivot, earMesh, lidMesh, eyeMesh, legMesh, tailMesh, spine }
    });
  }

  /* 模块级入口：RIGCAT.debugParts(model)，内部转调模型自己的方法 */
  function debugParts(mdl){
    return (mdl && mdl.debugParts) ? mdl.debugParts() : [];
  }

  return { create, CAT_FALLBACK, ACTIONS, debugParts };
})();

window.RIGCAT = RIGCAT;
