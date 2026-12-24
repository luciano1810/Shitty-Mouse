// 日常动作、特殊姿态和步态。远近两套模型共用步长和触地时刻。
const HumanMotion = (() => {
  'use strict';
  const {TAU3, clamp}=RIG;
  /* ---------------- 动作小工具 ---------------- */

  const {smooth01:ease}=CityMath;

  /* ph 在 [a,b] 区间里从 0 平滑升到 1，用来做「抬起—保持」的进入段 */
  function rise(ph, a, b){ return ease((ph - a) / (b - a)); }

  /* 从 1 平滑落回 0，用来做收尾 */
  function fall(ph, a, b){ return 1 - rise(ph, a, b); }

  /* 只在 [a,b] 里鼓一下的鼓包：打喷嚏、眨眼的单次闭眼都用它 */
  function bump(ph, a, b){
    const k = (ph - a) / (b - a);
    return (k <= 0 || k >= 1) ? 0 : Math.sin(k * Math.PI);
  }

  /* =========================================================
     动作清单（展厅/验收读这个数组）
     state 字段 = 这个 id 其实是「强制某个模拟状态」，用来兼容旧调用；
     没有 state 的就是纯骨架动作，叠加在状态姿态上。
     ========================================================= */

  const ACTIONS = [
    /* 常驻层：所有状态都在跑 */
    { id: 'blink',        label: '眨眼',       desc: '眼皮薄片盖下来再抬起，一次循环眨两下', dur: 3.4 },
    { id: 'breathe',      label: '呼吸',       desc: '胸廓起伏、肩随之轻抬，站着也有气', dur: 4.2 },

    /* 生活化小动作（路人也演） */
    { id: 'lookAround',   label: '左右张望',   desc: '头先左后右地看，上身跟着拧一点', dur: 3.6 },
    { id: 'phoneCheck',   label: '低头刷手机', desc: '右手抬到胸前握住手机，拇指点两下', dur: 3.8 },
    { id: 'yawnStretch',  label: '伸懒腰打哈欠', desc: '双手举过头顶、下颌张到最大、腰往后送', dur: 3.8 },
    { id: 'scratchHead',  label: '挠头困惑',   desc: '右手摸到头顶、头一歪，来回小幅挠', dur: 2.8 },
    { id: 'sneeze',       label: '打喷嚏',     desc: '先仰头吸气，再让上半身猛地前折', dur: 1.2 },
    { id: 'shrug',        label: '耸肩摊手',   desc: '两肩上顶、双臂外翻摊开，停一下再放下', dur: 2.2 },
    { id: 'adjustHat',    label: '扶帽檐',     desc: '右手抬到额前捏住帽檐压两下', dur: 2.4 },
    { id: 'stumble',      label: '踉跄两步',   desc: '重心前扑、两条腿抢着找地、胳膊乱抡', dur: 1.8 },
    { id: 'angryStomp',   label: '原地跺脚',   desc: '左右脚交替抬起砸下、拳头攥紧（发怒前摇）', dur: 1.9 },
    { id: 'wave',         label: '招手',       desc: '右臂举高来回摆，头跟着歪一下', dur: 2.6 },
    { id: 'greet',        label: '打招呼',     desc: '面向来人，抬起一只手轻摆，点头致意', dur: 2.1 },
    { id: 'explain',      label: '交谈',       desc: '说话时身体微倾，手掌向外比划', dur: 2.2 },
    { id: 'listen',       label: '倾听',       desc: '侧头倾听，对方说完时轻点两下头', dur: 2.2 },
    { id: 'browse',       label: '挑选商品',   desc: '看向货架，探身伸手，稍停再收回', dur: 3.4 },
    { id: 'survey',       label: '查看指引',   desc: '抬头找方向，停下来辨认标志', dur: 2.7 },
    { id: 'sitDown',      label: '坐台阶',     desc: '屈髋坐下、腿伸出去、手搭在膝盖上', dur: 3.4 },
    { id: 'panicRun',     label: '受惊逃跑',   desc: '先缩肩护胸，随即前倾，屈肘交替摆臂', dur: 1.8 },

    /* 灾难 / 天气姿态（新，验收按 id 点播） */
    { id: 'burn',         label: '着火乱跑',   desc: '双臂高举乱挥、仰头尖叫，腿在底下乱蹬', dur: 0.9 },
    { id: 'charred',      label: '焦尸',       desc: '蜷成一团躺在地上，四肢僵硬、通体发黑', dur: 3.0 },
    { id: 'launched',     label: '被炸飞',     desc: '整个人在空中整圈翻滚，四肢张开', dur: 1.1 },
    { id: 'shiver',       label: '缩脖搓手',   desc: '两臂抱在胸前、缩着脖子发抖', dur: 2.4 },
    { id: 'umbrella',     label: '撑伞',       desc: '抬手把伞举过头顶，伞骨撑开再收拢', dur: 3.2 },
    { id: 'point',        label: '指认',       desc: '伸手指着前面，身体前倾', dur: 2.2 },
    { id: 'coverMouth',   label: '捂口鼻',     desc: '抬手捂住口鼻，眯着眼', dur: 2.6 },

    /* 主人专属（路人 preview 会被拒绝，状态映射也不会挑到） */
    { id: 'poundDoor',    label: '拍门',       desc: '两只手交替砸门，身体跟着一顿一顿', dur: 1.6, ownerOnly: true },
    { id: 'searchSweep',  label: '手电扫视',   desc: '右手端着手电横扫，头和光一起转', dur: 4.4, ownerOnly: true },
    { id: 'rageLunge',    label: '前扑抓人',   desc: '蹲身蓄力后整上身扑出去抓人', dur: 1.2, ownerOnly: true },
    { id: 'grab',         label: '抓住',       desc: '双臂前伸、上身前倾、手停在胸口高度，肩膀使力', dur: 1.2, ownerOnly: true },
    { id: 'wakeJolt',     label: '被吵醒坐起', desc: '从躺着猛地弹起来坐直，瞪眼张嘴', dur: 2.0, ownerOnly: true },

    /* 旧 id：preview 时等价于「强制那个状态」，保持原有调用不退化 */
    { id: 'idle',    label: '待机',   desc: '站着轻轻晃，呼吸 + 眨眼', dur: 2.4, state: 'idle' },
    { id: 'walk',    label: '走路',   desc: '手臂自然前后摆，偶尔停下来看手机', dur: 2.0, state: 'walk' },
    { id: 'flee',    label: '逃跑',   desc: '缩肩后加速跑开（状态驱动）', dur: 1.8, state: 'flee' },
    { id: 'rage',    label: '发怒',   desc: '跺脚前摇接前扑（状态驱动）', dur: 1.9, state: 'rage' },
    { id: 'curious', label: '张望',   desc: '好奇时左右张望（状态驱动）', dur: 3.6, state: 'curious' },
    { id: 'mop',     label: '拖地',   desc: '两手推着拖把来回蹭', dur: 2.0, state: 'mop' },
    { id: 'photo',   label: '拍照',   desc: '举手机对着镜头', dur: 2.0, state: 'photo' },
    { id: 'slip',    label: '滑倒',   desc: '踩到屎往后摔', dur: 1.2, state: 'slip' },
    { id: 'sleep',   label: '睡觉',   desc: '盖被子躺着，被子随呼吸起伏', dur: 2.4, state: 'sleep' },
    { id: 'dead',    label: '躺平',   desc: '被撞倒躺在地上', dur: 2.2, state: 'dead' }
  ];

  const ACT = Object.create(null);
  for (const a of ACTIONS) ACT[a.id] = a;

  /* 状态 → 动作序列。最后一步循环，前面的按 dur 依次演过去。
     主人 rage 走「跺脚前摇 → 前扑」，路人没有前扑，就只跺脚。 */
  const SEQ_PUBLIC = {
    flee: ['panicRun'],
    panic: ['panicRun'],
    startle: ['panicRun'],
    curious: ['lookAround'],
    wake: ['yawnStretch'],
    burn: ['burn'],
    launched: ['launched']
  };
  // 蹲下摸主角时的上身前倾、右肩和右肘。low=1 对应更矮的金丝熊。
  const PET_POSE = { lean: .36, leanLow: .49, arm: -.8, armLow: .3, sweep: .09, elbow: .2 };
  const SEQ_OWNER = {
    flee: ['panicRun'],
    panic: ['panicRun'],
    startle: ['panicRun'],
    curious: ['lookAround'],
    notice: ['lookAround'],
    watch: ['lookAround'],
    wake: ['wakeJolt', 'yawnStretch'],
    rage: ['angryStomp', 'rageLunge'],
    burn: ['burn']
  };

  /* =========================================================
     动作本身：只往通道对象 P 上写目标值
     P 的通道见 buildHuman 里的 resetP
     ========================================================= */

  const ANIM = Object.create(null);

  // 同一套动作可在展厅播放，也可由交谈双方或真实设施提供动作进度。
  ANIM.greet = function(ph,P){
    const k=rise(ph,.07,.32)*fall(ph,.64,.96);
    P.arm1x-=.92*k;P.arm1z+=k*(.46+.15*Math.sin(ph*18));
    P.elbow1=1.48*k;P.headX+=.12*bump(ph,.24,.67);
    P.jaw=.17*bump(ph,.21,.58);P.twist+=.11*k;
  };
  ANIM.explain = function(ph,P){
    const k=rise(ph,.03,.24)*fall(ph,.72,.98);
    const beat=Math.sin(ph*15);
    P.arm0x-=k*(.54+.13*beat);P.arm0z-=.27*k;
    P.elbow0=k*(.68+.21*beat);
    P.upperX+=.065*k;P.twist-=.13*k;
    P.jaw=k*(.115+.09*Math.sin(39*ph));
  };
  ANIM.listen = function(ph,P){
    const k=Math.sin(ph*Math.PI);
    P.headZ+=.09*k;P.upperX+=.042*k;
    P.headX+=.14*bump(ph,.35,.59)+.095*bump(ph,.65,.86);
  };
  ANIM.browse = function(ph,P){
    const reach=rise(ph,.18,.48)*fall(ph,.74,.94);
    P.upperX+=.16*reach;P.twist+=.21*reach;P.headX+=.21*Math.sin(ph*Math.PI);
    P.arm1x-=reach*(1.04+.07*Math.sin(14*ph));P.arm1z-=.16*reach;
    P.elbow1=.48*reach;P.grip1=bump(ph,.51,.82);
    P.arm0x+=.11*reach;
  };
  ANIM.survey = function(ph,P){
    const k=rise(ph,0,.19)*fall(ph,.76,1);
    P.headX-=.18*k;P.headY+=k*(.55-.93*rise(ph,.34,.6));
    P.twist+=.23*P.headY;
  };
  ANIM.photo = function(ph,P){
    const k=rise(ph,0,.27)*fall(ph,.78,.99);
    // 肩角是目标值。直接进入拍照和从围观抬手应落在同一位置。
    P.arm1x+=(-.79-P.arm1x)*k;P.arm1z+=(-.33-P.arm1z)*k;P.elbow1=1.58*k;
    P.arm0x+=(-.72-P.arm0x)*k;P.arm0z+=(.34-P.arm0z)*k;P.elbow0=1.51*k;
    P.headX+=.12*k;P.grip1=k;P.phone=k;
  };

  /* 眨眼：一个循环里眨两下（长短眼），展厅里也能看清眼皮是真的盖下去 */
  ANIM.blink = function(ph, P){
    const b = Math.max(bump(ph, 0.10, 0.19), bump(ph, 0.30, 0.36));
    P.lid = Math.max(P.lid, b);
    P.headZ += 0.02 * b;
    P.jaw = Math.max(P.jaw, 0.05 * b);
  };

  /* 呼吸：胸廓上下 + 肩随吸气抬一点 + 很轻的重心前后移 */
  ANIM.breathe = function(ph, P){
    const s = Math.sin(ph * TAU3);
    P.upperY += 0.013 * s;
    P.upperX += -0.022 * s;
    P.arm0y += 0.10 + 0.10 * s;
    P.arm1y += 0.10 + 0.10 * s;
    P.arm0z += 0.03 * s;
    P.arm1z -= 0.03 * s;
    P.headX += 0.014 * Math.sin(ph * TAU3 * 0.5);
    P.jaw = Math.max(P.jaw, 0.06 + 0.05 * s);
  };

  /* 左右张望：头转过去停一下再转回来，上身跟着拧，手在身侧放松 */
  ANIM.lookAround = function(ph, P){
    const yaw = Math.sin(ph * TAU3) * 0.58 + Math.sin(ph * TAU3 * 2) * 0.06;
    P.headY = yaw;
    P.twist += yaw * 0.40;
    P.headX = -0.05 + Math.sin(ph * TAU3 * 2) * 0.03;
    P.headZ = yaw * 0.10;
    P.upperY += 0.004;
  };

  /* 低头刷手机：右手抬到胸前，握紧手机，拇指点两下；身体含胸 */
  ANIM.phoneCheck = function(ph, P){
    const up = rise(ph, 0.0, 0.20) * fall(ph, 0.80, 0.98);
    P.headX = 0.12 + 0.34 * up;
    P.upperX = 0.03 + 0.09 * up;
    P.upperZ = 0.05 * up;
    P.arm1x = -.08-.41*up+.034*Math.sin(ph*TAU3*6)*up;
    P.arm1z = .06-.27*up;
    P.elbow1=1.77*up;
    P.grip1 = up;
    P.phone = up;
    P.jaw = Math.max(P.jaw, 0.05 * up);
  };

  /* 伸懒腰打哈欠：双手举过头顶、腰后送、下颌张到最大，最后抖一下放下 */
  ANIM.yawnStretch = function(ph, P){
    const up = rise(ph, 0.12, 0.34) * fall(ph, 0.45, 0.69);
    const jaw = bump(ph, 0.14, 0.62);
    const shake = Math.sin(ph * TAU3 * 9) * 0.02 * fall(ph, 0.55, 0.72);
    P.arm0x += (-2.65-P.arm0x)*up; P.arm1x += (-2.65-P.arm1x)*up;
    P.arm0z = -0.06 - 0.24 * up; P.arm1z = 0.06 + 0.24 * up;
    P.arm0y += 0.45 * up; P.arm1y += 0.45 * up;
    P.upperX = -0.02 - 0.17 * up + shake;
    P.upperY += 0.018 * up;
    P.headX = -0.32 * up;
    P.headZ = 0.05 * up;
    P.jaw = Math.max(P.jaw, jaw);
    P.lid = Math.max(P.lid, 0.5 * jaw);
    P.grip0 = 0.2 * up; P.grip1 = 0.2 * up;
    P.poseY += -0.01 * up;
  };

  /* 挠头：右手抬到头顶，肘往外架，头歪着，手指小幅来回挠 */
  ANIM.scratchHead = function(ph, P){
    const up = rise(ph, 0.02, 0.22) * fall(ph, 0.76, 0.98);
    const scr = Math.sin(ph * TAU3 * 7) * up;
    P.arm1y += 0.35 * up;
    P.grip1 = 0.9 * up;
    P.headZ = 0.17 * up;
    P.headY = 0.24 * up + scr * 0.03;
    P.headX = -0.10 * up + scr * 0.02;
    P.upperZ = 0.06 * up;
    P.arm0x = -0.22 * up;
    P.arm0z = -0.06 - 0.22 * up;   /* 另一只手叉腰 */
    P.jaw = Math.max(P.jaw, 0.12 * up);
  };

  /* 打喷嚏：先仰头吸气把上身撑起来，再猛地前折、肩膀一缩 */
  ANIM.sneeze = function(ph, P){
    const build = rise(ph, 0.0, 0.40);
    const snap = bump(ph, 0.44, 0.64);
    P.headX = -0.34 * build + 0.66 * snap;
    P.upperX = -0.10 * build + 0.54 * snap;
    P.jaw = Math.max(P.jaw, 0.55 * build + 0.45 * snap);
    P.arm0x = -0.30 * build - 0.35 * snap;
    P.arm1x = -0.30 * build - 0.35 * snap;
    P.arm0z = -0.06 - 0.16 * build;
    P.arm1z = 0.06 + 0.16 * build;
    P.arm0y += 0.55 * snap; P.arm1y += 0.55 * snap;
    P.lid = Math.max(P.lid, 0.85 * snap);
    P.poseY += -0.025 * snap;
    P.grip0 = 0.4 * snap; P.grip1 = 0.4 * snap;
  };

  /* 耸肩摊手：两肩顶起来、两臂外翻、掌心朝上，歪着头摊一会儿 */
  ANIM.shrug = function(ph, P){
    const up = rise(ph, 0.04, 0.22) * fall(ph, 0.72, 0.96);
    P.arm0y += up; P.arm1y += up;
    P.arm0x = -0.06 - 0.28 * up;
    P.arm1x = -0.06 - 0.28 * up;
    P.arm0z = -0.06 - 0.60 * up;
    P.arm1z = 0.06 + 0.60 * up;
    P.grip0 = 0.12; P.grip1 = 0.12;
    P.headZ = 0.13 * up;
    P.headX = 0.04 * up;
    P.upperY += 0.012 * up;
    P.jaw = Math.max(P.jaw, 0.16 * up);
  };

  /* 扶帽檐：右手抬到额前捏住帽檐往下压两下，头跟着低一点 */
  ANIM.adjustHat = function(ph, P){
    const up = rise(ph, 0.03, 0.22) * fall(ph, 0.76, 0.96);
    P.arm1y += 0.40 * up;
    P.grip1 = 0.75 * up;
    P.headX = 0.15 * up;
    P.headY = -0.08 * up;
    P.upperX = 0.02 + 0.04 * up;
  };

  /* 踉跄两步：重心先往前扑、两条腿抢着找地、胳膊反方向乱抡 */
  ANIM.stumble = function(ph, P){
    const k = rise(ph, 0.0, 0.10) * fall(ph, 0.78, 1);
    const a = bump(ph, 0.02, 0.42);
    const b = bump(ph, 0.44, 0.84);
    P.leg0x = 0.42 * a - 0.55 * b;
    P.leg1x = -0.55 * a + 0.42 * b;
    P.upperX = 0.06 + (0.28 * a + 0.20 * b) * k;
    P.upperZ = (0.10 * b - 0.06 * a) * k;
    P.poseY += -0.035 * (a + b) * k;
    P.poseZ += 0.05 * (a + b) * k;
    P.arm0x = -0.15 - 1.60 * a * k - 0.25 * b * k;
    P.arm1x = -0.15 - 0.25 * a * k - 1.60 * b * k;
    P.arm0z = -0.06 - 0.40 * a * k;
    P.arm1z = 0.06 + 0.40 * b * k;
    P.headX = -0.20 * k;
    P.headZ = 0.06 * (a - b) * k;
    P.jaw = Math.max(P.jaw, 0.38 * k);
    P.lid = Math.max(P.lid, 0.30 * k);
  };

  /* 原地跺脚：左右脚交替抬起砸下，落地那一下身体跟着沉，拳头攥死 */
  ANIM.angryStomp = function(ph, P){
    const cyc = ph * 4;
    const step = Math.floor(cyc) % 2;
    const k = cyc - Math.floor(cyc);
    const lift = Math.sin(k * Math.PI);
    const land = Math.max(0, 1 - k * 4);
    P.leg0x = -0.85 * lift * (step === 0 ? 1 : 0.15);
    P.leg1x = -0.85 * lift * (step === 1 ? 1 : 0.15);
    P.poseY += -0.04 * lift - 0.02 * land;
    P.upperX = 0.20 + 0.05 * land;
    P.upperZ = (step ? 0.05 : -0.05) * lift;
    P.arm0x = -0.55 - 0.12 * lift;
    P.arm1x = -0.55 - 0.12 * lift;
    P.arm0z = -0.06 - 0.26; P.arm1z = 0.06 + 0.26;
    P.arm0y += 0.55; P.arm1y += 0.55;
    P.grip0 = 1; P.grip1 = 1;
    P.headX = 0.12 + Math.sin(ph * TAU3 * 8) * 0.03;
    P.jaw = Math.max(P.jaw, 0.30);
  };

  /* 招手：右臂举高、整条手臂左右摆，头往手那边歪 */
  ANIM.wave = function(ph, P){
    const up = rise(ph, 0.08, 0.26) * fall(ph, 0.61, 0.88);
    P.arm1x = -0.10 - 1.04 * up;
    P.arm1z = 0.06 + 0.69 * up + Math.sin(ph * TAU3 * 3) * 0.22 * up;
    P.elbow1 = 1.26 * up;
    P.grip1 = 0.28 * up;
    P.headZ = 0.09 * up;
    P.headY = 0.16 * up;
    P.upperZ = -0.04 * up;
    P.jaw = Math.max(P.jaw, 0.14 * up);
  };

  /* 坐台阶：屈髋往下坐、两条腿伸出去、手搭膝盖，停一会儿再站起来 */
  ANIM.sitDown = function(ph, P){
    const down = rise(ph, 0, 0.30);
    const back = rise(ph, 0.74, 0.99);
    const k = down * (1 - back);
    P.poseY += -0.30 * k;
    P.poseZ += -0.04 * k;
    P.leg0x = -1.20 * k;
    P.leg1x = -1.16 * k;
    P.leg0z = -0.10 * k;
    P.leg1z = 0.10 * k;
    P.upperX = 0.02 + 0.12 * k;
    P.arm0x = -0.12 - 0.62 * k;
    P.arm1x = -0.12 - 0.62 * k;
    P.arm0z = -0.06 - 0.16 * k;
    P.arm1z = 0.06 + 0.16 * k;
    P.headX = -0.04 * k;
    P.upperY += -0.01 * k;
  };

  /* 只有受惊的第一拍会护胸。之后回到与落脚同步的跑姿。 */
  ANIM.panicRun = function(ph,P,t){
    const recoil=rise(t,0,.11)*fall(t,.16,.51);
    P.arm0x+=(-.44-P.arm0x)*recoil;P.arm1x+=(-.29-P.arm1x)*recoil;
    P.arm0z-=.19*recoil;P.arm1z+=.13*recoil;
    P.elbow0+=(1.41-P.elbow0)*recoil;P.elbow1+=(1.19-P.elbow1)*recoil;
    P.arm0y+=.62*recoil;P.arm1y+=.47*recoil;
    P.grip0=P.grip1=.45+.38*recoil;
    P.upperX-=.26*recoil;
    P.headX=-.09+.15*recoil;
    P.headZ=.09*recoil;
    P.jaw=Math.max(P.jaw,.15+.28*recoil);
  };

  /* 拍门（主人）：两只手交替往前砸，砸中那一下身体往前一顿 */
  ANIM.poundDoor = function(ph, P){
    const a = Math.abs(Math.sin(ph * TAU3 * 3));
    const b = Math.abs(Math.sin(ph * TAU3 * 3 + Math.PI));
    P.arm0x = -1.30 - 0.30 * a;
    P.arm1x = -1.30 - 0.30 * b;
    P.arm0z = -0.06 - 0.10; P.arm1z = 0.06 + 0.10;
    P.grip0 = 0.85; P.grip1 = 0.85;
    P.upperX = 0.20 + 0.06 * a;
    P.headX = 0.10;
    P.poseY += -0.012 * a;
    P.jaw = Math.max(P.jaw, 0.32);
  };

  /* 手电扫视（主人）：右手端着手电画横扫，头、上身跟着光一起转 */
  ANIM.searchSweep = function(ph, P){
    const sw = Math.sin(ph * TAU3);
    P.arm1x = -1.50;
    P.arm1z = 0.06 + 0.14 + sw * 0.12;
    P.grip1 = 1;
    P.torch = 1;
    P.twist += sw * 0.42;
    P.headY = sw * 0.52;
    P.headX = 0.07;
    P.upperX = 0.05;
    P.leg0x = Math.sin(ph * TAU3 * 4) * 0.16;
    P.leg1x = Math.sin(ph * TAU3 * 4 + Math.PI) * 0.16;
    P.jaw = Math.max(P.jaw, 0.08);
  };

  /* 前扑抓人（主人）：先蹲身蓄力，再把整个上身扑出去，双手抓、嘴张开 */
  ANIM.rageLunge = function(ph, P){
    const crouch = rise(ph, 0.0, 0.20) * fall(ph, 0.24, 0.34);
    const lunge = rise(ph, 0.28, 0.44) * fall(ph, 0.66, 0.94);
    P.poseY += -0.12 * crouch - 0.02 * lunge;
    P.poseZ += 0.20 * lunge;
    P.upperX = 0.06 - 0.12 * crouch + 0.52 * lunge;
    P.leg0x = -0.40 * crouch - 0.50 * lunge;
    P.leg1x = 0.34 * crouch + 0.55 * lunge;
    P.arm0x = -0.10 + 0.42 * crouch - 2.25 * lunge;
    P.arm1x = -0.10 + 0.42 * crouch - 2.25 * lunge;
    P.arm0z = -0.06 - 0.16 * lunge;
    P.arm1z = 0.06 + 0.16 * lunge;
    P.grip0 = lunge; P.grip1 = lunge;
    P.headX = -0.14 * lunge;
    P.jaw = Math.max(P.jaw, 0.55 * lunge + 0.20 * crouch);
    P.lid = Math.max(P.lid, 0.30 * lunge);
  };

  /* 抓住老鼠（主人）：双臂前伸扣住、上身前倾、手停在胸口高度（老鼠被拎到 0.62m），
     肩膀使力；中段有一记缓慢的“掂一下”，循环时不会抽搞。 */
  ANIM.grab = function(ph, P, t){
    /* 循环时 up 不能随 ph 回 0，否则每圈手臂会弹一下；
       入场/退场由 update 里的关节阻尼负责。 */
    const up = 1;
    const tug = bump(ph, 0.44, 0.62);
    const breath = Math.sin(t * 1.6);
    P.upperX = 0.24 * up + 0.012 * breath + 0.05 * tug;
    P.upperZ = 0;
    P.headX = 0.12 * up + 0.02 * tug;
    P.headY = 0;
    P.headZ = 0;
    P.arm0x = (-1.30 - 0.02 * breath - 0.06 * tug) * up;
    P.arm1x = P.arm0x;
    P.arm0z = -0.16 * up;
    P.arm1z = 0.16 * up;
    P.arm0y = 0.80 * up;
    P.arm1y = 0.80 * up;
    P.grip0 = up; P.grip1 = up;
    P.leg0x = 0.10 * up;
    P.leg1x = -0.08 * up;
    P.leg0z = 0.03 * up;
    P.leg1z = -0.03 * up;
    P.jaw = 0.08 + 0.03 * Math.sin(t * 2.2);
    P.lid = 0.10 * up;
    P.poseY += -0.010 * up;
  };

  /* 被吵醒猛地坐起（主人）：从躺着弹起来、撑肘坐直、瞪眼张嘴，
     后半段站起来，接着由序列里的 yawnStretch 接上「打哈欠」 */
  ANIM.wakeJolt = function(ph, P){
    const up = rise(ph, 0.18, 0.66);
    const bolt = bump(ph, 0.0, 0.30);
    P.lie = 0.9 * (1 - up);
    P.upperX = 0.06 - 0.26 * bolt + 0.30 * (1 - up);
    P.arm0x = -0.10 - 1.05 * bolt;
    P.arm1x = -0.10 - 1.05 * bolt;
    P.arm0z = -0.06 - 0.22 * bolt;
    P.arm1z = 0.06 + 0.22 * bolt;
    P.grip0 = 0.6 * bolt; P.grip1 = 0.6 * bolt;
    P.headX = -0.30 * bolt + 0.32 * (1 - up);
    P.headY = Math.sin(ph * TAU3 * 2) * 0.14 * (1 - up);
    P.jaw = Math.max(P.jaw, 0.60 * bolt);
    P.poseY += 0.02 * (1 - up);
  };

  /* 着火：双臂高举乱挥、仰头尖叫；底下的腿交给基础层继续跑 */
  ANIM.burn = function(ph, P, t){
    const w = Math.sin(t * 19);
    P.arm0x = -2.35 + w * 0.35;
    P.arm1x = -2.10 - w * 0.40;
    P.arm0z = -0.55 - Math.abs(w) * 0.30;
    P.arm1z = 0.55 + Math.abs(w) * 0.30;
    P.arm0y += 0.60; P.arm1y += 0.60;
    P.grip0 = 1; P.grip1 = 1;
    P.headX = -0.36 + Math.sin(t * 23) * 0.12;
    P.headZ = Math.sin(t * 17) * 0.20;
    P.upperX = 0.05 + Math.sin(t * 21) * 0.06;
    P.upperZ = Math.sin(t * 15) * 0.05;
    P.jaw = 1;
    P.lid = 0.1;
    P.burn = 1;
  };

  /* 焦尸：蜷成一团，四肢僵硬发黑 */
  ANIM.charred = function(ph, P){
    P.char = 1;
    P.lie = 1;
    P.poseY += 0.02;
    P.upperX = 0.12;
    P.headX = -0.28;
    P.jaw = 0.14;
    P.leg0x = 0.10; P.leg1x = -0.16;
    P.arm0x = -0.10; P.arm1x = -0.10;
    P.arm0z = 0.98; P.arm1z = -0.98;
    P.grip0 = 0.9; P.grip1 = 0.9;
  };

  /* 被炸飞：整圈翻滚 + 四肢张开（preview 里原地滚） */
  ANIM.launched = function(ph, P){
    P.air = 1;
    P.airSpin = ph * TAU3 * 1.4;
    P.airZ = 0.30 + Math.abs(Math.sin(ph * Math.PI)) * 0.55;
    P.arm0x = -1.6; P.arm1x = -1.6;
    P.arm0z = -0.9; P.arm1z = 0.9;
    P.leg0x = 0.45; P.leg1x = -0.35;
    P.leg0z = -0.25; P.leg1z = 0.25;
    P.jaw = 0.6;
  };

  /* 怕冷时缩肩，停下来才偶尔把双手收拢搓暖。 */
  ANIM.shiver = function(ph,P,t,k=1){
    P.arm0y+=.36*k;P.arm1y+=.36*k;
    P.upperY+=.009*k;
    P.headX+=.14*k;
    P.headZ+=Math.sin(t*26)*.025*k;
    P.upperZ+=Math.sin(t*24)*.017*k;
    P.lid=Math.max(P.lid,.22*k);
    P.shiver=k;
  };

  /* 伞柄在腰胸之间，手掌由 gripAt 对准。 */
  ANIM.umbrella = function(ph, P, t){
    const open = 0.5 + 0.5 * Math.sin(ph * TAU3 - Math.PI / 2);
    P.umb = 0.15 + 0.85 * open;
    P.arm1y += 0.35;
    P.grip1 = 1;
    P.headX = -0.10;
    P.upperZ = 0.03;
    P.jaw = 0.05;
  };

  /* 指认：右臂伸直指着前面 */
  ANIM.point = function(ph, P){
    const k = rise(ph, 0.05, 0.25) * fall(ph, 0.80, 0.98);
    P.arm1x = -0.10 - 1.45 * k;
    P.arm1z = 0.06 + 0.10 * k;
    P.grip1 = 0.15;
    P.upperX = 0.06 + 0.05 * k;
    P.headX = -0.04;
    P.headY = 0.10 * k;
    P.jaw = Math.max(P.jaw, 0.16 * k);
  };

  /* 捂口鼻：右手抬到脸上，眯眼 */
  ANIM.coverMouth = function(ph, P){
    const k = rise(ph, 0.05, 0.20) * fall(ph, 0.82, 0.98);
    P.cover = k;
    P.grip1 = 0.85 * k;
    P.headX = 0.10 * k;
    P.lid = Math.max(P.lid, 0.45 * k);
    P.jaw = Math.max(P.jaw, 0.05);
  };
  /* 行进中以视线变化为主，停下后才会挠头、扶帽。 */
  const IDLE_WALK  = ['lookAround', 'survey', 'phoneCheck', 'lookAround'];
  const IDLE_STAND = ['lookAround', 'survey', 'scratchHead', 'shrug', 'adjustHat', 'breathe', 'phoneCheck'];
  // 脚跟着地到脚尖蹬离为支撑相。此时脚相对髋向后走的速度正好抵消根节点前进。
  // 摆动相用端点速度连续的曲线送脚，跑步时缩短支撑相、增加腾空和屈膝。
  function footPath(out,phase,length,run,weight,grade){
    const u=phase/TAU3%1,duty=.586-.246*run;
    const reach=length*duty*weight,heel=.145-.072*run,toe=.38+.33*run;
    let z,pitch,lift=0;
    if(u<=duty){
      const v=u/duty;
      z=reach*(1-2*v);
      pitch=toe*rise(v,.69,1)-heel*fall(v,0,.19);
    }else{
      const v=(u-duty)/(1-duty),arc=Math.sin(Math.PI*v);
      z=reach*(2*ease(v)-1)-2*length*weight*(1-duty)*v*(1-v)*(1-2*v);
      pitch=toe*(1-ease(v*1.6))-.17*rise(v,.45,.82)+(.17-heel)*rise(v,.82,1);
      lift=arc*arc*(.083+.16*run+.14*Math.abs(grade))*(1.14-.38*v)*weight;
    }
    pitch*=weight;
    out.z=z;out.pitch=pitch;out.planted=u<=duty;
    const slope=Math.sin(pitch);
    out.y=.085*Math.cos(pitch)+Math.max(-.097*slope,.158*slope)+lift+z*grade;
    // 两腿共用同一个髋高，腿长受限时由身体降低重心补偿。
    out.limit=out.y+Math.sqrt(Math.max(.01,.75*.75-z*z));
  }
  function solveLeg(q,hip){
    const y=hip-q.y,z=q.z;
    q.knee=Math.acos(clamp((y*y+z*z-.384**2-.37**2)/(2*.384*.37),-1,1));
    q.thigh=-Math.atan2(z,y)-Math.atan2(.37*Math.sin(q.knee),.384+.37*Math.cos(q.knee));
    q.ankle=q.pitch-q.thigh-q.knee;
  }
  function gaitPose(left,right,phase,length,run,weight,grade,duck){
    footPath(left,phase,length,run,weight,grade);
    footPath(right,phase+Math.PI,length,run,weight,grade);
    const rise=.832-weight*(.026+.019*Math.cos(phase*2-.42)+run*(.037+.046*Math.sin(phase*2)));
    const hip=Math.min(left.limit,right.limit,rise-duck-.065*Math.abs(grade));
    solveLeg(left,hip);solveLeg(right,hip);
    return hip;
  }

  return {rise, fall, bump, ACTIONS, ACT, SEQ_PUBLIC, PET_POSE, SEQ_OWNER, ANIM, IDLE_WALK, IDLE_STAND, gaitPose, solveLeg};
})();
