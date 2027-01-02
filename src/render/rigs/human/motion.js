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

    /* 起身动作（多样化，按体型/状态/性格自动挑，也支持展厅预览） */
    { id: 'getUp',         label: '撑地起身',   desc: '收腿侧撑地面，推臀前倾再蹬腿站稳', dur: 0.92 },
    { id: 'getUpScramble', label: '慌张爬起',   desc: '侧滚手脚并用，低姿抢步顺势起跑', dur: 0.78 },
    { id: 'getUpSlow',     label: '扶膝慢起',   desc: '缓缓侧撑，双手扶膝艰难顶起后扶腰喘气', dur: 1.24 },
    { id: 'getUpKip',      label: '利落翻起',   desc: '收腿单手猛撑，利落蹬起进入前倾冲锋姿', dur: 0.76 },
    { id: 'getUpKneel',    label: '跪坐撑起',   desc: '从跪坐前压重心撑膝起身，顺手甩开脏手', dur: 0.84 },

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
    { id: 'mop',     label: '拖地',   desc: '弓步前倾、双手拉开握杆做 8 字推拉拖地', dur: 2.0, state: 'mop' },
    { id: 'sweep',   label: '现场清扫', desc: '宽幅扫帚贴地推进横扫，抬起回拉清理现场', dur: 2.0 },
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

  /* 踉跄两步：重心先往前扑、两条腿抢着屈膝找地缓冲、胳膊反方向乱抡 */
  ANIM.stumble = function(ph, P){
    const k = rise(ph, 0.0, 0.10) * fall(ph, 0.78, 1);
    const a = bump(ph, 0.02, 0.42);
    const b = bump(ph, 0.44, 0.84);
    P.leg0x = 0.26 * a - 0.72 * b;
    P.leg1x = -0.72 * a + 0.26 * b;
    P.knee0 = 0.18 + 0.42 * a + 1.08 * b;
    P.knee1 = 0.18 + 1.08 * a + 0.42 * b;
    P.ankle0 = -0.35 * b - 0.12 * a;
    P.ankle1 = -0.35 * a - 0.12 * b;
    P.upperX = 0.06 + (0.28 * a + 0.20 * b) * k;
    P.upperZ = (0.10 * b - 0.06 * a) * k;
    P.poseY += -0.04 * (a + b) * k;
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

  /* 原地跺脚：重心移向支撑脚 → 提膝蓄力 → 猛力踏下缓冲，双脚 IK 贴地、屈肘攥拳同步下砸 */
  ANIM.angryStomp = function(ph, P){
    const cyc = ph * 3;
    const step = Math.floor(cyc) % 2;
    const k = cyc - Math.floor(cyc);
    const side = step === 0 ? -1 : 1; // -1 = 左脚跺, +1 = 右脚跺
    const lift = rise(k, 0.02, 0.36) * fall(k, 0.38, 0.52);
    const impact = bump(k, 0.48, 0.80);
    const slam = rise(k, 0.40, 0.54) * fall(k, 0.68, 0.92);
    const s0 = step === 0 ? lift : 0, s1 = step === 1 ? lift : 0;

    P.riseActive = 1;
    P.riseTheta = 0;
    // 抬脚蓄力时髋部略微抬稳，重踏瞬间沉髋屈膝吸震，双脚始终由 IK 锁在地面
    P.riseHipY = 0.815 + 0.012 * lift - 0.072 * impact;
    P.riseHipZ = 0.02 * slam;
    P.hipShiftX = -side * 0.052 * lift;

    setFoot(P, 0, 0.02 + 0.07 * s0, 0.085 + 0.23 * s0, -0.08 * s0);
    setFoot(P, 1, 0.02 + 0.07 * s1, 0.085 + 0.23 * s1, -0.08 * s1);

    // 上身：蓄力微挺并向支撑侧倾、重踏瞬间前压拧身
    P.upperX = 0.14 - 0.05 * lift + 0.16 * impact;
    P.upperZ = -side * 0.09 * lift + side * 0.04 * impact;
    P.twist = side * (0.14 * lift - 0.12 * slam);

    // 屈肘攥拳：蓄力时双拳收到肋侧，脚砸地瞬间双拳同步向下猛顿
    const asym0 = step === 0 ? 0.10 : -0.06;
    const asym1 = step === 1 ? 0.10 : -0.06;
    P.arm0x = -0.18 - (0.44 + asym0) * lift + 0.24 * slam;
    P.arm1x = -0.18 - (0.44 + asym1) * lift + 0.24 * slam;
    P.arm0z = -0.22 - 0.14 * lift - 0.10 * slam;
    P.arm1z = 0.22 + 0.14 * lift + 0.10 * slam;
    P.elbow0 = 1.52 - 0.44 * slam;
    P.elbow1 = 1.52 - 0.44 * slam;
    P.arm0y += 0.36 * lift - 0.12 * impact;
    P.arm1y += 0.36 * lift - 0.12 * impact;
    P.grip0 = 1; P.grip1 = 1;

    P.headX = 0.10 - 0.06 * lift + 0.14 * impact;
    P.headZ = -side * 0.06 * lift + Math.sin(ph * TAU3 * 12) * 0.03 * impact;
    P.jaw = Math.max(P.jaw, 0.28 + 0.38 * impact);
    P.lid = Math.max(P.lid, 0.25 * impact);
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

  /* 坐台阶：屈髋屈膝坐下、双脚按 IK 稳踩地面、手搭膝盖，停一会儿再站起来 */
  ANIM.sitDown = function(ph, P){
    const down = rise(ph, 0, 0.30);
    const back = rise(ph, 0.74, 0.99);
    const k = down * (1 - back);
    P.riseActive = 1;
    P.riseTheta = 0;
    P.riseHipY = 0.84 - 0.34 * k;
    P.riseHipZ = -0.04 * k;
    P.foot0Z = 0.24 * k; P.foot0Y = 0.085; P.foot0Pitch = 0;
    P.foot1Z = 0.20 * k; P.foot1Y = 0.085; P.foot1Pitch = 0;
    P.upperX = 0.02 + 0.14 * k;
    P.arm0x = -0.12 - 0.62 * k;
    P.arm1x = -0.12 - 0.62 * k;
    P.arm0z = -0.06 - 0.16 * k;
    P.arm1z = 0.06 + 0.16 * k;
    P.elbow0 = 0.45 * k; P.elbow1 = 0.45 * k;
    P.headX = -0.04 * k;
    P.upperY += -0.01 * k;
  };

  /* 只有受惊的第一拍会护胸。之后回到与落脚同步的跑姿。 */
  ANIM.panicRun = function(ph,P,t){
    const recoil=rise(t,0,.075)*fall(t,.105,.27);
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

  /* 前扑抓人（主人）：先屈膝蹲身蓄力，再弓步把整个上身扑出去抓人，双脚按 IK 贴地 */
  ANIM.rageLunge = function(ph, P){
    const crouch = rise(ph, 0.0, 0.20) * fall(ph, 0.24, 0.34);
    const lunge = rise(ph, 0.28, 0.44) * fall(ph, 0.66, 0.94);
    P.riseActive = 1;
    P.riseTheta = 0;
    P.riseHipY = 0.84 - 0.22 * crouch - 0.14 * lunge;
    P.riseHipZ = 0.22 * lunge;
    P.foot0Z = 0.14 * crouch + 0.30 * lunge; P.foot0Y = 0.085; P.foot0Pitch = 0;
    P.foot1Z = -0.08 * crouch - 0.34 * lunge; P.foot1Y = 0.085; P.foot1Pitch = 0.38 * lunge;
    P.upperX = 0.06 - 0.08 * crouch + 0.52 * lunge;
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

  /* 被吵醒猛地坐起（主人）：屈膝弹坐并按 IK 踩实蹬起，避免直腿硬翻与穿地 */
  ANIM.wakeJolt = function(ph, P){
    const up = rise(ph, 0.22, 0.78);
    const bolt = bump(ph, 0.0, 0.36);
    const crouch = 1 - up;
    const theta = 1.25 * (1 - rise(ph, 0.10, 0.64));
    P.riseActive = 1;
    P.riseTheta = theta;
    P.riseHipY = 0.18 + 0.66 * up;
    P.riseHipZ = -0.64 * (1 - rise(ph, 0.14, 0.74));
    P.lie = clamp(theta / (Math.PI * 0.48), 0, 1);
    P.foot0Z = 0.34 * crouch; P.foot0Y = 0.085; P.foot0Pitch = 0;
    P.foot1Z = 0.18 * crouch; P.foot1Y = 0.085; P.foot1Pitch = 0.20 * bump(ph, 0.22, 0.72);
    P.upperX = 0.06 - 0.14 * bolt + 0.62 * bump(ph, 0.06, 0.74);
    P.arm0x = -0.10 - 1.05 * bolt;
    P.arm1x = -0.10 - 1.05 * bolt;
    P.arm0z = -0.06 - 0.22 * bolt;
    P.arm1z = 0.06 + 0.22 * bolt;
    P.grip0 = 0.6 * bolt; P.grip1 = 0.6 * bolt;
    P.headX = -0.26 * bolt + 0.20 * crouch;
    P.headY = Math.sin(ph * TAU3 * 2) * 0.14 * crouch;
    P.jaw = Math.max(P.jaw, 0.60 * bolt);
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

  /* 焦尸：平躺贴地，双臂外展屈肘放平（不再交叉穿胸），膝盖微屈脚跟贴地 */
  ANIM.charred = function(ph, P){
    P.char = 1;
    P.lie = 1;
    P.upperX = -0.02;
    P.headX = -0.06;
    P.headZ = 0.16;
    P.jaw = 0.14;
    P.leg0x = -0.44; P.leg1x = -0.26;
    P.knee0 = 0.88;  P.knee1 = 0.52;
    P.ankle0 = 0.72; P.ankle1 = 0.32;
    P.leg0z = -0.20; P.leg1z = 0.24;
    P.arm0x = -0.04; P.arm1x = -0.04;
    P.arm0z = -1.15; P.arm1z = 1.25;
    P.elbow0 = 0.12; P.elbow1 = 0.14;
    setHand(P, 0, -0.44, 0.06, -1.12, 1);
    setHand(P, 1, 0.46, 0.06, -1.28, 1);
    P.grip0 = 0.9; P.grip1 = 0.9;
  };

  /* 被炸飞：绕质心整圈翻滚 + 四肢张开（preview 里原地空中翻滚不插地） */
  ANIM.launched = function(ph, P){
    P.air = 1;
    P.airSpin = ph * TAU3 * 1.4;
    P.airZ = 0.45 + Math.abs(Math.sin(ph * Math.PI)) * 0.65;
    P.arm0x = -1.25; P.arm1x = -1.25;
    P.elbow0 = 0.72; P.elbow1 = 0.72;
    P.arm0z = -0.85; P.arm1z = 0.85;
    P.leg0x = -0.45; P.leg1x = 0.25;
    P.knee0 = 0.85;  P.knee1 = 0.65;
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

  /* 现场清扫（推扫贴地 → 抬帚回拉）：供市政工人清理事故现场及展厅预览 */
  ANIM.sweep = function(ph, P, t, side){
    const s = side < 0 ? -1 : 1;
    const stroke = ph < 0.58;
    const v = stroke ? ease(ph / 0.58) : ease((ph - 0.58) / 0.42);
    const power = stroke ? Math.sin(v * Math.PI) : 0;
    const retLift = stroke ? 0 : Math.sin(v * Math.PI);
    const sweepX = stroke ? s * (0.36 - 0.70 * v) : s * (-0.34 + 0.70 * v);
    const sweepZ = stroke ? (0.44 + 0.24 * v) : (0.68 - 0.24 * v);
    const shiftZ = stroke ? (-0.02 + 0.09 * v) : (0.07 - 0.09 * v);

    P.mop = 1; P.mopMode = 2;
    P.mopHx = sweepX; P.mopHy = 0.095 * retLift; P.mopHz = sweepZ;
    P.mopGx = sweepX * 0.28;
    P.mopGy = 1.09 - 0.05 * power + 0.04 * retLift;
    P.mopGz = 0.26 + 0.07 * power;
    P.mopSide = s;

    P.riseActive = 1;
    P.riseTheta = 0;
    P.riseHipY = 0.775 - 0.03 * power;
    P.riseHipZ = shiftZ;
    const lead = s > 0 ? 0 : 1, trail = 1 - lead;
    setFoot(P, lead, 0.18 - shiftZ, 0.085, 0);
    setFoot(P, trail, -0.20 - shiftZ, 0.085, 0.22 * power);

    P.upperX = 0.26 + 0.18 * power;
    P.twist = sweepX * 0.85;
    P.upperZ = -sweepX * 0.16;
    P.headX = 0.42 + 0.08 * power - 0.10 * retLift;
    P.headY = sweepX * 0.55;
    P.grip0 = 0.9; P.grip1 = 0.9;
  };

  /* 8 字推拉拖地（停步擦污迹用）：错步屈膝、双手高低握杆、俯身低头随拖把头移动 */
  function mopScrubPose(t, P, side){
    const s = side < 0 ? -1 : 1;
    const w = t * 3.7;
    const lat = Math.sin(w);
    const push = Math.sin(w * 2);
    const microLift = bump((t * 0.31) % 1, 0.86, 0.98) * 0.065;
    const hx = 0.27 * lat;
    const hz = 0.56 + 0.14 * push;
    const shiftZ = 0.045 * push;

    P.mop = 1; P.mopMode = 1;
    P.mopHx = hx; P.mopHy = microLift; P.mopHz = hz;
    P.mopGx = s * 0.08 + 0.10 * lat;
    P.mopGy = 1.08 - 0.05 * push + 0.03 * microLift;
    P.mopGz = 0.27 + 0.06 * push;
    P.mopSide = s;

    P.riseActive = 1;
    P.riseTheta = 0;
    P.riseHipY = 0.79 - 0.025 * Math.max(0, push);
    P.riseHipZ = shiftZ;
    const lead = s > 0 ? 0 : 1, trail = 1 - lead;
    setFoot(P, lead, 0.16 - shiftZ, 0.085, 0);
    setFoot(P, trail, -0.17 - shiftZ, 0.085, 0.14 * Math.max(0, push));

    P.upperX = 0.28 + 0.11 * push;
    P.twist = s * 0.08 + 0.24 * lat;
    P.upperZ = -0.06 * lat;
    P.headX = 0.44 - 0.05 * push;
    P.headY = 0.28 * lat;
    P.grip0 = 0.88; P.grip1 = 0.88;
  }

  /* =========================================================
     多样化起身动作：通过 riseActive 交由骨架按根空间髋高、
     错步双足 IK 与贴地手部 IK 求解，避免木板翻竖和膝盖硬切。
     side = ±1 控制左右镜像（哪只手撑地、哪条腿先踩实）。
     ========================================================= */
  function setHand(P, i, x, y, z, w){
    if (i === 0){ P.hand0X = x; P.hand0Y = y; P.hand0Z = z; P.hand0W = w; }
    else { P.hand1X = x; P.hand1Y = y; P.hand1Z = z; P.hand1W = w; }
  }
  function setFoot(P, i, z, y, pitch){
    if (i === 0){ P.foot0Z = z; P.foot0Y = y; P.foot0Pitch = pitch; }
    else { P.foot1Z = z; P.foot1Y = y; P.foot1Pitch = pitch; }
  }

  /* 1) 标准撑地起身：微侧滚卷身 → 收腿单/双手按地推臀 → 错步深蹲蹬起 → 拍灰站稳 */
  ANIM.getUp = function(ph, P, t, side){
    const s = side < 0 ? -1 : 1;
    const lead = s > 0 ? 1 : 0, trail = 1 - lead;
    const tuck = rise(ph, 0.02, 0.34);
    const push = rise(ph, 0.28, 0.66);
    const stand = rise(ph, 0.58, 0.94);
    const settle = fall(ph, 0.80, 1.0);
    const theta = 1.50 * (1 - rise(ph, 0.08, 0.46) * 0.68 - rise(ph, 0.44, 0.86) * 0.32);
    const hipY = 0.155 + 0.145 * rise(ph, 0.16, 0.44) + 0.24 * rise(ph, 0.40, 0.72) + 0.30 * rise(ph, 0.66, 0.96);
    const hipZ = -0.84 * (1 - rise(ph, 0.18, 0.56) * 0.58 - rise(ph, 0.52, 0.90) * 0.42);
    P.riseActive = 1;
    P.riseTheta = theta;
    P.riseHipY = hipY;
    P.riseHipZ = hipZ;
    P.lie = clamp(theta / (Math.PI * 0.48), 0, 1);

    const rollBell = bump(ph, 0.04, 0.62);
    P.roll = s * 0.24 * rollBell;
    P.twist = s * (0.30 * bump(ph, 0.08, 0.58) - 0.08 * bump(ph, 0.62, 0.92));
    P.upperX = 0.10 * (1 - stand) + 0.82 * bump(ph, 0.06, 0.68) + 0.42 * bump(ph, 0.36, 0.88);
    P.upperZ = -s * 0.11 * rollBell;
    P.headX = 0.26 * bump(ph, 0.05, 0.72) - 0.08 * bump(ph, 0.74, 0.96);
    P.headY = -s * 0.22 * bump(ph, 0.08, 0.56);
    P.headZ = -s * 0.10 * rollBell;
    P.jaw = 0.14 * bump(ph, 0.15, 0.65);
    P.lid = Math.max(P.lid, 0.32 * bump(ph, 0.0, 0.32));

    // 主支撑脚先收回踩实，后脚半屈跟进蹬地，起立时回正到双脚并立
    const leadZ = 0.72 * (1 - tuck) + 0.16 * tuck * (1 - stand);
    const trailZ = 0.74 * (1 - rise(ph, 0.16, 0.50)) - 0.18 * bump(ph, 0.34, 0.86);
    const trailLift = 0.032 * bump(ph, 0.42, 0.84);
    setFoot(P, lead, leadZ, 0.085, 0.05 * bump(ph, 0.30, 0.76));
    setFoot(P, trail, trailZ, 0.085 + trailLift, 0.42 * bump(ph, 0.40, 0.86));

    // 主撑手先在身侧后方按地，随后前移推离地面；另一手顺势按地/撑膝，末尾轻拍大腿
    const pushW = rise(ph, 0.06, 0.22) * fall(ph, 0.54, 0.72);
    const offW = rise(ph, 0.24, 0.38) * fall(ph, 0.62, 0.78);
    setHand(P, lead, s * 0.33, 0.045, hipZ - 0.22 * (1 - push) + 0.22 * push, pushW);
    setHand(P, trail, -s * (0.24 - 0.06 * push), 0.05 + 0.28 * rise(ph, 0.44, 0.66), hipZ + 0.26, offW);

    const dust = bump(ph, 0.80, 0.98);
    const freeArm = -0.32 * settle - 0.24 * dust;
    if (lead === 1){
      P.arm1x = freeArm; P.arm1z = 0.24 * settle; P.elbow1 = 0.45 * settle + 0.55 * dust;
      P.arm0x = -0.20 * settle; P.arm0z = -0.22 * settle; P.elbow0 = 0.35 * settle;
    } else {
      P.arm0x = freeArm; P.arm0z = -0.24 * settle; P.elbow0 = 0.45 * settle + 0.55 * dust;
      P.arm1x = -0.20 * settle; P.arm1z = 0.22 * settle; P.elbow1 = 0.35 * settle;
    }
    P.grip0 = 0.25 * offW; P.grip1 = 0.25 * pushW;
  };

  /* 2) 慌张连滚带爬快起：受惊侧翻 → 手脚并用短跑起跑蹲撑 → 低重心抢步冲出 */
  ANIM.getUpScramble = function(ph, P, t, side){
    const s = side < 0 ? -1 : 1;
    const lead = s > 0 ? 1 : 0, trail = 1 - lead;
    const rollK = bump(ph, 0.0, 0.52);
    const sprint = rise(ph, 0.24, 0.58);
    const launch = rise(ph, 0.54, 0.94);
    const theta = 1.50 * (1 - rise(ph, 0.04, 0.38) * 0.76 - rise(ph, 0.36, 0.76) * 0.24);
    const hipY = 0.155 + 0.185 * rise(ph, 0.12, 0.38) + 0.22 * rise(ph, 0.36, 0.66) + 0.26 * rise(ph, 0.64, 0.96);
    const hipZ = -0.84 * (1 - rise(ph, 0.12, 0.48) * 0.65 - rise(ph, 0.46, 0.86) * 0.35);
    P.riseActive = 1;
    P.riseTheta = theta;
    P.riseHipY = hipY;
    P.riseHipZ = hipZ;
    P.lie = clamp(theta / (Math.PI * 0.48), 0, 1);

    P.roll = s * 0.42 * rollK - s * 0.08 * bump(ph, 0.60, 0.90);
    P.twist = s * (0.46 * rollK - 0.18 * bump(ph, 0.54, 0.88));
    P.upperX = 0.12 + 0.98 * bump(ph, 0.08, 0.72) + 0.26 * rise(ph, 0.58, 0.92) * fall(ph, 0.88, 1.0);
    P.upperZ = -s * 0.16 * rollK;
    P.headX = -0.14 * bump(ph, 0.18, 0.78) + 0.10 * bump(ph, 0.0, 0.24);
    P.headY = -s * 0.30 * rollK + Math.sin(ph * TAU3 * 2.5) * 0.10 * bump(ph, 0.2, 0.8);
    P.headZ = s * 0.14 * rollK;
    P.jaw = 0.52 * bump(ph, 0.0, 0.68) + 0.16;
    P.lid = 0.08;

    const tuck = rise(ph, 0.04, 0.32);
    const leadZ = 0.72 * (1 - tuck) + 0.22 * tuck * (1 - launch);
    const trailZ = 0.74 * (1 - rise(ph, 0.12, 0.42)) - 0.24 * bump(ph, 0.28, 0.84);
    setFoot(P, lead, leadZ, 0.085, 0.12 * bump(ph, 0.26, 0.72));
    setFoot(P, trail, trailZ, 0.085 + 0.042 * bump(ph, 0.32, 0.82), 0.58 * bump(ph, 0.30, 0.84));

    // 双手前扑按地像短跑起跑器，推地后直接架肘护胸起跑
    const plantL = rise(ph, 0.08, 0.22) * fall(ph, 0.48, 0.64);
    const plantT = rise(ph, 0.18, 0.30) * fall(ph, 0.52, 0.68);
    setHand(P, lead, s * 0.28, 0.042, hipZ + 0.34 * sprint - 0.12 * (1 - sprint), plantL);
    setHand(P, trail, -s * 0.24, 0.042, hipZ + 0.40 * sprint, plantT);

    const runReady = rise(ph, 0.56, 0.84) * fall(ph, 0.88, 1.0);
    P.arm0x = -0.35 * runReady; P.arm1x = -0.35 * runReady;
    P.arm0z = -0.26 * runReady; P.arm1z = 0.26 * runReady;
    P.elbow0 = 1.15 * runReady; P.elbow1 = 1.15 * runReady;
    P.arm0y = 0.40 * bump(ph, 0.10, 0.72); P.arm1y = 0.40 * bump(ph, 0.10, 0.72);
    P.grip0 = 0.6 * runReady; P.grip1 = 0.6 * runReady;
  };

  /* 3) 扶膝慢起（老人/虚弱/熏晕醒来）：沉重侧翻 → 手撑地再扶膝艰难顶起 → 捂腰摇头缓神 */
  ANIM.getUpSlow = function(ph, P, t, side){
    const s = side < 0 ? -1 : 1;
    const lead = s > 0 ? 1 : 0, trail = 1 - lead;
    const rollK = bump(ph, 0.06, 0.58);
    const kneePush = bump(ph, 0.34, 0.76);
    const strain = Math.sin(ph * TAU3 * 7) * 0.018 * bump(ph, 0.36, 0.74);
    const theta = 1.50 * (1 - rise(ph, 0.12, 0.50) * 0.62 - rise(ph, 0.50, 0.88) * 0.38);
    const hipY = 0.155 + 0.12 * rise(ph, 0.20, 0.48) + 0.24 * rise(ph, 0.46, 0.76) + 0.315 * rise(ph, 0.72, 0.96);
    const hipZ = -0.84 * (1 - rise(ph, 0.22, 0.58) * 0.52 - rise(ph, 0.54, 0.90) * 0.48);
    P.riseActive = 1;
    P.riseTheta = theta;
    P.riseHipY = hipY;
    P.riseHipZ = hipZ;
    P.lie = clamp(theta / (Math.PI * 0.48), 0, 1);

    P.roll = s * 0.28 * rollK + strain;
    P.twist = s * 0.28 * rollK - s * 0.16 * bump(ph, 0.74, 0.96);
    P.upperX = 0.14 * (1 - rise(ph, 0.75, 0.98)) + 0.88 * bump(ph, 0.14, 0.78) + 0.28 * bump(ph, 0.56, 0.90);
    P.upperZ = -s * 0.10 * rollK + strain * 1.4;
    P.headX = 0.34 * bump(ph, 0.10, 0.80) - 0.05 * bump(ph, 0.82, 0.98);
    P.headY = Math.sin(ph * TAU3 * 2.0) * 0.18 * bump(ph, 0.76, 0.98) - s * 0.18 * rollK;
    P.headZ = s * 0.16 * bump(ph, 0.04, 0.64);
    P.lid = Math.max(P.lid, 0.58 * fall(ph, 0.16, 0.64) + 0.25 * bump(ph, 0.45, 0.80));
    P.jaw = 0.26 * bump(ph, 0.24, 0.74);

    const tuck = rise(ph, 0.08, 0.40);
    const stand = rise(ph, 0.68, 0.96);
    const leadZ = 0.72 * (1 - tuck) + 0.18 * tuck * (1 - stand);
    const trailZ = 0.74 * (1 - rise(ph, 0.24, 0.56)) - 0.16 * bump(ph, 0.40, 0.88);
    setFoot(P, lead, leadZ, 0.085, 0.04 * kneePush);
    setFoot(P, trail, trailZ, 0.085 + 0.025 * bump(ph, 0.48, 0.86), 0.34 * bump(ph, 0.44, 0.88));

    // 主手先撑地，再移到前膝盖借力顶起；另一手辅助按膝，起身后扶一下腰
    const groundW = rise(ph, 0.10, 0.26) * fall(ph, 0.44, 0.58);
    const kneeW = rise(ph, 0.42, 0.56) * fall(ph, 0.74, 0.86);
    const braceW = Math.max(groundW, kneeW);
    const kx = s * (0.34 * (1 - kneeW) + 0.14 * kneeW);
    const ky = 0.045 * (1 - kneeW) + (0.36 + 0.16 * rise(ph, 0.54, 0.78)) * kneeW;
    const kz = hipZ - 0.20 * (1 - kneeW) + 0.24 * kneeW;
    setHand(P, lead, kx, ky, kz, braceW);
    setHand(P, trail, -s * 0.14, 0.34 + 0.18 * rise(ph, 0.50, 0.78), hipZ + 0.24,
      rise(ph, 0.36, 0.48) * fall(ph, 0.70, 0.84));

    // 末尾单手扶腰
    const rub = bump(ph, 0.76, 0.98);
    if (lead === 1){
      P.arm1x = 0.42 * rub; P.arm1z = 0.32 * rub; P.elbow1 = 1.45 * rub;
      P.arm0x = -0.15 * (1 - stand); P.arm0z = -0.16 * (1 - stand); P.elbow0 = 0.32;
    } else {
      P.arm0x = 0.42 * rub; P.arm0z = -0.32 * rub; P.elbow0 = 1.45 * rub;
      P.arm1x = -0.15 * (1 - stand); P.arm1z = 0.16 * (1 - stand); P.elbow1 = 0.32;
    }
    P.grip0 = 0.35 * kneePush; P.grip1 = 0.35 * braceW;
  };

  /* 4) 利落翻身跃起（暴怒/追兵/警察/运动型）：快速收腿 → 单手猛撑蹬起 → 握拳冲锋架势 */
  ANIM.getUpKip = function(ph, P, t, side){
    const s = side < 0 ? -1 : 1;
    const lead = s > 0 ? 1 : 0, trail = 1 - lead;
    const snap = rise(ph, 0.06, 0.42);
    const spring = rise(ph, 0.38, 0.80);
    const theta = 1.50 * (1 - rise(ph, 0.04, 0.34) * 0.74 - rise(ph, 0.32, 0.68) * 0.26);
    const hipY = 0.155 + 0.215 * rise(ph, 0.10, 0.36) + 0.47 * rise(ph, 0.34, 0.74) - 0.04 * bump(ph, 0.74, 0.94);
    const hipZ = -0.84 * (1 - rise(ph, 0.10, 0.44) * 0.68 - rise(ph, 0.42, 0.78) * 0.32);
    P.riseActive = 1;
    P.riseTheta = theta;
    P.riseHipY = hipY;
    P.riseHipZ = hipZ;
    P.lie = clamp(theta / (Math.PI * 0.48), 0, 1);

    const twistBell = bump(ph, 0.04, 0.56);
    P.roll = s * 0.26 * twistBell;
    P.twist = s * 0.38 * twistBell - s * 0.14 * bump(ph, 0.56, 0.90);
    P.upperX = 0.85 * bump(ph, 0.06, 0.62) + 0.28 * bump(ph, 0.58, 0.96);
    P.headX = -0.16 * bump(ph, 0.24, 0.92);
    P.headY = -s * 0.20 * twistBell;
    P.jaw = 0.36 * bump(ph, 0.12, 0.84);
    P.lid = 0.14;

    const leadZ = 0.72 * (1 - snap) + 0.20 * snap * (1 - spring);
    const trailZ = 0.74 * (1 - rise(ph, 0.10, 0.38)) - 0.22 * bump(ph, 0.24, 0.80);
    setFoot(P, lead, leadZ, 0.085, 0.08 * bump(ph, 0.24, 0.68));
    setFoot(P, trail, trailZ, 0.085 + 0.045 * bump(ph, 0.30, 0.74), 0.52 * bump(ph, 0.28, 0.76));

    // 只用主手干脆一撑，另一手直接握拳甩出维持平衡并摆出追击姿势
    const pushW = rise(ph, 0.06, 0.18) * fall(ph, 0.42, 0.56);
    setHand(P, lead, s * 0.34, 0.045, hipZ - 0.14 + 0.30 * snap, pushW);
    setHand(P, trail, 0, 0, 0, 0);

    const ready = rise(ph, 0.44, 0.78) * fall(ph, 0.88, 1.0);
    const counter = bump(ph, 0.12, 0.58);
    if (lead === 1){
      P.arm0x = -0.85 * counter - 0.48 * ready; P.arm0z = -0.45 * counter - 0.22 * ready; P.elbow0 = 0.95 * (counter + ready);
      P.arm1x = -0.42 * ready; P.arm1z = 0.22 * ready; P.elbow1 = 0.92 * ready;
    } else {
      P.arm1x = -0.85 * counter - 0.48 * ready; P.arm1z = 0.45 * counter + 0.22 * ready; P.elbow1 = 0.95 * (counter + ready);
      P.arm0x = -0.42 * ready; P.arm0z = -0.22 * ready; P.elbow0 = 0.92 * ready;
    }
    P.grip0 = 0.9; P.grip1 = 0.9;
  };

  /* 5) 跪坐撑起（衔接 poopBuried 阶段二跪坐 → 站起逃亡/追杀）：直接前压重心起身，不回躺 */
  ANIM.getUpKneel = function(ph, P, t, side){
    const s = side < 0 ? -1 : 1;
    const lead = s > 0 ? 1 : 0, trail = 1 - lead;
    const shift = rise(ph, 0.0, 0.42);
    const stand = rise(ph, 0.34, 0.88);
    const theta = 0.42 * (1 - rise(ph, 0.04, 0.64));
    const hipY = 0.47 + 0.37 * stand;
    const hipZ = -0.22 * (1 - rise(ph, 0.06, 0.72));
    P.riseActive = 1;
    P.riseTheta = theta;
    P.riseHipY = hipY;
    P.riseHipZ = hipZ;
    P.lie = clamp(theta / (Math.PI * 0.48), 0, 1);

    P.roll = s * 0.16 * bump(ph, 0.06, 0.68);
    P.twist = s * 0.20 * bump(ph, 0.10, 0.64);
    P.upperX = 0.30 * (1 - stand) + 0.62 * bump(ph, 0.08, 0.68);
    P.headX = 0.24 * bump(ph, 0.04, 0.72);
    P.headZ = -s * 0.14 * bump(ph, 0.10, 0.76);
    P.lid = Math.max(P.lid, 0.55 * fall(ph, 0.30, 0.85));
    P.jaw = 0.38 * bump(ph, 0.10, 0.78);

    const leadZ = 0.20 * (1 - stand);
    const trailZ = -0.18 * bump(ph, 0.14, 0.82);
    setFoot(P, lead, leadZ, 0.085, 0.06 * bump(ph, 0.10, 0.64));
    setFoot(P, trail, trailZ, 0.085 + 0.03 * bump(ph, 0.22, 0.78), 0.44 * bump(ph, 0.18, 0.78));

    // 主手撑膝/地借力，另一手顺势前撑地面防穿地，站起时嫌弃地甩开两手
    const pushW = rise(ph, 0.04, 0.18) * fall(ph, 0.46, 0.64);
    const offW = rise(ph, 0.06, 0.22) * fall(ph, 0.40, 0.56);
    setHand(P, lead, s * 0.16, 0.34 + 0.16 * shift, hipZ + 0.24, pushW);
    setHand(P, trail, -s * 0.26, 0.055, hipZ + 0.28, offW);

    const shake = Math.sin(ph * TAU3 * 4) * 0.20 * bump(ph, 0.56, 0.96);
    const fling = bump(ph, 0.52, 0.98);
    const earlyBend = fall(ph, 0.42, 0.60);
    P.arm0x = -0.68 * fling - 0.32 * earlyBend; P.arm1x = -0.68 * fling - 0.32 * earlyBend;
    P.arm0z = -0.58 * fling - 0.24 * earlyBend + shake; P.arm1z = 0.58 * fling + 0.24 * earlyBend - shake;
    P.elbow0 = 1.15 * fling + 0.72 * earlyBend; P.elbow1 = 1.15 * fling + 0.72 * earlyBend;
  };
  /* 行进中以视线变化为主，停下后才会挠头、扶帽。 */
  const IDLE_WALK  = ['lookAround', 'survey', 'phoneCheck', 'lookAround'];
  const IDLE_STAND = ['lookAround', 'survey', 'scratchHead', 'shrug', 'adjustHat', 'breathe', 'phoneCheck'];
  // 脚跟着地到脚尖蹬离为支撑相。此时脚相对髋向后走的速度正好抵消根节点前进。
  // 摆动相用端点速度连续的曲线送脚，跑步时缩短支撑相、增加腾空和屈膝。
  function footPath(out,phase,length,run,weight,grade){
    const u=phase/TAU3%1,duty=.586-.266*run;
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
      // 离地后先折膝收脚跟，脚尖朝下经过身后，再向前送膝、回勾脚尖。
      pitch+=run*(.42*bump(v,0,.62)+.24*bump(v,.15,.74));
      lift=arc*arc*(.083+.143*run+.14*Math.abs(grade))*(1.14-.38*v+run*(.56-1.17*v))*weight;
    }
    // 快跑时落点收回髋下，步长留给后蹬。整个周期平移同一距离以保留贴地速度。
    z-=run*weight*length*.078;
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
  // 按已有坐垫髋高解算膝踝。矮个子够不到地时小腿自然下垂，避免大腿扎入座面。
  function seatedLeg(q,scale,side,hip=Passengers.seatedHip/scale){
    const hanging=Math.max(0,hip-.493);
    q.pitch=Math.min(.164,hanging*1.11);
    q.z=.395+(side?.021:-.016)-Math.min(.068,.47*hanging);
    q.y=Math.max(.086,hip-.388);
    solveLeg(q,hip);
    return q;
  }
  // 在 pose 倾角为 -theta、根空间髋高为 hipY 时反解腿部，使脚掌（含脚尖/足跟）稳定落在根空间地面。
  function solveLegInPose(q,hipY,theta,footZ,footY,footPitch){
    const toeClear = 0.085 * Math.cos(footPitch) + Math.max(0.176 * Math.sin(footPitch), -0.098 * Math.sin(footPitch));
    const effY = Math.max(footY, toeClear + 0.008);
    const c=Math.cos(theta),s=Math.sin(theta),h=hipY-effY;
    const dy=h*c+footZ*s,dz=-h*s+footZ*c;
    const d=clamp(Math.hypot(dy,dz),.19,.750);
    const k=d/(Math.hypot(dy,dz)||1);
    const y=dy*k,z=dz*k;
    q.knee=Math.acos(clamp((y*y+z*z-.384**2-.37**2)/(2*.384*.37),-1,1));
    q.thigh=-Math.atan2(z,y)-Math.atan2(.37*Math.sin(q.knee),.384+.37*Math.cos(q.knee));
    q.ankle=footPitch+theta-q.thigh-q.knee;
  }
  // 临近伸直时逆解对腿长极敏感。提前平滑压低髋部，避免在双脚腾空时突然换边锁膝。
  function easeLimit(height,limit,margin){
    const near=Math.max(0,margin-Math.abs(height-limit));
    return Math.min(height,limit)-near*near/(4*margin);
  }
  function gaitPose(left,right,phase,length,run,weight,grade,duck){
    footPath(left,phase,length,run,weight,grade);
    footPath(right,phase+Math.PI,length,run,weight,grade);
    const walkDrop=.026+.019*Math.cos(phase*2-.42);
    const runDrop=.049+.043*Math.cos(phase*2-1.77);
    const height=.832-weight*(walkDrop+(runDrop-walkDrop)*run)-duck-.065*Math.abs(grade);
    const margin=.058*run*weight;
    const hip=margin>0?easeLimit(height,easeLimit(left.limit,right.limit,margin),margin):
      Math.min(left.limit,right.limit,height);
    solveLeg(left,hip);solveLeg(right,hip);
    return hip;
  }

  return {rise, fall, bump, ACTIONS, ACT, SEQ_PUBLIC, PET_POSE, SEQ_OWNER, ANIM, IDLE_WALK, IDLE_STAND, gaitPose, solveLeg, seatedLeg, solveLegInPose, mopScrubPose};
})();
