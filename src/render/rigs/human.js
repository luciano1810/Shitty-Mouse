// 人物与住户共用关节。按行程解算腿部，手和道具随前臂转动。
const RIGHUMAN = (function(){
  const {
    rise, fall, bump, ACTIONS, ACT, SEQ_PUBLIC, PET_POSE, SEQ_OWNER,
    ANIM, IDLE_WALK, IDLE_STAND, gaitPose, solveLegInPose, mopScrubPose
  }=HumanMotion;
  const {
    V3, Q4, TAU3, clamp, num, boxG, sphG, sphCapG,
    cylG, coneG, torusG, addPart, meshOf,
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

  function armSolver(upper,arms){
    // 给有固定接触点的动作反解两节手臂。肘尖偏外、偏下，够不着时限制在臂长内。
    const down=new V3(0,-1,0),wrist=new V3(0,-.3,.07).normalize();
    const cuffAxis=new V3(0,-.237,.054).normalize(),palmTurn=new Q4();
    const reach=new V3(),axis=new V3(),pole=new V3(),fore=new V3(),orient=new Q4();
    const armTarget=new THREE.Euler();
    function gripAt(i,x,y,z,k,inPose,flatPole){
      const {pivot,elbow,s}=arms[i];
      reach.set(x,y,z);
      if(inPose)reach.sub(upper.position).applyQuaternion(orient.copy(upper.quaternion).invert());
      reach.sub(pivot.position);
      const toWrist=flatPole==='rail'||flatPole==='bench'||flatPole==='wheel';
      const upperLen=.266,foreLen=toWrist?arms[i].wrist.position.length():.308;
      const d=clamp(reach.length(),toWrist?upperLen-foreLen+.002:.098,upperLen+foreLen-.002);
      axis.copy(reach).normalize();
      const along=(upperLen**2-foreLen**2+d*d)/(2*d);
      if(flatPole==='rail')pole.set(-.06,-1,-.52);
      else if(flatPole==='wheel')pole.set(.12*s,-1,-.33);
      else if(flatPole==='bench')pole.set(.61*s,-.42,-1);
      else if(flatPole==='lap')pole.set(.059*s,-.42,-1);
      else if (flatPole) pole.set(s*.96,-.28,.02);
      else pole.set(s*.55,-1,-.55);
      pole.addScaledVector(axis,-axis.dot(pole)).normalize().multiplyScalar(Math.sqrt(Math.max(0,upperLen**2-along**2)));
      pole.addScaledVector(axis,along);
      fore.copy(axis).multiplyScalar(d).sub(pole).normalize();
      orient.setFromUnitVectors(down,pole.normalize());
      pivot.quaternion.slerp(orient,k);
      fore.applyQuaternion(orient.copy(pivot.quaternion).invert());
      elbow.quaternion.slerp(orient.setFromUnitVectors(toWrist?cuffAxis:wrist,fore),k);
    }
    function facePalm(arm,pitch,turn,roll,k){
      palmTurn.setFromEuler(armTarget.set(pitch,turn,roll));
      orient.copy(upper.quaternion).multiply(arm.pivot.quaternion).multiply(arm.elbow.quaternion).invert();
      arm.wrist.quaternion.slerp(orient.multiply(palmTurn),k);
    }
    return {gripAt,facePalm,orient,armTarget,reach,fore,down};
  }

  // 汽车乘员用同一张人物蒙皮和手臂解算，不运行步态、地面阴影或街头事件。
  function createMotorist(look){
    const seed=look.seed,body=humanBody(look,seed,rand(seed+1)*4,true);
    const {root,upper,arms,headPivot:head,EYE_Y,gaze}=body;
    const {gripAt,facePalm}=armSolver(upper,arms);
    return makeModel(root,null,{upper,arms,head,EYE_Y,gaze,gripAt,facePalm});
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
      burnGlow, snowGrp, snowHat, headPivot, EYE_Y, hatK, jawPivot,
      jawMesh, gaze, arms, handPivot, coatHem, packJoint
    }=humanBody(look,seed,seedOff);

    /* ---- 手里的道具：包 / 公文包 / 购物袋 / 拐杖 / 酒瓶（一块几何 = 1 draw） ---- */
    const handGear = new THREE.Group();
    handGear.position.set(0, -.309, .075);
    const held=HandTools.carry(prop,bagCol);
    if(held)handGear.add(held);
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
      const tea=look.cupStyle==='tea';
      if(tea){
        addPart(parts,cylG(.037,.034,.017,16),'#dfa759',0,-.036,0);
        addPart(parts,cylG(.059,.037,.073,16),'#fffae5',0,.008,0);
        addPart(parts,cylG(.055,.054,.006,16),'#468c85',0,.026,0);
        addPart(parts,cylG(.051,.051,.004,16),'#a85125',0,.045,0);
      }else{
        addPart(parts,cylG(.052,.04,.126,14),'#fff1d5',0,0,0);
        addPart(parts,cylG(.049,.045,.062,14),'#39776c',0,-.003,0);
        addPart(parts,cylG(.056,.056,.013,14),'#402b22',0,.065,0);
        addPart(parts,cylG(.049,.051,.009,14),'#634131',0,.075,0);
      }
      cup=meshOf(parts,clothMat);cup.name=tea?'office:tea':'office:coffee';cup.visible=false;upper.add(cup);
    }
    const {gripAt,facePalm,orient,armTarget,reach,fore,down}=armSolver(upper,arms);
    // 根空间（脚底 y=0）接触点 IK：起身撑地、扶膝及仰躺双臂贴地时把目标点换算进 pose 再交给 gripAt。
    const rootReach=new V3(),rootInv=new Q4();
    function gripRoot(i,x,y,z,k,flatPole){
      if(k<=.001)return;
      rootReach.set(x,y,z).sub(pose.position).applyQuaternion(rootInv.copy(pose.quaternion).invert());
      gripAt(i,rootReach.x,rootReach.y,rootReach.z,k,true,flatPole);
    }

    // 捕获演出在场景同步之后取点。按当前手掌解算主角中心，缩放只在根节点做一次。
    // 同步后的姿态不回写模拟，受击、挣脱或死亡后下一帧自然回到原关节动画。
    let holding=false,heldFor=0;
    const palm=new V3(),lookPoint=new V3();
    function holdPoint(out,id,reach,elapsed=heldFor){
      if(!holding&&!heldFor&&owner)playOnce('grab',1.2);
      holding=true;
      const big=id==='capybara',small=id==='hamster';
      const start=rise(elapsed,0,.116),lift=rise(elapsed,.112,.345);
      const squat=start*(1-lift),width=(big?.17:small?.099:.122)/S;
      const center=(big?.24:small?.094:.125)/S;
      const position=(reach??(big?.578:small?.348:.468))/S;
      const height=center+.008+(1.028-center+.015*Math.sin(elapsed*9))*lift;

      // 先屈膝俯身，掌根落在身体两侧之后再抬起。沿用起身动作的足底反解。
      const hip=.833-.394*squat;
      pose.position.multiplyScalar(1-start);
      pose.rotation.set(0,0,0);
      upper.position.set(0,hip,0);
      upper.rotation.set(.26*lift+1.096*squat,0,0);
      out.set(0,0,0);
      for(let i=0;i<2;i++){
        const arm=arms[i],leg=legs[i],q=leg.step;
        solveLegInPose(q,hip,0,(i?-.058:.058)*(.75+.42*squat),.092,0);
        leg.pivot.position.set(leg.x,hip,0);
        leg.pivot.rotation.set(q.thigh,0,0);
        leg.knee.rotation.x=q.knee;leg.ankle.rotation.x=q.ankle;
        gripRoot(i,arm.s*(width+.068*(1-start)),height,position,start);
        palm.set(0,-.30,.07);
        for(let j=arm.elbow;j!==root;j=j.parent)
          palm.multiply(j.scale).applyQuaternion(j.quaternion).add(j.position);
        out.addScaledVector(palm,.5);
      }

      // 手掌中心转入颈部坐标，先低头，再把剩余俯角交给两眼。禁止盯着背后的巡逻点。
      lookPoint.set(0,height,position).sub(pose.position).sub(upper.position)
        .applyQuaternion(rootInv.copy(upper.quaternion).invert()).sub(headPivot.position);
      const pitch=Math.atan2(-lookPoint.y,Math.max(.018,lookPoint.z));
      headPivot.rotation.x+=(clamp(pitch,-.11,.683)-headPivot.rotation.x)*start;
      headPivot.rotation.y*=1-start;headPivot.rotation.z*=1-start;
      lookPoint.applyQuaternion(rootInv.copy(headPivot.quaternion).invert());
      gaze(Math.atan2(lookPoint.x,Math.max(.11,lookPoint.z)),
        Math.atan2(lookPoint.y-EYE_Y,Math.max(.11,lookPoint.z-.094)),1,.84,lidNow);
      handPivot.rotation.x=-.41*start;
      if(mop)mop.visible=false;
      if(torch)torch.visible=false;
      if(umbGrp)umbGrp.visible=false;
      handGear.visible=phoneMesh.visible=false;
      out.y-=center;
      return out;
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
    const phoneMesh=HandTools.phone();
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
      torch.add(HandTools.torch());
      torchGlow = glowSprite(0xffb066, 0.14, .40);
      torchGlow.position.z = 0.15;
      torch.add(torchGlow);
      torch.position.set(0, -.319, .10);
      torch.rotation.x = -0.2;
      torch.visible = false;
      arms[1].elbow.add(torch);
    }
    // 手电的亮点和光束共用灯头，跟随本帧的手臂姿势、扫视方向和人物缩放。
    function torchPose(origin,axis){
      if(!root.visible || !torch?.visible)return false;
      torch.updateWorldMatrix(true,false);
      origin.copy(torchGlow.position).applyMatrix4(torch.matrixWorld);
      axis.set(0,0,1).transformDirection(torch.matrixWorld);
      return true;
    }

    /* ---- 拖把 / 现场清扫宽帚（挂在 root 根空间，原点在帚头底面 y=0，杆沿 +Y，不随 pose 下蹲穿地） ---- */
    let mop = null, mopPole = null, mopHead = null, mopCrew = false;
    const mopUp = new V3(0, 1, 0), mopDir = new V3(), mopH = new V3(), mopG = new V3(), mopGrip = new V3();
    function ensureMop(isCrew){
      if (mop && mopCrew === !!isCrew) return;
      if (mop){ root.remove(mop); disposeObject(mop); }
      mopCrew = !!isCrew;
      mop = new THREE.Group();
      mop.name = isCrew ? 'crew:broom' : 'human:mop';
      mopPole=HandTools.broom(isCrew,false);
      mopHead=HandTools.broom(isCrew,true);
      mop.add(mopPole, mopHead);
      mop.visible = false;
      root.add(mop);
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
    const carePose=look.care?medicalPose(look,S,{root,pose,legs,upper,headPivot,arms,handPivot,
      jawPivot,gaze,clothMat,blob,gripRoot,phoneMesh}):null;

    /* =========================================================
       姿态通道：基础层与动作层都往这里写目标值
       ========================================================= */
    const P = {
      leg0x: 0, leg0z: 0, leg1x: 0, leg1z: 0,
      knee0: -1, knee1: -1, ankle0: 0, ankle1: 0,
      arm0x: 0, arm0z: 0, arm0y: 0, arm1x: 0, arm1z: 0, arm1y: 0,
      grip0: 0, grip1: 0, elbow0: 0, elbow1: 0,
      upperX: 0, upperY: 0, upperZ: 0, twist: 0, bob: 0,
      headX: 0, headY: 0, headZ: 0,
      jaw: 0, lid: 0,
      poseX: 0, poseY: 0, poseZ: 0, roll: 0, lie: 0, hipShiftX: 0,
      riseActive: 0, riseTheta: 0, riseHipY: 0.84, riseHipZ: 0,
      foot0Z: 0, foot0Y: 0.085, foot0Pitch: 0,
      foot1Z: 0, foot1Y: 0.085, foot1Pitch: 0,
      hand0X: 0, hand0Y: 0, hand0Z: 0, hand0W: 0,
      hand1X: 0, hand1Y: 0, hand1Z: 0, hand1W: 0,
      phone: 0, torch: 0, mop: 0,
      mopMode: 0, mopHx: 0, mopHy: 0, mopHz: 0.6, mopGx: 0.1, mopGy: 1.05, mopGz: 0.3, mopSide: 1,
      /* 灾难 / 天气通道 */
      burn: 0, char: 0, air: 0, airSpin: 0, airZ: 0,
      umb: 0, shiver: 0, cover: 0, squint: 0, wind: 0
    };
    function resetP(p){
      p.leg0x = 0; p.leg0z = 0; p.leg1x = 0; p.leg1z = 0;
      p.knee0 = -1; p.knee1 = -1; p.ankle0 = 0; p.ankle1 = 0;
      p.arm0x = 0; p.arm0z = 0; p.arm0y = 0;
      p.arm1x = 0; p.arm1z = 0; p.arm1y = 0;
      p.grip0 = 0; p.grip1 = 0; p.elbow0 = 0; p.elbow1 = 0;
      p.upperX = 0; p.upperY = 0; p.upperZ = 0; p.twist = 0; p.bob = 0;
      p.headX = 0; p.headY = 0; p.headZ = 0;
      p.jaw = 0; p.lid = 0;
      p.poseX = 0; p.poseY = 0; p.poseZ = 0; p.roll = 0; p.lie = 0; p.hipShiftX = 0;
      p.riseActive = 0; p.riseTheta = 0; p.riseHipY = 0.84; p.riseHipZ = 0;
      p.foot0Z = 0; p.foot0Y = 0.085; p.foot0Pitch = 0;
      p.foot1Z = 0; p.foot1Y = 0.085; p.foot1Pitch = 0;
      p.hand0X = 0; p.hand0Y = 0; p.hand0Z = 0; p.hand0W = 0;
      p.hand1X = 0; p.hand1Y = 0; p.hand1Z = 0; p.hand1W = 0;
      p.phone = 0; p.torch = 0; p.mop = 0;
      p.mopMode = 0; p.mopHx = 0; p.mopHy = 0; p.mopHz = 0.6;
      p.mopGx = 0.1; p.mopGy = 1.05; p.mopGz = 0.3; p.mopSide = 1;
      p.burn = 0; p.char = 0; p.air = 0; p.airSpin = 0; p.airZ = 0;
      p.umb = 0; p.shiver = 0; p.cover = 0; p.squint = 0; p.wind = 0;
    }

    let t = 0, phase = 0, lie = 0, lidNow = 0;
    // 重心、习惯脚和肩线随人物固定，同一人切换远近模型后仍保持原来的习惯。
    const bearing=rand(seed+8),weightSide=rand(seed+472)<.5?-1:1;
    const spread=.002+.058*rand(seed+350)+.14*(SW-.35);
    const stagger=.035+.075*rand(seed+331);
    const hipBias=weightSide*(.016+.044*Math.abs(bearing-.46)*2);
    const restLean=(gait==='old'?.12:0)+.13*(.52-rand(seed+306));
    const restYaw=(rand(seed+615)-.5)*.42;
    const restDrop=.004+.008*rand(seed+402);
    const lapHeight=.14+.026*(clamp(num(look.girth,1),.72,1.42)-1);
    let settled=0;
    let moveBlend=0,hipShift=0,torsoTurn=0,carrySwing=0,carrySpeed=0,wasCarrying=false;
    let wasLying=false,wasBuriedKneel=false,fallCount=0;
    let riseAnim=null,preRiseId=null,riseSide=1,gaitBlend=1,hipSmooth=.84,pulledLeg=null;
    function pickGetUpStyle(a, state, fromKneel){
      if (fromKneel) return 'getUpKneel';
      if (a.getUpStyle && ANIM[a.getUpStyle]) return a.getUpStyle;
      if (state === 'poopFaint' || a.poopFaintT > 0 || gait === 'old' || gait === 'drunk' ||
          a.kind === 'elder' || (owner && state === 'downed')) return 'getUpSlow';
      if (state === 'rage' || state === 'chase' || a.role || owner ||
          a.persona?.chase || a.persona?.key === 'hothead' || gait === 'bouncy') return 'getUpKip';
      if (state === 'flee' || state === 'panic' || state === 'startle' ||
          a.fear > 0.85 || a.persona?.key === 'timid'){
        return ((seed + fallCount) % 4 === 0) ? 'getUp' : 'getUpScramble';
      }
      return ((seed + fallCount) % 5 === 0) ? 'getUpSlow' : 'getUp';
    }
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

    // 一脚被咬住时，髋后坐、重心偏到另一侧。支撑脚按实际位移换步，
    // 最后一次落脚后屈膝，双臂一前一后找平衡。骨盆和两条腿共用同一个髋。
    function braceForPull(a,grip){
      const k=rise(grip.age,0,.12),side=grip.leg?1:-1;
      const pull=grip.tension,loss=rise(grip.balanceLoss,.18,1);
      const advance=Math.hypot(a.x-grip.startX,a.y-grip.startY)/(TILE*S);
      const step=(advance+.08)%.32;
      const plant=rise(step,.13,.32);
      const hop=Math.sin(Math.PI*plant)*(1-loss);
      const hip=.807-.04*pull-.093*loss+.022*hop;
      const back=.026*pull+.071*loss;
      const reach=(Math.hypot(rat.x-a.x,rat.y-a.y)/TILE-HERO3.active.body.front)/S;
      pose.position.lerp(rootReach.set(-side*(.035+.036*loss),hip-.84,-back),k);
      pose.quaternion.slerp(orient.identity(),k);
      upper.position.lerp(rootReach.set(0,.84,0),k);
      upper.quaternion.slerp(orient.setFromEuler(armTarget.set(.36-.20*pull-.35*loss,
        side*(.13-.34*loss),side*(.045+.085*pull))),k);
      headPivot.quaternion.slerp(orient.setFromEuler(armTarget.set(.55-.16*loss,side*.22,-side*.09)),k);
      for(let i=0;i<2;i++){
        const leg=legs[i],arm=arms[i],held=i===grip.leg,q=leg.step;
        const z=held?clamp(reach+back,.055,.52):back+(.08-step+.32*plant)*(1-loss)+.07*loss;
        const y=held?clamp(.175/S,.135,.235):.093+.072*hop;
        solveLegInPose(q,hip,0,z,y,held?-.22-.17*loss:0);
        leg.pivot.position.lerp(rootReach.set(leg.x,.84,0),k);
        leg.pivot.quaternion.slerp(orient.setFromEuler(armTarget.set(q.thigh,0,held?-side*.046:side*.064)),k);
        leg.knee.rotation.x+=(q.knee-leg.knee.rotation.x)*k;
        leg.ankle.rotation.x+=(clamp(q.ankle,-.69,.87)-leg.ankle.rotation.x)*k;
        // 被拉侧向前够，另一手从外侧往身后探。此时手还在肩下，给落地留出行程。
        const lift=rise(grip.age,held?.025:.075,held?.17:.23);
        const swing=held?-.17-.49*loss:.06+.76*rise(loss,.23,1);
        arm.pivot.quaternion.slerp(orient.setFromEuler(armTarget.set(swing,0,
          arm.s*(.19+lift*(held?.27:.62)-.31*loss))),k);
        arm.elbow.quaternion.slerp(orient.setFromEuler(armTarget.set(held?-.72:-.38,0,0)),k);
      }
    }

    /* ---------- 每帧摆姿态 ---------- */
    function update(a, dt, isOwner){
      dt = Math.min(0.06, num(dt, 0.016));
      heldFor=holding?heldFor+dt:0;
      holding=false;
      t += dt;
      a = a || {};

      const state = forcedState || a.state || 'walk';
      lastState = state;
      const sp = Math.hypot(num(a.vx, 0), num(a.vy, 0));

      const sleepState = state === 'sleep';
      const dead = state === 'dead' || state === 'downed' || !!a.dead;
      const slip = state === 'slip';
      const grip=rat.bite;
      if(!slip) pulledLeg=null;
      else if(grip?.n===a&&grip.tripUntil!=null) pulledLeg=grip.leg;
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
      const theatre=seated&&a.eventNpc?.seatAnchor?.row?.kind==='cinemaBank';
      const narrow=a.railFall?.body;
      const confined=!lying && a.rail && a.aisle;
      const railSeat=confined&&seated>0;
      // 车厢坐垫顶面在地板上方 0.50 m，髋关节还要留出大腿的厚度。
      const seatHip=railSeat?.50/S+lapHeight:Passengers.seatedHip/S;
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
        lie = 0; wasLying = false; wasBuriedKneel = false; riseAnim = null; preRiseId = null;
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
      // 落脚前对侧手已经向前。提前量包含肩关节的平滑延迟，换脚时手臂正在回摆。
      const drive=confined||seated||lying||air||burning||mopState?0:stepWeight*effort;
      const pump=Math.cos(phase+.89);

      /* 腿：仰躺时不再硬板后翻——中段先屈膝落臀缓冲，落地后一腿自然屈膝脚掌踩地、一腿外展放松 */
      const lieSide = (seed & 1) ? 1 : -1;
      const midFall = (lying && !narrow && !buried && !air) ? Math.sin(lie * Math.PI) : 0;
      const lieFloor = (lying && !narrow && !buried && !poopStruggle && !highPhone && !holdCup && !air)
        ? rise(lie, 0.50, 0.94) : 0;
      for (let i = 0; i < 2; i++){
        if (lying){
          const bent = (i === (lieSide > 0 ? 0 : 1));
          const lx = bent ? -0.58 : -0.14;
          const kn = bent ? 1.18 : 0.28;
          const ak = bent ? 0.90 : 0.22;
          const lz = (i ? 0.22 : -0.22) * (bent ? 0.82 : 1.12);
          P[LX[i]] = lx * lie - 0.52 * midFall;
          P[LZ[i]] = lz * lie;
          if (i){ P.knee1 = kn * lie + 1.02 * midFall; P.ankle1 = ak * lie - 0.34 * midFall; }
          else { P.knee0 = kn * lie + 1.02 * midFall; P.ankle0 = ak * lie - 0.34 * midFall; }
          continue;
        }
        P[LX[i]] = Math.sin(phase + legs[i].ph) * swingAmp;
        P[LZ[i]] = 0;
      }

      /* 胳膊：倒地过程先张臂找平衡，着地后平摊贴地（armZ 沿地面展开，armX≈0 不朝天僵举） */
      for (let i = 0; i < 2; i++){
        const s = arms[i].s;
        if (lying){
          P[AX[i]] = -0.05 * lie - 0.55 * midFall;
          P[AZ[i]] = s * (1.28 * lie + 0.45 * midFall);
          if (i) P.elbow1 = 0.14 * lie + 0.45 * midFall;
          else P.elbow0 = 0.14 * lie + 0.45 * midFall;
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
        } else if (mopState && !moving){
          ax = -0.62;
          az = s * 0.10;
        } else if (watchState){
          ax = ax*.78-.06;
        }
        if(drive){
          // 后摆靠肘尖带动，前摆时手收向胸口。上臂角度相对已前倾的胸廓。
          const back=-s*pump;
          const arc=.94*clamp(swingScale,.80,1.08);
          const bend=1.36-.295*back+.066*s*Math.sin(phase+.89);
          const base=panic?(i?P.elbow1:P.elbow0):a.role?0:.12+stepWeight*(.13+.055*s*armCycle);
          if(!panic&&!a.role)ax+=base*.4+restAngle;
          ax+=(.115+arc*back-ax)*drive;
          az+=(s*(.16+.032*back)-az)*drive;
          if(i)P.elbow1=base+(bend-base)*drive;
          else P.elbow0=base+(bend-base)*drive;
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

      /* ---- 死亡 / 倒地姿态：按 deathKind 分，手脚均自然贴地展开，避免朝天僵举或悬空 ---- */
      if (lying && blastDead){
        const b0 = lieSide > 0;
        P.leg0x = (b0 ? -0.52 : -0.10) * lie - 0.48 * midFall;
        P.leg1x = (b0 ? -0.10 : -0.52) * lie - 0.48 * midFall;
        P.knee0 = (b0 ? 1.08 : 0.20) * lie + 0.95 * midFall;
        P.knee1 = (b0 ? 0.20 : 1.08) * lie + 0.95 * midFall;
        P.ankle0 = (b0 ? 0.86 : 0.24) * lie - 0.30 * midFall;
        P.ankle1 = (b0 ? 0.24 : 0.86) * lie - 0.30 * midFall;
        P.leg0z = -0.28 * lie; P.leg1z = 0.34 * lie;
        P.arm0x = -0.04 * lie - 0.55 * midFall; P.arm1x = -0.04 * lie - 0.55 * midFall;
        P.arm0z = -(b0 ? 1.48 : 2.08) * lie - 0.40 * midFall;
        P.arm1z = (b0 ? 2.08 : 1.48) * lie + 0.40 * midFall;
        P.elbow0 = 0.12 * lie + 0.40 * midFall; P.elbow1 = 0.14 * lie + 0.40 * midFall;
        if (lieFloor > 0.01){
          P.hand0X = b0 ? -0.56 : -0.48; P.hand0Y = 0.06; P.hand0Z = b0 ? -1.10 : -1.58; P.hand0W = lieFloor;
          P.hand1X = b0 ? 0.48 : 0.56;   P.hand1Y = 0.06; P.hand1Z = b0 ? -1.58 : -1.10; P.hand1W = lieFloor;
        }
        P.headX = -0.06 * lie; P.headZ = 0.22 * lieSide * lie;
        P.jaw = 0.35 * lie;
        P.lid = 0.55 * lie;
      } else if (lying && fireDead){
        /* 焦尸：平躺微屈贴地，双臂外展（左负右正，不再交叉穿胸） */
        P.leg0x = -0.44 * lie - 0.42 * midFall; P.leg1x = -0.26 * lie - 0.42 * midFall;
        P.knee0 = 0.88 * lie + 0.85 * midFall;  P.knee1 = 0.52 * lie + 0.85 * midFall;
        P.ankle0 = 0.72 * lie - 0.28 * midFall; P.ankle1 = 0.32 * lie - 0.28 * midFall;
        P.leg0z = -0.20 * lie; P.leg1z = 0.24 * lie;
        P.arm0x = -0.04 * lie - 0.40 * midFall; P.arm1x = -0.04 * lie - 0.40 * midFall;
        P.arm0z = -1.15 * lie - 0.30 * midFall; P.arm1z = 1.25 * lie + 0.30 * midFall;
        P.elbow0 = 0.14 * lie; P.elbow1 = 0.14 * lie;
        if (lieFloor > 0.01){
          P.hand0X = -0.44; P.hand0Y = 0.06; P.hand0Z = -1.12; P.hand0W = lieFloor;
          P.hand1X = 0.46;  P.hand1Y = 0.06; P.hand1Z = -1.28; P.hand1W = lieFloor;
        }
        P.grip0 = 0.6 * lie; P.grip1 = 0.6 * lie;
        P.headX = -0.05 * lie; P.headZ = 0.16 * lieSide * lie;
        P.jaw = 0.22 * lie;
        P.lid = 0.55 * lie;
      } else if (lieFloor > 0.01 && !poopFaint){
        /* 常规滑倒 / 倒地：不对称自然平摊贴地 */
        const b0 = lieSide > 0;
        P.hand0X = b0 ? -0.52 : -0.46; P.hand0Y = 0.06; P.hand0Z = b0 ? -1.04 : -1.26; P.hand0W = lieFloor;
        P.hand1X = b0 ? 0.46 : 0.52;   P.hand1Y = 0.06; P.hand1Z = b0 ? -1.26 : -1.04; P.hand1W = lieFloor;
      }

      /* 躯干：走路起伏 + 前倾 + 张望；倒地时中段微收腹缓冲，着地后平放不悬空 */
      const bob = Math.sin(phase * 2) * (moving ? 0.012 : 0.003);
      let lean = 0;
      if (rage) lean = 0.22;
      else if (panic) lean = .06+.08*stepWeight;
      else if (mopState) lean = moving ? 0.08 : 0.28;
      else if (watchState) lean = 0.12;
      else if (moving) lean = 0.05;
      lean+=(.155+.02*Math.cos(phase*2-1.2)-lean)*drive;

      const br = Math.sin(t * 1.35 + seedOff * 0.7);
      P.bob = bob * (1 - lie)*(1-drive);
      P.upperY = -lie * 0.02 + 0.006 * br * (1 - lie);
      P.upperX = lean * (1 - lie) + Math.sin(t * 1.8) * 0.008 + 0.006 * br * (1 - lie) - 0.02 * lie + 0.22 * midFall;
      P.upperZ = (moving && !lying) ? Math.sin(phase) * 0.02 : 0;
      P.poseY -= 0.075 * midFall;

      /* 受击：整只身体沿撞击方向倾，上身再多一点；角度与方向同号 */
      P.poseX = hitPitch * hitE;
      P.roll = hitRoll * hitE + (lying && !narrow && !buried ? 0.06 * lieSide * lie : 0);
      P.upperX += hitPitch * hitE * 0.55;

      /* 头：东张西望 / 惊 / 怒；仰躺时自然枕地偏转，不再悬空抬头 */
      let hy = Math.sin(t * 0.55+seedOff) * 0.12 + Math.sin(t * 0.23+seedOff) * 0.08;
      if (watchState) hy = Math.sin(t*.9+seedOff)*(state==='watch'?.08:.3);
      if (panic) hy = Math.sin(t*3.6+seedOff)*.15;
      if (lying) hy = 0.34 * lieSide;
      P.headY = hy;
      P.headX = (rage ? -0.1 : (watchState ? 0.12 : 0)) * (1 - lie) - 0.06 * lie + 0.18 * midFall;
      P.headZ = (lying && !narrow && !buried) ? 0.14 * lieSide * lie : 0;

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

      /* ---- 头被埋晕 / 彻底熏昏死：全身瘫软贴地、歪头闭眼、偶尔微抽 ---- */
      if (poopFaint){
        const aliveFaint = state === 'poopFaint' && !a.dead;
        const tw = aliveFaint ? Math.pow(Math.max(0, Math.sin(t * 2.8 + seedOff)), 16) : 0;
        P.leg0x = -0.14; P.leg1x = -0.46 + tw * 0.10;
        P.knee0 = 0.28;  P.knee1 = 0.94;
        P.ankle0 = 0.22; P.ankle1 = 0.74;
        P.leg0z = -0.30; P.leg1z = 0.26;
        P.arm0x = -0.04 - tw * 0.10; P.arm1x = -0.04;
        P.arm0z = -1.35; P.arm1z = 1.48;
        P.elbow0 = 0.14; P.elbow1 = 0.16;
        if (lieFloor > 0.01){
          P.hand0X = -0.54; P.hand0Y = 0.06 + tw * 0.04; P.hand0Z = -1.02; P.hand0W = lieFloor;
          P.hand1X = 0.56;  P.hand1Y = 0.06; P.hand1Z = -1.24; P.hand1W = lieFloor;
        }
        P.headZ = 0.38; P.headX = -0.05; P.headY = 0.34;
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
          P.leg0x = -0.32 + Math.sin(t * 14) * 0.18 * w;
          P.leg1x = -0.32 - Math.sin(t * 14) * 0.18 * w;
          P.knee0 = 0.52; P.knee1 = 0.52;
          P.ankle0 = -0.18; P.ankle1 = -0.18;
          P.leg0z = -0.28; P.leg1z = 0.28;
          P.arm0x = -1.1 * w - 0.2 * fade; P.arm1x = -1.1 * w - 0.3 * fade;
          P.arm0z = -0.55 - 0.6 * fade; P.arm1z = 0.55 + 0.65 * fade;
          P.elbow0 = 1.1 * w + 0.35 * fade; P.elbow1 = 1.1 * w + 0.45 * fade;
          P.headZ = 0.42 * fade; P.headY = Math.sin(t * 10) * 0.3 * w + 0.3 * fade;
          P.lid = 1; P.jaw = 0.55 * w + 0.28 * fade;
          P.roll = Math.sin(t * 9) * 0.18 * w + 0.08 * fade;
        } else if (buriedT < 1.4){
          // 阶段一：仰躺屈膝乱蹬腿 + 躯干翻滚 + 狂抹脸 → 0.82s 后猛力向外甩手甩屎
          const kick = Math.sin(t * 20);
          P.leg0x = -0.62 + kick * 0.36;
          P.leg1x = -0.62 - kick * 0.36;
          P.knee0 = 0.95 - kick * 0.42;
          P.knee1 = 0.95 + kick * 0.42;
          P.ankle0 = -0.22; P.ankle1 = -0.22;
          P.leg0z = -0.22; P.leg1z = 0.22;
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
          P.poseY = -0.34 * sitU;
          P.leg0x = -1.25 * sitU; P.leg1x = -1.15 * sitU;
          P.knee0 = 0.18 + 2.02 * sitU; P.knee1 = 0.18 + 1.92 * sitU;
          P.ankle0 = -0.82 * sitU; P.ankle1 = -0.78 * sitU;
          P.leg0z = -0.20; P.leg1z = 0.20;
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
      if (mopState && !lying && !forced){
        const mSide = (seed & 1) ? 1 : -1;
        if (moving){
          // 走往污迹途中：斜拎离地行走，不再把拖把按在地面硬拖
          P.mopMode = 3;
          P.mopSide = mSide;
          P.mopHx = 0.27; P.mopHy = 0.22 + 0.02 * Math.sin(phase * 2); P.mopHz = 0.36;
          P.mopGx = 0.21; P.mopGy = 1.12; P.mopGz = 0.08;
        } else if (a.serviceCrew){
          const phSweep = ((t * 0.50) + seedOff * 0.25) % 1;
          ANIM.sweep(phSweep, P, t, mSide);
        } else {
          mopScrubPose(t + seedOff, P, mSide);
        }
      } else if (mopState && !lying && forced && forced.id === 'mop'){
        mopScrubPose(t + seedOff, P, (seed & 1) ? 1 : -1);
      }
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
      // downed 与死亡共用倒地姿势，但仍要按模拟进度接住布娃娃的起身过渡。
      const simGetUp = lying && !a.dead && state!=='dead' && !air && !narrow && !poopStruggle && !highPhone && !holdCup &&
        !forced && num(a.getUp, 0) > 0.001 ? clamp(num(a.getUp, 0), 0, 1) : 0;
      if (lying && !simGetUp){
        riseAnim = null; preRiseId = null;
      }
      if (!lying && wasLying && !air && !forced && !once?.explicit && lie > 0.25 && !riseAnim){
        fallCount++;
        const id = pickGetUpStyle(a, state, wasBuriedKneel);
        const dur = (rage || a.role) ? 0.42 : panic ? 0.44 : wasBuriedKneel ? 0.46 : 0.48;
        riseSide = ((seed + fallCount) & 1) ? 1 : -1;
        riseAnim = { id, t: 0, dur, side: riseSide };
      }
      if (riseAnim){
        riseAnim.t += dt;
        if (riseAnim.t >= riseAnim.dur || lying || air || forced) riseAnim = null;
      }
      wasLying = lying;
      wasBuriedKneel = buried && buriedT >= 1.4 && !a.poopWillFaint;

      const risingNow = simGetUp > 0 || !!riseAnim;
      const allowIdle=!risingNow && !a.post?.office && !a.activity && !lying && !seated && !confined && !a.attention && !a.role &&
        !a.lookBoth && !a.scan && umbK<.1 && coverK<.1 && shiverK<.1 && run<.24 &&
        (state==='walk'||state==='idle'||state==='patrol'||state==='return');
      let cue=!risingNow && (state==='walk'||state==='routine'||state==='idle' && a.role) && !lying && (!a.seesRat || a.post?.office && a.familiar) && !a.doorway && umbK<.1 &&
        coverK<.1 && shiverK<.1 ? a.activity:null;
      // 夜间回家和候车的班表共用哈欠动作，留少数人伸展，晨练仍完整播放。
      if(cue==='yawnStretch' && a.routine?.id!=='stretch' && (moving || seed%5!==0))cue='lookAround';
      const act=risingNow ? null : pickAction(state,dt,allowIdle,cue,a.activityPhase,moving);
      const keyboard=!risingNow && seated && (cue==='typing'||cue==='mouse');
      const sip=!risingNow && cue==='sip'?rise(a.activityPhase,.08,.34)*fall(a.activityPhase,.52,.76):0;
      const bite=!risingNow && cue==='meal'?bump(a.activityPhase,.1,.52)+bump(a.activityPhase,.59,.96):0;
      curAct = act ? act.id : keyboard || sip || bite || cue==='doze' ? cue : null;
      if (simGetUp > 0){
        if (!preRiseId){
          fallCount++;
          preRiseId = pickGetUpStyle(a, state, buried && buriedT >= 1.4 && !a.poopWillFaint);
          riseSide = pulledLeg!=null ? (pulledLeg?-1:1) : ((seed + fallCount) & 1) ? 1 : -1;
        }
        const fn = ANIM[preRiseId];
        if (fn) fn(simGetUp, P, simGetUp * (ACT[preRiseId]?.dur || 0.9), riseSide);
        if(pulledLeg!=null){
          // 物理已把人物坐标移到髋下，起身时把撑手点一同平移，避免再向后滑一个腿长。
          const shift=-P.riseHipZ*.9;
          P.riseHipZ+=shift;P.hand0Z+=shift;P.hand1Z+=shift;
        }
        curAct = preRiseId;
      } else if (riseAnim){
        const fn = ANIM[riseAnim.id];
        const ph = clamp(riseAnim.t / riseAnim.dur, 0, 1);
        if (fn) fn(ph, P, riseAnim.t, riseAnim.side);
        curAct = riseAnim.id;
      } else if (act){
        const fn = ANIM[act.id];
        const elapsed=act.id==='panicRun' && !forced ? Math.max(num(a.t,0),act.t) : act.t;
        if (fn) fn(act.ph, P, elapsed, (seed & 1) ? 1 : -1);
        // 游戏中惊醒时人已经站到床边，保留上身弹起的动作。展厅仍可预览完整坐起。
        if(act.id==='wakeJolt' && a.home && !forced){
          P.upperX+=P.lie*.28;
          P.lie=0;P.riseActive=0;
        }
      }
      // 围观时按快门倒计时抬手，闪光过后放下。没有设备的人只转头看。
      const watching=!risingNow && state==='watch' && (!moving||a.backUntil>now) && (phoneUser || cameraPivot || a.cameraman || a.watchSource?.film) &&
        !crate && !a.brace && umbK<.1 && coverK<.1 && !(handGear.children.length && handIndex===1);
      if(!act && !lying && !risingNow && (photo || watching)){
        const until=num(a.photoT,1),flash=num(a.flash,0);
        if(a.backUntil>now||photo || flash>0 || (until>0 && until<.56)){
          const ph=(a.backUntil>now||photo)?.5:flash>0?.73+.27*(1-flash):.5*(1-until/.56);
          ANIM.photo(ph,P);
          curAct='photo';
        }
      }
      /* 动作层可能改了躺下量：以它为准，下一帧从这儿继续收敛 */
      lie = P.lie;

      /* 手臂滞后：躯干已经动了，手臂还留在上一拍（起身撑地时不叠加滞后） */
      armLag.step(P.upperX + P.poseX, dt, 3.0);
      if (!P.riseActive){
        const dLag = clamp((P.upperX + P.poseX) - armLag.v, -0.5, 0.5);
        P[AX[0]] -= dLag * 1.1;
        P[AX[1]] -= dLag * 1.1;
      }

      // 先由模拟层决定看什么，骨架只把视线分给眼前的目标、下一个转角或声源。
      // 玩家藏起来或隔墙后不会有模型绕过感知逻辑继续追着看。
      gazeOn=false;gazeYaw=0;
      const ordinary=!lying && !P.riseActive && !air && !burning && !forced && !once?.explicit;
      if(ordinary){
        const anticipate=clamp(-num(a.turnAhead,0),-.96,.96);
        const glance=num(a.attention,0)>0 && !a.lookBoth;
        torsoTurn=damp(torsoTurn,anticipate*.31+num(a.shoulder,0)*.31,9,dt);
        // 正转会把右肩送往后方。右臂前摆时右肩必须同行，头部反向补偿。
        const shoulderTurn=-.206*Math.cos(phase+1.13)*drive;
        P.twist+=torsoTurn+.084*Math.cos(phase-.3)*stepWeight*(1-drive)+shoulderTurn;
        P.headY-=.88*shoulderTurn;
        P.headX-=drive*(panic?.105:rage?.082:.168);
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
      }else if(forced&&panic){
        P.upperX+=drive*.14;
        P.headX-=drive*.105;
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
        P.poseY+=(seatHip-.84-P.poseY)*seated;
        // 银幕前座垫的前沿比行人根位置前伸 .40 米。小个子向前挪到膝窝越过座沿，
        // 保持后背、膝踝和双手在同一坐姿空间，离座连续收回，不动剧情里的座位锚点。
        if(theatre)P.poseZ+=(clamp(.49-.379*S,.035,.205)/S-P.poseZ)*seated;
        P.bob*=1-seated;
        // 双手落在膝边，视线和上身仍能跟随靠近的玩家。
        const flinch=panic?clamp(1-num(a.t,0)/.83,0,1):0;
        P.upperX+=(.06+.008*br-.19*flinch+(rage?.12:0)-P.upperX)*seated;
        if(railSeat){
          // 坐稳后仅上身略微换重心，肩背和膝盖仍朝过道。
          P.upperX+=seated*(.035+.11*bearing+.012*br);
          P.upperZ+=seated*hipBias*.68;
          P.headZ-=seated*hipBias*.57;
          P.twist+=seated*restYaw*.36;
        }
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
          // 过道姿势要同时覆盖髋、膝、踝，避免沿用开阔地单腿深屈的角度。
          // 小腿反向折回，躺平时脚跟靠向地板，踝关节抵消整条腿的转角。
          const thigh=-.15-.09*lie+side*.08*flail,shin=-thigh+.18*lie;
          P[LX[i]]=thigh;
          if(i){P.knee1=shin-thigh;P.ankle1=-shin;}
          else {P.knee0=shin-thigh;P.ankle0=-shin;}
          P[AZ[i]]=side*.035;
          P[AX[i]]=-.14-.35*flail;
          P[AY[i]]=.18*flail;
        }
        P.elbow0=P.elbow1=.26+.32*lie;
      }
      const special=lying || air || P.riseActive > 0.5 || lie>.055 || state==='wake' ||
        ['angryStomp','stumble','sitDown','wakeJolt','rageLunge','grab','launched','charred'].includes(curAct);
      if (special) gaitBlend = 0;
      else gaitBlend = Math.min(1, gaitBlend + dt * 6.5);
      const dip=ordinary && state==='curious' && !moving && !confined?.095:0;
      const pelvis=gaitPose(legs[0].step,legs[1].step,phase,stride,run,stepWeight,grade,duck+dip);
      // 只在空闲、平地、未执行交互时采用偏重站姿。开始行走时交回原步点。
      const railRest=a.rail&&a.railRest!==false&&!a.railFall&&!doorway&&!a.brakeLean&&
        (state==='walk'||state==='idle')&&!a.activity&&!a.attention;
      const relaxed=ordinary&&!special&&!owner&&(a.rail?railRest:!a.vehicleSeat)&&!seated&&!a.role&&
        !a.seesRat&&!a.inquest&&!hopping&&!a.post&&!heldFor&&Math.abs(grade)<.02;
      const atRest=relaxed&&(allowIdle||railRest)&&!act&&!moving;
      settled=damp(settled,atRest?1:0,atRest?9:19,dt);
      const idle=relaxed&&settled>.002?settled*(1-stepWeight)*(confined?.62:a.rail?.80:1):0;
      if(idle){
        P.upperZ+=idle*(hipBias*1.03+.009*Math.sin(t*.97+seedOff));
        P.upperX+=idle*restLean;
        P.twist+=idle*(restYaw*.44-weightSide*.06);
        P.headZ-=idle*(hipBias*1.5+.055*(bearing-.5));
        P.headX+=idle*(.034-.72*restLean);
        P.headY+=idle*(restYaw+.039*Math.sin(t*.71+seedOff));
        for(let i=0;i<2;i++){
          const s=arms[i].s;
          P[AY[i]]+=idle*s*hipBias*2.3;
          P[AZ[i]]+=idle*s*(.025+.24*(SW-.34)+.022*s*weightSide);
        }
      }
      const hipTarget=special?.84:pelvis+duck+(.84-pelvis-duck)*seated-idle*restDrop;
      hipSmooth = (special || gaitBlend >= 0.99) ? hipTarget : damp(hipSmooth, hipTarget, 22, dt);
      const hip = hipSmooth;
      const rocking=(.012*Math.sin(t*1.04+seedOff)+idle*hipBias)*(1-stepWeight);
      hipShift=damp(hipShift,P.hipShiftX || (special?0:(1-seated)*(rocking-.024*Math.sin(phase)*stepWeight)),18,dt);
      for (let i = 0; i < 2; i++){
        const leg=legs[i],q=leg.step;
        leg.pivot.position.set(leg.x+hipShift,hip,0);
        const riseSpread = P.riseActive > 0.5 ? (i ? -0.09 : 0.09) * Math.sin(P.riseTheta) - (P.hipShiftX ? hipShift / .76 : 0) : 0;
        const side=i?1:-1,freeFoot=side!==weightSide;
        const drift=idle*side*spread*(freeFoot?1.36:.47)-hipShift;
        leg.pivot.rotation.z=damp(leg.pivot.rotation.z,
          P.riseActive > 0.5 ? riseSpread : (special?P[LZ[i]]:drift/.76),R_LIMB,dt);
        // 脚踝抵消腿的侧倾。用髋到脚底的实际斜距解膝，避免换重心时一只脚离地。
        leg.ankle.rotation.y=idle*side*(freeFoot?.27:.085);
        leg.ankle.rotation.z=idle?-leg.pivot.rotation.z*Math.min(1,6*idle):0;
        if(idle){
          q.z+=idle*stagger*(freeFoot?.85:-.42);
          const height=hip-q.y;
          HumanMotion.solveLeg(q,q.y+height/Math.cos(leg.pivot.rotation.z));
        }
        if(saddle){
          q.pitch=0;
          q.y=hip+(saddle.foot.y-saddle.hip)/S+.085;
          q.z=(saddle.foot.z-saddle.z)/S;
          HumanMotion.solveLeg(q,hip);
          leg.pivot.rotation.set(q.thigh,0,0);
          leg.knee.rotation.x=q.knee;
          leg.ankle.rotation.x=q.ankle;
        }else if(P.riseActive > 0.5){
          const fPitch = i ? P.foot1Pitch : P.foot0Pitch;
          const absSinR = Math.abs(Math.sin(P.roll));
          const rollLift = 0.18 * absSinR + 0.10 * (1 - Math.cos(P.roll));
          const rollDrop = Math.max(0, -leg.x * Math.sin(P.roll)) + 0.11 * absSinR;
          const fY = (i ? P.foot1Y : P.foot0Y) + rollDrop;
          solveLegInPose(q, P.riseHipY + rollLift, P.riseTheta,
            i ? P.foot1Z : P.foot0Z, fY, fPitch);
          leg.pivot.rotation.x=damp(leg.pivot.rotation.x,q.thigh,R_LIMB,dt);
          leg.knee.rotation.x=damp(leg.knee.rotation.x,q.knee,R_LIMB,dt);
          leg.ankle.rotation.x=damp(leg.ankle.rotation.x,q.ankle,R_LIMB,dt);
        }else if(special){
          const kTgt = i ? P.knee1 : P.knee0;
          const aTgt = i ? P.ankle1 : P.ankle0;
          leg.pivot.rotation.x=damp(leg.pivot.rotation.x,P[LX[i]],R_LIMB,dt);
          leg.knee.rotation.x=damp(leg.knee.rotation.x,kTgt>=0?kTgt:.18,R_LIMB,dt);
          leg.ankle.rotation.x=damp(leg.ankle.rotation.x,aTgt,R_LIMB,dt);
        }else{
          // 在车厢坐下时按脚底插值，再反解膝盖，防止髋部下降时鞋底穿过地板。
          if(railSeat){
            const ankle=leg.railRest??=HumanMotion.seatedLeg({},S,i,seatHip);
            q.z+=(ankle.z-q.z)*seated;
            q.y+=(Math.max(.086,seatHip-.492)+.84-seatHip-q.y)*seated;
            q.pitch*=1-seated;
            HumanMotion.solveLeg(q,hip);
          }
          const rest=seated&&!railSeat?(leg.rest??=HumanMotion.seatedLeg({},S,i)):q;
          let tx=q.thigh+(rest.thigh-q.thigh)*seated;
          let kx=q.knee+(rest.knee-q.knee)*seated;
          let ax=q.ankle+(rest.ankle-q.ankle)*seated;
          if((a.inquest?.type==='sample'||petting)&&ordinary){
            const h=clamp(-P.poseY/.43,0,1);
            tx=-1.13*h;kx=2.26*h;ax=-1.13*h;
          }
          if(hopping&&!i){tx=-.73;kx=1.68;ax=-.37;}
          if(gaitBlend < 0.99){
            leg.pivot.rotation.x=damp(leg.pivot.rotation.x,tx,R_LIMB,dt);
            leg.knee.rotation.x=damp(leg.knee.rotation.x,kx,R_LIMB,dt);
            leg.ankle.rotation.x=damp(leg.ankle.rotation.x,ax,R_LIMB,dt);
          }else{
            leg.pivot.rotation.x=tx;
            leg.knee.rotation.x=kx;
            leg.ankle.rotation.x=ax;
          }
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
      const carrying=handGear.children.length && !(theatre&&seated>.32) && !(a.dropped && prop==='shopping') && !(filming&&handIndex===1) &&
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
        // 放松时掌心朝向大腿。握物和撑地仍使用原来的掌心朝向。
        const loose=ordinary&&free&&!carrying&&!mopState&&!seated&&!a.role&&!P.grip1&&!P.phone&&!P.cover&&!P.shiver;
        const running=drive&&!special&&(free||curAct==='panicRun')&&!(carrying&&i===handIndex)&&
          !(i&&(P.torch||P.umb||P.phone))&&!(crate&&!a.dropped)&&!a.brace&&!heldFor&&!hopping&&!a.inquest;
        const pumpWeight=running?drive:0;
        const turn=loose?.83:0;
        const twist=-A.s*(turn+(1.45-turn)*pumpWeight);
        A.wrist.quaternion.slerp(orient.setFromEuler(armTarget.set(0,twist,0)),shoulderBlend);
        const curl=Math.max(i?P.grip1:P.grip0,pumpWeight*.96);
        A.fingers.rotation.x=damp(A.fingers.rotation.x,-1.15*curl,20,dt);
        A.tips.rotation.x=damp(A.tips.rotation.x,-1.22*pumpWeight,22,dt);
        if(!flex && !special && !a.role && !mopState && !panic && free){
          flex=.12+stepWeight*(.13+.055*A.s*armCycle)+run*(.78+.11*A.s*armCycle)+seated*.32;
          const bend=idle*(A.s===weightSide?.10:.29+.17*bearing);
          flex+=bend;
          P[AX[i]]+=flex*.4+restAngle*(1-seated)+bend*.064;
        }
        if(ordinary && carrying && i===handIndex && !(i && umbK>.1)){
          P[AX[i]]=.08+(i?-1:1)*.16*Math.cos(phase-.26)*stepWeight-.27*seated;
          P[AZ[i]]=A.s*(.16+.12*seated);flex=.18+.09*stepWeight;
        }
        A.elbow.quaternion.slerp(orient.setFromEuler(armTarget.set(-flex,0,0)),elbowBlend);
        // 手经过髋侧时让开腰线，越过身体后才向胸前收。
        const inward=-A.s*pumpWeight*(.37*rise(A.s*pump,-.28,.78)-.052);
        A.pivot.quaternion.slerp(orient.setFromEuler(armTarget.set(P[AX[i]],inward,P[AZ[i]])),shoulderBlend);
        /* 耸肩：肩 pivot 整体上顶，手臂自然跟着上去 */
        A.y = damp(A.y, 0.505 + 0.055 * P[AY[i]], R_LIMB, dt);
        A.pivot.position.y = A.y;
      }

      upper.position.x=hipShift;
      // 跑动的起伏由支撑腿决定，腰头与大腿不能差半拍。
      const waistY=hip+P.bob+P.upperY;
      upper.position.y = damp(upper.position.y,waistY,R_TORSO,dt);
      if(!special)upper.position.y+=(waistY-upper.position.y)*drive;
      upper.rotation.x = saddle ? P.upperX : damp(upper.rotation.x, P.upperX, R_TORSO, dt);
      upper.rotation.y = damp(upper.rotation.y, P.twist, R_TORSO, dt);
      upper.rotation.z = damp(upper.rotation.z, P.upperZ, R_TORSO, dt);
      if(coatHem){
        const gather=railSeat?.73*seated:0;
        coatHem.scale.y=1-gather;
        coatHem.position.y=.055*gather;
      }
      if(packJoint){
        const stow=railSeat?rise(seated,0,.86):0;
        packJoint.quaternion.identity();
        packJoint.position.set(0,0,0);
        if(stow){
          orient.copy(upper.quaternion).invert();
          packJoint.quaternion.slerp(orient,stow);
          packJoint.position.set(-.469/S,-lapHeight-.054,.236).applyQuaternion(orient).multiplyScalar(stow);
        }
      }

      headPivot.rotation.x = damp(headPivot.rotation.x, P.headX, R_HEAD, dt);
      headPivot.rotation.y = damp(headPivot.rotation.y, P.headY, R_HEAD, dt);
      headPivot.rotation.z = damp(headPivot.rotation.z, P.headZ, R_HEAD, dt);

      jawPivot.rotation.x = damp(jawPivot.rotation.x, P.jaw * 0.154, 18, dt);

      // 一只脚被牵住，另一只脚着地稳住重心。拉力变大时屈膝、展臂、低头。
      if(grip?.n===a&&rat.hero!=='capybara'&&!grip.down&&state==='notice'){
        const weight=1-Math.exp(-grip.age*17),pull=grip.tension;
        const side=grip.leg?1:-1,beat=Math.sin(grip.age*14);
        const stand=.808-.063*pull+.013*beat;
        upper.position.y+=(stand-upper.position.y)*weight;
        upper.position.x-=side*.047*weight;
        upper.rotation.x+=(.32-.19*pull-upper.rotation.x)*weight;
        upper.rotation.z+=(side*.12*pull-upper.rotation.z)*weight;
        headPivot.rotation.x+=(.62-headPivot.rotation.x)*weight;
        headPivot.rotation.y+=(side*.33-headPivot.rotation.y)*weight;
        for(let i=0;i<2;i++){
          const leg=legs[i],held=i===grip.leg,q=leg.step;
          const lift=held?.123+.043*beat+.035*pull:.094+.046*pull*Math.max(0,-beat);
          solveLegInPose(q,stand,0,held?.063+.261*pull:-.12*pull,lift,held?-.22:0);
          leg.pivot.position.y+=(stand-leg.pivot.position.y)*weight;
          leg.pivot.rotation.x+=(q.thigh-leg.pivot.rotation.x)*weight;
          leg.knee.rotation.x+=(q.knee-leg.knee.rotation.x)*weight;
          leg.ankle.rotation.x+=(q.ankle-leg.ankle.rotation.x)*weight;
          arms[i].pivot.rotation.z+=((i?1:-1)*(.42+.68*pull)-arms[i].pivot.rotation.z)*weight;
        }
      }

      /* 眼眶与瞳孔共用闭合量，追踪时仍能眨眼 */
      const lid = Math.max(P.lid, blink(t + seedOff, seed));
      lidNow = damp(lidNow, lid, 30, dt);
      gaze(gazeOn?gazeYaw-headPivot.rotation.y:0,gazeOn?headPivot.rotation.x-P.headX:0,
        0,owner&&state==='chase'?1:0,lidNow);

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
      }else if(P.riseActive > 0.5){
        const rRate = 22;
        const rTheta = P.riseTheta;
        const absSinR = Math.abs(Math.sin(P.roll));
        const rollLift = 0.18 * absSinR + 0.10 * (1 - Math.cos(P.roll));
        const rPosY = P.riseHipY + rollLift - 0.84 * Math.cos(rTheta) * Math.cos(P.roll);
        const rPosZ = P.riseHipZ + 0.84 * Math.sin(rTheta);
        pose.rotation.x = damp(pose.rotation.x, -rTheta + P.poseX, rRate, dt);
        pose.rotation.z = damp(pose.rotation.z, P.roll, rRate, dt);
        pose.position.y = damp(pose.position.y, rPosY, rRate, dt);
        pose.position.z = damp(pose.position.z, rPosZ, rRate, dt);
      }else{
        pose.rotation.x = damp(pose.rotation.x, -P.lie * Math.PI * 0.50 + P.poseX, R_POSE, dt);
        pose.rotation.z = damp(pose.rotation.z, P.roll, R_POSE, dt);
        pose.position.y = confined&&!special?P.poseY:damp(pose.position.y, P.lie * 0.125 + P.poseY, R_POSE, dt);
        pose.position.z = damp(pose.position.z, -P.lie * 0.02 + P.poseZ, R_POSE, dt);
      }

      /* ---- 抛飞：绕髋部/质心翻滚，避免头朝下时上半身插进地下 ---- */
      let airH = 0;
      if (airL){
        airH = Math.max(0, num(airL.z, 0));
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
        } else {
          const rx = num(airL.rot, 0);
          const rz = Math.sin(rx * 0.7) * 0.45;
          const pivot = 0.88;
          const cy = Math.max(airH + 0.02 + pivot, pivot + 0.06);
          pose.rotation.set(rx, 0, rz);
          pose.position.set(
            pivot * Math.cos(rx) * Math.sin(rz),
            cy - pivot * Math.cos(rx) * Math.cos(rz),
            -pivot * Math.sin(rx)
          );
        }
      } else if (P.air > 0.01){
        airH = Math.max(0, P.airZ);
        const rx = P.airSpin;
        const rz = Math.sin(rx * 0.7) * 0.35;
        const pivot = 0.88;
        const cy = airH + 0.96;
        pose.rotation.set(rx, 0, rz);
        pose.position.set(
          pivot * Math.cos(rx) * Math.sin(rz),
          cy - pivot * Math.cos(rx) * Math.cos(rz),
          -pivot * Math.sin(rx)
        );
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
      // 有些人把空着的手搭在腰侧。目标点相对于衣摆，肘部由原有握持解算器外展。
      if(atRest&&!a.rail&&bearing>.86&&!carrying&&prop==='none'&&!P.phone&&!P.umb){
        gripAt(weightSide>0?0:1,-weightSide*(.021+SW*.497),.076,.059,idle,false,true);
      }
      if(ordinary && keyboard){
        for(let i=0;i<2;i++){
          const mouse=i===1 && cue==='mouse',phase=t*19+i*2.7+seedOff;
          const x=mouse?.286+.015*Math.sin(t*4):arms[i].s*.107+.019*Math.sin(phase*.28);
          const reach=a.post?.seat?.keyReach??.49;
          const y=(a.post?.seat?.keyY??.824)+(mouse?.004:.016)*Math.sin(phase);
          gripAt(i,x/S,.84+(y-Passengers.seatedHip)/S,(reach+(mouse?.021:.02*Math.cos(phase*.4)))/S,seated,true);
        }
      }else if(ordinary && seated && a.post?.office && (cue==='listen'||cue==='explain')){
        const beat=cue==='explain'?bump(a.activityPhase,.06,.92):0;
        for(let i=0;i<2;i++){
          const k=i?beat:0;
          gripAt(i,arms[i].s*(.17+.08*k),.84+(.332+k*(.2+.06*Math.sin(t*6)))/S,.447/S,seated,true);
        }
      }else if(ordinary&&seated&&!saddle&&(!panic||railSeat)&&!P.phone&&!P.umb&&!P.mop&&!a.brace&&!crate&&!sip&&!bite){
        for(let i=0;i<2;i++){
          if(carrying&&handIndex===i)continue;
          const knee=legs[i].pivot.rotation.x;
          if(railSeat){
            const arm=arms[i],z=.18+arm.s*.032*weightSide;
            // 掌心朝下，随大腿斜度放松。两边手腕错开几厘米。
            gripAt(i,arm.s*.116,.965-z*Math.cos(knee),-z*Math.sin(knee),seated,true,'bench');
            facePalm(arm,knee,Math.PI,0,seated);
          }else gripAt(i,arms[i].s*.114,.946-.248*Math.cos(knee),-.272*Math.sin(knee),seated,true,'lap');
        }
      }
      /* 手部根空间 IK：起身撑地/扶膝、或仰躺平摊时贴地摆放，在 pose 与 upper 写入后求解 */
      if (P.hand0W > 0.001 || P.hand1W > 0.001){
        const flatPole = P.riseActive < 0.5 && (lie > 0.45 || P.lie > 0.45);
        if (P.hand0W > 0.001) gripRoot(0, P.hand0X, P.hand0Y, P.hand0Z, P.hand0W, flatPole);
        if (P.hand1W > 0.001) gripRoot(1, P.hand1X, P.hand1Y, P.hand1Z, P.hand1W, flatPole);
      }

      /* 倒地或起身尚未直立时隐藏常规手持/肩背道具，避免起身第一帧水平穿地并大角度甩起 */
      const upright=lie<.25 && Math.abs(pose.rotation.x)<.45 && (!P.riseActive || P.riseHipY>.74);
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
      if(ordinary && a.brace>0 && !panic){
        // 掌侧贴杆，手指绕杆弯曲。扶杆定位在躯干侧倾和制动之后解算。
        const poleX=num(a.poleX,.385),poleZ=num(a.poleZ,.02);
        if(a.railCar){
          const arm=arms[1],k=a.brace;
          // 先解到腕骨，再把掌心贴在杆的近侧。扶杆半径是车厢尺寸，不随人物缩放。
          gripAt(1,(poleX+.034)/S-.063,1.49+.098*bearing,(poleZ-.043)/S-.032,k,true,'rail');
          facePalm(arm,0,0,Math.PI*.5,k);
          arm.fingers.rotation.x+=(-.66-arm.fingers.rotation.x)*k;
          arm.tips.rotation.x+=(-.95-arm.tips.rotation.x)*k;
        }else gripAt(1,poleX/S,1.51,poleZ/S,a.brace,true);
      }
      if(highPhone)gripAt(1,.17,.529,.533,1,false);
      if(filming)gripAt(1,.08,.536,.393,1,false);
      phoneMesh.visible=!!highPhone||(P.phone>.5 && !shooting && !lying && upright && !(ordinary && carrying && handIndex===1));
      if(phoneMesh.visible){
        phoneMesh.quaternion.copy(arms[1].pivot.quaternion).multiply(arms[1].elbow.quaternion).invert();
        phoneMesh.rotateX(highPhone?-.23:curAct==='photo'?-.14:-.36);
      }
      const mopVis = P.mop > 0.5 && !lying && upright;
      const crewBroom = !!(a.serviceCrew || curAct === 'sweep');
      if (mopVis) ensureMop(crewBroom);
      if (mop){
        mop.visible = mopVis;
        if (mopVis){
          // 拖把/推帚头始终平贴地面（或行进时离地斜拎），杆体沿两点定向不拉伸，双手错开握杆防穿胸。
          mopH.set(P.mopHx, P.mopHy, P.mopHz);
          if(P.mopMode!==3&&opts.toolGround)mopH.y+=opts.toolGround(a,mopH,S,crewBroom?.206:.151);
          mopG.set(P.mopGx, P.mopGy, P.mopGz);
          mopDir.subVectors(mopG, mopH).normalize();
          mop.position.copy(mopH);
          mopPole.quaternion.setFromUnitVectors(mopUp, mopDir);
          mopHead.rotation.set(0, Math.atan2(mopDir.x, -mopDir.z) * 0.45, 0);
          if (P.mopMode === 3){
            // 赶路单手提拎
            mopGrip.copy(mopH).addScaledVector(mopDir, 0.72);
            gripRoot(1, mopGrip.x, mopGrip.y, mopGrip.z, 1);
          } else {
            const top = P.mopSide > 0 ? 1 : 0, low = 1 - top;
            mopGrip.copy(mopH).addScaledVector(mopDir, 1.13);
            gripRoot(top, mopGrip.x, mopGrip.y, mopGrip.z, 1);
            mopGrip.copy(mopH).addScaledVector(mopDir, 0.77);
            gripRoot(low, mopGrip.x, mopGrip.y, mopGrip.z, 1);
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
        gripAt(handIndex,arm.s*.318,.821+lift+seated*(.84-seatHip),.141+.63*foot.z,1,true);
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
        // 在膝旁提住纸袋，避免袋底穿过坐垫，刹车时限制前后摆幅。
        if(railSeat)gripAt(handIndex,arms[handIndex].s*.294,.98,.32,seated,true);
        alignGear(carrySwing*(1-seated));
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

      // 首个物理回包到达前保持失衡姿势，避免先播放通用滑倒再跳回站姿。
      if(grip?.n===a&&rat.hero==='capybara'&&!air&&
          (!grip.down&&state==='notice'||pulledLeg!=null&&now<grip.tripUntil))braceForPull(a,grip);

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
        snowGrp.scale.y=.35+.65*k;
        snowHat.scale.set(.6+.4*k,.4+.6*k,.6+.4*k);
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
        dizzyStars.visible = poopFaint && simGetUp < 0.65;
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
      }

      dbgAirZ = airL ? Math.max(0, num(airL.z, 0)) : (P.air > 0.01 ? Math.max(0, P.airZ) : 0);
      dbgAirRot = airL ? num(airL.rot, 0) : P.airSpin;
      dbgChar = charK;
      dbgWet = wetK;
      dbgUmb = umbGrp && umbGrp.visible ? 1 : 0;
      dbgShiver = P.shiver;

      /* ---- 距离 LOD：远处的小部件不画（draw call 留给近处） ----
         下颌/影子/手持道具/积雪/伞在 7–24 格之外基本只有几个像素。 */
      const rxp = num(rat.x, 0);
      const ryp = num(rat.y, 0);
      const dTile = Math.hypot(num(a.x, 0) - rxp, num(a.y, 0) - ryp) / 40;
      jawMesh.visible = !look.mask && (dTile < 10 || P.jaw > 0.05);
      if (handGear) handGear.visible = handGear.visible && dTile < 13;
      snowHat.visible=snowGrp.visible=snowGrp.visible&&dTile<16;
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
      if(carePose){
        carePose(a,now);
      }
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
        preview, playOnce, playing, poseId, holdPoint, torchPose, actionIds:()=>actionIds(owner), reactInfo, info, isOwner: owner,
        // 追兵的道具和动作直连骨架，不依赖 children 的排列顺序。
        joints: { pose, upper, arms, jaw:jawPivot, head: headPivot, left: arms[0].pivot, right: arms[1].pivot,
          leftElbow:arms[0].elbow,rightElbow:arms[1].elbow,legs,gear:handGear,gripAt,
          syncGear(){ if(handGear.visible)alignGear(prop==='cane'?0:carrySwing); } }
      }
    };
  }

  function actionIds(owner){
    const out = [];
    for (const a of ACTIONS) if (!a.ownerOnly || owner) out.push(a.id);
    return out;
  }

  function create(look, opts){
    const b = buildHuman(look, opts);
    b.root.scale.setScalar(b.S);
    return makeModel(b.root, b.update, b.api);
  }

  function createOwner(o,toolGround){
    const look = ownerLook(o);
    const b = buildHuman(look, { owner: true,toolGround });
    b.root.scale.setScalar(b.S);
    return makeModel(b.root, function(ow, dt){ b.update(ow, dt, true); }, b.api);
  }

  return {
    create, createOwner, createMotorist, ownerLook, gaitPose,
    ACTIONS, actionIds
  };
})();
