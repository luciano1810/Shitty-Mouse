// 坦克、炮塔和射线只消费炮弹的世界坐标与车底标高。
function tankModel(warning,ease,down){
  const {addPart,boxG,cylG,meshOf,matBody,sphG,matGlow,matMetal,V3,num,clamp}=RIG;
  const PI=Math.PI;
  const group = new THREE.Group();
  group.name = 'pursuit-tank';
  const olive = '#647644', light = '#7e9158', dark = '#3e4d2e', hullDark = '#2d3627';
  const trackCol = '#252a27', steel = '#46504b', hazard = '#f3a93b', darkTrim = '#1f2422';

  const chassis = new THREE.Group();
  chassis.name = 'tank:chassis';
  group.add(chassis);

  // 履带总成与 6 对负重轮（两侧各 6 轮，随行驶距离滚动）
  const wheels = [];
  const hullParts = [];
  for (const s of [-1, 1]){
    const x = s * 1.24;
    // 履带包覆体（上下履带与前后斜段）
    addPart(hullParts, boxG(.54, .14, 3.85), trackCol, x, .09, -.05);
    addPart(hullParts, boxG(.54, .12, 4.10), trackCol, x, .84, -.02);
    addPart(hullParts, boxG(.54, .66, .58), trackCol, x, .48, 1.98, -.46);
    addPart(hullParts, boxG(.54, .64, .56), trackCol, x, .48, -2.02, .46);
    // 装甲侧裙板与反应装甲块
    addPart(hullParts, boxG(.12, .56, 4.34), dark, s * 1.54, .74, -.02);
    for (let i = -3; i <= 3; i++){
      addPart(hullParts, boxG(.08, .36, .48), i % 2 ? light : olive, s * 1.61, .78, i * .58);
    }
    // 挡泥板
    addPart(hullParts, boxG(.62, .08, .72), olive, x, .96, 2.02, .16);
    addPart(hullParts, boxG(.62, .08, .66), olive, x, .96, -2.04, -.16);
    // 6 个负重轮 + 前后主动/诱导轮
    for (let i = 0; i < 6; i++){
      const wz = -1.52 + i * .608;
      const wParts = [];
      addPart(wParts, cylG(.32, .32, .44, 14), trackCol, 0, 0, 0, 0, 0, PI / 2);
      addPart(wParts, cylG(.22, .22, .46, 12), dark, 0, 0, 0, 0, 0, PI / 2);
      addPart(wParts, cylG(.09, .09, .48, 8), steel, 0, 0, 0, 0, 0, PI / 2);
      addPart(wParts, boxG(.49, .05, .22), olive, 0, 0, 0);
      const wm = meshOf(wParts, matBody());
      wm.position.set(x, .36, wz);
      chassis.add(wm);
      wheels.push(wm);
    }
    // 前主动轮与后诱导轮
    for (const wz of [1.96, -1.98]){
      addPart(hullParts, cylG(.26, .26, .46, 12), steel, x, .60, wz, 0, 0, PI / 2);
    }
  }

  // 主车体与倾斜首上装甲
  addPart(hullParts, boxG(2.04, .74, 3.82), olive, 0, .74, -.14);
  addPart(hullParts, boxG(2.02, .52, 1.06), light, 0, .76, 1.92, .46);
  addPart(hullParts, boxG(2.04, .24, 1.15), dark, 0, .42, 2.08, -.35);
  // 推土前防撞梁（黄黑警示条纹）
  addPart(hullParts, boxG(2.68, .26, .24), steel, 0, .46, 2.38);
  for (let i = -4; i <= 4; i++){
    addPart(hullParts, boxG(.24, .22, .05), i % 2 ? darkTrim : hazard, i * .27, .46, 2.51);
  }
  // 尾部动力舱散热格栅与外挂副油箱
  addPart(hullParts, boxG(1.72, .12, 1.18), hullDark, 0, 1.15, -1.36);
  for (let i = 0; i < 4; i++){
    addPart(hullParts, boxG(1.54, .06, .14), darkTrim, 0, 1.21, -1.0 - i * .25);
  }
  for (const s of [-1, 1]){
    addPart(hullParts, cylG(.21, .21, .76, 12), dark, s * .56, .92, -2.26, 0, 0, PI / 2);
    addPart(hullParts, cylG(.22, .22, .06, 12), hazard, s * .56, .92, -2.26, 0, 0, PI / 2);
    // 装甲大灯罩
    addPart(hullParts, boxG(.26, .20, .24), dark, s * .86, 1.04, 2.04);
  }
  chassis.add(meshOf(hullParts, matBody()));

  // 前大灯（发光）
  const lamps = [];
  for (const s of [-1, 1]){
    addPart(lamps, sphG(.085, 8, 6), '#fff6cc', s * .86, 1.04, 2.16);
  }
  const headlightMesh = meshOf(lamps, matGlow());
  headlightMesh.castShadow = false;
  chassis.add(headlightMesh);

  // 独立旋转炮塔
  const turret = new THREE.Group();
  turret.name = 'tank:turret';
  turret.position.set(0, 1.16, .08);
  chassis.add(turret);

  const tParts = [];
  // 炮塔基座与楔形主装甲
  addPart(tParts, cylG(.94, 1.02, .22, 16), dark, 0, .06, 0);
  addPart(tParts, boxG(1.94, .68, 2.12), olive, 0, .48, -.06);
  addPart(tParts, boxG(1.56, .58, .74), light, 0, .45, 1.08, .26);
  // 炮塔两侧斜甲与储物篮
  for (const s of [-1, 1]){
    addPart(tParts, boxG(.24, .52, 1.76), light, s * 1.04, .46, -.10, 0, 0, -s * .16);
    // 烟雾弹发射管（每侧 3 根）
    for (let i = 0; i < 3; i++){
      addPart(tParts, cylG(.055, .055, .28, 8), steel, s * 1.04, .66 + i * .03, .62 + i * .16, .62, s * .42, 0);
    }
    // 黄色战术徽标
    addPart(tParts, boxG(.04, .24, .24), hazard, s * 1.18, .48, -.08, PI / 4);
  }
  // 尾部储物架
  addPart(tParts, boxG(1.64, .42, .62), dark, 0, .52, -1.36);
  addPart(tParts, boxG(1.48, .28, .48), hullDark, 0, .56, -1.40);
  // 车长指挥塔与潜望镜
  addPart(tParts, cylG(.36, .40, .24, 14), light, -.42, .92, -.24);
  addPart(tParts, cylG(.28, .28, .08, 12), dark, -.42, 1.06, -.24);
  addPart(tParts, boxG(.22, .16, .20), steel, .40, .90, .14);
  // 通信天线
  addPart(tParts, cylG(.014, .024, 1.48, 6), darkTrim, .66, 1.54, -.94, -.12, 0, .06);
  turret.add(meshOf(tParts, matBody()));

  // 炮管俯仰枢轴与后坐力组件
  const gunPivot = new THREE.Group();
  gunPivot.name = 'tank:gun';
  gunPivot.position.set(0, .52, 1.24);
  turret.add(gunPivot);

  const mantlet = [];
  addPart(mantlet, boxG(.76, .46, .48), dark, 0, 0, .06);
  gunPivot.add(meshOf(mantlet, matBody()));

  const barrel = new THREE.Group();
  barrel.name = 'tank:barrel';
  gunPivot.add(barrel);
  const bParts = [];
  // 120mm 滑膛炮管 + 抽烟装置 + 炮口制退器
  addPart(bParts, cylG(.115, .145, 2.75, 14), steel, 0, 0, 1.42, PI / 2);
  addPart(bParts, cylG(.175, .175, .64, 14), olive, 0, 0, 1.26, PI / 2);
  addPart(bParts, boxG(.30, .26, .40), darkTrim, 0, 0, 2.86);
  addPart(bParts, cylG(.125, .125, .16, 12), steel, 0, 0, 3.06, PI / 2);
  barrel.add(meshOf(bParts, matMetal()));

  // 炮口火光（开火瞬间的橙白闪焰）
  const flashParts = [];
  addPart(flashParts, sphG(.42, 10, 8), '#fff5c8', 0, 0, 0, 0, 0, 0, 1.1, 1.1, 1.8);
  addPart(flashParts, cylG(.58, .08, 1.35, 10), '#ff9230', 0, 0, .62, PI / 2);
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
  group.add(mark, beacon);

  const target = new V3(), muzzleLocal = new V3(), beamDir = new V3(), shellVel = new V3();
  const fwd = new V3(0, 0, 1);
  let time = 0;

  function update(actor, dt){
    time += num(dt, 0);
    const a = actor.attack;
    const active = !!a && a.phase === 'active';
    const p = a ? clamp(num(a.progress, 0), 0, 1) : 0;
    const wind = active ? 1 : p;

    // 发动机微振与后坐力抬头
    const idleVib = .008 * Math.sin(time * 28);
    const kick = clamp(num(actor.pitchKick, 0), 0, 1);
    chassis.position.y = idleVib;
    chassis.rotation.x = -kick * .085 * Math.sin(kick * PI);

    // 负重轮随行驶距离转动
    const roll = num(actor.trackDist, 0) / .32;
    for (const w of wheels) w.rotation.x = roll;

    // 炮塔独立旋转（局部 Y 轴转角为 -(turretAng - ang)）
    const relTurret = -(num(actor.turretAng, actor.ang) - num(actor.ang, 0));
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
      target.set(dx * s - dz * c, .06, dx * c + dz * s);
      mark.position.set(target.x, .06, target.z);
      mark.scale.setScalar(num(a.radius, 128) / TILE);
      const uniforms = mark.material.uniforms;
      uniforms.progress.value = p;
      uniforms.phase.value = active ? 1 : 0;
      uniforms.halfArc.value = PI;

      if (aimBeam.visible){
        const tc = Math.cos(relTurret), ts = Math.sin(relTurret);
        muzzleLocal.set(ts * 4.2, 1.68, .08 + tc * 4.2);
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
  return RIG.makeModel(group, update);
}
