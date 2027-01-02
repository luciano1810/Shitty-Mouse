// 坦克、炮塔和射线只消费炮弹的世界坐标与车底标高。
function tankModel(warning,ease,down){
  const {addPart,cylG,meshOf,sphG,matGlow,matMetal,V3,num,clamp}=RIG;
  const PI=Math.PI;
  const group = new THREE.Group();
  group.name = 'pursuit-tank';
  const chassis = new THREE.Group();
  chassis.name = 'tank:chassis';
  const bed=new THREE.Group();
  bed.name='tank:suspension';
  group.add(bed);
  bed.add(chassis);

  // 前大灯（发光）
  const lamps = [];
  for (const s of [-1, 1]){
    addPart(lamps,cylG(.086,.092,.027,14),'#ffe4a9',s*.86,1.04,2.205,PI/2);
    addPart(lamps,cylG(.051,.052,.014,12),'#fff9df',s*.86,1.04,2.222,PI/2);
    addPart(lamps,cylG(.041,.041,.021,10),'#ce3720',s*1.298,.979,-2.19,-PI/2);
  }
  const headlightMesh = meshOf(lamps, matGlow());
  headlightMesh.castShadow = false;
  chassis.add(headlightMesh);

  // 独立旋转炮塔
  const turret = new THREE.Group();
  turret.name = 'tank:turret';
  turret.position.set(0, 1.16, .08);
  chassis.add(turret);

  // 炮管俯仰枢轴与后坐力组件
  const gunPivot = new THREE.Group();
  gunPivot.name = 'tank:gun';
  gunPivot.position.set(0, .52, 1.24);
  turret.add(gunPivot);

  const barrel = new THREE.Group();
  barrel.name = 'tank:barrel';
  gunPivot.add(barrel);
  // 地面接触由轮组保持，后坐俯仰只经悬挂传给车体。
  const runningGear=new THREE.Group();
  runningGear.name='tank:running-gear';
  bed.add(runningGear);
  const rollTracks=TankParts.fit(chassis,turret,gunPivot,barrel,runningGear);

  // 炮口火光（开火瞬间的橙白闪焰）
  const flashParts = [];
  addPart(flashParts,FORM3.loft('z',[[-.089,.062,.062],[.13,.252,.252],
    [.337,.152,.152],[.944,.006,.006]],10),'#fff1ab',0,0,0);
  // Stylised starburst shared by every firing pose. The original local
  // transform still sets the flash duration, rotation and recoil offset.
  for(let j=0;j<9;j++){
    const a=j*2*PI/9,k=.21+.093*Math.cos(j*2.16);
    const q=new V3(Math.cos(a)*k,Math.sin(a)*k,.642+.287*Math.sin(j*7.11));
    RIG.addSeg(flashParts,new V3(q.x*.34,q.y*.34,.081),q,.118,.006,j%2?'#ff922e':'#ffc251',5);
  }
  const muzzleFlash = meshOf(flashParts, matGlow());
  muzzleFlash.position.set(0, 0, 3.22);
  muzzleFlash.castShadow = false;
  muzzleFlash.visible = false;
  barrel.add(muzzleFlash);

  // 瞄准激光线（蓄力期间从炮口指向地面落点）
  const aimBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(.032, .055, 1, 8, 1, true).translate(0, -.5, 0),
    new THREE.MeshBasicMaterial({
      color: 0xff3b2f, transparent: true, opacity: .55,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  aimBeam.name = 'tank:laser';
  aimBeam.castShadow = false;
  aimBeam.visible = false;
  aimBeam.renderOrder = 6;
  group.add(aimBeam);

  // 飞行中的三维高爆炮弹（本体 + 火焰曳光尾焰）
  const shellGroup = new THREE.Group();
  shellGroup.name = 'tank:shell';
  const shParts = [];
  addPart(shParts, cylG(.02, .11, .34, 10), '#ffd86b', 0, 0, .28, PI / 2);
  addPart(shParts, cylG(.11, .11, .44, 10), '#d99a38', 0, 0, -.06, PI / 2);
  const shBody = meshOf(shParts, matMetal());
  shBody.castShadow = false;
  const shTailParts = [];
  addPart(shTailParts, cylG(.16, .01, 1.15, 10), '#ff8b2b', 0, 0, -.82, PI / 2);
  addPart(shTailParts, sphG(.19, 8, 6), '#fff7c4', 0, 0, -.32);
  const shTail = meshOf(shTailParts, matGlow());
  shTail.castShadow = false;
  shellGroup.add(shBody, shTail);
  shellGroup.visible = false;
  group.add(shellGroup);

  // 地面预警圈与顶部警示箭标
  const mark = warning('tank');
  const marker = [];
  addPart(marker, cylG(.16, 0, .22, 4), '#ff4638', 0, 0, 0, 0, PI / 4);
  addPart(marker, cylG(.155, .155, .04, 4), '#ffe29c', 0, .12, 0, 0, PI / 4);
  const beacon = meshOf(marker, matGlow());
  beacon.castShadow = false;
  group.add(beacon);

  const target = new V3(), muzzleLocal = new V3(), beamDir = new V3(), shellVel = new V3();
  const fwd = new V3(0, 0, 1);
  const barrelPath=[barrel,gunPivot,turret,chassis,bed];
  const pad=new THREE.Group(),pose={},targetPose={};
  group.add(pad);pad.add(mark);
  const contacts=TankParts.contacts,travel=new Float32Array(contacts.length),foot={};
  let changed=false;
  let time=0,heading,turn=0,aimY=.06;
  function fitRoad(actor,align,sample){
    const x=actor.x/TILE,z=actor.y/TILE,yaw=PI*.5-(actor.ang||0),y=sample(x,z);
    // 只倾斜实体及炮口。炮弹保留世界轨迹，警戒圈另外取落点处的坡面。
    align(pose,x,z,yaw,y,contacts);
    bed.position.y=pose.y-y;
    bed.rotation.set(-pose.slope,0,pose.roll,'YXZ');
    // 独立轮组能贴合路肩和坑缘。桥下或洞底高度超出悬挂行程时保持原有车底支撑。
    const up=Math.cos(pose.slope)*Math.cos(pose.roll);
    for(let i=0;i<contacts.length;i++){
      const q=contacts[i];
      RigidSupport.point(pose,q.x,0,q.z,foot);
      const delta=sample(foot.x,foot.z)-foot.y;
      const lift=Math.abs(delta)>.92?0:clamp(delta/up,-.188,.045);
      if(Math.abs(travel[i]-lift)>.0003){travel[i]=lift;changed=true;}
    }
    const a=actor.attack;
    if(a){
      const x=a.x/TILE,z=a.y/TILE;
      align(targetPose,x,z,yaw,sample(x,z),contacts);
      aimY=targetPose.y-y+.06;
      pad.rotation.set(-targetPose.slope,0,targetPose.roll,'YXZ');
    }
    return y;
  }

  let disabled;
  function update(actor, dt){
    if(actor.dead){
      if(!disabled){disabled=TankParts.wreck();group.add(disabled);}
      for(const child of group.children)child.visible=child===disabled;
      return;
    }
    if(disabled){disabled.visible=false;bed.visible=pad.visible=true;}
    time += num(dt, 0);
    const a = actor.attack;
    const active = !!a && a.phase === 'active';
    const p = a ? clamp(num(a.progress, 0), 0, 1) : 0;
    const wind = active ? 1 : p;

    // 发动机微振与后坐力抬头
    const relTurret = -(num(actor.turretAng, actor.ang) - num(actor.ang, 0));
    const idleVib = .003 * Math.sin(time * 28);
    const kick = clamp(num(actor.pitchKick, 0), 0, 1);
    chassis.position.y = idleVib;
    const rock=kick*Math.sin(kick*PI);
    chassis.rotation.x = -.025*rock*Math.cos(relTurret);
    chassis.rotation.z = .025*rock*Math.sin(relTurret);

    // 负重轮随行驶距离转动
    const angle=num(actor.ang,0);
    if(heading!=null)turn+=Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading));
    heading=angle;
    rollTracks(num(actor.trackDist,0),turn,travel,changed);
    changed=false;

    // 炮塔独立旋转（局部 Y 轴转角为 -(turretAng - ang)）
    turret.rotation.y = relTurret;

    // 炮管后坐与俯仰
    const rec = clamp(num(actor.recoil, 0), 0, 1);
    barrel.position.z = -.56 * rec * rec;
    gunPivot.rotation.x = a && !active ? -.07 * ease(wind) : -.04 * kick;

    // 炮口火光
    const mf = num(actor.muzzleT, 0);
    muzzleFlash.visible = mf > 0;
    if (mf > 0){
      const s = .65 + 1.35 * (mf / .24);
      muzzleFlash.scale.set(s, s, s * 1.25);
      muzzleFlash.rotation.z = time * 41;
    }

    // 顶部红标
    beacon.visible = true;
    beacon.position.y = 2.75 + .07 * Math.sin(time * 5) + .12 * wind;
    beacon.scale.setScalar(1 + .55 * wind);

    // 地面炮击预警圈与瞄准激光线
    const c = Math.cos(num(actor.ang, 0)), s = Math.sin(num(actor.ang, 0));
    mark.visible = !!a && !active;
    aimBeam.visible = !!a && !active && wind > .25;
    if (a){
      const dx = (a.x - actor.x) / TILE, dz = (a.y - actor.y) / TILE;
      target.set(dx * s - dz * c, aimY, dx * c + dz * s);
      pad.position.copy(target);
      mark.scale.setScalar(num(a.radius, 128) / TILE);
      const uniforms = mark.material.uniforms;
      uniforms.progress.value = p;
      uniforms.phase.value = active ? 1 : 0;
      uniforms.halfArc.value = PI;

      if (aimBeam.visible){
        // 使用本帧炮管唇口和全部局部关节，瞄准线与坦克共用父空间。
        muzzleLocal.set(0,0,3.143);
        for(const joint of barrelPath){
          joint.updateMatrix();
          muzzleLocal.applyMatrix4(joint.matrix);
        }
        beamDir.subVectors(target, muzzleLocal);
        const len = beamDir.length();
        if (len > .1){
          aimBeam.position.copy(muzzleLocal);
          aimBeam.scale.set(1 + .5 * wind, len, 1 + .5 * wind);
          aimBeam.quaternion.setFromUnitVectors(down, beamDir.normalize());
          aimBeam.material.opacity = (.28 + .52 * wind) * (.72 + .28 * Math.sin(time * (14 + 28 * wind)));
        } else {
          aimBeam.visible = false;
        }
      }
    }

    // 飞行中的炮弹
    const sh = actor.shell;
    shellGroup.visible = !!sh;
    if (sh){
      const baseY = sh.base;
      const sdx = (sh.x - actor.x) / TILE, sdz = (sh.y - actor.y) / TILE;
      shellGroup.position.set(sdx * s - sdz * c, sh.z - baseY, sdx * c + sdz * s);
      const svx = (sh.vx || 0) / TILE, svz = (sh.vy || 0) / TILE, svy = sh.vz || 0;
      shellVel.set(svx * s - svz * c, svy, svx * c + svz * s);
      if (shellVel.lengthSq() > .001){
        shellGroup.quaternion.setFromUnitVectors(fwd, shellVel.normalize());
      }
    }
  }
  const model=RIG.makeModel(group,update);
  model.fitRoad=fitRoad;
  return model;
}
