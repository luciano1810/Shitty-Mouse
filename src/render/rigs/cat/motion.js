// 关键帧与姿态通道。
const CatMotion = (() => {
  'use strict';
  const {num}=RIG;
  /* ---------------- 姿态曲线小工具 ---------------- */

  const {smooth01:smooth}=CityMath;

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
    console.warn('[RIGCAT] 姿态字段非法，已归零：' + where);
  }

  function sanitizePose(P){
    for (let i = 0; i < KEYS.length; i++){
      const k = KEYS[i];
      const v = num(P[k], 0);
      if (v !== P[k]) warnNaN('P.' + k);
      P[k] = v;
    }
  }

  return {smooth, ACTIONS, ACT_MAP, STATE_IDS, ACTS, KEYS, RATE, resetPose, warnNaN, sanitizePose};
})();
