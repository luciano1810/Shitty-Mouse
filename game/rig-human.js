/* =========================================================
   RIGHUMAN —— 人 / 主人：1.72 高，肤色衣服头发帽子眼镜围裙挎包
   ---------------------------------------------------------
   只摆姿态，不写模拟数据；group 的位置与 rotation.y 由 game3d 负责。

   足底按行程接地，膝盖由两段腿长反解。手、手持物和前臂一起绕肘关节转动。
     · 眼皮：每只眼前面一片肤色薄片，眨眼时从上往下盖住眼球；
     · 下颌：嘴和下巴单独一个转轴，喊叫/打哈欠/说话时能张开；
     · 手指：右手掌前端三根短指 + 一根拇指单独成网格，握手机/手电/拖把时收拢；
     · 肩：两臂的 pivot 可以整体上顶，做耸肩。

   动作层的写法：每帧先把「基础姿态」（走路摆臂、发怒、逃跑、躺下…）
   算进一个复用对象 P，再把当前动作叠加成同一套通道，最后每个关节
   用 RIG.damp 逼近目标值——这样切动作、切状态都不会瞬跳。
   ========================================================= */
const RIGHUMAN = (function(){
  const R = RIG;
  const { V3, Q4, M4, TAU3, clamp, num, hexOf, colorOf, cachedGeo,
          boxG, sphG, sphCapG, cylG, coneG, torusG,
          addPart, addSeg, bake, meshOf, skinOf,
          matBody, matCloth, matMetal, matGloss, matGlow, matSteam,
          makeModel, shadeHex, damp, pulse, rand, idleScheduler, blink,
          lag1, wrapPi } = R;


  /* =========================================================
     人：1.72 高；肤色 / 衣服 / 头发 / 帽子 / 眼镜 / 围裙 / 挎包
     ========================================================= */

  const SKIN_TONES = ['#ebbFA0', '#dbae8e', '#c79a76', '#f2cfb4', '#ad825e'];
  const OWNER_SHIRTS = ['#4b72ad', '#85589e', '#4b8f63', '#c97848', '#3c7a8c'];

  function ownerLook(o){
    const id = Math.abs((o && o.houseId) | 0) || 0;
    const bald = id % 7 === 3;
    return {
      seed: o?.seed??id*37+11,
      skin: id % 2 ? '#b08868' : '#c09a7a',
      shirt: OWNER_SHIRTS[id % OWNER_SHIRTS.length],
      pants: '#2f2b3a',
      hair: bald ? '#6a5c50' : '#33292a',
      hairStyle: bald ? 'bald' : 'short',
      glasses: id % 4 === 1,
      bag: false,
      apron: false,
      stripes: true,
      shoe: '#8a6a52',
      scale: o?.scale||1.04
    };
  }

  /* 脖子高度：头部所有部件都以「脖子转轴」为局部原点烘焙。
     以前头的转轴在髋部，点头会把整颗头甩出去半米，看着像骨折。 */
  const NECK_Y = 0.615;

  /* ---------------- 动作小工具 ---------------- */

  function ease(k){ k = k < 0 ? 0 : (k > 1 ? 1 : k); return k * k * (3 - 2 * k); }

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

  /* =========================================================
     建模：1.72 高；肤色 / 衣服 / 头发 / 帽子 / 眼镜 / 围裙 / 挎包
     ========================================================= */

  /* 通道名表：每帧按下标取值，避免在 update 里拼字符串产生垃圾 */
  const LX = ['leg0x', 'leg1x'], LZ = ['leg0z', 'leg1z'];
  const AX = ['arm0x', 'arm1x'], AZ = ['arm0z', 'arm1z'], AY = ['arm0y', 'arm1y'];

  /* 行进中以视线变化为主，停下后才会挠头、扶帽。 */
  const IDLE_WALK  = ['lookAround', 'survey', 'phoneCheck', 'lookAround'];
  const IDLE_STAND = ['lookAround', 'survey', 'scratchHead', 'shrug', 'adjustHat', 'breathe', 'phoneCheck'];

  /* 关节逼近速率：四肢快一点（跑起来跟得上），躯干/整体慢一点（有重量） */
  const R_LIMB = 24, R_TORSO = 12, R_HEAD = 16, R_POSE = 12;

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

  let instSeq = 0;   // 实例序号：错开眨眼与待机小动作的相位

  let _sharedSleepZTex = null;
  function getSleepZTex(){
    if (_sharedSleepZTex) return _sharedSleepZTex;
    const zc = canvas3(256, 128), zg = zc.getContext('2d');
    zg.clearRect(0, 0, 256, 128);
    zg.font = '700 64px -apple-system, "PingFang SC", sans-serif';
    zg.textAlign = 'center'; zg.textBaseline = 'middle';
    zg.fillStyle = 'rgba(190,210,240,.9)';
    zg.fillText('z Z z', 128, 66);
    _sharedSleepZTex = new THREE.CanvasTexture(zc);
    _sharedSleepZTex.encoding = THREE.sRGBEncoding;
    return _sharedSleepZTex;
  }

  function buildHuman(look, opts){
    look = look || {};
    opts = opts || {};
    const owner = !!opts.owner;
    const S = clamp(num(look.scale, 1), 0.7, 1.3);
    const seed = look.seed??(((instSeq = (instSeq + 1) % 61) * 37) + 11);
    const seedOff = rand(seed + 1) * 4.0;

    const skin = hexOf(look.skin, '#c8a184');
    const shirt = hexOf(look.shirt, '#6a6a7a');
    const pants = hexOf(look.pants, '#3a3540');
    const hair = hexOf(look.hair, '#2b2320');
    const shoe = hexOf(look.shoe, '#2a2622');
    const style = look.hairStyle || 'short';
    const hatColor = look.hat || look.hatColor || '#4a4a4a';
    const glasses = !!look.glasses;
    const apron = !!look.apron;
    const bag = !!look.bag;
    const stripes = !!look.stripes;
    const phoneUser = !!look.phone;

    /* ---------- 新外观字段（旧 look 缺字段时全部有默认） ---------- */
    const GW = clamp(num(look.girth, 1), 0.72, 1.42);        // 胖瘦
    const topKind = look.top || (stripes ? 'shirt' : (apron ? 'apron' : 'tee'));
    const pattern = look.pattern || (stripes ? 'stripe' : 'solid');
    const patCol = hexOf(look.patternColor, '#e8e0d0');
    const accent = hexOf(look.accent, '#d8d0c0');
    const bagCol = hexOf(look.bagColor, '#6a4c38');
    const hatKind = look.hatKind || (look.hat ? 'cap' : null);
    const maskOn = !!look.mask;
    const maskCol = hexOf(look.maskColor, '#f0ece4');
    const beard = look.beard || null;
    const glassesKind = look.glassesKind || 'square';
    const gait = look.gait || 'normal';
    const swingScale=(gait==='old'?.76:gait==='bouncy'?1.12:1)*(.9+.2*rand(seed+17));
    const restAngle=.06+.08*rand(seed+24);
    const prop = look.prop || (bag ? 'bag' : 'none');
    const umbCol = hexOf(look.umbColor, '#3a4a5a');
    const lseed = (look.seed | 0) || 11;

    /* 每个实例一份衣服材质：湿了变深、烧了变黑、着火发光。
       共享材质会把整条街一起染黑，所以这里必须 clone；disposeModel 会回收它。 */
    const loft=FORM3.loft;
    const clothMat = matCloth().clone();
    const finishes=SURFACE3.codes;
    SURFACE3.apply(clothMat,'mixedProp',true);
    clothMat.color.setRGB(1, 1, 1);
    clothMat.emissive = new THREE.Color(0x000000);
    clothMat.emissiveIntensity = 0;

    const root = new THREE.Group();
    const pose = new THREE.Group();
    const bodyParts = [];
    root.add(pose);

    /* ---- 腿：髋部为轴；胖瘦影响粗细，运动服/小孩露小腿 ---- */
    const legW = 0.92 + 0.16 * GW;
    const legGap = 0.092 * (0.94 + 0.14 * GW);
    const shorts = topKind === 'jersey' || topKind === 'tee' && gait === 'bouncy';
    const legDefs = [
      { x: -legGap, ph: 0 },
      { x: legGap, ph: Math.PI }
    ];
    const legs = [];
    // 共用同一圈顶点做布褶。阴影烘入褶谷，避免在腿部再套相交的圆柱。
    function garment(rows,sides,power,amount,phase){
      const g=loft('y',rows,sides,power,()=>[1,1,1]);
      const {position:p,color:c}=g.attributes;
      for(let i=0;i<rows.length;i++){
        const [h,rx,rz]=rows[i];
        for(let j=0;j<sides;j++){
          const a=j*TAU3/sides,v=i*sides+j;
          const t=i/(rows.length-1);
          const wave=.6*Math.sin(a*4+phase+h*11)+.4*Math.sin(a*7-h*18-phase);
          const pinch=Math.sin(.76*a+phase+i*2.76)*Math.sin(a*.5);
          const ridge=amount*(.65*wave+.64*pinch)*Math.sin(t*Math.PI);
          p.setXYZ(v,p.getX(v)+Math.cos(a)*rx*ridge,h,p.getZ(v)-Math.sin(a)*rz*ridge);
          const k=.94+1.8*ridge+.046*Math.sin(a*3+.21*i)-.13*(i===0);
          c.setXYZ(v,k,k,k);
        }
      }
      g.computeVertexNormals();
      return g;
    }
    for (const d of legDefs){
      const pivot = new THREE.Group();
      pivot.position.set(d.x, 0.84, 0);
      const parts = [];
      // 股四头肌到膝盖渐收，裤管外缘留出褶量；顶部补髋关节球头，迈步不露缝。
      addPart(parts,garment([
        [-.421,.058,.066,0,-.009],[-.39,.061,.07,0,-.006],[-.367,.062,.068,0,-.003],
        [-.342,.063,.07],[-.317,.063,.073],[-.218,.069,.078,0,.004],
        [-.107,.08,.091,0,.009],[-.036,.086,.097,0,.008],[.036,.079,.083]
      ],14,.86,.028,seedOff+d.ph),pants,0,0,0,0,0,0,legW,1,legW);
      addPart(parts,sphG(1,10,7),pants,0,-.020,0,0,0,0,.078*legW,.062,.082*legW);
      bodyParts.push({ joint: pivot, parts });
      const knee=new THREE.Group(),shin=[];
      knee.position.set(0,-.384,0);pivot.add(knee);
      const shinRows=[[-.39,.043,.051,0,.009],[-.348,.05,.058,0,.014],[-.329,.046,.054,0,.016],
        [-.31,.044,.052,0,.015],[-.23,.048,.056,0,.019],[-.154,.055,.065,0,.019],
        [-.091,.057,.062,0,.01],[-.027,.053,.058],[.018,.054,.063]];
      addPart(shin,shorts?loft('y',shinRows,12):garment(shinRows,12,.88,.034,d.ph),
        shorts?skin:pants,0,0,0,0,0,0,legW,1,legW);
      // 膝关节球帽：屈膝走跑时过渡圆滑，不断裂
      addPart(shin,sphG(1,10,7),shorts?skin:pants,0,.002,.004,0,0,0,.061*legW,.064,.067*legW);
      if(shorts){
        addPart(shin,cylG(.062,.061,.076,12),pants,0,-.037,-.002,0,0,0,legW,1,legW*1.1);
        addPart(shin,cylG(.052,.046,.099,12),'#e8e0d0',0,-.326,-.014,0,0,0,legW,1,legW*1.12);
      }else{
        addPart(shin,cylG(.05,.057,.037,12),shadeHex(pants,.93),0,-.353,-.012,0,0,0,legW,1,legW*1.13);
      }
      const shoeRows=[[-.097,.033,.028,0,-.403],[-.077,.049,.047,0,-.392],
        [-.027,.052,.055,0,-.386],[.024,.051,.049,0,-.392],
        [.079,.057,.034,0,-.404],[.137,.059,.026,0,-.408],
        [.165,.045,.021,0,-.408],[.176,.024,.012,0,-.409]];
      const ankle=new THREE.Group(),foot=[];
      ankle.position.y=-.37;knee.add(ankle);
      addPart(foot,loft('z',shoeRows,10,.73,(i,x,y)=>{
        const k=.89+.18*y+.13*(i===1||i===5)-.21*(i===2);
        return [k,k,k];
      }),shoe,0,.37,0,0,0,0,legW,1,1);
      const sport=shorts||topKind==='hoodie'||topKind==='jersey';
      addPart(foot,loft('z',shoeRows.map(([z,x])=>[z,x+.003,.012,0,-.442+Math.max(0,z-.1)*.16]),10,.49,
        (i,x,y)=>{
          const k=y<-.1?.24:y>.3?.72:1;
          return [k,k,k];
        }),sport?'#c5bdb0':'#332b28',0,.37,0,0,0,0,legW,1,1);
      for(let i=0;i<3;i++){
        const z=.026+i*.018,y=.027-i*.009;
        for(const s of [-1,1])addPart(foot,FORM3.tube([new V3(s*.028*legW,y-.005,z),
          new V3(0,y-.003,.009+z),new V3(-s*.026*legW,y-.014,z+.017)],.0027,4),
          sport?'#efe6d7':shadeHex(shoe,1.6));
      }
      foot[1].finish=finishes.rubber;
      // 踝关节衔接帽，脚踝大幅背屈/跖屈时鞋口与裤脚/袜子不出现黑缝
      addPart(foot,sphG(1,8,6),shorts?'#e8e0d0':shadeHex(pants,.90),0,.006,.004,0,0,0,.044*legW,.046,.048*legW);
      bodyParts.push({ joint: knee, parts: shin });
      bodyParts.push({ joint: ankle, parts: foot });
      pose.add(pivot);
      legs.push({pivot,knee,ankle,x:d.x,ph:d.ph,step:{}});
    }

    /* ---- 上半身：髋部为轴，方便前倾 ---- */
    const upper = new THREE.Group();
    upper.position.y = 0.84;
    pose.add(upper);

    /* 体型：胸宽/肩宽/厚度都跟着 girth 走，远看能分出胖瘦 */
    const TW = 0.30 * (0.90 + 0.12 * GW);
    const TD = 0.19 * (0.90 + 0.16 * GW);
    const SW = 0.362 * (0.88 + 0.16 * GW);
    const armW = 0.90 + 0.16 * GW;
    const front = TD * 0.5 + 0.008;

    /* ---- 骨盆/髋部衔接块（绑在 pose 上）：严格收在衣摆截面之内，迈大步或前倾时腰胯/裆部不露缝也不穿衣摆 ---- */
    const pelvis = [];
    const pelvX = Math.min(legGap + 0.048 * legW, TW * 0.465);
    const pelvZ = Math.min(0.080 * legW, TD * 0.435);
    addPart(pelvis, sphG(1, 12, 8), pants, 0, 0.786, 0, 0, 0, 0, pelvX, 0.066, pelvZ);
    addPart(pelvis, loft('y', [
      [0.742, pelvX * 0.96, pelvZ * 0.96],
      [0.788, pelvX, pelvZ],
      [0.822, TW * 0.445, TD * 0.435]
    ], 14, 0.72), pants);
    bodyParts.push({ joint: pose, parts: pelvis });

    const torso = [];
    const torsoRows=[
      [-.04,TW*.51,TD*.51],[.012,TW*.539,TD*.534],[.068,TW*.51,TD*.516],
      [.151,TW*.495,TD*.53,0,-.004],[.235,TW*.507,TD*.542,0,-.004],
      [.305,SW*.462,TD*.556,0,-.003],[.407,SW*.50,TD*.564,0,-.002],
      [.477,SW*.516,TD*.54],[.511,SW*.486,TD*.508],
      [.535,SW*.41,TD*.447],[.554,SW*.315,TD*.363],[.568,.071,.067]
    ];
    addPart(torso,garment(torsoRows,12,.69,topKind==='suit'?.018:.034,seedOff),shirt);
    // 左右肩窝过渡球面：把躯干肩线柔和包进大臂三角肌，消除手臂与上身之间的竖直暗缝
    for (const s of [-1, 1]){
      addPart(torso, sphG(1, 10, 7), shirt, s * (SW * 0.462), 0.492, 0, 0, 0, -s * 0.14, 0.074 * armW, 0.063, 0.070 * armW);
    }
    function band(y,h,clr,k=1.02){
      let j=1;
      while(j<torsoRows.length-1&&torsoRows[j][0]<y)j++;
      const a=torsoRows[j-1],b=torsoRows[j],u=clamp((y-a[0])/(b[0]-a[0]),0,1);
      const w=(a[1]+(b[1]-a[1])*u)*k,d=(a[2]+(b[2]-a[2])*u)*k;
      addPart(torso,loft('y',[[y-h/2,w,d],[y+h/2,w,d]],12,.64),clr,0,0,-(b[4]||0));
    }
    addPart(torso,loft('y',[[.518,.078,.070],[.566,.058,.059],[.603,.051,.053,0,-.006],
      [.634,.056,.058,0,-.011],[.680,.060,.056,0,-.009]],12,1,(i,x,y)=>{
        const k=.78+.16*Math.abs(x)-.12*(i===0);
        return [k,k,k];
      }),skin);
    addPart(torso,loft('y',[[.526,.104,.084],[.558,.078,.074],[.570,.067,.066]],12),
      shadeHex(shirt,.76),0,0,.003);

    /* ---- 12 类上衣的辨识特征 ---- */
    const darkShirt = shadeHex(shirt, 0.80);
    const lightShirt = shadeHex(shirt, 1.16);

    if (topKind === 'suit'){
      /* 西装：翻领 + 白衬衫 V + 领带 + 扣子 */
      addPart(torso, boxG(0.048, 0.19, 0.018), '#f0ece2', 0, 0.40, front + 0.004);
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.070, 0.20, 0.016), shadeHex(shirt, 1.24),
          s * 0.078, 0.40, front + 0.012, 0, 0, s * 0.34);
      }
      addPart(torso, boxG(0.030, 0.175, 0.012), '#7a2f3a', 0, 0.335, front + 0.020);
      addPart(torso, boxG(0.022, 0.028, 0.014), '#5a2028', 0, 0.248, front + 0.021);
      addPart(torso, boxG(0.026, 0.030, 0.014), shadeHex(accent, 0.8), 0, 0.245, front + 0.021);
      for (let i = 0; i < 2; i++){
        addPart(torso, sphG(0.009, 5, 4), '#2a2a2e', 0.045, 0.16 - i * 0.10, front + 0.010);
      }
      addPart(torso, boxG(0.02, 0.035, 0.006), '#f0ece0', -0.10, 0.30, front + 0.010);
    } else if (topKind === 'hoodie'){
      /* 卫衣：后面的帽子 + 口袋 + 抽绳 + 罗纹下摆 */
      addPart(torso, sphG(1, 8, 6), shadeHex(shirt, 0.92), 0, 0.50, -0.11, 0, 0, 0, 0.19, 0.13, 0.11);
      addPart(torso, boxG(0.20, 0.14, 0.05), shadeHex(shirt, 0.88), 0, 0.10, front + 0.012);
      addPart(torso, boxG(0.205, 0.020, 0.056), shadeHex(shirt, 0.74), 0, 0.035, front + 0.012);
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.012, 0.16, 0.010), '#e8e2d0', s * 0.034, 0.46, front + 0.012);
      }
      band(.002,.055,shadeHex(shirt,.82),1.034);
    } else if (topKind === 'raincoat'){
      /* 雨衣：长下摆、连帽、门襟、扣子；表面更亮（材质 roughness 在 update 里调） */
      addPart(torso,loft('y',[[-.2,TW*.59,TD*.61],[.026,TW*.544,TD*.56],[.06,TW*.513,TD*.52]],12,.65),shirt);
      addPart(torso, boxG(0.030, 0.52, 0.014), shadeHex(shirt, 1.24), 0, 0.24, front + 0.006);
      for (let i = 0; i < 3; i++){
        addPart(torso, sphG(0.011, 5, 4), '#ece6d8', 0.052, 0.34 - i * 0.11, front + 0.012);
      }
      addPart(torso, sphG(1, 8, 6), shadeHex(shirt, 0.94), 0, 0.52, -0.10, 0, 0, 0, 0.20, 0.14, 0.12);
      addPart(torso, boxG(0.26, 0.03, 0.20), shadeHex(shirt, 1.10), 0, 0.05, 0);
    } else if (topKind === 'vest' || topKind === 'reflective'){
      /* 反光背心：亮色前片 + 两道反光条 + 肩带 */
      addPart(torso, boxG(TW * 0.92, 0.34, 0.022), lightShirt, 0, 0.24, front + 0.010);
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.026, 0.34, 0.030), '#3a3f44', s * 0.11, 0.24, front + 0.006);
      }
      for (let i = 0; i < 2; i++){
        addPart(torso, boxG(TW * 0.96, 0.035, 0.026), '#e8f04a', 0, 0.14 + i * 0.14, front + 0.018);
      }
      addPart(torso, boxG(TW * 0.94, 0.28, 0.022), lightShirt, 0, 0.24, -(TD * 0.5 + 0.010));
    } else if (topKind === 'floral'){
      /* 花衬衫：底色 + 一把小碎花，颜色按确定性 hash 撒 */
      for (let i = 0; i < 9; i++){
        const fx = (rand(lseed + i * 37) - 0.5) * TW * 0.82;
        const fy = 0.08 + rand(lseed + i * 71 + 5) * 0.40;
        const fc = ['#f0d8a0', '#e88a9a', '#8ad0b0', '#f0a860', '#c8a0e8'][(rand(lseed + i * 13) * 5) | 0];
        addPart(torso, sphG(0.014, 5, 4), fc, fx, fy, front + 0.008, 0, 0, 0, 1, 1, 0.4);
        addPart(torso, sphG(0.007, 4, 3), '#e8d060', fx, fy, front + 0.014);
      }
    } else if (topKind === 'coat'){
      /* 外套：长下摆 + 大翻领 + 腰带 */
      addPart(torso,loft('y',[[-.18,TW*.61,TD*.63],[.045,TW*.543,TD*.57],[.06,TW*.51,TD*.535]],12,.67),shadeHex(shirt,.96));
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.10, 0.24, 0.020), lightShirt, s * 0.095, 0.38, front + 0.006, 0, 0, s * 0.22);
      }
      band(.055,.036,shadeHex(pants,.7),1.06);
      addPart(torso, boxG(0.036, 0.04, 0.012), '#c8b070', 0, 0.055, front + 0.014);
    } else if (topKind === 'sweater'){
      /* 毛衣：罗纹下摆 + 领口 + 袖口（袖口在手臂上） */
      band(.01,.06,shadeHex(shirt,.8));
      addPart(torso, cylG(0.075, 0.085, 0.055, 8), shadeHex(shirt, 0.86), 0, 0.53, 0.004);
      addPart(torso, boxG(0.022, 0.30, 0.012), shadeHex(shirt, 1.12), 0, 0.22, front + 0.004);
    } else if (topKind === 'uniform'){
      /* 制服：肩章 + 铜扣 + 胸牌 + 立领 */
      addPart(torso, cylG(0.062, 0.070, 0.06, 8), shadeHex(shirt, 1.18), 0, 0.545, 0.004);
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.10, 0.022, 0.05), shadeHex(shirt, 1.30), s * 0.16, 0.535, 0);
        addPart(torso, boxG(0.022, 0.06, 0.012), '#c8a84a', s * 0.10, 0.36, front + 0.008);
      }
      addPart(torso, boxG(0.05, 0.07, 0.010), '#e8d8a0', 0.055, 0.30, front + 0.010);
      addPart(torso, boxG(0.020, 0.30, 0.012), shadeHex(shirt, 1.24), 0, 0.22, front + 0.004);
      for (let i = 0; i < 3; i++){
        addPart(torso, sphG(0.009, 5, 4), '#c8b070', 0.03, 0.36 - i * 0.10, front + 0.012);
      }
    } else if (topKind === 'jersey'){
      /* 运动服：侧边条纹 + 号码牌 + 短袖（手臂上） */
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.030, 0.32, TD * 1.04), '#f0ece0', s * (TW * 0.40), 0.20, 0);
      }
      addPart(torso, boxG(0.12, 0.13, 0.014), '#f0ece0', 0, 0.34, front + 0.008);
      addPart(torso, boxG(0.07, 0.09, 0.010), shadeHex(shirt, 0.72), 0, 0.34, front + 0.014);
    } else if (topKind === 'shirt'){
      /* 衬衫：领子 + 门襟 + 扣子 */
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.055, 0.05, 0.020), lightShirt, s * 0.042, 0.525, front + 0.004, 0, 0, s * 0.26);
      }
      addPart(torso, boxG(0.020, 0.34, 0.012), shadeHex(shirt, 0.90), 0, 0.24, front + 0.004);
      for (let i = 0; i < 4; i++){
        addPart(torso, sphG(0.008, 5, 4), '#e8e2d0', 0, 0.38 - i * 0.085, front + 0.010);
      }
    } else {
      /* 短袖：圆领 */
      addPart(torso, cylG(0.058, 0.064, 0.032, 8), shadeHex(shirt, 1.20), 0, 0.535, 0.004);
    }

    /* ---- 图案：条纹 / 格子 / 圆点（按类型分配，颜色也来自确定性 hash） ---- */
    if (pattern === 'stripe'){
      const n = 4;
      for (let i = 0; i < n; i++){
        band(.06+i*.085,.014,patCol);
      }
    } else if (pattern === 'plaid'){
      for (let i = 0; i < 3; i++){
        band(.09+i*.1,.012,patCol);
      }
      for (let i = 0; i < 2; i++){
        addPart(torso, boxG(0.012, 0.30, TD * 1.03), patCol, (i ? 0.08 : -0.08), 0.24, 0);
      }
    } else if (pattern === 'dots'){
      for (let i = 0; i < 7; i++){
        const dx = (rand(lseed + i * 41) - 0.5) * TW * 0.8;
        const dy = 0.07 + rand(lseed + i * 59 + 9) * 0.36;
        addPart(torso, sphG(0.012, 5, 4), patCol, dx, dy, front + 0.006, 0, 0, 0, 1, 1, 0.35);
      }
    }

    /* 腰带 */
    band(.028,.034,shadeHex(pants,.72),1.037);
    addPart(torso, boxG(0.042, 0.026, 0.014), '#8a7a58', 0, 0.028, front + 0.004);

    /* 厨师：脖子上一条红领巾，围裙下面透一点深色 */
    if (prop === 'none' && hatKind === 'toque'){
      addPart(torso, boxG(0.16, 0.055, 0.020), '#b03a3a', 0, 0.525, front + 0.008);
      addPart(torso, boxG(0.052, 0.075, 0.016), '#8a2a2a', 0, 0.485, front + 0.012);
    }
    /* 围裙（店员/厨师） */
    if (apron || topKind === 'apron'){
      addPart(torso, boxG(0.225, 0.32, 0.018), '#f2eee2', 0, 0.255, front + 0.018);
      addPart(torso, boxG(0.231, 0.012, 0.020), '#8a8274', 0, 0.10, front + 0.018);
      for (const s of [-1, 1]){
        addPart(torso, boxG(0.010, 0.32, 0.020), '#9a9184', s * 0.113, 0.255, front + 0.018);
        addPart(torso, boxG(0.022, 0.20, 0.014), '#ece6d8', s * 0.09, 0.445, front + 0.004, 0, 0, s * 0.15);
      }
      addPart(torso, boxG(0.15, 0.10, 0.016), '#e4dfd0', 0, 0.235, front + 0.030);
      addPart(torso, boxG(0.15, 0.010, 0.018), '#a89e8c', 0, 0.285, front + 0.030);
      addPart(torso, boxG(0.05, 0.03, 0.012), '#4a6a86', 0.062, 0.365, front + 0.030);
    }

    /* 挎包：斜带 + 侧袋 */
    if (bag || prop === 'bag'){
      addPart(torso, boxG(0.052, 0.56, 0.016), bagCol, 0, 0.27, front + 0.010, 0, 0, 0.62);
      addPart(torso, boxG(0.095, 0.165, 0.18), bagCol, 0.225, 0.06, -0.015);
      addPart(torso, boxG(0.10, 0.03, 0.185), shadeHex(bagCol, 1.18), 0.225, 0.13, -0.015);
    }

    /* 相机：挂带随衣服，机身和镜头一起抬到面前。 */
    let cameraPivot=null;
    if (prop === 'camera'){
      addPart(torso, boxG(0.030, 0.30, 0.012), '#2a2622', -0.06, 0.40, front + 0.006, 0, 0, 0.30);
      addPart(torso, boxG(0.030, 0.30, 0.012), '#2a2622', 0.06, 0.40, front + 0.006, 0, 0, -0.30);
      const device=[];
      cameraPivot=new THREE.Group();upper.add(cameraPivot);
      addPart(device, boxG(0.14, 0.09, 0.07), '#2c2c30', 0, 0.28, front + 0.040);
      addPart(device, cylG(0.036, 0.040, 0.055, 10), '#1a1a1e', 0, 0.28, front + 0.095, Math.PI / 2);
      addPart(device, cylG(0.026, 0.026, 0.012, 10), '#5a7a8a', 0, 0.28, front + 0.124, Math.PI / 2);
      addPart(device, boxG(0.035, 0.020, 0.02), '#d8d0c0', 0.045, 0.335, front + 0.040);
      bodyParts.push({joint:cameraPivot,parts:device});
    }

    /* 快递箱：背在身后的大方箱 + 肩带 */
    if (prop === 'deliverybox'){
      addPart(torso, boxG(0.40, 0.42, 0.24), '#c89a52', 0, 0.24, -(TD * 0.5 + 0.14));
      addPart(torso, boxG(0.41, 0.06, 0.25), '#a87a3a', 0, 0.44, -(TD * 0.5 + 0.14));
      addPart(torso, boxG(0.10, 0.10, 0.014), '#f0ece0', 0, 0.28, -(TD * 0.5 + 0.265));
      addPart(torso, boxG(0.060, 0.36, 0.016), '#2f3038', -0.12, 0.34, front + 0.008, 0, 0, 0.16);
      addPart(torso, boxG(0.060, 0.36, 0.016), '#2f3038', 0.12, 0.34, front + 0.008, 0, 0, -0.16);
      addPart(torso, boxG(0.075, 0.055, 0.028), '#1c1d22', -0.03, 0.305, front + 0.020);
      addPart(torso, boxG(0.040, 0.018, 0.010), '#7ae0c0', -0.03, 0.325, front + 0.036);
    }
    bodyParts.push({ joint: upper, parts: torso });

    /* ---- 肩上积雪：下雪时慢慢铺一层，停了慢慢化 ---- */
    /* 着火时的暖色光晕：让「身上着火」远看也成立（粒子火焰仍由 FX3D 负责） */
    const burnGlow = glowSprite(0xff7a2a, 1.25, .50);
    burnGlow.position.set(0, 0.72, 0.03);
    burnGlow.visible = false;
    upper.add(burnGlow);

    const snowGrp = new THREE.Group();
    {
      const sp = [];
      for (const s of [-1, 1]){
        addPart(sp, boxG(0.22, 0.060, 0.19), '#f2f7ff', s * (SW * 0.36), 0.572, 0.01);
        addPart(sp, boxG(0.18, 0.105, 0.050), '#f6faff', s * (SW * 0.34), 0.508, front + 0.012);
        addPart(sp, boxG(0.16, 0.042, 0.13), '#e6efff', s * (SW * 0.30), 0.598, -0.02);
      }
      addPart(sp, boxG(0.26, 0.050, 0.16), '#f2f7ff', 0, 0.576, -0.055);
      /* 头顶 / 帽子上也积一层：放在 upper 里，跟着上身走 */
      addPart(sp, boxG(0.22, 0.050, 0.20), '#f4f8ff', 0, 0.852, 0.005);
      addPart(sp, boxG(0.15, 0.030, 0.13), '#e6efff', 0, 0.882, 0.02);
      const sm = meshOf(sp, clothMat);
      sm.castShadow = false;
      snowGrp.add(sm);
    }
    snowGrp.visible = false;
    upper.add(snowGrp);

    /* ---- 头：以脖子为轴 ---- */
    const headPivot = new THREE.Group();
    // 先沿脖子转向，再向视线方向低头，避免看向斜下方时整颗头歪向肩膀。
    headPivot.rotation.order='YXZ';
    headPivot.position.y = NECK_Y;   /* upper 坐标系里的脖子高度 */
    upper.add(headPivot);

    const EYE_Y=.126,EYE_Z=.101;
    const head=[];
    // 前额与颧骨稍向前，眼睑内收；下巴缩窄并向嘴唇靠拢。
    const jawWidth=.90+rand(seed+13)*.15;
    const skull=loft('y',[
      [.012,.035*jawWidth,.049,0,-.031],[.028,.055*jawWidth,.067,0,-.024],
      [.05,.074*jawWidth,.082,0,-.014],[.074,.082,.092,0,-.008],
      [.099,.093,.099,0,-.004],[.116,.095,.098,0,-.001],[.131,.096,.098,0,-.001],
      [.147,.097,.104],[.17,.097,.101],[.199,.081,.088],[.22,.056,.061],[.232,.012,.017]
    ],14,.91,(i,x,y)=>{
      const cheek=Math.abs(x),face=Math.max(0,-y);
      const shadows=(i===5||i===6)?.22*face:0;
      const stubble=beard==='stubble'&&i<4?(1-i*.19)*.46:0;
      const k=1-shadows-stubble-.15*(i<2)-.058*cheek;
      const blush=i===4?.107*cheek*face:0;
      return [k+blush,k-blush,k-blush];
    });
    addPart(head,skull,skin);
    // 颈根衔接球：低头/仰头/转头时下颌与脖颈无缝贴合
    addPart(head,sphG(1,8,6),skin,0,.010,.004,0,0,0,.052,.038,.050);
    for(const s of [-1,1]){
      addPart(head,sphG(1,10,7),skin,s*.099,.103,0,0,s*-.2,0,.016,.031,.019);
      addPart(head,sphG(1,8,5),shadeHex(skin,.83),s*.112,.104,.004,0,s*.14,0,.005,.017,.011);
      addPart(head,FORM3.tube([new V3(s*.107,.085,.007),new V3(s*.113,.103,-.011),
        new V3(s*.111,.124,-.007),new V3(s*.103,.129,.009)],[.002,.0035,.004,.002],5),skin);
      // 眼球埋入眼眶，眉梢沿额骨向侧面收。
      addPart(head,sphG(1,10,7),'#e5d5c5',s*.036,EYE_Y,.094,0,s*.28,0,.016,.0065,.0065);
      addPart(head,sphG(1,10,6),'#332524',s*.036,EYE_Y,.099,0,s*.28,0,.0063,.0063,.003);
      head.at(-1).finish=finishes.eye;
      addPart(head,sphG(.0015,6,4),'#efe8de',s*.034,.129,.102);
      addPart(head,FORM3.tube([new V3(s*.018,.125,.099),new V3(s*.029,.132,.101),
        new V3(s*.043,.132,.096),new V3(s*.054,.127,.089)],[.0008,.0017,.0019,.0007],5),shadeHex(skin,.6));
      addPart(head,FORM3.tube([new V3(s*.018,.148,.104),new V3(s*.038,.151,.101),
        new V3(s*.06,.149,.089),new V3(s*.069,.146,.08)],[.003,.005,.004,.0011],6),hair);
    }
    addPart(head,loft('y',[[.087,.012,.011,0,-.103],[.093,.015,.014,0,-.109],
      [.104,.012,.013,0,-.11],[.125,.008,.009,0,-.101],[.143,.006,.008,0,-.098]],10),
      shadeHex(skin,.96));
    for(const s of [-1,1]){
      addPart(head,sphG(1,8,5),shadeHex(skin,.89),s*.011,.092,.111,0,s*.23,0,.008,.006,.007);
      addPart(head,sphG(1,6,4),shadeHex(skin,.48),s*.009,.088,.115,0,s*.21,0,.0038,.002,.003);
    }
    addPart(head,FORM3.tube([new V3(-.025,.065,.097),new V3(-.007,.069,.103),
      new V3(0,.068,.104),new V3(.007,.069,.103),new V3(.025,.065,.097)],
      [.001,.0034,.003,.0034,.001],6),'#975c52');
    for(const part of head)part.finish??=part.c===hair?finishes.matte:finishes.skin;
    function hairG(w,h,d){
      const r=w/2,t=d/2;
      return loft('y',[[-h*.5,r*.83,t*.8],[-h*.42,r*.96,t*.97],
        [-h*.08,r,t],[h*.29,r*.94,t*.96],[h*.5,r*.77,t*.83]],10,.68);
    }
    // 发根沿额骨到后脑包住头皮。发际线在太阳穴下降，头顶部位保留厚度。
    function scalp(close){
      const e=close?0:.0055;
      const g=loft('y',[
        [.148,.104+e,.109+e],[.163,.105+e,.11+e],[.179,.103+e,.105+e],
        [.201,.091+e,.098+e],[.218,.075+e,.082+e],[.23,.049+e,.059+e],
        [.235+e,.017,.02]
      ],14,.89,(i,x,y,j)=>{
        const k=.92+.09*Math.sin(j*3.2+i*.35)+.046*i;
        return [k,k,k];
      });
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),forward=p.getZ(i)/.11,side=p.getX(i)/.11;
        const a=Math.max(0,Math.min(1,(.196-y)/.048));
        const rise=.036*forward-.031*side*side-.025*Math.max(0,-forward);
        p.setY(i,y+rise*a);
        p.setX(i,p.getX(i)+.007*(1-a)*Math.max(0,forward));
      }
      g.computeVertexNormals();
      return g;
    }
    /* ---- 头发：12 种发型（旧值 short/bun/long/bald/cap/hat 仍然兼容） ---- */
    if(style!=='bald'&&style!=='mohawk')addPart(head,scalp(style==='buzz'),hair);
    if (style === 'bald'){
      for (const s of [-1, 1]) addPart(head, hairG(0.018, 0.075, 0.10), hair, s * 0.107, 0.120, -0.02);
      addPart(head, hairG(0.10, 0.02, 0.03), hair, 0, 0.120, -0.10);
    } else if (style === 'buzz'){
      addPart(head, hairG(0.17, 0.045, 0.045), hair, 0, 0.158, -0.09);
      addPart(head, hairG(0.176, 0.014, 0.024), shadeHex(hair, 0.86), 0, 0.166, 0.098, -0.20, 0, 0);
    } else if (style === 'bowl'){
      addPart(head, hairG(0.208, 0.052, 0.205), hair, 0, 0.142, 0.004);
      addPart(head, hairG(0.198, 0.030, 0.040), hair, 0, 0.148, 0.112, -0.10, 0, 0);
      addPart(head, hairG(0.196, 0.070, 0.055), hair, 0, 0.135, -0.105);
    } else if (style === 'bob'){
      for (const s of [-1, 1]){
        addPart(head, hairG(0.042, 0.185, 0.155), hair, s * 0.108, 0.082, -0.010);
      }
      addPart(head, hairG(0.196, 0.155, 0.050), hair, 0, 0.095, -0.100);
      addPart(head, hairG(0.188, 0.022, 0.030), hair, 0, 0.170, 0.096, -0.18, 0, 0);
    } else if (style === 'long'){
      addPart(head, hairG(0.196, 0.105, 0.062), hair, 0, 0.145, -0.092);
      for (const s of [-1, 1]){
        addPart(head, hairG(0.030, 0.150, 0.185), hair, s * 0.104, 0.115, -0.018);
      }
      addPart(head, hairG(0.196, 0.300, 0.055), hair, 0, 0.020, -0.100);
      addPart(head, hairG(0.186, 0.020, 0.030), hair, 0, 0.171, 0.098, -0.22, 0, 0);
    } else if (style === 'bun'){
      addPart(head, hairG(0.196, 0.105, 0.062), hair, 0, 0.145, -0.092);
      for (const s of [-1, 1]) addPart(head, hairG(0.030, 0.105, 0.190), hair, s * 0.102, 0.142, -0.018);
      addPart(head, sphG(0.052, 8, 6), hair, 0, 0.197, -0.095);
      addPart(head, hairG(0.186, 0.020, 0.030), hair, 0, 0.171, 0.098, -0.22, 0, 0);
    } else if (style === 'ponytail'){
      addPart(head, hairG(0.196, 0.105, 0.062), hair, 0, 0.145, -0.092);
      for (const s of [-1, 1]) addPart(head, hairG(0.030, 0.105, 0.190), hair, s * 0.102, 0.142, -0.018);
      addPart(head, hairG(0.186, 0.020, 0.030), hair, 0, 0.171, 0.098, -0.22, 0, 0);
      addPart(head, hairG(0.040, 0.040, 0.040), '#8a6a4a', 0, 0.140, -0.125);
      addPart(head, hairG(0.052, 0.230, 0.052), hair, 0, 0.030, -0.150, 0.22, 0, 0);
    } else if (style === 'topknot'){
      addPart(head, hairG(0.150, 0.050, 0.050), hair, 0, 0.165, -0.080);
      addPart(head, sphG(0.042, 8, 6), hair, 0, 0.215, -0.030);
      addPart(head, hairG(0.030, 0.075, 0.030), hair, 0, 0.245, -0.055, -0.35, 0, 0);
    } else if (style === 'curly'){
      for (let i = 0; i < 9; i++){
        const a = (i / 9) * Math.PI * 2;
        addPart(head, sphG(0.045, 6, 5), hair,
          Math.cos(a) * 0.105, 0.150 + Math.sin(a * 2) * 0.020, Math.sin(a) * 0.095 - 0.015);
      }
    } else if (style === 'mohawk'){
      addPart(head, hairG(0.155, 0.055, 0.045), hair, 0, 0.165, -0.085);
      for (let i = 0; i < 4; i++){
        addPart(head, hairG(0.050, 0.100 - i * 0.012, 0.060), hair,
          0, 0.205 - i * 0.022, 0.070 - i * 0.055, 0.10 - i * 0.16, 0, 0);
      }
    } else if (style === 'wild'){
      for (let i = 0; i < 7; i++){
        const a = (i / 7) * Math.PI * 2;
        addPart(head, coneG(0.030, 0.10, 5), hair,
          Math.cos(a) * 0.095, 0.185 + (i % 3) * 0.012, Math.sin(a) * 0.085,
          Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      }
    } else {
      // 短发鬓角贴耳，前额沿分缝向两侧梳。
      addPart(head,hairG(.154,.093,.05),hair,0,.122,-.086);
      for(const side of [-1,1]){
        addPart(head,sphG(1,10,7),hair,side*.089,.131,-.046,0,side*.31,0,.023,.054,.05);
        addPart(head,sphG(1,10,6),hair,side*.098,.14,.038,0,-side*.21,0,.012,.039,.024);
        for(let j=0;j<3;j++){
          const a=side*(.073+j*.008);
          addPart(head,FORM3.tube([
            new V3(.019,.222,-.016-j*.019),new V3(.018+a*.45,.209,.055-j*.014),
            new V3(a*.94,.185,.073-j*.012),new V3(a,.158-j*.004,.069-j*.017)
          ],[.018,.02,.015,.003],7),shadeHex(hair,1.03+j*.067));
        }
      }
    }

    /* 旧值的 cap / hat 当帽子处理 */
    const hatK = hatKind || (style === 'cap' ? 'cap' : (style === 'hat' ? 'sunhat' : null));
    if (hatK === 'cap'){
      addPart(head, cylG(0.118, 0.126, 0.07, 10), hatColor, 0, 0.227, -0.004);
      addPart(head, boxG(0.24, 0.018, 0.105), hatColor, 0, 0.197, 0.088);
      addPart(head, sphG(0.010, 5, 4), shadeHex(hatColor, 1.3), 0, 0.265, 0.0);
    } else if (hatK === 'beanie'){
      addPart(head, cylG(0.116, 0.124, 0.115, 10), hatColor, 0, 0.225, -0.004);
      addPart(head, cylG(0.130, 0.130, 0.038, 10), shadeHex(hatColor, 0.82), 0, 0.178, -0.004);
      addPart(head, sphG(0.036, 7, 5), shadeHex(hatColor, 1.18), 0, 0.292, -0.010);
    } else if (hatK === 'sunhat'){
      addPart(head, cylG(0.205, 0.205, 0.016, 12), hatColor, 0, 0.218, 0);
      addPart(head, cylG(0.112, 0.120, 0.105, 10), hatColor, 0, 0.276, 0);
      addPart(head, cylG(0.118, 0.118, 0.014, 10), '#8a6a4a', 0, 0.235, 0);
    } else if (hatK === 'helmet'){
      addPart(head, sphCapG(0.132, 12, 7, 1.35), hatColor, 0, 0.150, 0.000, 0, 0, 0, 1.02, 1.06, 1.02);
      addPart(head, boxG(0.225, 0.022, 0.090), shadeHex(hatColor, 0.78), 0, 0.165, 0.115, 0.10, 0, 0);
      addPart(head, boxG(0.018, 0.16, 0.015), '#2a2622', -0.105, 0.075, 0.055, 0, 0, 0.20);
      addPart(head, boxG(0.018, 0.16, 0.015), '#2a2622', 0.105, 0.075, 0.055, 0, 0, -0.20);
      addPart(head, boxG(0.040, 0.022, 0.014), '#e8e2d0', 0, 0.176, 0.128);
    } else if (hatK === 'toque'){
      addPart(head, cylG(0.108, 0.118, 0.185, 10), '#f2eee2', 0, 0.290, -0.004);
      addPart(head, cylG(0.120, 0.120, 0.040, 10), '#e4dfd0', 0, 0.205, -0.004);
      addPart(head, cylG(0.100, 0.112, 0.035, 10), '#fbf8f0', 0, 0.395, -0.004);
    } else if (hatK === 'guardcap'){
      addPart(head, cylG(0.120, 0.128, 0.075, 10), hatColor, 0, 0.225, -0.004);
      addPart(head, cylG(0.128, 0.128, 0.018, 10), shadeHex(hatColor, 1.22), 0, 0.268, -0.004);
      addPart(head, boxG(0.235, 0.018, 0.105), '#1c1a20', 0, 0.198, 0.095);
      addPart(head, boxG(0.030, 0.030, 0.008), '#d8b04a', 0, 0.238, 0.125);
    }

    /* 口罩：盖住下半张脸 + 耳后挂绳 */
    if (maskOn){
      addPart(head,loft('y',[[.024,.05,.033,0,-.065],[.044,.072,.046,0,-.067],
        [.062,.082,.055,0,-.069],[.079,.085,.053,0,-.067],[.094,.08,.064,0,-.064],
        [.108,.072,.055,0,-.065]],14,.85,(i,x,y)=>{
          const k=.97-.14*(i%2)-.16*Math.abs(x);
          return [k,k,k];
        }),maskCol);
      for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.065,.053,.069),
        new V3(s*.109,.086,.003),new V3(s*.107,.128,.005),new V3(s*.074,.1,.071)],.002,4),maskCol);
    } else if (beard === 'goatee'){
      addPart(head,loft('y',[[.008,.014,.009,0,-.083],[.03,.027,.017,0,-.09],
        [.052,.021,.012,0,-.092]],10),hair);
    } else if (beard === 'full'){
      addPart(head,loft('y',[[-.012,.027,.017,0,-.068],[.012,.059,.039,0,-.065],
        [.038,.073,.051,0,-.06],[.056,.082,.052,0,-.049]],14,.86),hair);
      for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.046,.022,.075),
        new V3(s*.078,.056,.05),new V3(s*.089,.093,.034),new V3(s*.093,.126,.027)],
        [.018,.018,.012,.005],7),hair);
    }
    if(!maskOn&&(beard==='goatee'||beard==='full')){
      for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.002,.078,.104),
        new V3(s*.018,.077,.104),new V3(s*.032,.07,.1),new V3(s*.037,.058,.095)],
        [.004,.007,.006,.002],6),hair);
    }

    /* 眼镜：方框 / 圆框 / 墨镜 */
    if (glasses){
      for (const s of [-1, 1]){
        if (glassesKind === 'round'){
          addPart(head, torusG(0.027, 0.005, 4, 10), '#3a3a40', s * 0.044, EYE_Y, 0.121);
          addPart(head, cylG(0.022, 0.022, 0.004, 10), '#26323c', s * 0.044, EYE_Y, 0.120, Math.PI / 2, 0, 0);
        } else if (glassesKind === 'sun'){
          addPart(head, boxG(0.062, 0.044, 0.010), '#14161a', s * 0.045, EYE_Y, 0.119);
          addPart(head, boxG(0.068, 0.050, 0.006), '#23272e', s * 0.045, EYE_Y, 0.112);
        } else {
          addPart(head, boxG(0.050, 0.036, 0.010), '#263e54', s * 0.045, EYE_Y, 0.118);
          addPart(head, boxG(0.058, 0.044, 0.006), '#23272e', s * 0.045, EYE_Y, 0.112);
        }
        addPart(head, boxG(0.012, 0.006, 0.095), '#23272e', s * 0.106, 0.133, 0.030);
      }
      addPart(head, boxG(0.040, 0.008, 0.010), '#23272e', 0, EYE_Y, 0.119);
    }

    /* 耳机：头梁 + 两只耳罩（夜跑者） */
    if (prop === 'headphones'){
      addPart(head, torusG(0.128, 0.012, 4, 12), '#2a2b32', 0, 0.115, -0.004, 0, 0, 0, 0.98, 0.75, 1);
      for (const s of [-1, 1]){
        addPart(head, cylG(0.040, 0.040, 0.028, 10), '#33343c', s * 0.118, 0.108, -0.006, 0, 0, Math.PI / 2);
        addPart(head, cylG(0.028, 0.028, 0.032, 10), '#181a1e', s * 0.128, 0.108, -0.006, 0, 0, Math.PI / 2);
      }
    }
    for(const part of head)part.finish??=finishes.matte;
    bodyParts.push({ joint: headPivot, parts: head });

    /* ---- 眼皮：每只眼前一片肤色薄片，平时只留一条上眼睑，眨眼时整片盖下来 ---- */
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0,EYE_Y,EYE_Z+.004);
    const lidParts = [];
    for (const s of [-1, 1]){
      addPart(lidParts,sphG(1,9,6),shadeHex(skin,.97),s*.038,0,0,0,s*.28,0,.02,.011,.005);
    }
    for(const part of lidParts)part.finish=finishes.skin;
    const lidMesh = meshOf(lidParts, clothMat);
    lidMesh.castShadow = false;
    lidPivot.add(lidMesh);
    headPivot.add(lidPivot);

    /* ---- 下颌：嘴/下巴一个转轴，张开时口腔底片露出来 ---- */
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.085, 0.0);
    const jawParts = [];
    addPart(jawParts,sphG(1,10,6),shadeHex(skin,.96),0,-.047,.078,0,0,0,.041,.021,.023);
    addPart(jawParts,sphG(1,10,5),'#a76961',0,-.024,.099,0,0,0,.021,.0045,.007);
    addPart(jawParts,sphG(1,10,4),'#5a302f',0,-.020,.101,0,0,0,.022,.0016,.005);
    for(const part of jawParts)part.finish=finishes.skin;
    const jawMesh = meshOf(jawParts, clothMat);
    jawMesh.visible=!maskOn;
    jawPivot.add(jawMesh);
    headPivot.add(jawPivot);

    /* 发怒时眼睛的红光（仅主人，追人时亮）：两块发光片烘在一起，省 draw call */
    let eyeGlow = null;
    if (owner){
      const g = [];
      for (const s of [-1, 1]) addPart(g, sphG(0.0165, 6, 5), '#ff6a4a', s * 0.044, 0.131, 0.121);
      eyeGlow = meshOf(g, matGlow());
      eyeGlow.castShadow = false;
      eyeGlow.visible = false;
      headPivot.add(eyeGlow);
    }

    /* ---- 手肘位于肩下 26.6 厘米。袖口、手掌和道具跟着前臂，仍然共用一张蒙皮。 ---- */
    const arms = [];
    const shortSleeve = topKind === 'tee' || topKind === 'jersey' || topKind === 'floral';
    for (const s of [-1, 1]){
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.198 * (0.92 + 0.10 * GW), 0.502, 0);
      const parts = [];
      const edge=shortSleeve?-.172:-.27;
      addPart(parts,loft('y',[[edge,.047,.05],[edge+.024,.046,.049],[-.116,.052,.058],
        [-.055,.058,.066],[-.009,.062,.067,-s*.006],[.026,.054,.060,-s*.014],[.048,.032,.038,-s*.022]],
        12,.87),shirt,0,0,0,0,0,0,armW,1,armW);
      // 三角肌圆润肩帽：与躯干肩窝自然互嵌，摆臂/举手都不断开
      addPart(parts,sphG(1,10,8),shirt,-s*.014,.004,0,0,0,0,.066*armW,.060,.068*armW);
      if(shortSleeve)addPart(parts,loft('y',[[-.28,.044,.046],[-.226,.043,.046],[-.156,.045,.044]],10),
        skin,0,0,0,0,0,0,armW,1,armW);
      const forearm=[],elbow=new THREE.Group(),sleeve=shortSleeve?skin:shadeHex(shirt,.965);
      elbow.position.y=-.266;pivot.add(elbow);
      addPart(forearm,loft('y',[
        [-.251,.032,.034,0,-.057],[-.184,.034,.037,0,-.049],[-.103,.04,.045,0,-.026],
        [-.035,.044,.047,0,-.007],[0,.045,.046],[.022,.038,.039],[.041,.011,.016]
      ],10),sleeve,0,0,0,0,0,0,armW,1,armW);
      // 肘关节圆帽：大幅屈肘（举手机/搬箱/奔跑）时不露缺口
      addPart(forearm,sphG(1,8,6),sleeve,0,.002,-.004,0,0,0,.047*armW,.048,.048*armW);
      if(shortSleeve)addPart(parts,cylG(.049*armW,.05*armW,.018,12),shadeHex(shirt,.88),0,edge+.005,0);
      if(topKind==='suit'||topKind==='sweater'||topKind==='uniform'){
        addPart(forearm,cylG(.039*armW,.04*armW,.033,12),topKind==='suit'?'#f0ece0':shadeHex(shirt,.78),
          0,-.235,.055,-.13,0,0);
      }
      addPart(forearm,loft('y',[[-.312,.031,.017,0,-.071],[-.287,.039,.024,0,-.068],
        [-.262,.035,.026,0,-.065],[-.232,.030,.030,0,-.054]],10,.8),skin);
      if(s<0)fingerSet(forearm,-.30,.07,s);
      bodyParts.push({ joint: pivot, parts });
      bodyParts.push({ joint: elbow, parts: forearm });
      upper.add(pivot);
      arms.push({ pivot, elbow, s, y: 0.502 });
    }

    // Faces, hands, soles and textiles stay on the same skinned draw.
    for(const segment of bodyParts)for(const part of segment.parts)
      part.finish??=part.c===skin?finishes.skin:finishes.cloth;
    pose.add(skinOf(bodyParts, clothMat));

    /* 右手手指：独立网格，绕掌根收拢，握手机 / 手电 / 拖把杆时能看出指节 */
    function fingerSet(parts,y,z,side){
      for(let i=-1.5;i<=1.5;i++){
        const x=i*.0162,len=.049-.007*Math.abs(i);
        addPart(parts,FORM3.tube([new V3(x,y,z),new V3(x,y-len*.58,z+.004),
          new V3(x*1.04,y-len,z+.013),new V3(x,y-len-.004,z+.016)],
          [.009,.008,.007,.003],6),skin);
      }
      addPart(parts,sphG(1,8,5),shadeHex(skin,.97),-side*.031,y+.003,z+.022,-.72,0,side*.18,.011,.025,.013);
    }
    const handParts=[];
    fingerSet(handParts,0,0,1);
    const handMesh = meshOf(handParts, clothMat);
    const handPivot = new THREE.Group();
    handPivot.position.set(0, -.30, .07);
    handPivot.add(handMesh);
    arms[1].elbow.add(handPivot);

    /* ---- 手里的道具：包 / 公文包 / 购物袋 / 拐杖 / 酒瓶（一块几何 = 1 draw） ---- */
    const handGear = new THREE.Group();
    handGear.position.set(0, -.309, .075);
    {
      const g = [];
      if (prop === 'briefcase'){
        addPart(g, boxG(0.22, 0.16, 0.075), bagCol, 0, -0.10, 0.02);
        addPart(g, boxG(0.23, 0.030, 0.080), shadeHex(bagCol, 1.22), 0, -0.010, 0.02);
        addPart(g, boxG(0.050, 0.045, 0.012), '#c8b070', 0, -0.095, 0.060);
        addPart(g, boxG(0.016, 0.080, 0.012), '#2a2622', 0, 0.010, 0.02, 0, 0, Math.PI / 2);
      } else if (prop === 'shopping'){
        addPart(g, boxG(0.16, 0.20, 0.10), '#d8c8a8', 0, -0.14, 0.02);
        addPart(g, boxG(0.165, 0.035, 0.105), '#b8a888', 0, -0.030, 0.02);
        addPart(g, boxG(0.050, 0.060, 0.012), '#4a8a5a', 0, -0.14, 0.075);
        addPart(g, boxG(0.090, 0.012, 0.010), '#8a7a5a', 0, -0.010, 0.03, 0, 0, 0.10);
      } else if (prop === 'bottle'){
        addPart(g, cylG(0.032, 0.036, 0.20, 8), '#4a6a3a', 0, -0.11, 0.03);
        addPart(g, cylG(0.014, 0.018, 0.06, 7), '#3a5a2a', 0, 0.010, 0.03);
        addPart(g, cylG(0.018, 0.018, 0.012, 8), '#c8b070', 0, 0.044, 0.03);
        addPart(g, cylG(0.034, 0.034, 0.055, 8), '#e8e0c8', 0, -0.13, 0.03);
      } else if (prop === 'cane'){
        addPart(g, cylG(.012,.014,.795,6), '#6a4c34', 0, -.3975, 0);
        addPart(g, cylG(.018,.019,.026,8), '#423c33', 0, -.796, 0);
        addPart(g, boxG(0.080, 0.026, 0.026), '#8a6a48', 0.026, 0.005, 0.02);
      } else if (prop === 'bag'){
        addPart(g, boxG(0.11, 0.18, 0.09), bagCol, 0.02, -0.13, 0.02);
        addPart(g, boxG(0.012, 0.16, 0.012), shadeHex(bagCol, 0.80), -0.03, -0.03, 0.02);
        addPart(g, boxG(0.11, 0.020, 0.092), shadeHex(bagCol, 1.20), 0.02, -0.04, 0.02);
      }
      if (g.length){
        const gm = meshOf(g, clothMat);
        gm.castShadow = false;
        handGear.add(gm);
      }
    }
    const handIndex=look.hand==='left' || look.hasUmb?0:1;
    const gearHand=arms[handIndex].elbow;
    gearHand.add(handGear);
    // A boarding pass follows the free hand, even while the traveler is
    // walking. Allocate it only for a model actually carrying a pass.
    let boardingPass=null;
    function presentPass(trip){
      const arm=arms[1-handIndex];
      if(!boardingPass){
        const paper=[];
        addPart(paper,boxG(.093,.004,.196),'#fff6dc',0,0,.064);
        addPart(paper,boxG(.094,.006,.041),'#147987',0,0,.14);
        addPart(paper,boxG(.068,.007,.009),'#e9a737',0,0,.091);
        for(let j=0;j<7;j++)addPart(paper,boxG(.005,.006,.031),'#204053',-.03+.01*j,0,.051);
        boardingPass=meshOf(paper,clothMat);
        boardingPass.name='T1 · 登机牌';
        boardingPass.position.set(0,-.3,.07);
        arm.elbow.add(boardingPass);
      }
      const show=trip.present||0;
      gripAt(1-handIndex,arm.s*(.223-.089*show),.058+.143*show,.282+.19*show,1,false);
      boardingPass.visible=true;
      boardingPass.quaternion.copy(arm.pivot.quaternion).multiply(arm.elbow.quaternion).invert();
      boardingPass.rotateX(-.29+.34*show);
    }

    // 工人用两只手托住木箱，箱子与手的目标点都以胸口为参照。
    let crate=null;
    if(prop==='crate'){
      const parts=[];
      addPart(parts,boxG(.36,.25,.27),'#9b673e',0,0,0);
      for(const y of [-.094,.094])addPart(parts,boxG(.373,.037,.284),'#cc915e',0,y,0);
      addPart(parts,boxG(.108,.072,.01),'#efe5c9',.036,.007,.137);
      crate=meshOf(parts,clothMat);crate.position.set(0,.172,.326);upper.add(crate);
    }
    let cup=null,snack=null,looseShoe=null,sock=null,blanket=null;
    if(look.officeCup||look.takeaway){
      const parts=[];
      addPart(parts,cylG(.052,.04,.126,14),'#fff1d5',0,0,0);
      addPart(parts,cylG(.049,.045,.062,14),'#39776c',0,-.003,0);
      addPart(parts,cylG(.056,.056,.013,14),'#402b22',0,.065,0);
      addPart(parts,cylG(.049,.051,.009,14),'#634131',0,.075,0);
      cup=meshOf(parts,clothMat);cup.name='office:coffee';cup.visible=false;upper.add(cup);
    }
    // 给有固定接触点的动作反解两节手臂。肘尖偏外、偏下，够不着时限制在臂长内。
    const down=new V3(0,-1,0),wrist=new V3(0,-.3,.07).normalize();
    const reach=new V3(),axis=new V3(),pole=new V3(),fore=new V3(),orient=new Q4();
    const armTarget=new THREE.Euler();
    function gripAt(i,x,y,z,k,inPose){
      const {pivot,elbow,s}=arms[i];
      reach.set(x,y,z);
      if(inPose)reach.sub(upper.position).applyQuaternion(orient.copy(upper.quaternion).invert());
      reach.sub(pivot.position);
      const upperLen=.266,foreLen=.308,d=clamp(reach.length(),.098,upperLen+foreLen-.002);
      axis.copy(reach).normalize();
      const along=(upperLen**2-foreLen**2+d*d)/(2*d);
      pole.set(s*.55,-1,-.55);
      pole.addScaledVector(axis,-axis.dot(pole)).normalize().multiplyScalar(Math.sqrt(Math.max(0,upperLen**2-along**2)));
      pole.addScaledVector(axis,along);
      fore.copy(axis).multiplyScalar(d).sub(pole).normalize();
      orient.setFromUnitVectors(down,pole.normalize());
      pivot.quaternion.slerp(orient,k);
      fore.applyQuaternion(orient.copy(pivot.quaternion).invert());
      elbow.quaternion.slerp(orient.setFromUnitVectors(wrist,fore),k);
    }

    /* 伞随躯干避风，右手按伞杆位置求解。收拢和撑开只显示其中一个模型（按需惰性构建）。 */
    let umbGrp = null, umbClosed = null, umbOpen = null, umbCanopy = null;
    function ensureUmb(){
      if (umbGrp) return;
      umbGrp = new THREE.Group();
      umbGrp.position.set(0.212, 0.10, 0.30);
      umbClosed = new THREE.Group();
      {
        const p = [];
        addPart(p, cylG(0.010, 0.012, 1.15, 6), '#3a3a42', 0, 0.575, 0);
        addPart(p, coneG(0.056, 0.66, 6), umbCol, 0, 0.76, 0);
        addPart(p, boxG(0.026, 0.11, 0.026), '#6a4c34', 0.030, 0.005, 0);
        addPart(p, cylG(0.026, 0.026, 0.02, 8), '#c8b070', 0, 1.12, 0);
        umbClosed.add(meshOf(p, clothMat));
      }
      umbOpen = new THREE.Group();
      {
        const p = [];
        addPart(p, cylG(0.010, 0.012, 1.15, 6), '#3a3a42', 0, 0.575, 0);
        addPart(p, boxG(0.026, 0.11, 0.026), '#6a4c34', 0.030, 0.005, 0);
        umbOpen.add(meshOf(p, clothMat));
        umbCanopy = new THREE.Group();
        umbCanopy.position.set(0, 1.05, 0);
        const cp = [];
        addPart(cp, coneG(0.62, 0.30, 10), umbCol, 0, 0.10, 0);
        addPart(cp, torusG(0.60, 0.014, 3, 10), shadeHex(umbCol, 1.25), 0, -0.045, 0, Math.PI / 2, 0, 0);
        addPart(cp, sphG(0.020, 6, 5), '#c8b070', 0, 0.27, 0);
        for (let i = 0; i < 6; i++){
          const a = i * TAU3 / 6;
          addPart(cp, boxG(0.010, 0.010, 1.10), shadeHex(umbCol, 0.82), 0, -0.030, 0, 0, a, 0);
        }
        umbCanopy.add(meshOf(cp, clothMat));
        umbOpen.add(umbCanopy);
      }
      umbGrp.add(umbClosed, umbOpen);
      umbGrp.visible = false;
      upper.add(umbGrp);
    }

    /* 手机 */
    const phone = [];
    addPart(phone, boxG(0.065, 0.115, 0.014), '#1a1a20', 0, 0, 0);
    addPart(phone, boxG(0.055, 0.09, 0.006), '#9fd8e8', 0, 0.004, 0.009);
    const phoneMesh = meshOf(phone, matGlow());
    phoneMesh.name='witness:phone';
    phoneMesh.castShadow = false;
    phoneMesh.position.set(0, -.334, .098);
    phoneMesh.rotation.x = -0.35;
    phoneMesh.visible = false;
    arms[1].elbow.add(phoneMesh);

    /* 手电（主人）：灯头和筒身烘成一块，光晕用精灵，省一次 draw call */
    let torch = null, torchGlow = null;
    if (owner){
      torch = new THREE.Group();
      const parts = [];
      addPart(parts, cylG(0.030, 0.034, 0.22, 8), '#22242a', 0, 0, 0, Math.PI / 2);
      addPart(parts, cylG(0.042, 0.036, 0.04, 8), '#3e4048', 0, 0, 0.115, Math.PI / 2);
      addPart(parts, cylG(0.034, 0.034, 0.010, 8), '#ffe2b0', 0, 0, 0.140, Math.PI / 2);
      torch.add(meshOf(parts, matMetal()));
      torchGlow = glowSprite(0xffb066, 0.14, .40);
      torchGlow.position.z = 0.15;
      torch.add(torchGlow);
      torch.position.set(0, -.319, .10);
      torch.rotation.x = -0.2;
      torch.visible = false;
      arms[1].elbow.add(torch);
    }

    /* ---- 拖把（在拖地状态按需惰性构建） ---- */
    let mop = null;
    function ensureMop(){
      if (mop) return;
      mop = new THREE.Group();
      const parts = [];
      addSeg(parts, { x: 0.16, y: 1.02, z: 0.10 }, { x: 0.31, y: 0.05, z: 0.42 }, 0.014, 0.017, '#7a6042', 6);
      addPart(parts, boxG(0.24, 0.05, 0.14), '#9a8a6e', 0.31, 0.035, 0.45);
      addPart(parts, boxG(0.26, 0.02, 0.03), '#b8a888', 0.31, 0.012, 0.52);
      mop.add(meshOf(parts, clothMat));
      mop.visible = false;
      pose.add(mop);
    }

    /* ---- 睡觉：被子团 + 枕头 + 后脑勺（按需惰性构建，共享 zZz 贴图） ---- */
    let sleep = null, quiltMesh = null, sleepZ = null;
    function ensureSleep(){
      if (sleep) return;
      sleep = new THREE.Group();
      const parts = [];
      // 睡姿沿局部 +Z 指向枕头。隆起从脚、膝盖、胸口到肩部连续变化。
      addPart(parts,loft('z',[
        [-.89,.117,.043,0,.089],[-.823,.197,.078,0,.105],[-.69,.237,.104,0,.11],
        [-.5,.253,.101,0,.106],[-.273,.266,.11,0,.112],[-.092,.285,.134,0,.138],
        [.14,.282,.138,0,.141],[.302,.281,.143,0,.144],[.425,.238,.117,0,.13],
        [.477,.172,.07,0,.125]
      ],16,.73,(i,x,y)=>{
        const k=.88+.09*Math.cos(11*x+.4*i)+.09*y;
        return [k,k,k];
      }),'#8a5148');
      addPart(parts,FORM3.cushion(.532,.09,.136),'#d2bb96',0,.208,.406,.19,0,0);
      addPart(parts,FORM3.cushion(.48,.105,.311),'#d7c9b2',0,.106,.65);
      addPart(parts,sphG(1,16,11),skin,0,.211,.628,0,0,0,.099,.102,.119);
      addPart(parts,sphCapG(.112,14,7,1.255),hair,0,.211,.654,1.36,0,0,.954,1.063,1.008);
      for(const s of [-1,1]){
        addPart(parts,sphG(1,8,6),skin,s*.093,.205,.625,0,0,0,.019,.016,.023);
        addPart(parts,sphG(1,8,4),'#3c302c',s*.034,.306,.629,0,0,-s*.32,.017,.003,.003);
      }
      addPart(parts,sphG(1,8,6),shadeHex(skin,.96),0,.311,.599,0,0,0,.013,.015,.019);
      addPart(parts,sphG(1,9,5),'#804c48',0,.295,.566,0,0,0,.017,.004,.004);
      quiltMesh = meshOf(parts, clothMat);
      sleep.add(quiltMesh);
      /* zzz：共享画布贴图，睡觉状态才显示 */
      sleepZ = new THREE.Sprite(new THREE.SpriteMaterial({ map: getSleepZTex(), transparent: true, opacity: .8, depthWrite: false }));
      sleepZ.scale.set(0.52, 0.26, 1);
      sleepZ.position.set(0.02, 0.50, 0.48);
      sleep.add(sleepZ);
      sleep.visible = false;
      root.add(sleep);
    }

    /* 阴影：躺着时拉长 */
    const blob = shadowBlob(0.95, .82);
    root.add(blob);

    /* =========================================================
       姿态通道：基础层与动作层都往这里写目标值
       ========================================================= */
    const P = {
      leg0x: 0, leg0z: 0, leg1x: 0, leg1z: 0,
      arm0x: 0, arm0z: 0, arm0y: 0, arm1x: 0, arm1z: 0, arm1y: 0,
      grip0: 0, grip1: 0, elbow0: 0, elbow1: 0,
      upperX: 0, upperY: 0, upperZ: 0, twist: 0, bob: 0,
      headX: 0, headY: 0, headZ: 0,
      jaw: 0, lid: 0,
      poseX: 0, poseY: 0, poseZ: 0, roll: 0, lie: 0,
      phone: 0, torch: 0, mop: 0,
      /* 灾难 / 天气通道 */
      burn: 0, char: 0, air: 0, airSpin: 0, airZ: 0,
      umb: 0, shiver: 0, cover: 0, squint: 0, wind: 0
    };
    function resetP(p){
      p.leg0x = 0; p.leg0z = 0; p.leg1x = 0; p.leg1z = 0;
      p.arm0x = 0; p.arm0z = 0; p.arm0y = 0;
      p.arm1x = 0; p.arm1z = 0; p.arm1y = 0;
      p.grip0 = 0; p.grip1 = 0; p.elbow0 = 0; p.elbow1 = 0;
      p.upperX = 0; p.upperY = 0; p.upperZ = 0; p.twist = 0; p.bob = 0;
      p.headX = 0; p.headY = 0; p.headZ = 0;
      p.jaw = 0; p.lid = 0;
      p.poseX = 0; p.poseY = 0; p.poseZ = 0; p.roll = 0; p.lie = 0;
      p.phone = 0; p.torch = 0; p.mop = 0;
      p.burn = 0; p.char = 0; p.air = 0; p.airSpin = 0; p.airZ = 0;
      p.umb = 0; p.shiver = 0; p.cover = 0; p.squint = 0; p.wind = 0;
    }

    let t = 0, phase = 0, lie = 0, lidNow = 0;
    let moveBlend=0,hipShift=0,torsoTurn=0,carrySwing=0,carrySpeed=0,wasCarrying=false;
    let dbgAirZ = 0, dbgAirRot = 0, dbgChar = 0, dbgWet = 0, dbgUmb = 0, dbgShiver = 0;
    let curAct = null;          // 当前动作 id（poseId 用）
    let lastState = 'idle';
    let forced = null;          // preview：{ id, t }
    let forcedState = null;     // preview 一个「状态 id」时强制的基础状态
    let once = null;            // playOnce：{ id, t, dur }
    let idleCd = 2.4 + rand(seed + 5) * 4.0;
    const seq = { key: null, i: 0, t: 0 };

    /* ---- 受击 / 视线反应（惯性层） ----
       被扑时躯干沿撞击方向后仰，手臂因为慢半拍而留在原地；
       平时老鼠从身边过只转头（≤ 35°），不拧上身。 */
    const armLag = lag1(0, 3.0);
    let hitT = 0, hitDur = 0.45, hitPitch = 0, hitRoll = 0, hitPower = 0;
    let gazeYaw = 0, gazeOn = false;
    /* 轻量速度突变计：不用每帧开运动计，只留上一帧速度 */
    let lastVx = 0, lastVy = 0, hasV = false;

    /* ---------- 动作调度：演示通道 > 一次性 > 状态映射 > 待机小动作 ---------- */
    function pickAction(state, dt, allowIdle,activity,progress,moving){
      const seqList = (owner ? SEQ_OWNER : SEQ_PUBLIC)[state] || null;
      if (seqList && once) once = null;

      if (forced){
        forced.t += dt;
        const A = ACT[forced.id==='flee'?'panicRun':forced.id];
        if (A && !A.state && ANIM[A.id]) return { id: A.id, ph: (forced.t % A.dur) / A.dur,
          t: A.id==='panicRun'?forced.t%A.dur:forced.t };
        return null;
      }

      if(activity && ANIM[activity] && !once?.explicit){
        once=null;seq.key=null;
        const ph=clamp(num(progress,0),0,1);
        return {id:activity,ph,t:ph*ACT[activity].dur};
      }
      if(once && !once.explicit && (!allowIdle || moving && !IDLE_WALK.includes(once.id)))once=null;

      if (once){
        once.t += dt;
        const A = ACT[once.id];
        if (once.t >= once.dur){
          once = null;
          if (A && A.state) forcedState = null;
          return null;
        }
        if (A && ANIM[once.id]) return { id: once.id, ph: clamp(once.t / once.dur, 0, 0.999), t: once.t };
        return null;
      }

      if (state === 'sleep' || state === 'mop' || state === 'photo' ||
          state === 'dead' || state === 'downed' || state === 'slip' ||
          state === 'poopBuried' || state === 'poopFaint') return null;

      if (seqList && seqList.length){
        if (seq.key !== state){ seq.key = state; seq.i = 0; seq.t = 0; }
        seq.t += dt;
        let A = ACT[seqList[seq.i]];
        while (A && seq.i < seqList.length - 1 && seq.t >= A.dur){
          seq.t -= A.dur; seq.i++;
          A = ACT[seqList[seq.i]];
        }
        const loop = seq.i === seqList.length - 1;
        // 逃跑一直由步点驱动，不能每过一个动作周期重新受惊。
        if (loop && A.id!=='panicRun') seq.t = seq.t % A.dur;
        return { id: A.id, ph: clamp(seq.t / A.dur, 0, 0.999), t: seq.t };
      }
      seq.key = null;

      /* 待机小动作：站着/走路隔 4~9 秒来一个，相位按实例错开 */
      if (allowIdle){
        idleCd -= dt;
        if (idleCd <= 0){
          idleCd = 4.0 + rand((seed + (t * 37 | 0)) & 0xffff) * 5.0;
          const pool = moving ? IDLE_WALK : IDLE_STAND;
          let id = pool[(rand((seed + (t * 71 | 0)) & 0xffff) * pool.length) | 0];
          if(id==='adjustHat' && !hatK || id==='phoneCheck' && (owner || !phoneUser) ||
              handGear.children.length && handIndex===1 && ['phoneCheck','scratchHead','adjustHat'].includes(id))
            id='lookAround';
          if (id && ACT[id]) once = { id, t: 0, dur: ACT[id].dur };
        }
      }
      return null;
    }

    /* ---------- 对外接口（preview / playOnce / playing / poseId） ---------- */
    function preview(id){
      if (id === null || id === undefined){
        forced = null; forcedState = null; once = null; seq.key = null;
        return true;
      }
      const A = ACT[id];
      if (!A) return false;
      if (A.ownerOnly && !owner) return false;     /* 路人不演主人动作 */
      forced = { id, t: 0 };
      forcedState = A.state || null;
      once = null; seq.key = null;
      return true;
    }

    function playOnce(id, dur){
      const A = ACT[id];
      if (!A) return false;
      if (A.ownerOnly && !owner) return false;
      if (forced) return false;                    /* 演示通道优先，不抢 */
      once = { id, t: 0, dur: Math.max(0.12, num(dur, A.dur)), explicit:true };
      forcedState = A.state || null;
      seq.key = null;
      return true;
    }

    function playing(){
      return once ? { id: once.id, t: once.t, dur: once.dur } : null;
    }

    function poseId(){
      if (forced) return forced.id;
      if (once) return once.id;
      if (curAct) return curAct;
      return forcedState || lastState;
    }

    function actionIds(){
      const out = [];
      for (const a of ACTIONS) if (!a.ownerOnly || owner) out.push(a.id);
      return out;
    }

    let poopMat = null, poopChest = null, poopShoulders = null, poopFace = null, poopCrown = null, poopDome = null, dizzyStars = null, stinkGlow = null;
    function ensurePoopOverlay(){
      if (poopMat) return;
      poopMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.04 });
      const mk = (defs, parent, name) => {
        const parts = [];
        for (const [x, y, z, sx, sy, sz, col] of defs){
          addPart(parts, sphG(1, 8, 6), col, x, y, z, 0, 0, 0, sx, sy, sz);
        }
        const mesh = meshOf(parts, poopMat);
        mesh.name = name; mesh.castShadow = false; mesh.visible = false;
        parent.add(mesh);
        return mesh;
      };
      poopChest = mk([
        [0, 0.34, front + 0.02, 0.13, 0.095, 0.045, '#6b451c'],
        [-0.08, 0.24, front + 0.015, 0.08, 0.065, 0.035, '#7c5224'],
        [0.09, 0.39, front + 0.018, 0.075, 0.06, 0.032, '#5a3814'],
        [0.02, 0.17, front + 0.012, 0.06, 0.05, 0.03, '#835a2a']
      ], upper, 'poop:chest');
      poopShoulders = mk([
        [-SW * 0.36, 0.565, 0.02, 0.105, 0.045, 0.095, '#6b451c'],
        [SW * 0.36, 0.565, 0.02, 0.11, 0.048, 0.09, '#7a5022'],
        [-SW * 0.28, 0.49, front + 0.018, 0.065, 0.06, 0.035, '#593612'],
        [SW * 0.30, 0.48, front + 0.018, 0.068, 0.055, 0.035, '#825928']
      ], upper, 'poop:shoulders');
      poopFace = mk([
        [0.032, 0.112, 0.104, 0.052, 0.042, 0.024, '#6b451c'],
        [-0.042, 0.145, 0.102, 0.045, 0.036, 0.022, '#7d5426'],
        [0.005, 0.068, 0.098, 0.038, 0.028, 0.02, '#5a3814'],
        [-0.015, 0.178, 0.095, 0.042, 0.028, 0.022, '#7c5224']
      ], headPivot, 'poop:face');
      poopCrown = mk([
        [0, 0.242, 0.01, 0.095, 0.048, 0.092, '#6b451c'],
        [0.012, 0.278, 0.014, 0.062, 0.036, 0.06, '#7e5526'],
        [0.004, 0.305, 0.01, 0.032, 0.026, 0.032, '#8d6230']
      ], headPivot, 'poop:crown');
      // 整个头部被屎山包住的大坨罩子
      poopDome = mk([
        [0, 0.135, 0.04, 0.155, 0.15, 0.15, '#644018'],
        [0.02, 0.14, 0.12, 0.115, 0.105, 0.085, '#784e20'],
        [-0.03, 0.21, 0.07, 0.105, 0.082, 0.095, '#583612'],
        [0.01, 0.135, 0.185, 0.068, 0.062, 0.052, '#8a5f2d'],
        [0.005, 0.138, 0.228, 0.034, 0.034, 0.032, '#996d38']
      ], headPivot, 'poop:dome');
      // 晕倒时的绕头旋转金星（仰躺时 headPivot 的 +Z 朝向正上方）
      dizzyStars = new THREE.Group();
      dizzyStars.name = 'poop:stars';
      dizzyStars.position.set(0, 0.15, 0.31);
      const starMat = new THREE.MeshStandardMaterial({ color: 0xffe45a, emissive: 0xffb820, emissiveIntensity: 0.75, roughness: 0.3 });
      for (let i = 0; i < 3; i++){
        const ang = i * (TAU3 / 3);
        const sm = new THREE.Mesh(boxG(0.046, 0.046, 0.046), starMat);
        sm.position.set(Math.cos(ang) * 0.16, Math.sin(ang) * 0.16, 0);
        sm.rotation.set(0.7, 0.7, ang);
        dizzyStars.add(sm);
      }
      dizzyStars.visible = false;
      headPivot.add(dizzyStars);
      stinkGlow = glowSprite(0x88cc44, 1.15, 0.34);
      stinkGlow.position.set(0, 0.68, 0.02);
      stinkGlow.visible = false;
      upper.add(stinkGlow);
    }

    function alignGear(swing){
      const arm=arms[handIndex].pivot;
      handGear.quaternion
        .copy(pose.quaternion)
        .multiply(upper.quaternion)
        .multiply(arm.quaternion)
        .multiply(gearHand.quaternion)
        .invert();
      if(upper.rotation.y)handGear.rotateY(upper.rotation.y);
      if(swing)handGear.rotateX(swing);
    }

    /* ---------- 每帧摆姿态 ---------- */
    function update(a, dt, isOwner){
      dt = Math.min(0.06, num(dt, 0.016));
      t += dt;
      a = a || {};

      const state = forcedState || a.state || 'walk';
      lastState = state;
      const sp = Math.hypot(num(a.vx, 0), num(a.vy, 0));

      const sleepState = state === 'sleep';
      const dead = state === 'dead' || state === 'downed' || !!a.dead;
      const slip = state === 'slip';
      const buried = state === 'poopBuried';
      const poopFaint = state === 'poopFaint' || (dead && (a.deathKind === 'poop'));
      const buriedT = buried ? num(a.poopBuriedT, num(a.t, 0)) : 0;
      const lying = dead || slip || buried || poopFaint;
      const poopCoat = clamp(num(a.poopCoat, 0), 0, 1);
      const headBuried = !!a.headBuried && poopCoat >= 0.7;
      const poopStruggle = (slip || state === 'downed') && !a.dead && num(a.poopStruggleUntil, 0) > G.t;
      const poopShame = !buried && !poopFaint && !lying && poopCoat > 0.25 && num(a.poopShameUntil, 0) > G.t;
      const now=G.t;
      const fallAge=slip&&a.flop&&!forced?now-a.flop.time:Infinity;
      const flail=fallAge<.39?fall(fallAge,.19,.39):0;
      const highPhone=slip&&!dead&&!a.launched&&a.flop?.phone&&fallAge<3.5;
      const filming=a.cameraman&&a.backUntil>now&&state==='watch'&&!a.launched&&!a.burning;
      const holdCup=slip&&!dead&&!a.launched&&a.flop?.cup&&fallAge<3.5;
      const hopping=a.hopUntil>now&&!lying&&!a.launched&&state!=='rage';
      const dampShoe=(hopping||slip&&fallAge<3.5)&&!!a.flop?.suit;
      const duvet=a.quiltAt!=null&&!dead?now-a.quiltAt:Infinity;
      const panic = state === 'flee' || state === 'panic' || state === 'startle' || forced?.id==='panicRun';
      const rage = state === 'rage' || state === 'chase';
      const mopState = state === 'mop';
      const photo = state==='photo'||state==='phone';
      const watchState = state === 'curious' || state === 'watch' || state === 'notice';

      /* ---- 灾难 / 天气通道（模拟层字段全部可缺） ---- */
      const burning = (state === 'burn') || !!a.burning || !!a.onFire;
      const charred = !!a.charred;
      const airL = a.launched || null;
      const air = !!airL || state === 'launched';
      const deathKind = a.deathKind || '';
      const blastDead = dead && deathKind === 'blast';
      const fireDead = dead && (deathKind === 'fire' || charred);
      const coverK = clamp(num(a.cover, 0), 0, 1);
      const shiverK = clamp(num(a.shiver, 0), 0, 1);
      const squintK = clamp(num(a.squint, 0), 0, 1);
      const umbK = clamp(num(a.umb, 0), 0, 1);
      const windK = clamp(num(a.windLean, 0), 0, 1);
      const snowK = clamp(num(a.snow, 0), 0, 1);
      const wetK = clamp(num(a.wet, 0), 0, 1);
      const umbBurned = !!a.umbBurned;
      const umbFlip = clamp(num(a.umbFlipped, 0), 0, 1);

      const runState = panic || rage || burning || state === 'shelter' || air;
      const walkSpeed=forcedState || forced?.id==='panicRun' ? (runState?132:state==='walk'?55:0):num(a.walkSpeed,sp);
      const moving=walkSpeed>4;
      const seated=lying?0:clamp(num(a.seatMix,0),0,1);
      const narrow=a.railFall?.body;
      const confined=!lying && a.rail && a.aisle;
      const doorway=confined?num(a.doorway,0):0;
      const duck=doorway*clamp((hatK?1.79:1.73)-1.64/S,.015,.29);

      /* ---- 受击检测：被扑 / 被撞时速度一帧内突变 ----
         后仰方向取加速度在身体局部坐标里的前后/左右分量，
         推前就前倾、推后就后仰、推侧就往那一侧倒。 */
      const vxNow = num(a.vx, 0), vyNow = num(a.vy, 0);
      const dtS = Math.max(1e-3, dt);
      const ax = (vxNow - lastVx) / dtS, ay = (vyNow - lastVy) / dtS;
      const accel2 = ax * ax + ay * ay;
      if (hasV && !lying && hitT <= 0 && panic && accel2 > 6500 * 6500){
        const c0 = Math.cos(num(a.ang, 0)), s0 = Math.sin(num(a.ang, 0));
        const af = clamp((ax * c0 + ay * s0) / 9000, -1, 1);
        const al = clamp((ax * s0 - ay * c0) / 9000, -1, 1);
        hitPower = clamp(Math.sqrt(accel2) / 12000, 0.4, 1);
        hitPitch = af * 0.38 * hitPower;
        hitRoll = -al * 0.30 * hitPower;
        hitT = hitDur;
      }
      lastVx = vxNow; lastVy = vyNow; hasV = true;
      if (hitT > 0) hitT = Math.max(0, hitT - dt);
      const hitE = hitT > 0 ? Math.pow(hitT / hitDur, 0.8) : 0;

      pose.visible = !sleepState;
      if (sleepState) ensureSleep();
      if (sleep){
        sleep.visible = sleepState;
        /* 睡觉：整只人是被子，只有呼吸与 zzz 在动 */
        sleep.position.y=duvet<1.14?.39*bump(duvet,0,1.14):0;
        sleep.rotation.x=duvet<1.14?-.91*bump(duvet,0,1.14):0;
        if(sleepZ)sleepZ.visible=duvet>=1.14;
      }
      if(duvet<1.24&&!sleepState&&!blanket){
        const parts=[];
        addPart(parts,FORM3.cushion(.718,.16,1.01),'#914e4c',0,0,0);
        for(const z of [-.404,.38])addPart(parts,boxG(.71,.035,.065),'#f3d5a1',0,.078,z);
        blanket=meshOf(parts,clothMat);blanket.name='owner:blanket';upper.add(blanket);
      }
      if(blanket){
        blanket.visible=duvet<1.24&&!sleepState&&!lying;
        blanket.rotation.x=1.28-.54*bump(duvet,0,.77);
        blanket.position.set(0,.246-.8*rise(duvet,.74,1.24),.24);
      }
      if (sleepState){
        // 睡姿有独立模型。切回床边站姿时不应继承倒地的旋转。
        lie = 0;
        const br = 1 + Math.sin(t * 1.5) * 0.025;
        if (quiltMesh) quiltMesh.scale.set(1, br, 1);
        blob.scale.set(1.15, 1, 1.5);
        blob.material.opacity = .7;
        if (sleepZ){
          sleepZ.position.y = 0.50 + Math.sin(t * 1.5) * 0.035;
          sleepZ.material.opacity = .55 + Math.sin(t * 1.5 + 1) * .22;
        }
        curAct = null;
        return;
      }

      // 有模拟层时读同一人的实际步点。展厅和独立模型按速度在本地推进。
      const live=!forced && !forcedState && Number.isFinite(a.stepPhase);
      const speed=walkSpeed/(40*S);
      const run=live?num(a.runMix,0):clamp((speed-1.95)/1.28,0,1);
      const grade=live?num(a.grade,0):0;
      const stride=live?num(a.stepLength,.54):clamp(.31+.21*speed,.315,.68+.46*run);
      phase=live?a.stepPhase:(phase+dt*speed*Math.PI/stride)%TAU3;
      moveBlend=live?num(a.stepWeight,0):damp(moveBlend,clamp(speed/.65,0,1),10,dt);

      /* 躺下量：躺平/滑倒/熏晕 → 1；埋屎未晕阶段二会撑起成跪坐（0.28） */
      const wantLie = poopFaint ? 1
                    : buried ? ((buriedT < 1.4 || a.poopWillFaint) ? 1 : clamp(1 - (buriedT - 1.4) / 0.55 * 0.72, 0.28, 1))
                    : (lying ? 1 - flail : 0);
      lie = damp(lie, wantLie, slip || buried || poopFaint ? 13 : 9, dt);

      resetP(P);
      P.lie = lie;

      const stepWeight=moveBlend;
      const swingAmp=lying?.12:stepWeight*(runState?.72:.42);
      // 肩膀跟对侧脚同拍，慢走时前臂松垂，跑起来收肘。慌张但停住时不原地抡臂。
      const effort=panic?Math.max(run,.64*stepWeight):run;
      const armAmp=stepWeight*(.275+effort*.31)*swingScale;
      const armCycle=Math.cos(phase-.06);

      /* 腿 */
      for (let i = 0; i < 2; i++){
        if (lying){
          P[LX[i]] = (i ? 0.28 : -0.18) * lie;
          P[LZ[i]] = (i ? -0.35 : 0.35) * lie;
          continue;
        }
        P[LX[i]] = Math.sin(phase + legs[i].ph) * swingAmp;
        P[LZ[i]] = 0;
      }

      /* 胳膊 */
      for (let i = 0; i < 2; i++){
        const s = arms[i].s;
        if (lying){
          P[AX[i]] = -0.25 * lie;
          P[AZ[i]] = s * 0.95 * lie;
          continue;
        }
        const swing=-s*armCycle;
        const rest=Math.sin(t*1.42+seedOff+i*2)*.025*(1-stepWeight);
        let ax=swing*armAmp+rest;
        let az=s*(.075+.045*effort);
        if (panic){
          ax+=.19*effort-.06;
          const bend=.22+effort*(.93-.14*swing);
          if(i)P.elbow1=bend;else P.elbow0=bend;
          P[AY[i]]=.16*stepWeight;
        } else if (rage){
          ax = -.17+ax*.9;
          az = s * .16;
        } else if (mopState){
          ax = -1.15 + Math.sin(t * 5.5) * 0.18;
          az = s * 0.12;
        } else if (watchState){
          ax = ax*.78-.06;
        }
        P[AX[i]] = ax;
        P[AZ[i]] = az;
      }

      /* ---- 空中：四肢张开，像被掀起来的一只布偶 ---- */
      if (air){
        P.arm0x = -1.55; P.arm1x = -1.55;
        P.arm0z = -1.00; P.arm1z = 1.00;
        P.leg0x = 0.45; P.leg1x = -0.35;
        P.leg0z = -0.25; P.leg1z = 0.25;
        P.jaw = Math.max(P.jaw, 0.55);
        P.lid = Math.max(P.lid, 0.30);
      }

      /* ---- 死亡姿态按 deathKind 分：炸飞是摊开、烧死是蜷缩 ---- */
      if (lying && blastDead){
        P.leg0x = -0.25 * lie; P.leg1x = 0.55 * lie;
        P.leg0z = 0.30 * lie;  P.leg1z = -0.30 * lie;
        P.arm0x = -0.70 * lie; P.arm1x = -1.35 * lie;
        P.arm0z = -1.05 * lie; P.arm1z = 1.10 * lie;
        P.headX = 0.05; P.headZ = 0.22 * lie;
        P.jaw = 0.35 * lie;
        P.lid = 0.55 * lie;
      } else if (lying && fireDead){
        /* 焦尸：摊在背上、四肢略微张开，轮廓要能看出是个人 */
        P.leg0x = 0.10 * lie; P.leg1x = -0.16 * lie;
        P.leg0z = -0.24 * lie; P.leg1z = 0.28 * lie;
        P.arm0x = -0.10 * lie; P.arm1x = -0.10 * lie;
        P.arm0z = 0.98 * lie; P.arm1z = -0.98 * lie;
        P.grip0 = 0.5 * lie; P.grip1 = 0.5 * lie;
        P.headX = 0.24 * lie; P.headZ = 0.12 * lie;
        P.jaw = 0.22 * lie;
        P.lid = 0.55 * lie;
      }

      /* 躯干：走路起伏 + 前倾 + 张望；常驻一点呼吸，站着也活着 */
      const bob = Math.sin(phase * 2) * (moving ? 0.012 : 0.003);
      let lean = 0;
      if (rage) lean = 0.22;
      else if (panic) lean = .06+.08*stepWeight;
      else if (mopState) lean = 0.30;
      else if (watchState) lean = 0.12;
      else if (moving) lean = 0.05;

      const br = Math.sin(t * 1.35 + seedOff * 0.7);
      P.bob = bob * (1 - lie);
      P.upperY = -lie * 0.06 + 0.006 * br * (1 - lie);
      P.upperX = lean + Math.sin(t * 1.8) * 0.008 + 0.006 * br * (1 - lie) + lie * 0.12;
      P.upperZ = (moving && !lying) ? Math.sin(phase) * 0.02 : 0;

      /* 受击：整只身体沿撞击方向倾，上身再多一点；角度与方向同号 */
      P.poseX = hitPitch * hitE;
      P.roll = hitRoll * hitE;
      P.upperX += hitPitch * hitE * 0.55;

      /* 头：东张西望 / 惊 / 怒 */
      let hy = Math.sin(t * 0.55+seedOff) * 0.12 + Math.sin(t * 0.23+seedOff) * 0.08;
      if (watchState) hy = Math.sin(t*.9+seedOff)*(state==='watch'?.08:.3);
      if (panic) hy = Math.sin(t*3.6+seedOff)*.15;
      if (lying) hy = 0.3;
      P.headY = hy;
      P.headX = (rage ? -0.1 : (watchState ? 0.12 : 0)) + lie * 0.15;
      P.headZ = 0;

      /* ---- 倒地被拉 1~3 坨：挣扎护脸扭动 ---- */
      if (poopStruggle && !buried){
        P.roll += Math.sin(t * 14) * 0.18;
        P.arm0x = -1.35 + Math.sin(t * 18) * 0.28;
        P.arm1x = -1.35 - Math.sin(t * 18) * 0.28;
        P.arm0z = 0.28; P.arm1z = -0.28;
        P.elbow0 = 1.45; P.elbow1 = 1.45;
        P.headY = Math.sin(t * 16) * 0.52;
        P.headZ = Math.cos(t * 13) * 0.16;
        P.lid = Math.max(P.lid, 0.85);
        P.jaw = Math.max(P.jaw, 0.45);
      }

      /* ---- 头被埋晕 / 彻底熏昏死：全身瘫软、歪头闭眼、偶尔微抽 ---- */
      if (poopFaint){
        const aliveFaint = state === 'poopFaint' && !a.dead;
        const tw = aliveFaint ? Math.pow(Math.max(0, Math.sin(t * 2.8 + seedOff)), 16) : 0;
        P.leg0x = 0.08; P.leg1x = -0.14 + tw * 0.12;
        P.leg0z = 0.42; P.leg1z = -0.38;
        P.arm0x = -0.18 - tw * 0.14; P.arm1x = -0.32;
        P.arm0z = -1.18; P.arm1z = 1.24;
        P.elbow0 = 0.35; P.elbow1 = 0.45;
        P.headZ = 0.44; P.headX = 0.18; P.headY = 0.32;
        P.lid = 1; P.jaw = 0.26;
        P.roll = 0.08;
      }

      /* ---- 「彻底埋了」三阶段专属动画 ---- */
      if (buried){
        const personaKey = a.persona?.key || '';
        const isHot = personaKey === 'hothead' || !!a.persona?.chase || owner;
        const isClean = personaKey === 'clean' || !!a.persona?.mop;
        if (a.poopWillFaint && buriedT >= 1.15){
          // 即将晕过去：挣扎骤弱、喘气抽搐、歪头闭眼摊倒
          const fade = clamp((buriedT - 1.15) / 0.40, 0, 1);
          const w = 1 - fade * 0.85;
          P.leg0x = -0.15 + Math.sin(t * 14) * 0.25 * w;
          P.leg1x = -0.15 - Math.sin(t * 14) * 0.25 * w;
          P.leg0z = 0.36; P.leg1z = -0.34;
          P.arm0x = -1.1 * w - 0.2 * fade; P.arm1x = -1.1 * w - 0.3 * fade;
          P.arm0z = -0.55 - 0.6 * fade; P.arm1z = 0.55 + 0.65 * fade;
          P.elbow0 = 1.1 * w + 0.35 * fade; P.elbow1 = 1.1 * w + 0.45 * fade;
          P.headZ = 0.42 * fade; P.headY = Math.sin(t * 10) * 0.3 * w + 0.3 * fade;
          P.lid = 1; P.jaw = 0.55 * w + 0.28 * fade;
          P.roll = Math.sin(t * 9) * 0.18 * w + 0.08 * fade;
        } else if (buriedT < 1.4){
          // 阶段一：仰躺乱蹬腿 + 躯干翻滚 + 狂抹脸 → 0.82s 后猛力向外甩手甩屎
          P.leg0x = -0.35 + Math.sin(t * 20) * 0.58;
          P.leg1x = -0.35 - Math.sin(t * 20) * 0.58;
          P.leg0z = 0.28; P.leg1z = -0.28;
          P.roll = Math.sin(t * 11) * 0.34;
          P.headY = Math.sin(t * 15) * 0.52;
          P.headZ = Math.cos(t * 13) * 0.25;
          P.lid = 1;
          P.jaw = 0.52 + 0.32 * Math.abs(Math.sin(t * 14));
          if (buriedT < 0.82){
            P.arm0x = -1.52 + Math.sin(t * 22) * 0.22;
            P.arm1x = -1.52 - Math.sin(t * 22) * 0.22;
            P.arm0z = 0.35; P.arm1z = -0.35;
            P.elbow0 = 1.62; P.elbow1 = 1.62;
          } else {
            P.arm0x = -0.85; P.arm1x = -0.85;
            P.arm0z = -1.15 - Math.sin(t * 24) * 0.35;
            P.arm1z = 1.15 + Math.sin(t * 24) * 0.35;
            P.elbow0 = 0.35; P.elbow1 = 0.35;
          }
        } else {
          // 阶段二：艰难撑起跪坐 + 抹脸干呕 / 砸地发飙 / 生无可恋望天
          const sitU = clamp((buriedT - 1.4) / 0.55, 0, 1);
          P.poseY = -0.26 * sitU;
          P.leg0x = -1.15 * sitU; P.leg1x = -1.05 * sitU;
          P.leg0z = 0.22; P.leg1z = -0.22;
          if (isHot){
            if (buriedT < 2.1){
              P.arm0x = -1.45 + Math.sin(t * 20) * 0.2; P.arm1x = -1.45 - Math.sin(t * 20) * 0.2;
              P.arm0z = 0.25; P.arm1z = -0.25; P.elbow0 = 1.42; P.elbow1 = 1.42;
              P.upperX = 0.32; P.lid = 0.85; P.jaw = 0.45;
            } else if (buriedT < 2.65){
              const slam = bump((buriedT - 2.1) / 0.55, 0, 1);
              P.arm0x = -1.72 + slam * 1.38; P.arm1x = -1.72 + slam * 1.38;
              P.arm0z = -0.32; P.arm1z = 0.32; P.elbow0 = 0.55; P.elbow1 = 0.55;
              P.grip0 = 1; P.grip1 = 1;
              P.upperX = 0.24 + slam * 0.46; P.headX = 0.15 + slam * 0.25; P.jaw = 0.72;
            } else {
              P.arm0x = -0.65; P.arm1x = -0.65; P.arm0z = -0.45; P.arm1z = 0.45;
              P.elbow0 = 1.1; P.elbow1 = 1.1; P.grip0 = 1; P.grip1 = 1;
              P.upperX = 0.22; P.headX = -0.14; P.twist = Math.sin(t * 28) * 0.09; P.jaw = 0.55;
            }
          } else if (isClean){
            const heave = bump((buriedT - 1.55) / 0.65, 0, 1) + bump((buriedT - 2.35) / 0.65, 0, 1);
            P.upperX = 0.35 + heave * 0.48; P.headX = 0.38 + heave * 0.35;
            P.jaw = 0.35 + heave * 0.60; P.lid = 0.95;
            P.arm0x = -0.95 + Math.sin(t * 28) * 0.32; P.arm1x = -0.95 - Math.sin(t * 28) * 0.32;
            P.arm0z = -0.78; P.arm1z = 0.78; P.elbow0 = 1.12; P.elbow1 = 1.12;
            P.twist = Math.sin(t * 22) * 0.12;
          } else if (buriedT < 2.55){
            const heave = bump((buriedT - 1.55) / 0.55, 0, 1) + bump((buriedT - 2.15) / 0.55, 0, 1);
            P.upperX = 0.30 + heave * 0.46; P.headX = 0.32 + heave * 0.34;
            P.jaw = 0.30 + heave * 0.58; P.lid = 0.92;
            P.arm0x = -1.25; P.arm1x = -1.25; P.arm0z = 0.24; P.arm1z = -0.24;
            P.elbow0 = 1.38; P.elbow1 = 1.38;
          } else {
            // 生无可恋：双臂摊开、仰头望天微抖
            P.upperX = -0.06; P.headX = -0.42; P.headZ = Math.sin(t * 9) * 0.16;
            P.arm0x = -0.35; P.arm1x = -0.35; P.arm0z = -0.82; P.arm1z = 0.82;
            P.elbow0 = 0.45; P.elbow1 = 0.45; P.jaw = 0.40; P.lid = 0.65;
          }
        }
      } else if (poopShame){
        // 阶段三：社死逃亡（双手举开不敢碰脏衣服、捂脸狂奔）或满身屎狂暴追杀
        if (rage){
          P.arm0z = -0.48 + Math.sin(t * 18) * 0.22;
          P.arm1z = 0.48 - Math.sin(t * 18) * 0.22;
          P.jaw = Math.max(P.jaw, 0.55);
        } else {
          P.arm0x = -0.92 + Math.sin(t * 14) * 0.14;
          P.arm0z = -0.58; P.elbow0 = 1.38;
          P.arm1x = -1.18; P.arm1z = -0.18; P.elbow1 = 1.55;
          P.headX = 0.22; P.lid = Math.max(P.lid, 0.65); P.jaw = Math.max(P.jaw, 0.32);
        }
      }

      /* 附属物 */
      P.mop = (mopState && !lying) ? 1 : 0;
      if (owner) P.torch = (num(a.torch, 0) > 0.08 && !lying) ? 1 : 0;

      /* ---- 天气姿态：缩脖搓手 / 捂口鼻 / 撑伞 / 迎风 ----
         注意：必须放在躯干/头之后——前面的基础层会整体赋值，放在前面会被吃掉。 */
      if (!lying){
        if (shiverK>.02 && forced?.id!=='shiver') ANIM.shiver(0,P,t+seedOff,shiverK);
        if (coverK > 0.02 && umbK < 0.5){
          P.grip1 = Math.max(P.grip1, 0.80 * coverK);
          P.headX += 0.10 * coverK;
        }
        if (umbK > 0.03){
          P.arm1y += 0.35 * umbK;
          P.grip1 = Math.max(P.grip1, umbK);
        }
        P.upperZ += windK * 0.10;
        P.upperX += windK * 0.10;

        /* 步态：醉汉打晃、大爷前倾、小孩弹跳 */
        if (gait === 'drunk' && moving){
          P.upperZ += Math.sin(phase * 0.85) * 0.13;
          P.roll += Math.sin(phase * 0.85 + 1.2) * 0.06;
          P.headZ += Math.sin(phase * 1.3) * 0.10;
        } else if (gait === 'old' && moving){
          P.upperX += 0.12;
          P.headX += 0.10;
        } else if (gait === 'bouncy' && moving){
          P.bob += Math.abs(Math.sin(phase)) * 0.020;
        }
      }
      P.umb = umbK; P.shiver = shiverK; P.cover = coverK;
      P.squint = squintK; P.wind = windK;
      P.burn = burning ? 1 : 0;
      if (squintK > 0.02) P.lid = Math.max(P.lid, 0.55 * squintK);

      /* ---- 动作叠加层 ---- */
      const allowIdle=!a.post?.office && !a.activity && !lying && !seated && !confined && !a.attention && !a.role &&
        !a.lookBoth && !a.scan && umbK<.1 && coverK<.1 && shiverK<.1 && run<.24 &&
        (state==='walk'||state==='idle'||state==='patrol'||state==='return');
      let cue=(state==='walk'||state==='routine'||state==='idle' && a.role) && !lying && (!a.seesRat || a.post?.office && a.familiar) && !a.doorway && umbK<.1 &&
        coverK<.1 && shiverK<.1 ? a.activity:null;
      // 夜间回家和候车的班表共用哈欠动作，留少数人伸展，晨练仍完整播放。
      if(cue==='yawnStretch' && a.routine?.id!=='stretch' && (moving || seed%5!==0))cue='lookAround';
      const act=pickAction(state,dt,allowIdle,cue,a.activityPhase,moving);
      const keyboard=seated && (cue==='typing'||cue==='mouse');
      const sip=cue==='sip'?rise(a.activityPhase,.08,.34)*fall(a.activityPhase,.52,.76):0;
      const bite=cue==='meal'?bump(a.activityPhase,.1,.52)+bump(a.activityPhase,.59,.96):0;
      curAct = act ? act.id : keyboard || sip || bite || cue==='doze' ? cue : null;
      if (act){
        const fn = ANIM[act.id];
        const elapsed=act.id==='panicRun' && !forced ? Math.max(num(a.t,0),act.t) : act.t;
        if (fn) fn(act.ph, P, elapsed);
        // 游戏中惊醒时人已经站到床边，保留上身弹起的动作。展厅仍可预览完整坐起。
        if(act.id==='wakeJolt' && a.home && !forced){
          P.upperX+=P.lie*.28;
          P.lie=0;
        }
      }
      // 围观时按快门倒计时抬手，闪光过后放下。没有设备的人只转头看。
      const watching=state==='watch' && (!moving||a.backUntil>now) && (phoneUser || cameraPivot || a.cameraman || a.watchSource?.film) &&
        !crate && !a.brace && umbK<.1 && coverK<.1 && !(handGear.children.length && handIndex===1);
      if(!act && !lying && (photo || watching)){
        const until=num(a.photoT,1),flash=num(a.flash,0);
        if(a.backUntil>now||photo || flash>0 || (until>0 && until<.56)){
          const ph=(a.backUntil>now||photo)?.5:flash>0?.73+.27*(1-flash):.5*(1-until/.56);
          ANIM.photo(ph,P);
          curAct='photo';
        }
      }
      /* 动作层可能改了躺下量：以它为准，下一帧从这儿继续收敛 */
      lie = P.lie;

      /* 手臂滞后：躯干已经动了，手臂还留在上一拍 */
      armLag.step(P.upperX + P.poseX, dt, 3.0);
      const dLag = clamp((P.upperX + P.poseX) - armLag.v, -0.5, 0.5);
      P[AX[0]] -= dLag * 1.1;
      P[AX[1]] -= dLag * 1.1;

      // 先由模拟层决定看什么，骨架只把视线分给眼前的目标、下一个转角或声源。
      // 玩家藏起来或隔墙后不会有模型绕过感知逻辑继续追着看。
      gazeOn=false;gazeYaw=0;
      const ordinary=!lying && !air && !burning && !forced && !once?.explicit;
      if(ordinary){
        const anticipate=clamp(-num(a.turnAhead,0),-.96,.96);
        const glance=num(a.attention,0)>0 && !a.lookBoth;
        torsoTurn=damp(torsoTurn,anticipate*.31+num(a.shoulder,0)*.31,9,dt);
        P.twist+=torsoTurn+.084*Math.cos(phase-.3)*stepWeight;
        P.upperZ-=torsoTurn*.18;
        P.upperX+=run*.14+Math.max(0,grade)*.36+num(look.hunch,0)*.45;
        P.headX+=.14*Math.abs(grade);
        if(glance){
          const turn=clamp(-wrapPi(a.lookAngle-num(a.ang,0)),-1.3,1.3);
          const k=clamp(a.attention/.17,0,1);
          gazeYaw=clamp(turn*.77,-.86,.86);gazeOn=true;
          P.headY+=(gazeYaw-P.headY)*k;
          const pitch=Math.min(num(a.lookDown,0),.63-.19*Math.abs(gazeYaw)-.12*doorway);
          P.headX+=k*(pitch-P.headX)*(a.activity?.52:1);
          P.twist+=k*turn*.23;
        }else if(a.lookBoth)P.headY=.79*a.lookBoth;
        else if(anticipate)P.headY=anticipate*.65;
        if(state==='notice'){
          const start=bump(num(a.t,0),0,.35);
          P.upperX-=.25*start;P.arm0z-=.17*start;P.arm1z+=.17*start;
          P.jaw=Math.max(P.jaw,.28*start);
        }
        if(state==='curious' && !moving && !confined){
          P.upperX+=.24;P.headX+=.08;
        }
        if(owner && a.torch>.08 && (state==='patrol' || state==='chase')){
          P.twist-=num(a.scan,0)*.46;P.headY=-num(a.scan,0)*.54;
          P.headX=.16;
          P.arm1x=-.42;P.arm1z=.08;P.elbow1=1.1;P.grip1=.68;
          if(a.scan)curAct='searchSweep';
        }
      }
      if(confined){
        // 在狭窄的过道里保留受惊时的表情和缩肩，收住街上的跳跃和挥臂。
        P.poseX=P.poseZ=P.roll=0;
        P.poseY=-duck;
        P.upperX=.05*stepWeight+.14*doorway+(panic?-.06:rage?.07:0)+.006*br;
        P.headX+=.11*doorway;
        for(let i=0;i<2;i++){
          const swing=Math.cos(phase+legs[i].ph)*stepWeight;
          P[LZ[i]]=0;
          P[AX[i]]=swing*.23-(panic?.38:rage?.48:.07);
          P[AZ[i]]=arms[i].s*(panic?.14:.055);
          P[AY[i]]=panic?.5:0;
        }
      }
      if(seated){
        P.poseY+=(.52/S-.84-P.poseY)*seated;
        P.bob*=1-seated;
        // 双手落在膝边，视线和上身仍能跟随靠近的玩家。
        const flinch=panic?clamp(1-num(a.t,0)/.83,0,1):0;
        P.upperX+=(.06+.008*br-.19*flinch+(rage?.12:0)-P.upperX)*seated;
        for(let i=0;i<2;i++){
          P[LX[i]]+=(-1.52-P[LX[i]])*seated;
          P[AX[i]]+=(-.71-.025*i-.22*flinch-P[AX[i]])*seated;
          P[AZ[i]]+=(-arms[i].s*.135-P[AZ[i]])*seated;
          P[AY[i]]+=(.7*flinch-P[AY[i]])*seated;
        }
      }
      if(a.rail && ordinary){
        if(confined){
          const sway=num(a.surge,0)*(seated?.049:.114);
          P.upperZ+=sway;P.headZ-=sway*.68;
          if(!panic)P.grip1=Math.max(P.grip1,num(a.brace,0));
        }
      }
      if(seated && act?.id==='phoneCheck')ANIM.phoneCheck(act.ph,P);
      if(keyboard && ordinary){
        P.upperX+=.092*seated;
        if(!gazeOn){
          P.headX+=.035+.24*bump(a.activityPhase,.13,.37);
          P.headY+=.055*Math.sin(t*1.9+seedOff);
        }
      }
      if(sip && ordinary){P.headX-=.13*sip;P.grip1=1;}
      if(bite && ordinary){P.headX+=.1*bite;P.jaw=.1*bite*(1+Math.sin(t*13));}
      if(cue==='doze' && ordinary){
        const nod=bump(a.activityPhase,.02,.98);
        P.headX+=.46*nod;P.headZ+=.14*nod;P.upperX+=.1*nod;P.lid=Math.max(P.lid,Math.min(1,nod*2));
      }

      if(flail>0){
        const spin=fallAge*24;
        P.poseX-=.23*flail;P.headX-=.22*flail;P.jaw=.62;
        for(let i=0;i<2;i++){
          const side=i?1:-1;
          P[AX[i]]=flail*(-1.38+side*Math.sin(spin)*1.58);
          P[AZ[i]]=side*flail*(.91+Math.cos(spin)*.78);
          P[LX[i]]=flail*(.76*side*Math.cos(spin)-.28);
        }
      }
      if(ordinary){
        if(duvet<1.24){
          P.poseY+=.24*bump(duvet,0,.68);P.jaw=.82;
          P.arm0z=-.77;P.arm1z=.77;P.headX=.19;
        }
        if(a.breadAt!=null&&now-a.breadAt<.82){
          P.headX=.52;P.jaw=.58;P.upperX=.22;
          P.arm0z=-.62;P.arm1z=.62;
        }
        if(a.annoyedAt!=null&&now-a.annoyedAt<1.55){
          P.headX=.46*(1-rise(now-a.annoyedAt,.23,.96));
          P.headZ=-.21;P.lid=.48;P.upperX=.04;P.jaw=0;
        }else if(a.hushAt!=null&&now-a.hushAt<.81){
          P.jaw=P.arm0x=P.arm1x=0;P.arm0z=-.08;P.arm1z=.08;P.headX=.49;
        }else if(a.echoAt!=null&&now-a.echoAt<.6){
          const gasp=bump(now-a.echoAt,0,.6);
          P.jaw=.87*gasp;P.headX=-.29*gasp;P.poseY+=.12*gasp;
          P.arm0z-=.87*gasp;P.arm1z+=.87*gasp;
        }else if(a.complain?.until>now){
          const beat=Math.sin(t*14);
          P.arm0x=-.94+.72*beat;P.arm1x=-.94-.72*beat;P.elbow0=P.elbow1=.58;
          P.arm0z=-.38;P.arm1z=.38;P.upperX=.22;P.jaw=.45+.22*beat;
        }
        if(hopping){
          P.poseY+=.113*Math.abs(Math.sin((a.hopUntil-now)*10));
          P.arm0z=-1.09;P.arm1z=1.09;P.roll=.072;P.headX=.56;
        }
        if(a.stinkUntil>now){P.cover=1;P.lid=Math.max(.49,P.lid);P.headZ+=.16;}
        P.upperX+=.32*(a.brakeLean||0);
        if(a.sideEye>0){
          // 两侧的爱心座都在相邻乘客左手边。张嘴又闭上，再看一眼。
          const glance=.77+.17*Math.cos(a.sideEye*5.8);
          P.headY=-glance;P.headZ=-.18;P.headX=.4;P.lid=.36;
          P.jaw=.29*bump(a.sideEye,1.3,2.11);
        }
      }
      if(highPhone){P.phone=1;P.grip1=.84;P.headX=.34;P.headY=-.17;}
      if(filming){P.phone=1;P.grip1=.79;P.headX=.18;}
      if(a.inquest&&ordinary){
        const elapsed=now-a.inquest.at;
        if(a.inquest.type==='sample'){
          const amount=rise(elapsed,0,.38)*fall(elapsed,1.84,2.26);
          P.poseY-=.43*amount;P.upperX+=1.05*amount;P.headX=.18;
        }else if(a.inquest.type==='report'){
          P.poseY-=.97*fall(elapsed,.1,.74);P.upperX+=.58*fall(elapsed,.1,.74);
          P.headX=.49;P.jaw=.16;
        }
      }
      // 蹲下摸卡皮巴拉/金丝熊：右手顺着背来回摸，左手搭在膝上。金丝熊矮，腰弯得更低。
      const petting=state==='pet'&&ordinary&&!moving;
      if(petting){
        const low=clamp(num(a.petLow,0),0,1),k=rise(num(a.t,0),0,.42),stroke=Math.sin(t*4.6);
        P.poseY-=.43*k;
        P.upperX+=(PET_POSE.lean+PET_POSE.leanLow*low-P.upperX)*k;
        P.headX+=(.34+.1*low-P.headX)*k;P.headY*=1-.5*k;
        P.arm1x+=(PET_POSE.arm+PET_POSE.armLow*low+PET_POSE.sweep*stroke-P.arm1x)*k;
        P.arm1z+=(.1-P.arm1z)*k;P.arm1y+=(0-P.arm1y)*k;
        P.elbow1+=(PET_POSE.elbow-.1*stroke-P.elbow1)*k;P.grip1=.12*k;
        P.arm0x+=(-.62-P.arm0x)*k;P.arm0z+=(-.16-P.arm0z)*k;P.elbow0+=(.62-P.elbow0)*k;
        P.jaw=Math.max(P.jaw,.16*k);P.lid=Math.max(P.lid,.18*k);
        curAct='pet';
      }

      // 特殊倒地、跳起、抓取保留整身动画；站立和移动时按每只脚的目标反解髋膝踝。
      if(narrow&&lying){
        // 过道内收臂屈膝。髋、头和脚沿纵轴滑行，保留失衡动作和表情。
        lie=P.lie=narrow.tilt;
        P.bob=P.upperY=P.twist=P.upperZ=0;
        P.upperX=.075*lie;
        for(let i=0;i<2;i++){
          const side=arms[i].s;
          P[LZ[i]]=side*.032;
          P[LX[i]]=-.15-.09*lie+side*.08*flail;
          P[AZ[i]]=side*.035;
          P[AX[i]]=-.14-.35*flail;
          P[AY[i]]=.18*flail;
        }
        P.elbow0=P.elbow1=.26+.32*lie;
      }
      const special=lying || air || lie>.055 || state==='wake' ||
        ['angryStomp','stumble','sitDown','wakeJolt','rageLunge','grab','launched','charred'].includes(curAct);
      const dip=ordinary && state==='curious' && !moving && !confined?.095:0;
      const pelvis=gaitPose(legs[0].step,legs[1].step,phase,stride,run,stepWeight,grade,duck+dip);
      const hip=special?.84:pelvis+duck+(.84-pelvis-duck)*seated;
      const rocking=.016*Math.sin(t*1.32+seedOff)*(1-stepWeight);
      hipShift=damp(hipShift,special?0:(1-seated)*(rocking-.024*Math.sin(phase)*stepWeight),18,dt);
      for (let i = 0; i < 2; i++){
        const leg=legs[i],q=leg.step;
        leg.pivot.position.set(leg.x+hipShift,hip,0);
        leg.pivot.rotation.z=damp(leg.pivot.rotation.z,special?P[LZ[i]]:-hipShift/.76,R_LIMB,dt);
        if(special){
          leg.pivot.rotation.x=damp(leg.pivot.rotation.x,P[LX[i]],R_LIMB,dt);
          leg.knee.rotation.x=damp(leg.knee.rotation.x,.18,R_LIMB,dt);
          leg.ankle.rotation.x=damp(leg.ankle.rotation.x,0,R_LIMB,dt);
        }else{
          leg.pivot.rotation.x=q.thigh+(-1.52-q.thigh)*seated;
          leg.knee.rotation.x=q.knee+(1.5-q.knee)*seated;
          leg.ankle.rotation.x=q.ankle*(1-seated);
          if((a.inquest?.type==='sample'||petting)&&ordinary){
            const h=clamp(-P.poseY/.43,0,1);
            leg.pivot.rotation.x=-1.13*h;leg.knee.rotation.x=2.26*h;leg.ankle.rotation.x=-1.13*h;
          }
          if(hopping&&!i){leg.pivot.rotation.x=-.73;leg.knee.rotation.x=1.68;leg.ankle.rotation.x=-.37;}
        }
      }
      if(dampShoe&&!looseShoe){
        const parts=[];
        addPart(parts,sphG(1,10,6),shoe,0,.059,.032,0,0,0,.069,.056,.143);
        addPart(parts,boxG(.115,.022,.25),'#2b2320',0,.021,.03);
        looseShoe=meshOf(parts,clothMat);looseShoe.name='witness:shoe';root.add(looseShoe);
        const wool=[];addPart(wool,sphG(1,10,6),'#eee6de',0,-.028,.026,0,0,0,.054,.052,.128);
        sock=meshOf(wool,clothMat);legs[0].knee.add(sock);
      }
      if(looseShoe){
        looseShoe.visible=sock.visible=!!dampShoe;
        legs[0].ankle.scale.setScalar(dampShoe?.01:1);
        sock.position.y=-.37;
        const q=clamp((now-(a.flop?.time??0)-.14)/.62,0,1);
        looseShoe.position.set(-.11-(narrow?.13:.395)*q,.52*Math.sin(q*Math.PI),-.48*q);
        looseShoe.rotation.set(q*TAU3,.81*q,0);
        const shoeAt=a.flop?.shoe;
        if(dampShoe&&shoeAt){
          // 以起跳前落地的位置为锚点，演员转身或跳开时鞋子留在原地。
          const dx=(shoeAt.x-a.x)/(TILE*S),dz=(shoeAt.y-a.y)/(TILE*S),yaw=a.ang-shoeAt.ang;
          looseShoe.position.set(-.505*Math.cos(yaw)-.48*Math.sin(yaw)+dx*Math.sin(a.ang)-dz*Math.cos(a.ang),
            0,.505*Math.sin(yaw)-.48*Math.cos(yaw)+dx*Math.cos(a.ang)+dz*Math.sin(a.ang));
          looseShoe.rotation.set(0,.81+yaw,0);
        }
        looseShoe.scale.setScalar(hopping?clamp((a.hopUntil-now)*4,0,1):1);
      }
      const carrying=handGear.children.length && !(a.dropped && prop==='shopping') && !(filming&&handIndex===1) &&
        !lying && !burning && !air && !mopState;
      if(ordinary && carrying && (handIndex===1 && (cue==='greet'||cue==='browse') ||
          handIndex===0 && cue==='explain')){
        P[AX[1-handIndex]]=P[AX[handIndex]];
        P[AZ[1-handIndex]]=-P[AZ[handIndex]];
        if(handIndex)P.elbow0=P.elbow1;
        else P.elbow1=P.elbow0;
      }
      // 固定接触点会绕三个轴转动关节。松开时整组旋转回到步态，不能残留侧扭。
      // 松开车内扶手时，旧的握杆姿势不能随身体旋转到侧墙另一边。
      const shoulderBlend=narrow?1:1-Math.exp(-R_LIMB*dt),elbowBlend=narrow?1:1-Math.exp(-20*dt);
      for (let i = 0; i < 2; i++){
        const A = arms[i];
        let flex=i?P.elbow1:P.elbow0;
        const free=!act || act.id==='lookAround' || act.id==='survey' || act.id==='listen' ||
          act.id==='breathe' || (!i && act.id==='phoneCheck');
        if(!flex && !special && !a.role && !mopState && !panic && free){
          flex=.12+stepWeight*(.13+.055*A.s*armCycle)+run*(.78+.11*A.s*armCycle)+seated*.32;
          P[AX[i]]+=flex*.4+restAngle*(1-seated);
        }
        if(ordinary && carrying && i===handIndex && !(i && umbK>.1)){
          P[AX[i]]=.08+(i?-1:1)*.16*Math.cos(phase-.26)*stepWeight-.27*seated;
          P[AZ[i]]=A.s*(.16+.12*seated);flex=.18+.09*stepWeight;
        }
        A.elbow.quaternion.slerp(orient.setFromEuler(armTarget.set(-flex,0,0)),elbowBlend);
        A.pivot.quaternion.slerp(orient.setFromEuler(armTarget.set(P[AX[i]],0,P[AZ[i]])),shoulderBlend);
        /* 耸肩：肩 pivot 整体上顶，手臂自然跟着上去 */
        A.y = damp(A.y, 0.505 + 0.055 * P[AY[i]], R_LIMB, dt);
        A.pivot.position.y = A.y;
      }

      upper.position.x=hipShift;
      upper.position.y = damp(upper.position.y, hip + P.bob + P.upperY, R_TORSO, dt);
      upper.rotation.x = damp(upper.rotation.x, P.upperX, R_TORSO, dt);
      upper.rotation.y = damp(upper.rotation.y, P.twist, R_TORSO, dt);
      upper.rotation.z = damp(upper.rotation.z, P.upperZ, R_TORSO, dt);

      headPivot.rotation.x = damp(headPivot.rotation.x, P.headX, R_HEAD, dt);
      headPivot.rotation.y = damp(headPivot.rotation.y, P.headY, R_HEAD, dt);
      headPivot.rotation.z = damp(headPivot.rotation.z, P.headZ, R_HEAD, dt);

      jawPivot.rotation.x = damp(jawPivot.rotation.x, P.jaw * 0.55, 18, dt);
      handPivot.rotation.x = damp(handPivot.rotation.x, -1.15 * P.grip1, 16, dt);

      /* 眼皮：常驻眨眼 + 动作层的眯眼，薄片从上往下盖 */
      const lid = Math.max(P.lid, blink(t + seedOff, seed));
      lidNow = damp(lidNow, lid, 30, dt);
      lidMesh.scale.y = 0.13 + 0.87 * lidNow;
      lidPivot.position.y=EYE_Y+.009*(1-lidNow);
      /* 睁眼时不画眼皮，省一次 draw call */
      lidMesh.visible = lidNow > 0.03;

      /* 整体（躺 / 坐 / 前扑）：倾斜绕脚底，位移在 posed 坐标里加 */
      pose.position.x = 0;
      if(narrow&&lying){
        const pitch=narrow.tilt*Math.PI*.5,along=Math.sin(pitch);
        pose.rotation.set(-pitch,0,0);
        pose.position.set(0,.004+.166*along,hip*along);
      }else{
        pose.rotation.x = damp(pose.rotation.x, -P.lie * Math.PI * 0.48 + P.poseX, R_POSE, dt);
        pose.rotation.z = damp(pose.rotation.z, P.roll, R_POSE, dt);
        pose.position.y = damp(pose.position.y, P.lie * 0.10 + P.poseY, R_POSE, dt);
        pose.position.z = damp(pose.position.z, -P.lie * 0.02 + P.poseZ, R_POSE, dt);
      }

      /* ---- 抛飞：直接写整体翻滚与离地高度（模拟层的 z 是米） ---- */
      let airH = 0;
      if (airL){
        airH = Math.max(0, num(airL.z, 0));
        pose.rotation.x = num(airL.rot, 0);
        pose.rotation.z = Math.sin(num(airL.rot, 0) * 0.7) * 0.45;
        pose.position.y = airH + 0.02;
        if(a.railFall?.phase==='air'){
          // 绕髋部翻转。车站场景的根节点已经包含脚下的站台高差。
          const f=a.railFall,k=airL.t/f.flight;
          const rx=Math.atan2(Math.sin(airL.rot),Math.cos(airL.rot));
          const rz=Math.sin(k*Math.PI*2)*.42;
          const pivot=hip*Math.min(1,5*k,5*(1-k));
          pose.rotation.set(rx,0,rz);
          pose.position.set(pivot*Math.sin(rz),
            Math.max(0,airH-f.base)/S+.1+pivot*(1-Math.cos(rx)*Math.cos(rz)),
            -.02-pivot*Math.sin(rx)*Math.cos(rz));
        }
      } else if (P.air > 0.01){
        airH = Math.max(0, P.airZ);
        pose.rotation.x = P.airSpin;
        pose.rotation.z = Math.sin(P.airSpin * 0.7) * 0.35;
        pose.position.y = airH;
      }
      /* 落地弹跳：压一下再弹回来 */
      const bounce = clamp(num(a.bounceT, 0), 0, 0.4) / 0.4;
      if (bounce > 0.01 && !airL){
        pose.position.y += Math.sin(bounce * Math.PI) * 0.06;
        pose.scale.y = 1 - Math.sin(bounce * Math.PI) * 0.10;
      } else {
        pose.scale.y = damp(pose.scale.y, 1, 14, dt);
      }

      /* ---- 湿衣变深 / 烧黑 / 着火发光：只改这一份实例材质 ---- */
      const charK = Math.max(charred ? 1 : 0, P.char > 0.5 ? 1 : 0);
      const burnK = P.burn > 0.5 ? 1 : 0;
      const burnP = burning ? clamp(num(a.burnT, 0) / Math.max(0.2, num(a.burnDur, 3)), 0, 1) : 0;
      let cr = 1, cg = 1, cb = 1;
      if (charK > 0){ cr = 0.155; cg = 0.130; cb = 0.112; }
      else if (wetK > 0.01){
        const k = 1 - wetK * 0.30;
        cr = k; cg = k * 1.01; cb = k * 1.06;
      }
      if (burnK > 0){
        const k = 1 - burnP * 0.55;
        cr *= k; cg *= k; cb *= k;
      }
      if (poopCoat > 0.02 && charK <= 0){
        // 沾满屎时衣服略偏暗褐，表面微湿反光
        cr *= 1 - poopCoat * 0.22;
        cg *= 1 - poopCoat * 0.28;
        cb *= 1 - poopCoat * 0.42;
      }
      clothMat.color.setRGB(cr, cg, cb);
      clothMat.roughness = charK > 0 ? 0.99 : Math.max(0.42, 0.94 - wetK * 0.32 - poopCoat * 0.24);
      if (burnK > 0){
        const fl = 0.30 + 0.18 * Math.sin(t * 17 + (lseed % 7));
        clothMat.emissive.setRGB(0.92, 0.22, 0.035);
        clothMat.emissiveIntensity = fl;
      } else if (charK > 0){
        clothMat.emissive.setRGB(0.10, 0.035, 0.01);
        clothMat.emissiveIntensity = 0.18;
      } else {
        clothMat.emissiveIntensity = 0;
      }

      /* 道具可见性 */
      // 桌面高度固定，手腕坐标要扣除坐姿髋高、身材缩放和躯干前倾。
      if(ordinary && keyboard){
        for(let i=0;i<2;i++){
          const mouse=i===1 && cue==='mouse',phase=t*19+i*2.7+seedOff;
          const x=mouse?.286+.015*Math.sin(t*4):arms[i].s*.107+.019*Math.sin(phase*.28);
          const y=.824+(mouse?.004:.016)*Math.sin(phase);
          gripAt(i,x/S,.84+(y-.52)/S,(mouse?.511:.49+.02*Math.cos(phase*.4))/S,seated,true);
        }
      }else if(ordinary && seated && a.post?.office && (cue==='listen'||cue==='explain')){
        const beat=cue==='explain'?bump(a.activityPhase,.06,.92):0;
        for(let i=0;i<2;i++){
          const k=i?beat:0;
          gripAt(i,arms[i].s*(.17+.08*k),.84+(.332+k*(.2+.06*Math.sin(t*6)))/S,.447/S,seated,true);
        }
      }
      /* 倒地或起身尚未直立时隐藏常规手持/肩背道具，避免起身第一帧水平穿地并大角度甩起 */
      const upright=lie<.25 && Math.abs(pose.rotation.x)<.45;
      if(cue==='meal' && ordinary && !crate && upright){
        if(!snack){
          const parts=[];
          addPart(parts,boxG(.117,.028,.10),'#dfa555',0,-.023,0);
          addPart(parts,boxG(.124,.012,.105),'#65a34c',0,-.006,0);
          addPart(parts,boxG(.111,.015,.1),'#bc5535',0,.004,0);
          addPart(parts,boxG(.117,.028,.1),'#f1bc65',0,.023,0);
          snack=meshOf(parts,clothMat);snack.name='routine:meal';upper.add(snack);
        }
        const hand=carrying?1-handIndex:1;
        const x=arms[hand].s*(.155-.15*bite),y=.27+.362*bite,z=.31-.16*bite;
        snack.visible=true;snack.position.set(x,y,z);
        gripAt(hand,x+arms[hand].s*.048,y-.018,z,1,false);
      }else if(snack)snack.visible=false;
      if(cup){
        cup.visible=!!holdCup||(a.cup||look.takeaway&&a.carries&&!a.dropped)&&ordinary&&
          state==='walk'&&upright&&!snack?.visible&&!P.phone&&P.umb<.1;
        if(cup.visible){
          const x=holdCup?(narrow?.16:.27):.21-.195*sip,y=holdCup?.44:.24+.358*sip,z=holdCup?.485:.31-.145*sip;
          cup.position.set(x,y,z);
          cup.quaternion.copy(pose.quaternion).multiply(upper.quaternion).invert();
          if(!holdCup)cup.rotateX(-.54*sip);
          gripAt(1,x+.051,y-.01,z,1,false);
        }
      }
      // 挠头和扶帽时对准随头旋转的接触点，避免手伸到头顶上方。
      if((curAct==='scratchHead' || curAct==='adjustHat') && !(carrying && handIndex===1)){
        const hat=curAct==='adjustHat';
        const offset=.012*Math.sin(act.ph*TAU3*(hat?5:7));
        reach.set(hat?.059:.113,hat?.172+offset:.163,hat?.138:.02+offset);
        reach.applyQuaternion(headPivot.quaternion).add(headPivot.position);
        gripAt(1,reach.x,reach.y,reach.z,Math.min(1,P.grip1/(hat?.75:.9)),false);
      }
      const shooting=!!cameraPivot && curAct==='photo';
      if(cameraPivot){
        cameraPivot.position.y=damp(cameraPivot.position.y,shooting?.414*P.phone:0,13,dt);
        cameraPivot.position.z=cameraPivot.position.y*.58;
        const amount=clamp(cameraPivot.position.y/.414,0,1);
        if(amount>.01 && (ordinary || shooting))for(let i=0;i<2;i++)
          gripAt(i,arms[i].s*.076,.28+cameraPivot.position.y,front+.04+cameraPivot.position.z,amount,false);
      }else if(curAct==='photo' && P.phone>0 && !lying){
        for(let i=0;i<2;i++)if(!carrying || i!==handIndex)
          gripAt(i,arms[i].s*.044,.562+.027*i,.344,P.phone,false);
      }
      if(crate){
        crate.visible=!a.dropped && !lying && !air && !burning && upright;
        const resting=state==='walk' && !moving && ['break','standby','report'].includes(a.routine?.id);
        if(resting && crate.parent!==pose)pose.add(crate);
        if(!resting && crate.parent!==upper)upper.add(crate);
        if(resting)crate.position.set(.33,.128,.28);
        else{
          crate.position.set(0,.172,.326);
          if(crate.visible)for(let i=0;i<2;i++)gripAt(i,arms[i].s*.18,.09,.313,1,false);
        }
      }
      if(ordinary && a.brace>0 && !panic)
        gripAt(1,num(a.poleX,.385)/S,1.51,num(a.poleZ,.02)/S,a.brace,true);
      if(highPhone)gripAt(1,.17,.529,.533,1,false);
      if(filming)gripAt(1,.08,.536,.393,1,false);
      phoneMesh.visible=!!highPhone||(P.phone>.5 && !shooting && !lying && upright && !(ordinary && carrying && handIndex===1));
      if(phoneMesh.visible){
        phoneMesh.quaternion.copy(arms[1].pivot.quaternion).multiply(arms[1].elbow.quaternion).invert();
        phoneMesh.rotateX(highPhone?-.23:curAct==='photo'?-.14:-.36);
      }
      const mopVis = P.mop > 0.5 && !lying && upright;
      if (mopVis) ensureMop();
      if (mop){
        mop.visible = mopVis;
        if(mopVis){
          mop.rotation.y=Math.sin(t*5.5)*.20;
          const c=Math.cos(mop.rotation.y),s=Math.sin(mop.rotation.y);
          for(let i=0;i<2;i++){
            const f=i?.145:.016,x=.16+.15*f,z=.1+.32*f;
            gripAt(i,x*c+z*s,1.02-.97*f,z*c-x*s,1,true);
          }
        }
      }
      /* 着火/焦尸/倒地及起身未稳时隐藏手提物并清零摆速，避免起身瞬间乱摆或穿地 */
      const gearVisible=!!carrying && !charred && upright;
      handGear.visible=gearVisible;
      if(!gearVisible){
        carrySwing=0;
        carrySpeed=0;
        wasCarrying=false;
      }else if(prop==='cane' && ordinary && !panic){
        // 拐杖与对侧脚一起前移，支撑时杖尖落地。消除身体、肩、肘旋转对杖身的影响。
        const foot=legs[1-handIndex].step,arm=arms[handIndex];
        const lift=Math.min(.074,Math.max(0,foot.y-.085))*(1-seated);
        gripAt(handIndex,arm.s*.318,.821+lift,.141+.63*foot.z,1,true);
        carrySwing=0;carrySpeed=0;
        alignGear(0);
        wasCarrying=true;
      }else{
        // 手提物由重力回正，步伐和制动带来少量滞后的摆幅；用整条父链四元数反解避免倒地/转身残留扭转。
        const arm=arms[handIndex].pivot;
        fore.copy(down).applyQuaternion(arm.quaternion);
        const armPitch=-Math.asin(clamp(fore.z,-1,1));
        const accel=wasCarrying?clamp((ax*Math.cos(a.ang||0)+ay*Math.sin(a.ang||0))*.0002,-.19,.19):0;
        const target=clamp((armPitch+.12)*.54,-.22,.22)+accel;
        if(!wasCarrying){
          carrySwing=0;
          carrySpeed=0;
        }else{
          carrySpeed+=dt*(42*(target-carrySwing)-8.7*carrySpeed);
          const next=carrySwing+dt*carrySpeed;
          if(next>.38){carrySwing=.38;if(carrySpeed>0)carrySpeed=0;}
          else if(next<-.38){carrySwing=-.38;if(carrySpeed<0)carrySpeed=0;}
          else carrySwing=next;
        }
        alignGear(carrySwing);
        wasCarrying=true;
      }
      if(torch && owner && P.torch>0.5 && !lying && upright){
        torch.quaternion
          .copy(pose.quaternion)
          .multiply(upper.quaternion)
          .multiply(arms[1].pivot.quaternion)
          .multiply(arms[1].elbow.quaternion)
          .invert();
        if(upper.rotation.y)torch.rotateY(upper.rotation.y);
        torch.rotateX(.27);
      }

      // 天气动作只使用空着的手。按各自的节奏搓手、掩口，不占用跑步和握物的动作。
      const weatherHands=ordinary && !panic && !rage && !mopState && !a.role && !a.brace &&
        !crate && !cup?.visible && !snack?.visible && !shooting && !phoneMesh.visible && !P.torch;
      if((weatherHands || curAct==='coverMouth' || ordinary && a.role==='police' && a.stinkUntil>now) && P.cover>.02 && P.umb<.1){
        const i=carrying?1-handIndex:1;
        const k=a.stinkUntil>now||curAct==='coverMouth'?1:rise(Math.sin(t*1.54+seedOff*2),-.46,.28);
        gripAt(i,arms[i].s*.03,.664,.151,k*P.cover,false);
      }else if((weatherHands || curAct==='shiver') && P.shiver>.02 && P.umb<.1 && !carrying){
        const k=curAct==='shiver'?1:rise(Math.sin(t*1.68+seedOff*2),.28,.8)*(1-stepWeight);
        if(k>.01)for(let i=0;i<2;i++)
          gripAt(i,arms[i].s*.032,.244+arms[i].s*.018*Math.sin(t*16),.238,k*P.shiver,false);
      }

      if(ordinary&&upright&&a.tripT1?.ticket&&!a.tripT1.verified&&!panic)presentPass(a.tripT1);
      else if(boardingPass)boardingPass.visible=false;

      /* ---- 雨伞：撑开/收拢、被风吹翻、烧掉 ---- */
      const umbShown = P.umb > 0.04 || (umbBurned && !dead);   // 晴天不举着收起的伞，免得像根旗杆
      const umbVis = umbShown && !lying && upright && !charred && !dead && !airL;
      if (umbVis) ensureUmb();
      if (umbGrp) umbGrp.visible = umbVis;
      if (umbVis){
        const openK = clamp((P.umb - 0.30) / 0.70, 0, 1);
        umbClosed.visible = openK < 0.05;
        umbOpen.visible = openK >= 0.05;
        if (umbCanopy){
          const k = 0.12 + 0.88 * openK;
          umbCanopy.scale.set(k, 0.35 + 0.65 * openK, k);
          umbCanopy.rotation.x = umbFlip * 1.55;
        }
        /* 伞挂在躯干上：只做迎风的小幅倾斜 */
        umbGrp.rotation.x = -0.06 + windK * 0.10;
        umbGrp.rotation.z = windK * 0.16 - umbFlip * 0.12;
        if((ordinary || curAct==='umbrella') && !mopState && !crate && !shooting && !a.brace)
          gripAt(1,.212,.24,.29,P.umb,false);
        if (umbBurned){
          /* 烧掉的伞：合上、歪在一边 */
          umbClosed.visible = true; umbOpen.visible = false;
          umbGrp.rotation.z = 1.25;
          umbGrp.rotation.x = 0.15;
        }
        umbGrp.position.y = 0.10 + Math.sin(t * 2.2) * 0.008;
      }

      /* ---- 着火光晕 ---- */
      burnGlow.visible = burnK > 0.5 && !lying;
      if (burnGlow.visible){
        const fl = 0.42 + 0.22 * Math.sin(t * 19 + (lseed % 5));
        burnGlow.material.opacity = fl;
        const sc = 1.05 + 0.16 * Math.sin(t * 13 + 1.2);
        burnGlow.scale.set(sc * 1.10, sc * 1.45, 1);
        burnGlow.position.y = 0.72 + 0.05 * Math.sin(t * 11);
      }

      /* ---- 肩上积雪 ---- */
      snowGrp.visible = snowK > 0.06 && !lying;
      if (snowGrp.visible){
        const k = clamp(snowK, 0, 1);
        snowGrp.scale.set(0.72 + 0.28 * k, 0.35 + 0.65 * k, 0.72 + 0.28 * k);
      }

      /* ---- 3D 沾屎挂件、埋头屎山罩、晕倒金星与熏臭绿光 ---- */
      if (poopCoat > 0.04 || headBuried || poopFaint){
        ensurePoopOverlay();
        poopChest.visible = poopCoat >= 0.20;
        poopShoulders.visible = poopCoat >= 0.45;
        poopFace.visible = poopCoat >= 0.70 && !headBuried;
        poopCrown.visible = poopCoat >= 0.92 && !headBuried;
        poopDome.visible = headBuried;
        const sc = 0.72 + 0.35 * poopCoat;
        poopChest.scale.setScalar(sc);
        poopShoulders.scale.setScalar(sc);
        poopFace.scale.setScalar(sc);
        poopCrown.scale.setScalar(sc);
        poopDome.scale.setScalar(0.88 + 0.22 * poopCoat);
        dizzyStars.visible = poopFaint;
        if (dizzyStars.visible){
          dizzyStars.rotation.z = t * (a.dead ? 1.5 : 4.2);
          dizzyStars.position.z = 0.31 + 0.025 * Math.sin(t * 5);
        }
        stinkGlow.visible = poopCoat >= 0.65 || headBuried;
        if (stinkGlow.visible){
          stinkGlow.material.opacity = (0.24 + 0.14 * Math.sin(t * 7 + (lseed % 5))) * Math.max(poopCoat, 0.8);
          stinkGlow.position.y = 0.68 + 0.07 * Math.sin(t * 4.5);
        }
      } else if (poopMat){
        poopChest.visible = poopShoulders.visible = poopFace.visible = poopCrown.visible =
          poopDome.visible = dizzyStars.visible = stinkGlow.visible = false;
      }

      if (owner){
        if (torch) torch.visible = P.torch > 0.5 && !lying && upright;
        if (torchGlow) torchGlow.material.opacity = .35 + .40 * (P.torch > 0.5 ? 1 : clamp(num(a.torch, 0), 0, 1));
        if (eyeGlow) eyeGlow.visible = state === 'chase';
      }

      dbgAirZ = airL ? Math.max(0, num(airL.z, 0)) : (P.air > 0.01 ? Math.max(0, P.airZ) : 0);
      dbgAirRot = airL ? num(airL.rot, 0) : P.airSpin;
      dbgChar = charK;
      dbgWet = wetK;
      dbgUmb = umbGrp && umbGrp.visible ? 1 : 0;
      dbgShiver = P.shiver;

      /* ---- 距离 LOD：远处的小部件不画（draw call 留给近处） ----
         手指/下颌/影子/手持道具/积雪/伞在 7–24 格之外基本只有几个像素。 */
      const rxp = (typeof rat !== 'undefined' && rat) ? num(rat.x, 0) : num(a.x, 0);
      const ryp = (typeof rat !== 'undefined' && rat) ? num(rat.y, 0) : num(a.y, 0);
      const dTile = Math.hypot(num(a.x, 0) - rxp, num(a.y, 0) - ryp) / 40;
      if (handPivot) handPivot.visible = dTile < 7 || P.grip1 > 0.05;
      if (jawMesh) jawMesh.visible = dTile < 10 || P.jaw > 0.05;
      if (handGear) handGear.visible = handGear.visible && dTile < 13;
      if (snowGrp) snowGrp.visible = snowGrp.visible && dTile < 16;
      if (stinkGlow) stinkGlow.visible = stinkGlow.visible && dTile < 24;
      if (poopChest){
        const nearP = dTile < 22;
        poopChest.visible = poopChest.visible && nearP;
        poopShoulders.visible = poopShoulders.visible && nearP;
        poopFace.visible = poopFace.visible && nearP;
        poopCrown.visible = poopCrown.visible && nearP;
        if (poopDome) poopDome.visible = poopDome.visible && nearP;
        if (dizzyStars) dizzyStars.visible = dizzyStars.visible && nearP;
      }
      if (umbGrp) umbGrp.visible = umbGrp.visible && dTile < 24;
      if (burnGlow) burnGlow.visible = burnGlow.visible && dTile < 26;

      /* 地面阴影跟着姿态：飞起来时影子变小变淡 */
      const airK = clamp(airH / 3, 0, 1);
      blob.visible = dTile < 20;
      blob.scale.set((1 + P.lie * 0.55) * (1 - airK * 0.35), 1, (1 + P.lie * 1.55) * (1 - airK * 0.35));
      blob.position.z = narrow?0:-P.lie * 0.58;
      blob.position.x = 0;
      blob.material.opacity = (.8 - P.lie * 0.12) * (1 - airK * 0.55);
    }

    /* 验收/调试读数：受击角度、手臂滞后、转头角 */
    function reactInfo(){
      const e = hitT > 0 ? Math.pow(hitT / hitDur, 0.8) : 0;
      return {
        hitPitch: +(hitPitch * e).toFixed(4),
        hitRoll: +(hitRoll * e).toFixed(4),
        hitT: +hitT.toFixed(3),
        armLag: +armLag.v.toFixed(4),
        gazeYaw: +gazeYaw.toFixed(4),
        gazeOn,
        /* 直接读骨架 */
        poseX: +pose.rotation.x.toFixed(4),
        poseZ: +pose.rotation.z.toFixed(4),
        upperX: +upper.rotation.x.toFixed(4),
        upperY: +upper.rotation.y.toFixed(4),
        headYaw: +headPivot.rotation.y.toFixed(4),
        armX: +arms[0].pivot.rotation.x.toFixed(4),
        /* 手臂相对躯干还差多少：受击瞬间应该明显非零，然后归零 */
        armLagDelta: +clamp((P.upperX + P.poseX) - armLag.v, -0.5, 0.5).toFixed(4)
      };
    }

    /* 验收读数：姿态 / 材质 / 灾难通道 */
    function info(){
      return {
        poseX: +pose.rotation.x.toFixed(3),
        poseY: +pose.position.y.toFixed(3),
        poseZ: +pose.position.z.toFixed(3),
        lie: +lie.toFixed(3),
        air: dbgAirZ > 0 ? { z: +dbgAirZ.toFixed(2), rot: +dbgAirRot.toFixed(2) } : null,
        color: [+clothMat.color.r.toFixed(2), +clothMat.color.g.toFixed(2), +clothMat.color.b.toFixed(2)],
        emissive: +clothMat.emissiveIntensity.toFixed(2),
        umb: dbgUmb,
        umbOpen: !!(umbOpen && umbOpen.visible),
        snow: +snowGrp.visible,
        charred: dbgChar > 0.5,
        wet: +dbgWet.toFixed(2),
        shiver: +dbgShiver.toFixed(2),
        arm0: [+arms[0].pivot.rotation.x.toFixed(2), +arms[0].pivot.rotation.z.toFixed(2)],
        arm1: [+arms[1].pivot.rotation.x.toFixed(2), +arms[1].pivot.rotation.z.toFixed(2)],
        lookKey: npcLookKeyLocal()
      };
    }
    function npcLookKeyLocal(){
      return [topKind, pattern, look.hairStyle || 'short', hatKind || '-', prop,
              Math.round((look.scale || 1) * 100)].join('|');
    }

    return {
      root, update, S, style,
      api: {
        preview, playOnce, playing, poseId, actionIds, reactInfo, info, isOwner: owner,
        // 追兵的道具和动作直连骨架，不依赖 children 的排列顺序。
        joints: { upper, head: headPivot, left: arms[0].pivot, right: arms[1].pivot,
          leftElbow:arms[0].elbow,rightElbow:arms[1].elbow,legs,gear:handGear,gripAt,
          syncGear(){ if(handGear.visible)alignGear(prop==='cane'?0:carrySwing); } }
      }
    };
  }

  function create(look, opts){
    const b = buildHuman(look, opts);
    b.root.scale.setScalar(b.S);
    return makeModel(b.root, b.update, b.api);
  }

  function createOwner(o){
    const look = ownerLook(o);
    const b = buildHuman(look, { owner: true });
    b.root.scale.setScalar(b.S);
    return makeModel(b.root, function(ow, dt){ b.update(ow, dt, true); }, b.api);
  }

  const createHuman = create;

  return {
    create, createHuman, createOwner, buildHuman, ownerLook, gaitPose,
    ACTIONS,
    actionIds(ownerOnly){
      const out = [];
      for (const a of ACTIONS) if (!a.ownerOnly || ownerOnly) out.push(a.id);
      return out;
    }
  };
})();

window.RIGHUMAN = RIGHUMAN;
