// 三个可玩角色共用的动作表和关节速率。
const PlayerMotion = (() => {
  'use strict';
  const {clamp, pulse}=RIG;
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

  return {ACTIONS, ACT, IDLE_MOVES, KEYS, poseObj, RATE, act};
})();
