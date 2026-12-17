/* =========================================================
   RIGRAT —— 老鼠：四足、长尾、粉鼻
   ---------------------------------------------------------
   只摆姿态，不写模拟数据；group 的位置与 rotation.y 由 game3d 负责。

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
  const R = RIG;
  const {
    clamp, num, sphG, boxG, coneG, addPart, addSeg, meshOf,
    makeModel, matFur, matGlow, damp, pulse, rand, idleScheduler,
    lag1, motionMeter
  } = R;

  const S = Math.sin, C = Math.cos, PI = Math.PI;

  /* =========================================================
     动作表
     ---------------------------------------------------------
     每个条目都能脱离模拟层单独循环演：act() 里只用 k（0→1）
     与 tt（本地秒数）写姿态，不读外部状态。
     ========================================================= */
  const ACTIONS = [
    /* ---- 状态动作：优先级最低，模拟层状态驱动 ---- */
    { id: 'idle',      label: '待机',     desc: '呼吸起伏、尾巴慢摆，每隔几秒挑一个小动作', dur: 2.4 },
    { id: 'run',       label: '小跑',     desc: '对角步态，身体随步频上下颠', dur: 1.2 },
    { id: 'dash',      label: '冲刺',     desc: '身体拉长、尾巴绷直、四肢频率翻倍', dur: 1.0 },
    { id: 'charge',    label: '蓄力拉屎', desc: '后腿蹬地下蹲，屁股左右扭，尾巴抬高抽动', dur: 2.0 },
    { id: 'strain',    label: '发力',     desc: '后胯抬起、上身前压、尾巴一甩', dur: 1.1 },
    { id: 'slip',      label: '滑倒',     desc: '侧翻在地、四肢摊开、尾巴甩到一边', dur: 1.2 },
    { id: 'daze',      label: '被踹晕',   desc: '身体打晃、头绕圈、眼皮半垂', dur: 1.4 },

    /* ---- 交互动作：interact3d 用 playOnce 调 ---- */
    { id: 'reach',     label: '扒门',     desc: '后腿站起，两只前爪搭上去', dur: 0.7 },
    { id: 'pull',      label: '拉门',     desc: '后仰用体重拽，门开时被带得一顿', dur: 0.8 },
    { id: 'rummage',   label: '翻找',     desc: '上半身探进柜子，前爪交替刨', dur: 0.9 },
    { id: 'pickup',    label: '叼起',     desc: '低头张嘴咬住，再抬头叼稳', dur: 0.6 },
    { id: 'nibble',    label: '啃食',     desc: '前爪捧着，一口一口点头啃', dur: 1.2 },
    { id: 'leap',      label: '扑击',     desc: '蹲伏蓄力、腾空、落地压扁', dur: 0.9 },
    { id: 'climb',     label: '爬楼梯',   desc: '身体立起，四肢交替往上够', dur: 1.0 },
    { id: 'squeeze',   label: '钻管道',   desc: '身体压扁拉长，屁股一拱挤进去', dur: 0.9 },
    { id: 'duck',      label: '钻洞',     desc: '整只蹲低、头先探进去', dur: 0.7 },
    { id: 'startle',   label: '受惊',     desc: '向后一弹、耳朵后压、尾巴炸毛', dur: 0.6 },
    { id: 'caught',    label: '被叼住',   desc: '身体被提起、四爪交替乱蹬、尾巴上卷（根位移由抓取演出独占）', dur: 0.95 },
    { id: 'taunt',     label: '得意',     desc: '坐起来抖胡子，前爪交替招摇', dur: 1.6 },

    /* ---- 待机小动作：闲着时随机挑 ---- */
    { id: 'groom',     label: '洗脸',     desc: '坐起，前爪抹脸，头跟着转', dur: 2.2 },
    { id: 'sniff',     label: '嗅地',     desc: '鼻子贴地快速抽动，小步挪', dur: 1.6 },
    { id: 'earTwitch', label: '抖耳朵',   desc: '单只耳朵连抖几下，头一偏', dur: 0.8 },
    { id: 'lookAround',label: '张望',     desc: '头左右转，耳朵跟着转', dur: 2.8 },
    { id: 'sitUp',     label: '坐起',     desc: '后腿坐地，前爪悬空晃', dur: 2.0 },
    { id: 'sneeze',    label: '打喷嚏',   desc: '先仰头，再猛地前点，耳朵乱颤', dur: 0.7 },
    { id: 'shakeOff',  label: '甩身',     desc: '全身左右急抖，耳朵和尾巴甩开', dur: 1.0 },
    { id: 'scratch',   label: '挠耳',     desc: '后腿抬到耳后快速挠', dur: 1.4 },
    { id: 'yawn',      label: '打哈欠',   desc: '下颌张到最大，眼睛眯起', dur: 1.5 },
    { id: 'doze',      label: '打瞌睡',   desc: '头一点一点往下掉，快睡着又惊醒', dur: 3.2 }
  ];
  const ACT = {};
  for (const a of ACTIONS) ACT[a.id] = a;

  /* 待机时随机挑的小动作（不含状态与交互动作） */
  const IDLE_MOVES = ['groom', 'sniff', 'earTwitch', 'lookAround', 'sitUp',
                      'sneeze', 'shakeOff', 'scratch', 'yawn', 'doze'];

  /* =========================================================
     姿态通道：一帧只算目标值，再统一 damp 到当前值
     ========================================================= */
  const KEYS = [
    'by', 'bz', 'bsx', 'bsy', 'bsz', 'brx', 'brz',
    'pry', 'prx', 'prz', 'py',
    'hRX', 'hRY', 'hRZ', 'hY',
    'eLRX', 'eLRZ', 'eRRX', 'eRRZ',
    'lid', 'jaw', 'feed', 'squeeze',
    'flRX', 'flRZ', 'flEB', 'frRX', 'frRZ', 'frEB',
    'rlRX', 'rlRZ', 'rrRX', 'rrRZ',
    'tARX', 'tARY', 'tARZ', 'tBRX', 'tBRY', 'tailPuff', 'squash', 'startled', 'red'
  ];

  function poseObj(){
    const o = {};
    for (const k of KEYS) o[k] = 0;
    o.bsx = o.bsy = o.bsz = o.squash = 1;
    o.tailPuff = 1;
    o.tARX = -0.12;
    return o;
  }

  /* 阻尼速率：肢体要跟手，躯干要沉，眼皮要快 */
  const RATE = {
    lid: 26, jaw: 20, feed: 19,
    flRX: 17, frRX: 17, rlRX: 17, rrRX: 17,
    flEB: 17, frEB: 17, flRZ: 17, frRZ: 17, rlRZ: 15, rrRZ: 15,
    eLRX: 18, eRRX: 18, eLRZ: 18, eRRZ: 18,
    hRX: 14, hRY: 12, hRZ: 12, hY: 14,
    tARX: 11, tARY: 9, tARZ: 9, tBRX: 13, tBRY: 11,
    by: 13, bz: 12, bsx: 12, bsy: 12, bsz: 12, brx: 12, brz: 12,
    pry: 10, prx: 10, prz: 12, py: 12,
    tailPuff: 8, squash: 16
  };

  /* =========================================================
     动作脚本：把目标姿态写进 T
     ========================================================= */
  function act(T, id, k, tt){
    k = clamp(k, 0, 1);
    const u = clamp(k / 0.22, 0, 1);           // 入场
    const out = clamp((k - 0.78) / 0.22, 0, 1); // 收势
    const hold = u * (1 - out);

    switch (id){
      /* ---------------- 状态 ---------------- */
      case 'run': {
        const f = tt * 17;
        T.by = Math.abs(S(f)) * 0.010;
        T.flRX = S(f) * 0.85; T.frRX = S(f + PI) * 0.85;
        T.rlRX = S(f + PI) * 0.85; T.rrRX = S(f) * 0.85;
        T.tARX = 0.10 + S(f * 0.5) * 0.05;
        T.hRX = -0.04;
        break;
      }
      case 'dash': {
        const f = tt * 26;
        T.bsz = 1.14; T.bsy = 0.96;
        T.prx = 0.12;
        T.by = Math.abs(S(f)) * 0.006;
        T.flRX = S(f) * 1.15; T.frRX = S(f + PI) * 1.15;
        T.rlRX = S(f + PI) * 1.15; T.rrRX = S(f) * 1.15;
        T.tARX = 0.06; T.tBRX = 0.02;
        T.hRX = -0.12;
        break;
      }
      case 'charge': {
        T.by = -0.030;
        T.prx = -0.14;
        T.bsy = 0.94; T.bsx = 1.05;
        T.rlRX = 0.42; T.rrRX = 0.48;
        T.flRX = -0.30; T.frRX = -0.34;
        /* 尾巴慢慢抬、慢慢摆；抖动不写在这里，交给 charge 驱动的惯性层 */
        T.tARX = -0.80 + S(tt * 2.2) * 0.05;
        T.tARY = S(tt * 2.6) * 0.09;
        T.hRX = 0.12;
        T.lid = 0.25;
        break;
      }
      case 'strain': {
        const b = clamp(k / 0.5, 0, 1), r = clamp((k - 0.5) / 0.5, 0, 1);
        T.by = -0.018 * b + 0.014 * r;
        T.prx = -0.10 * b - 0.26 * r;
        T.rlRX = 0.55 * b; T.rrRX = 0.60 * b;
        T.flRX = -0.22 * b; T.frRX = -0.22 * b;
        T.tARX = -0.35 * b - 0.55 * r;
        T.hRX = -0.10 * b + 0.28 * r;
        T.lid = 0.5 * b;
        break;
      }
      case 'slip': {
        T.prz = -1.15;
        T.py = 0.055;
        T.flRX = -0.7; T.frRX = 0.5; T.rlRX = 0.8; T.rrRX = -0.6;
        T.flRZ = 0.5; T.frRZ = -0.5;
        T.tARX = 0.25; T.tARY = -0.5;
        T.hRX = 0.15;
        break;
      }
      case 'daze': {
        T.by = -0.008;
        T.prx = S(tt * 3.1) * 0.06;
        T.hRZ = S(tt * 1.7) * 0.22;
        T.hRY = S(tt * 1.1) * 0.18;
        T.lid = 0.55;
        T.eLRX = 0.25; T.eRRX = 0.25;
        T.tARX = 0.20; T.tARY = S(tt * 1.3) * 0.12;
        break;
      }

      /* ---------------- 交互 ---------------- */
      case 'reach': {
        T.prx = -0.58 * hold;
        T.by = 0.030 * hold;
        T.hRX = -0.34 * hold;
        T.flRX = (-2.00 + S(tt * 9) * 0.10) * hold;
        T.frRX = (-2.00 + S(tt * 9 + 1.6) * 0.10) * hold;
        T.flEB = -0.50 * hold; T.frEB = -0.50 * hold;
        T.rlRX = 0.25 * hold; T.rrRX = 0.25 * hold;
        T.tARX = 0.55 * hold;
        break;
      }
      case 'pull': {
        const jerk = Math.exp(-Math.pow((k - 0.62) * 9, 2)) * 0.35;
        T.prx = 0.28 * hold;
        T.by = 0.012 * hold;
        T.bsz = 1 - 0.05 * hold + jerk;
        T.flRX = -1.45 * hold - jerk * 2.2;
        T.frRX = -1.45 * hold - jerk * 2.0;
        T.flEB = -1.35 * hold - jerk * 2.0;
        T.frEB = -1.35 * hold - jerk * 2.2;
        T.hRX = -0.16 * hold;
        T.tARX = 0.45 * hold;
        break;
      }
      case 'rummage': {
        T.prx = 0.56 * hold;
        T.by = -0.008 * hold;
        T.hRX = 0.38 * hold;
        T.flRX = (-0.90 + S(tt * 15) * 0.45) * hold;
        T.frRX = (-0.90 + S(tt * 15 + PI) * 0.45) * hold;
        T.flEB = -0.30 * hold; T.frEB = -0.30 * hold;
        T.tARX = -0.75 * hold;
        T.bsx = 1 + 0.02 * S(tt * 15) * hold;
        break;
      }
      case 'pickup': {
        const down = clamp(k / 0.25, 0, 1);
        const up = clamp((k - 0.45) / 0.30, 0, 1);
        T.hRX = (0.62 * down) * (1 - up) - 0.22 * up;
        T.jaw = 0.55 * clamp(1 - Math.abs(k - 0.45) / 0.14, 0, 1);
        T.flRX = 0.30 * down * (1 - up);
        T.frRX = 0.28 * down * (1 - up);
        T.by = -0.012 * down * (1 - up);
        T.tARX = -0.2;
        break;
      }
      case 'nibble': {
        T.feed = hold;
        T.flRX = -1.35 * hold; T.frRX = -1.35 * hold;
        T.flEB = -1.50 * hold; T.frEB = -1.50 * hold;
        T.hRX = -0.10 + 0.12 * Math.abs(S(tt * 9)) * hold;
        T.jaw = (S(tt * 9) > 0.25 ? 0.36 : 0.02) * hold;
        T.by = -0.010 * hold;
        T.tARX = -0.35 * hold;
        break;
      }
      case 'leap': {
        if (k < 0.22){
          const a = k / 0.22;
          T.by = -0.032 * a;
          T.rlRX = 0.55 * a; T.rrRX = 0.60 * a;
          T.flRX = -0.35 * a; T.frRX = -0.35 * a;
          T.prx = 0.10 * a;
        } else if (k < 0.68){
          const a = (k - 0.22) / 0.46;
          T.by = 0.060 * S(a * PI);
          T.prx = -0.38;
          T.flRX = -1.55; T.frRX = -1.30;
          T.rlRX = 0.75; T.rrRX = 0.60;
          T.tARX = -0.40;
          T.hRX = -0.18;
        } else {
          const a = (k - 0.68) / 0.32;
          const sq = S(a * PI);
          T.by = -0.018 * sq;
          /* 压扁不写在这里：惯性层的 0.12s 落地包络负责，时长才精确 */
          T.rlRX = 0.30; T.rrRX = 0.30;
          T.flRX = 0.20; T.frRX = 0.20;
        }
        break;
      }
      case 'climb': {
        const f = tt * 11;
        T.prx = -0.62;
        T.by = 0.012;
        T.flRX = -1.25 + S(f) * 0.50;
        T.frRX = -1.25 + S(f + PI) * 0.50;
        T.rlRX = 0.55 + S(f + PI) * 0.50;
        T.rrRX = 0.55 + S(f) * 0.50;
        T.flEB = -0.55; T.frEB = -0.55;
        T.hRX = -0.38;
        T.tARX = 0.52;
        break;
      }
      case 'squeeze': {
        const a = S(clamp(k / 0.7, 0, 1) * PI * 0.5);
        T.bsy = 1 - 0.45 * a;
        T.bsx = 1 - 0.12 * a;
        T.bsz = 1 + 0.28 * a;
        T.prx = 0.16 * a;
        T.hRX = -0.16 * a;
        T.flRX = 0.55 * a; T.frRX = 0.55 * a;
        T.flRZ = 0.6 * a; T.frRZ = -0.6 * a;
        T.rlRX = -0.5 * a; T.rrRX = -0.5 * a;
        T.tARX = 0.18 * a;
        T.by = S(tt * 20) * 0.003 * a;
        break;
      }
      case 'duck': {
        T.by = -0.045 * hold;
        T.bsy = 1 - 0.10 * hold;
        T.hRX = 0.42 * hold;
        T.rlRX = 0.55 * hold; T.rrRX = 0.62 * hold;
        T.flRX = -0.35 * hold; T.flEB = -0.45 * hold;
        T.frRX = -0.32 * hold; T.frEB = -0.45 * hold;
        T.tARX = 0.30 * hold - 0.25 * out;
        break;
      }
      case 'startle': {
        const p = pulse(k, 0.55);
        T.by = 0.050 * p;
        T.prx = -0.50 * p;
        T.hRX = -0.45 * p;
        T.eLRX = 0.70 * p; T.eRRX = 0.70 * p;
        T.eLRZ = 0.30 * p; T.eRRZ = -0.30 * p;
        T.tailPuff = 1 + 0.70 * p;
        T.tARX = -0.60 * p;
        T.flRX = -1.00 * p; T.frRX = -1.00 * p;
        T.lid = 0;
        break;
      }
      case 'caught': {
        /* 被叼住：只动关节，不碰根节点（position.y / rotation.x/z 由 game3d 抓取演出独占）。
           身体吊起、四爪交替乱蹬、尾巴上卷，可循环可保持。 */
        const f = tt * 13;
        T.prx = -0.34 + S(tt * 2.6) * 0.06;
        T.pry = S(tt * 1.9) * 0.12;
        T.by = 0.012;
        T.bsy = 0.97; T.bsz = 1.03;
        T.rlRX = 0.55 + S(f) * 0.55;
        T.rrRX = 0.55 + S(f + PI) * 0.55;
        T.flRX = -0.85 + S(f + 1.2) * 0.65;
        T.frRX = -0.85 + S(f + PI + 1.2) * 0.65;
        T.flRZ = 0.25 + S(tt * 6.5) * 0.10;
        T.frRZ = -0.25 - S(tt * 6.5) * 0.10;
        T.hRX = -0.10 + S(f * 0.7) * 0.06;
        T.hRY = S(tt * 2.2) * 0.10;
        T.jaw = 0.35 + Math.max(0, S(tt * 9)) * 0.20;
        T.eLRX = 0.55; T.eRRX = 0.55;
        T.tARX = 0.95 + S(tt * 3.1) * 0.08;   // 尾巴上卷
        T.tARY = S(tt * 2.4) * 0.18;
        T.tBRX = 0.55;
        T.tBRY = 0.25;
        T.tailPuff = 1.15;
        T.lid = 0.25;
        break;
      }
      case 'taunt': {
        T.prx = -0.75 * hold;
        T.by = -0.020 * hold;
        T.rlRX = 0.90 * hold; T.rrRX = 0.90 * hold;
        T.flRX = (-1.35 + S(tt * 7) * 0.50) * hold;
        T.frRX = (-1.35 + S(tt * 7 + PI) * 0.50) * hold;
        T.hRZ = 0.22 * S(tt * 1.8) * hold;
        T.tARX = -0.65 * hold + 0.15 * S(tt * 3) * hold;
        break;
      }

      /* ---------------- 待机小动作 ---------------- */
      case 'groom': {
        T.prx = -0.70 * hold;
        T.by = -0.012 * hold;
        T.rlRX = 0.85 * hold; T.rrRX = 0.85 * hold;
        T.flRX = (-2.30 + S(tt * 7) * 0.18) * hold;
        T.flEB = (-1.90 + S(tt * 7 + 1) * 0.25) * hold;
        T.hRZ = 0.18 * S(tt * 3) * hold;
        T.hRX = 0.05 + 0.05 * S(tt * 7) * hold;
        T.eLRX = 0.20 * hold;
        T.tARX = 0.35 * hold;
        break;
      }
      case 'sniff': {
        T.hRX = 0.45 * hold + 0.035 * S(tt * 22) * hold;
        T.by = -0.010 * hold;
        T.prx = 0.12 * hold;
        T.flRX = -0.15 * hold + 0.05 * S(tt * 10);
        T.tARX = -0.30 * hold;
        break;
      }
      case 'earTwitch': {
        const e = Math.pow(Math.max(0, S(tt * 26)), 6);
        T.eLRX = 0.55 * e;
        T.eLRZ = 0.25 * e;
        T.hRZ = 0.06 * e - 0.03 * hold;
        T.hRY = 0.10 * hold;
        break;
      }
      case 'lookAround': {
        T.hRY = 0.55 * S(tt * 1.3);
        T.hRX = 0.08 * S(tt * 0.9);
        T.eLRZ = 0.12 * S(tt * 1.3);
        T.eRRZ = -0.12 * S(tt * 1.3);
        T.pry = 0.08 * S(tt * 1.3);
        T.tARY = 0.15 * S(tt * 0.8);
        break;
      }
      case 'sitUp': {
        T.prx = -0.85 * hold;
        T.by = -0.025 * hold;
        T.rlRX = 0.95 * hold; T.rrRX = 0.95 * hold;
        T.flRX = (-0.30 + S(tt * 2) * 0.10) * hold;
        T.frRX = (-0.30 + S(tt * 2 + 1) * 0.10) * hold;
        T.hRX = -0.15 * hold;
        T.tARX = 0.60 * hold;
        break;
      }
      case 'sneeze': {
        const a = clamp(k / 0.35, 0, 1);
        const b = clamp((k - 0.35) / 0.25, 0, 1);
        T.hRX = -0.50 * a + 0.58 * b;
        T.by = 0.018 * a - 0.020 * b;
        T.eLRX = 0.60 * b; T.eRRX = 0.60 * b;
        T.lid = 0.80 * b;
        T.jaw = 0.50 * S(clamp(k / 0.6, 0, 1) * PI);
        T.prx = 0.10 * b;
        break;
      }
      case 'shakeOff': {
        const f = 26;
        T.prz = 0.22 * S(tt * f) * hold;
        T.pry = 0.18 * S(tt * 22) * hold;
        T.eLRX = (0.30 + 0.30 * S(tt * 30)) * hold;
        T.eRRX = (0.30 + 0.30 * S(tt * 30 + 2)) * hold;
        T.tARY = 0.50 * S(tt * 18) * hold;
        T.by = 0.008 * Math.abs(S(tt * f)) * hold;
        break;
      }
      case 'scratch': {
        T.rlRX = (-2.00 + S(tt * 18) * 0.35) * hold;
        T.rlRZ = 0.50 * hold;
        T.hRZ = -0.28 * hold;
        T.hRX = 0.10 * hold;
        T.prx = -0.40 * hold;
        T.by = -0.015 * hold;
        T.eLRX = 0.20 * hold;
        break;
      }
      case 'yawn': {
        const a = clamp(k / 0.30, 0, 1), b = clamp((k - 0.70) / 0.30, 0, 1);
        T.jaw = 0.95 * a * (1 - b);
        T.hRX = -0.45 * a * (1 - b);
        T.lid = 0.75 * a * (1 - b);
        T.prx = 0.12 * a * (1 - b);
        T.by = 0.010 * a;
        T.flRX = -0.20 * a; T.frRX = -0.20 * a;
        break;
      }
      case 'doze': {
        const u2 = 0.5 - 0.5 * C(tt * 1.2);
        const catch2 = Math.pow(Math.max(0, S(tt * 1.2)), 8) * 0.5;
        T.hRX = 0.45 * u2 - 0.18 * catch2;
        T.lid = 0.85 - 0.5 * catch2;
        T.by = -0.020 * u2;
        T.prx = 0.10 * u2;
        T.tARX = 0.25 * u2;
        T.eLRX = 0.15; T.eRRX = 0.15;
        break;
      }
    }
    return T;
  }

  /* =========================================================
     建模
     ========================================================= */
  function buildRat(root,pose){
    const {loft,tube}=FORM3, V=THREE.Vector3;
    // 头巾花枝鼠。肩胛以下是一大片奶白，墨色花纹沿背脊收成不对称的弯条。
    const ink='#35303a',cream='#efe4d3';
    const rgb=c=>R.colorOf(c).toArray();
    const dark=rgb(ink),light=rgb(cream),snout=rgb('#996c68');
    const sat=v=>clamp(v,0,1);
    const tint=(a,b,w,k=1)=>a.map((v,i)=>(v+(b[i]-v)*sat(w))*k);
    const bell=(a,r)=>Math.exp(-((a/r)**2));
    const body=[];
    const rows=[
      [-.225,.009,.012,0,.091],[-.221,.035,.039,0,.093],[-.21,.054,.06,0,.1],
      [-.193,.073,.076,0,.108],[-.166,.089,.089,0,.112],[-.13,.096,.095,0,.115],
      [-.095,.096,.094,0,.116],[-.055,.093,.09,0,.114],[-.019,.089,.088,0,.111],
      [.012,.085,.086,0,.11],[.043,.083,.084,0,.11],[.064,.081,.083,0,.111],
      [.08,.08,.083,0,.113],[.099,.078,.082,0,.115],[.119,.075,.08,0,.118],
      [.14,.071,.074,0,.123],[.164,.059,.063,0,.125],[.19,.04,.042,0,.128]
    ];
    addPart(body,R.trunk(rows,48,1,(i,x,y,j)=>{
      const shoulder=sat((i-10.4-.69*y+1.02*bell(y+.21,.55)+.18*S(j*.66))*2.5);
      const stripe=sat((.5+.12*S(i*1.6)+.16*bell(i-6,1.45)-Math.abs(x+.12*S(i*.71)))*5)
        *sat(y*4)*sat((i-2.72)*1.8);
      const hood=Math.max(stripe,shoulder*sat((y+.81)*8.));
      return tint(light,dark,hood,.88+.094*rand(i*73+j*97+1)+y*.095);
    },.65),'#ffffff');
    const bodyMesh=meshOf(body,matFur());
    bodyMesh.name='rat:coat';
    window.SURFACE3?.coat(bodyMesh,.008,5700);
    pose.add(bodyMesh);

    const headPivot=new THREE.Group();
    headPivot.position.set(0,.122,.12);pose.add(headPivot);
    const head=[],detail=[],lids=[],ears=[];
    // 眼下两侧的胡须垫直接长在吻部轮廓上，鼻梁一直收至湿鼻尖。
    const mask=loft('z',[
      [-.016,.041,.044,0,.005],[.005,.061,.063,0,.008],[.03,.074,.073,0,.01],
      [.054,.079,.076,0,.012],[.08,.081,.074,0,.012],[.098,.077,.069,0,.01],
      [.113,.069,.061,0,.008],[.126,.061,.055,0,.005],[.14,.054,.048,0,.002],
      [.153,.049,.042,0,-.002],[.168,.044,.036,0,-.005],[.181,.038,.031,0,-.006],
      [.191,.03,.024,0,-.005],[.198,.02,.016,0,-.004],[.201,.011,.01,0,-.003]
    ],48,1,(i,x,y,j)=>{
      const orbit=bell(i-6.5,1.22)*bell(y-.40,.35);
      const chin=sat((-.76-y+.14*S(i*.56))*6);
      const face=tint(dark,snout,.65*bell(i-14,3.2)+.36*orbit);
      return tint(face,light,chin,.92+.14*rand(j*39+61*i+3)+.16*y);
    });
    const p=mask.attributes.position;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const cheek=bell(z-.168,.023)*bell(y+.015,.023);
      const socket=bell(z-.119,.02)*bell(y-.03,.018);
      p.setXYZ(i,x*(1+.135*cheek-.078*socket),y-.002*cheek,z);
    }
    mask.computeVertexNormals();
    FORM3.spherize?.(mask,.26,.02);
    addPart(head,mask,'#ffffff');
    const headMesh=meshOf(head,matFur());
    headMesh.name='rat:face';
    headPivot.add(headMesh);
    window.SURFACE3?.coat(headMesh,.0043,2800);
    const jawPivot=new THREE.Group();
    jawPivot.position.set(0,-.025,.082);
    headPivot.add(jawPivot);
    const jaw=[],nose=new THREE.Group(),wet=[];
    addPart(jaw,loft('z',[[0,.035,.017,0,-.012],[.03,.045,.021,0,-.015],
      [.063,.038,.018,0,-.014],[.091,.028,.013,0,-.01],[.105,.013,.007,0,-.006]],24),cream);
    addPart(jaw,sphG(1,12,7),'#6a333d',0,-.001,.069,0,0,0,.033,.008,.036);
    const chin=meshOf(jaw,matFur());chin.name='jaw';jawPivot.add(chin);
    nose.position.set(0,-.003,.201);
    addPart(wet,loft('y',[[-.012,.005,.004],[-.006,.013,.009],[0,.016,.011],
      [.005,.015,.01],[.01,.009,.006]],24,.90),'#ce786f');
    const curve=(list,pts,r,color)=>{
      const path=new THREE.CatmullRomCurve3(pts.map(a=>new V(...a))).getPoints(10);
      addPart(list,tube(path,path.map((_,i)=>r*(1-.95*i/10)),5),color);
    };
    for(const s of [-1,1]){
      addPart(wet,sphG(1,12,7),'#562735',s*.008,.001,.009,0,s*.35,s*.32,.0041,.0022,.0013);
      addPart(detail,sphG(1,10,6),'#efd9b4',s*.0035,-.031,.18,0,0,0,.0033,.005,.003);
      curve(detail,[[0,-.013,.2],[s*.003,-.02,.197],[s*.014,-.026,.19],[s*.029,-.028,.18]],.00135,'#532e36');
      for(let i=0;i<6;i++){
        const z=.159+i*.0046,y=-.022+i*.0055,x=.048-i*.002;
        const a=.005*(i-2);
        addPart(detail,sphG(.0016,7,4),'#261f28',s*x,y,z);
        curve(detail,[[s*(x-.008),y,z],[s*.066,y+.004,z+.006],[s*(.092+a),y+.006+a,z+.016-i*.004],
          [s*(.122+a),y-.005+2.1*a,z+.043-i*.017]],.00094,i%2?'#574449':'#c6aaa0');
      }

      // 杏仁眼眶、半球角膜与两点高光共享瞬膜转轴。闭眼时整组缩成一条线。
      const eye=new THREE.Group(),rim=[],iris=[],glints=[];
      eye.position.set(s*.0585,.030,.118);
      eye.rotation.order='YXZ';
      eye.rotation.set(-.36,s*.99,-s*.13);
      addPart(rim,loft('z',[[-.01,.021,.018],[0,.021,.0175],[.003,.018,.016],
        [.0035,.016,.0145]],28,.96,(i,x,y)=>tint(rgb('#795253'),dark,.24*i+.32*y)),'#ffffff');
      addPart(iris,sphG(1,26,16),'#241823',0,0,.002,0,0,0,.017,.0158,.011);
      addPart(iris,sphG(1,22,14),'#0d0d18',0,.001,.005,0,0,0,.013,.0125,.009);
      addPart(glints,sphG(.0033,10,7),'#fff4dd',-.004,.0065,.0126);
      addPart(glints,sphG(.00145,8,6),'#9fcdd9',.005,-.003,.0136);
      const sparkle=meshOf(glints,matGlow());
      sparkle.castShadow=false;
      eye.add(meshOf(rim,R.matSkin()),meshOf(iris,R.matCornea()),sparkle);
      headPivot.add(eye);lids.push(eye);

      // 薄耳呈水滴形，耳根收窄，耳缘有一圈向内的折边。
      const ear=new THREE.Group(),parts=[];
      ear.position.set(s*.059,.046,.048);
      const shell=loft('z',[
        [-.014,.007,.014,0,.018],[-.012,.022,.029,0,.019],
        [-.006,.033,.038,0,.02],[.001,.036,.042,0,.021],[.006,.035,.041,0,.021],
        [.007,.032,.038,0,.021],[.004,.03,.035,0,.02],
        [-.004,.022,.026,0,.017],[-.008,.01,.012,0,.014]
      ],32,.94,(i,x,y)=>{
        const outer=tint(dark,rgb('#b6746d'),.23+.72*(y+.36));
        return tint(outer,rgb('#e59988'),(i-3)*.58,.98-.18*sat(i-5)+y*.27);
      });
      const pinna=shell.attributes.position;
      for(let i=0;i<pinna.count;i++){
        const y=pinna.getY(i);
        pinna.setXYZ(i,pinna.getX(i)*(.74+6*y)+s*y*.14,y,pinna.getZ(i)-2*y*y);
      }
      shell.computeVertexNormals();
      addPart(parts,shell,'#ffffff',0,0,0,-.26,s*.64,-s*.21);
      addPart(parts,sphG(1,12,6),'#a26563',s*.004,.002,.002,-.3,s*.5,-s*.2,.011,.009,.009);
      ear.add(meshOf(parts,R.matSkin()));headPivot.add(ear);ears.push(ear);
      const flush=[];
      addPart(flush,sphG(1,12,8),'#ff473d',0,.036,.011,0,0,0,.023,.029,.004);
      const blush=meshOf(flush,matGlow());blush.castShadow=false;
      ear.add(blush);ear.userData.blush=blush;
    }
    const tip=meshOf(wet,R.matCornea());tip.name='nose';nose.add(tip);
    headPivot.add(nose,meshOf(detail,R.matBody()));

    function paw(parts,y,z,k,hind=false){
      addPart(parts,sphG(1,10,6),'#c8988c',0,y,z,0,0,0,.017*k,.01,.024*k);
      addPart(parts,sphG(1,9,5),'#b77372',0,y-.008,z+.003,0,0,0,.011*k,.003,.012*k);
      const edge=hind?2:1.5;
      for(let i=-edge;i<=edge;i++){
        const tip=z+(.031-i*i*.0031)*k,x=i*(hind?.0074:.008)*k;
        addPart(parts,sphG(1,7,5),'#d7a698',x,y-.004,tip,0,i*.14,0,.0047*k,.0056,.013*k);
        addPart(parts,tube([new V(x,y-.002,tip+.006*k),new V(x*1.17,y-.002,tip+.012*k),
          new V(x*1.24,y-.0065,tip+.016*k)],[.0026,.0018,.00042],5),'#ddc3a7');
      }
    }
    const front=[],rear=[];
    for(const s of [-1,1]){
      const shoulder=new THREE.Group(),elbow=new THREE.Group(),upper=[],lower=[];
      shoulder.position.set(s*.052,.09,.106);
      addPart(upper,loft('y',[[-.053,.012,.012],[-.043,.015,.017,0,.004],
        [-.02,.02,.022,0,.004],[.007,.023,.029],[.022,.014,.023]],16),ink);
      shoulder.add(meshOf(upper,matFur()));
      elbow.position.set(0,-.046,-.003);
      addPart(lower,loft('y',[[-.034,.009,.011,0,-.009],[-.021,.011,.014,0,-.004],
        [-.008,.014,.015],[.008,.012,.012]],16),cream);
      addPart(lower,sphG(1,10,7),cream,0,0,0,0,0,0,.014,.014,.015);
      addPart(lower,sphG(1,10,6),'#c59489',0,-.028,.012,-.36,0,0,.011,.011,.014);
      paw(lower,-.033,.019,.95);
      elbow.add(meshOf(lower,matFur()));
      shoulder.add(elbow);pose.add(shoulder);front.push({shoulder,elbow});
      const hip=new THREE.Group(),hind=[];
      hip.position.set(s*.061,.09,-.123);
      // 后足跗关节向后，掌骨和趾端前伸，跑步时大腿仍包进胯部。
      addPart(hind,loft('y',[[-.079,.011,.014,0,.021],[-.068,.015,.017,0,.025],
        [-.052,.017,.021,0,.014],[-.035,.022,.028,0,-.003],
        [-.017,.03,.037,0,-.011],[.012,.035,.048,0,-.009],[.044,.024,.038]],18),cream);
      addPart(hind,sphG(1,10,6),'#b9897e',0,-.076,-.015,-.35,0,0,.012,.012,.022);
      paw(hind,-.079,.002,1.19,true);
      hip.add(meshOf(hind,matFur()));pose.add(hip);rear.push(hip);
    }

    // 足跟与趾端分别采样，转身、减速时用肩胛和髋部的小幅滑动消除穿地。
    // 摆动腿仍能离地，抬身、翻滚动作不强行吸附到地面。
    const legMatrix=new THREE.Matrix4();
    function footContact(joint,elbow,idle){
      // 跨台阶时落地关节有世界空间修正。下一帧先恢复静置点，不能累加偏移。
      joint.userData.rest??=joint.position.clone();
      joint.position.copy(joint.userData.rest);
      if(Math.abs(pose.rotation.x)>.35 || Math.abs(pose.rotation.z)>.32 || pose.position.y>.042)return;
      joint.updateMatrix();
      legMatrix.multiplyMatrices(pose.matrix,joint.matrix);
      if(elbow){
        elbow.updateMatrix();
        legMatrix.multiply(elbow.matrix);
      }
      const e=legMatrix.elements;
      const heel=elbow ? .006:-.029,tip=elbow ? .063:.058;
      const low=e[13]-e[5]*(elbow ? .043:.089)+Math.min(e[9]*heel,e[9]*tip)-Math.abs(e[1])*.016;
      joint.position.y+=clamp((.0007-low)/pose.matrix.elements[5],-.009*idle,.024);
    }

    // 沿连续曲线积分两节骨骼的姿势。尾根绑定臀部，尾尖的惯性最大。
    const tailA=new THREE.Euler(),tailB=new THREE.Euler();
    const TN=32, sides=14, tp=[],tailR=[],tints=[];
    for(let i=0;i<=TN;i++){
      const u=i/TN,k=.79+.22*u+(i%2?.064:-.045);
      tp.push(new V(0,.10,-.197-.43*u));
      tailR.push(i===TN?.0004:(.0156-.0127*u)*(i%2?1:.969));
      for(let j=0;j<sides;j++){
        // 尾背色素延续脊背，尾腹和尾尖逐渐透出浅色。
        const back=Math.max(0,-S(j*PI*2/sides))*(1-u);
        const scale=k*(.945+.11*rand(i*41+j+8)-.38*back);
        tints.push(.51*scale,.256*scale,.225*scale);
      }
    }
    const skin=tube(tp,tailR,sides,true);
    skin.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    const tailMesh=new THREE.Mesh(skin,R.matSkin());
    tailMesh.name='rat:tail';tailMesh.castShadow=tailMesh.receiveShadow=true;
    tailMesh.frustumCulled=false;pose.add(tailMesh);
    const step=new V();
    let thickness=1;
    function buildTail(puff,t){
      thickness=puff;
      bodyMesh.updateMatrix();
      tp[0].set(0,.101,-.199).applyMatrix4(bodyMesh.matrix);
      for(let i=1;i<=TN;i++){
        const u=i/TN,f=u*u*(3-2*u);
        const pitch=tailA.x+tailB.x*f+.11*C(u*PI*2)-.09;
        const yaw=tailA.y+tailB.y*f+.35*S(u*PI*2-.56)+.15*S(t*2.45-u*5.3);
        step.set(-S(yaw)*C(pitch),S(pitch),-C(yaw)*C(pitch)).multiplyScalar(.435/TN);
        step.applyAxisAngle(rollAxis,tailA.z*(1-u));
        tp[i].copy(tp[i-1]).add(step);
        tp[i].y=Math.max(tailR[i]*thickness+.003,tp[i].y);
      }
      skin.reshape(tp,thickness);
    }
    const rollAxis=new V(0,0,1);
    function fitTail(){
      window.CONTACT3?.fitTail(root,pose,tp,tailR,skin,thickness,.0142);
    }

    /* ---- 脚下软阴影 ---- */
    const blob = shadowBlob(0.62, .8);
    blob.position.z = -0.02;
    root.add(blob);

    function apply(cur,react,speedK,t,phase,lastPose,slipK){
      /* ---- 4) 应用到骨架 ----
         惯性层（急停/回弹/落地/发抖）用解析包络直接叠，不走阻尼，
         这样「0.18s 衰减」「0.12s 回弹」是精确的，不被一阶滤波拖长。 */
      const landSq = react.land * 0.16;
      bodyMesh.position.set(0, cur.by - react.land * 0.020 - react.bump * 0.008,
                            cur.bz - react.bump * 0.045);
      bodyMesh.scale.set(cur.bsx * (1 + landSq * 0.55),
                         cur.bsy * (1 - landSq),
                         cur.bsz * (1 + landSq * 0.55));
      bodyMesh.rotation.x = cur.brx;
      bodyMesh.rotation.z = cur.brz + react.bump * 0.10 * react.side + react.shake * 0.22;

      pose.rotation.set(
        cur.prx + react.stop * 0.20 - react.bump * 0.30,
        cur.pry + react.shake * 0.90,
        cur.prz + react.loseRoll
      );
      pose.position.y = cur.py + react.bump * 0.012;

      headPivot.position.y = .122 + cur.hY + .55*bodyMesh.position.y;
      // 一次短嗅之后停顿，冲刺时鼻尖收稳。
      const sniff=Math.pow(Math.max(0,C(t*3.6)),3)*S(t*26)*(1-sat(speedK));
      nose.position.y=-.003+.0026*sniff;
      nose.position.z=.201+.0017*sniff;
      headPivot.rotation.set(cur.hRX, cur.hRY + react.shake * 0.50,
                             cur.hRZ + react.shake * 0.70);

      ears[0].rotation.set(cur.eLRX + react.earX + react.earY, 0,
                           cur.eLRZ - react.shake * 0.80);
      ears[1].rotation.set(cur.eRRX + react.earX - react.earY, 0,
                           cur.eRRZ + react.shake * 0.80);

      const lid = clamp(cur.lid, 0, 1);
      for(const eye of lids)eye.scale.set(1+.26*cur.startled,1-.96*lid+.39*cur.startled,1+.3*cur.startled);
      for(const ear of ears){
        ear.userData.blush.visible=cur.red>.04;
        if(ear.userData.blush.visible)ear.userData.blush.scale.setScalar(cur.red);
      }

      jawPivot.rotation.x = clamp(cur.jaw, 0, 1) * 0.85;

      front[0].shoulder.rotation.set(cur.flRX, 0, cur.flRZ);
      front[1].shoulder.rotation.set(cur.frRX, 0, cur.frRZ);
      front[0].elbow.rotation.x = cur.flEB;
      front[1].elbow.rotation.x = cur.frEB;
      rear[0].rotation.set(cur.rlRX, 0, cur.rlRZ);
      rear[1].rotation.set(cur.rrRX, 0, cur.rrRZ);
      pose.updateMatrix();
      const plant=clamp(1-speedK*4,0,1);
      for(let i=0;i<2;i++){
        footContact(front[i].shoulder,front[i].elbow,plant);
        footContact(rear[i],null,plant);
      }

      tailA.set(cur.tARX + react.tailX + react.bump * 0.38,
                         cur.tARY + react.tailY - react.loseRoll * 0.8,
                         cur.tARZ + react.loseRoll * 0.35);
      tailB.set(cur.tBRX, cur.tBRY, 0);
      buildTail(clamp(cur.tailPuff,1,1.55),t);

      blob.scale.set(1 + slipK * 0.25 + react.land * 0.20, 1,
                     1 + slipK * 0.2 + react.land * 0.16);
      blob.material.opacity = 0.8;

      /* 跑起来时阴影略淡，腾空时缩小 */
      const air = clamp(cur.by / 0.06, 0, 1);
      blob.scale.multiplyScalar(1 - air * 0.25);
    }

    const soles=[...front.map(f=>f.elbow.children[0]),...rear.map(hip=>hip.children[0])];
    return {bodyMesh,headPivot,tailA,fitTail,apply,soles,anchors:[...front.map(f=>f.shoulder),...rear]};
  }

  // 所有可玩角色共享动作时序、交互事件与惯性，具体关节幅度由各骨架解释。
  function create(id='rat'){
    const root=new THREE.Group(),pose=new THREE.Group();
    root.add(pose);
    const rig=id==='rat'?buildRat(root,pose):RIGPETS.build(id,root,pose);
    const {bodyMesh,headPivot,fitTail}=rig;
    for(const mesh of rig.soles)mesh.userData.sole=true;
    const shell=[bodyMesh,...[id+':face','jaw','nose'].map(n=>headPivot.getObjectByName(n))].filter(o=>o?.geometry);
    const stride=id==='rat'?1:HERO3.get(id).stepRate;

    /* ---- 实例状态 ---- */
    const cur = poseObj();
    const tgt = poseObj();
    const seed = (rand((Date.now() & 0xffff) + (Math.random() * 9999) | 0) * 100000) | 0;

    let t = 0, phase = 0, lastPose = 'idle';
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
      const runK = clamp(sp / 380, 0, 1.35);
      const dash = num(r.dashT, 0) > 0 || !!r.spray;
      const live=typeof rat!=='undefined'&&r===rat;
      const charge=live&&r.charging?poopChargeInfo():null;
      const chargeK = charge ? charge.force : r.charging ? clamp(num(r.charge, 0) / .85, 0, 1) : 0;
      const over=charge?.over||0;
      const pressure=live&&!r.charging&&!root.userData.held&&!dash?
        clamp((r.gut/CFG.gutMax-.85)/.15,0,1)*(1-speedK*.8):0;
      const tired = clamp(num(r.tired, 0), 0, 1);
      const slipK = r.spray?0:clamp(num(r.slipT, 0) / 0.20, 0, 1);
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
      const crouch = chargeK * 0.026;
      tgt.by = bob - crouch;
      tgt.bsx = 1 + chargeK * 0.04 + dazed * 0.05;
      tgt.bsy = 1 - chargeK * 0.10 + S(t * 2.4) * 0.012 - dazed * 0.08;
      tgt.bsz = 1 + chargeK * 0.03 + (dash ? 0.04 : 0) - slipK * 0.03;
      tgt.bz = -chargeK * 0.02;

      tgt.pry = S(t * 1.4) * 0.012;                 // 待机呼吸，蓄力抖动不写在这里
      tgt.prz = -slipK * 1.15;                       // 滑倒的侧翻交给惯性层缓动
      tgt.py = slipK * 0.075;
      tgt.prx = tired * 0.06 + slipK * 0.10;

      /* 头：跑动时压住视线，晕的时候绕圈 */
      tgt.hRX = -speedK * 0.06 + S(phase * 2) * 0.02 * speedK + slipK * 0.15;
      tgt.hRY = S(t * 0.6) * 0.06 * (1 - speedK);
      tgt.hRZ = dazed * S(t * 1.7) * 0.22;

      /* 四肢：对角交替；蓄力/滑倒时摊开 */
      for (let i = 0; i < 4; i++){
        const isFront = i < 2;
        const ph = isFront ? (i === 0 ? 0 : PI) : (i === 2 ? PI * 0.5 : PI * 1.5);
        let swing;
        if (slipK > 0.02) swing = (isFront ? -1 : 1) * slipK * 1.1;
        else swing = S(phase + ph) * (0.22 + speedK * 0.72) * (1 - tired * 0.35);
        if (isFront){
          if (i === 0) tgt.flRX = swing; else tgt.frRX = swing;
        } else {
          if (i === 2) tgt.rlRX = swing; else tgt.rrRX = swing;
        }
      }
      tgt.flRZ = chargeK * 0.35 + slipK * 0.5;
      tgt.frRZ = -tgt.flRZ;
      tgt.rlRZ = -chargeK * 0.35 - slipK * 0.5;
      tgt.rrRZ = -tgt.rlRZ;

      /* 尾巴 */
      if (chargeK > 0.05 && slipK < 0.1){
        tgt.tARX = 0.78 * chargeK + 0.02;
        tgt.tARY = S(t * 2.8) * 0.12 * chargeK;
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
            if(root.userData.hero && window.CONTACT3 && r===rat){
              const h=CONTACT3.clearance(r.x/TILE,r.y/TILE);
              if(h<CONTACT3.mouse.height+CONTACT3.mouse.reach*.76)id='sniff';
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
        tgt.prx-=over*.12;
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

      /* 被抓时 game3d 独占根节点高度与俯仰：这期间只保持 caught 关节姿态，
         不再叠急停/回弹/落地，避免和抓取演出打架。 */
      const baseY = (typeof G !== 'undefined' && G && G.floor === 1 &&
                     typeof FLOOR1_Y !== 'undefined') ? FLOOR1_Y : 0;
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
                 chargeK > 0.05 ? 'charge' : dash ? 'dash' : sp > 60 ? 'run' : 'idle');

      if(live&&!forced)Comedy.pose(tgt,react,sp,chargeK,act,actId);
      /* ---- 3) 统一阻尼 ---- */
      for (const k of KEYS){
        const rate = RATE[k] || 12;
        cur[k] = damp(cur[k], tgt[k], rate, dt);
      }

      rig.apply(cur,react,speedK,t,phase,lastPose,slipK);
    }

    /* 低频眨眼：不同实例相位不同 */
    let blinkT = -1;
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
      preview, playOnce, playing, poseId, reactInfo, fitTail, feet:{soles:rig.soles,anchors:rig.anchors,shell},
      /* 外部（交互/验收）也能显式触发一次落地压扁，power 0..1 */
      land(power){ landAmp = clamp(num(power, 0.8), 0.2, 1); landT = 0.12; },
      actionIds(){ return ACTIONS.map(a => a.id); }
    });
  }

  return { create, ACTIONS, ACT };
})();

window.RIGRAT = RIGRAT;
