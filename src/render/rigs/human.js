// 人物与住户共用关节。按行程解算腿部，手和道具随前臂转动。
const RIGHUMAN = (function(){
  const {
    rise, fall, bump, ACTIONS, ACT, SEQ_PUBLIC, PET_POSE, SEQ_OWNER,
    ANIM, IDLE_WALK, IDLE_STAND, gaitPose
  }=HumanMotion;
  const {
    V3, Q4, TAU3, clamp, num, boxG, sphG, sphCapG,
    cylG, coneG, torusG, addPart, addSeg, meshOf, matMetal, matGlow,
    makeModel, shadeHex, damp, rand, blink, lag1, wrapPi
  }=RIG;

  /* =========================================================
     人：1.72 高；肤色 / 衣服 / 头发 / 帽子 / 眼镜 / 围裙 / 挎包
     ========================================================= */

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
  /* 通道名表：每帧按下标取值，避免在 update 里拼字符串产生垃圾 */
  const LX = ['leg0x', 'leg1x'], LZ = ['leg0z', 'leg1z'];
  const AX = ['arm0x', 'arm1x'], AZ = ['arm0z', 'arm1z'], AY = ['arm0y', 'arm1y'];
  /* 关节逼近速率：四肢快一点（跑起来跟得上），躯干/整体慢一点（有重量） */
  const R_LIMB = 24, R_TORSO = 12, R_HEAD = 16, R_POSE = 12;
  let instSeq = 0;   // 实例序号：错开眨眼与待机小动作的相位

  let _sharedSleepZTex = null;
  function getSleepZTex(){
    if (_sharedSleepZTex) return _sharedSleepZTex;
    const zc = inkCanvas(256, 128), zg = zc.getContext('2d');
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
    const {
      skin, hair, shoe, style, phoneUser, bagCol,
      gait, swingScale, restAngle, prop, umbCol, lseed, loft,
      clothMat, outfit, root, pose, legs, upper, SW, front, cameraPivot,
      burnGlow, snowGrp, headPivot, EYE_Y, hatK, lidPivot, lidMesh, jawPivot,
      jawMesh, eyeGlow, arms, handPivot
    }=humanBody(look,owner,seed,seedOff);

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
      const saddle=seated&&a.vehicleSeat?.seat?.grip?a.vehicleSeat.seat:null;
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
        P.poseY+=(Passengers.seatedHip/S-.84-P.poseY)*seated;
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
      if(saddle){
        P.upperX=.446;P.upperY=P.upperZ=P.twist=P.umb=P.phone=0;
        P.headX-=.34;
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
        if(saddle){
          q.pitch=0;
          q.y=hip+(saddle.foot.y-saddle.hip)/S+.085;
          q.z=(saddle.foot.z-saddle.z)/S;
          HumanMotion.solveLeg(q,hip);
          leg.pivot.rotation.set(q.thigh,0,0);
          leg.knee.rotation.x=q.knee;
          leg.ankle.rotation.x=q.ankle;
        }else if(special){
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
      upper.rotation.x = saddle ? P.upperX : damp(upper.rotation.x, P.upperX, R_TORSO, dt);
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
      if(saddle){
        pose.rotation.set(0,0,0);
        pose.position.set(0,P.poseY,0);
        const {grip}=saddle;
        for(let i=0;i<2;i++)gripAt(i,arms[i].s*grip.x/S,.84+(grip.y-saddle.hip)/S,(grip.z-saddle.z)/S,1,true);
      }else if(narrow&&lying){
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

      if(outfit.length)updateClothing(outfit,clothMat);

      /* 道具可见性 */
      // 桌面高度固定，手腕坐标要扣除坐姿髋高、身材缩放和躯干前倾。
      if(ordinary && keyboard){
        for(let i=0;i<2;i++){
          const mouse=i===1 && cue==='mouse',phase=t*19+i*2.7+seedOff;
          const x=mouse?.286+.015*Math.sin(t*4):arms[i].s*.107+.019*Math.sin(phase*.28);
          const y=.824+(mouse?.004:.016)*Math.sin(phase);
          gripAt(i,x/S,.84+(y-Passengers.seatedHip)/S,(mouse?.511:.49+.02*Math.cos(phase*.4))/S,seated,true);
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
      const weatherHands=ordinary && !saddle && !panic && !rage && !mopState && !a.role && !a.brace &&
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
      const rxp = num(rat.x, 0);
      const ryp = num(rat.y, 0);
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
        lookKey: npcLookKey(look)
      };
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

  return {
    create, createOwner, gaitPose,
    ACTIONS,
    actionIds(ownerOnly){
      const out = [];
      for (const a of ACTIONS) if (!a.ownerOnly || ownerOnly) out.push(a.id);
      return out;
    }
  };
})();
