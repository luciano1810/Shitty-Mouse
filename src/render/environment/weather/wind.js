// 灰烬在半空缓缓飘落，余烬从下方升起。大风只卷起贴地的落叶和风线。
function windParticles(frame){
  const ASH_DARK = 96, ASH_EMBER = 16;
  const LEAF_MAX = 56, MAX_GUST = 10;
  const LEAF_COLORS = [0x959337, 0x778642, 0xc58c35, 0xac5b26, 0xb19842, 0x82512d];
  const rand = CityMath.mulberry32(32047);
  const leaves = [], gustBits = [];
  let flakes, embers, gustMesh, leafMesh;
  let activeAsh = 0, ashPool = 0, activeGust = 0, activeLeaves = 0;

  function add(mesh, order){
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.visible = false;
    frame.scene.add(mesh);
    return mesh;
  }

  function positions(count){
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geo.setAttribute('position', pos.setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    return geo;
  }

  function bit(radius){
    return {
      x: (rand() * 2 - 1) * radius, z: (rand() * 2 - 1) * radius, y: 0,
      phase: rand() * Math.PI * 2, speed: 0.72 + rand() * 0.56
    };
  }

  // 仅在边缘循环，平移、转身或瞬移都不会把整片粒子带着走。
  function wrap(value, center, radius){
    const width = radius * 2;
    return value - width * Math.floor((value - center + radius) / width);
  }

  function drift(p, radius, step, sway){
    p.x = wrap(p.x + (frame.windX * p.speed - sway) * step, frame.anchor.x, radius);
    p.z = wrap(p.z + (frame.windZ * p.speed + sway) * step, frame.anchor.z, radius);
  }

  // 原生渲染器按世界尺寸画点片，靠近镜头时缩小，避免遮住玩家。
  function nearScale(p){
    const eye = frame.camera.position;
    return CityMath.smooth01((CityMath.dist2(p.x, p.z, eye.x, eye.z) - 1) * .25);
  }

  function ashLayer(cap, hot){
    const geo = positions(cap);
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(cap), 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(cap), 1));
    const mat = hot
      ? weatherPointMaterial(frame.textures.texAsh, 0xff751a, THREE.AdditiveBlending)
      : weatherPointMaterial(frame.textures.texAshFlake, 0x60584e);
    const mesh = add(new THREE.Points(geo, mat), hot ? 12 : 11);
    const bits = [];
    for (let i = 0; i < cap; i++){
      const a = bit(7);
      a.size = hot ? .054 + rand() * .026 : .05 + rand() * .043;
      a.height = hot ? .65 + rand() * 1.15 : 2.2 + rand() * 1.7;
      a.rate = hot ? .31 + rand() * .20 : .12 + rand() * .14;
      a.offset = rand();
      bits.push(a);
    }
    return {mesh, bits, hot};
  }

  function buildAsh(){
    flakes = ashLayer(ASH_DARK, false);
    embers = ashLayer(ASH_EMBER, true);
  }

  function buildGust(){
    const gustMat = new THREE.LineBasicMaterial({
      color: 0xd2c0a0, transparent: true, opacity: .2,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    gustMesh = add(new THREE.LineSegments(positions(MAX_GUST * 2), gustMat), 8);
    for (let i = 0; i < MAX_GUST; i++){
      const g = bit(10);
      g.len = 1.2 + rand() * 1.9;
      g.height = .09 + rand() * .26;
      gustBits.push(g);
    }

    const leafMat = new THREE.MeshBasicMaterial({
      map: frame.textures.texLeaf, transparent: true, opacity: .94,
      side: THREE.DoubleSide, depthWrite: false, alphaTest: .04, fog: false
    });
    leafMesh = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafMat, LEAF_MAX), 9);
    leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    leafMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LEAF_MAX * 3), 3);
    leafMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    leafMesh.count = 0;
    for (let i = 0; i < LEAF_MAX; i++){
      const f = bit(9);
      f.color = new THREE.Color(LEAF_COLORS[i % LEAF_COLORS.length]);
      f.height = .22 + rand() ** 2 * 1.25;
      f.size = .12 + rand() * .085;
      f.spin = (rand() < .5 ? 1 : -1) * (3 + rand() * 5);
      leaves.push(f);
    }
  }

  function updateAsh(layer, dt, amount){
    const {mesh, bits, hot} = layer;
    const target = Math.round(bits.length * frame.quality * amount);
    ashPool += target;
    mesh.visible = target > 0;
    if (!target) return;
    mesh.material.opacity = Math.min(1, amount * 3);
    const {position, aSize, aAlpha} = mesh.geometry.attributes;
    let n = 0;
    for (let i = 0; i < target; i++){
      const a = bits[i];
      const age = (frame.time * a.rate + a.offset) % 1;
      const arc = 4 * age * (1 - age);
      drift(a, 7, dt * (hot ? .23 : .32), 1.6 * Math.sin(frame.time * 2 + a.phase));
      a.y = frame.baseY + .06 + a.height * (hot ? arc : 1 - age);
      const size = a.size * nearScale(a);
      if (!size || frame.sheltered(a)) continue;
      position.setXYZ(n, a.x, a.y, a.z);
      aSize.array[n] = size;
      aAlpha.array[n] = hot ? arc : .88 * Math.min(1, 2.5 * arc);
      n++;
    }
    position.needsUpdate = aSize.needsUpdate = aAlpha.needsUpdate = true;
    mesh.geometry.setDrawRange(0, n);
    activeAsh += n;
  }

  function updateGust(dt, amount){
    const target = Math.round(MAX_GUST * frame.quality * amount);
    activeGust = 0;
    gustMesh.visible = target > 0;
    if (!target) return;
    gustMesh.material.opacity = .22 * amount;
    const attr = gustMesh.geometry.attributes.position;
    const speed = Math.hypot(frame.windX, frame.windZ) || 1;
    for (let i = 0; i < target; i++){
      const g = gustBits[i];
      drift(g, 10, dt * .85, 0);
      g.y = frame.baseY + g.height + .04 * Math.sin(frame.time * 2 + g.phase);
      const dx = -frame.windX * g.len / speed, dz = -frame.windZ * g.len / speed;
      if (frame.sheltered(g, dx, .02, dz)) continue;
      const j = activeGust++ * 2;
      attr.setXYZ(j, g.x, g.y, g.z);
      attr.setXYZ(j + 1, g.x + dx, g.y + .02, g.z + dz);
    }
    attr.needsUpdate = true;
    gustMesh.geometry.setDrawRange(0, activeGust * 2);
  }

  function updateLeaves(dt, amount){
    const target = Math.round(LEAF_MAX * frame.quality * amount);
    activeLeaves = leafMesh.count = 0;
    leafMesh.visible = target > 0;
    if (!target) return;
    leafMesh.material.opacity = .94 * Math.min(1, amount * 3);
    const {dummy, time} = frame;
    for (let i = 0; i < target; i++){
      const f = leaves[i];
      // 大部分时间沿地面掠过，偶尔被阵风抬起，随后翻滚落下。
      const lift = .5 + .5 * Math.sin(time * 3.2 * f.speed + f.phase);
      drift(f, 9, dt * (.32 + .16 * lift), 2 * Math.cos(time * 2 + f.phase));
      f.y = frame.baseY + .10 + f.height * lift * lift * lift;
      const size = f.size * nearScale(f);
      if (!size || frame.sheltered(f)) continue;
      const spin = f.phase + time * f.spin;
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(spin, spin * .41, f.phase + lift);
      dummy.scale.set(size * .62, size, 1);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(activeLeaves, dummy.matrix);
      leafMesh.setColorAt(activeLeaves, f.color);
      activeLeaves++;
    }
    leafMesh.count = activeLeaves;
    leafMesh.instanceMatrix.needsUpdate = true;
    leafMesh.instanceColor.needsUpdate = true;
  }

  function update(dt){
    const ash = frame.indoor ? 0 : frame.ashAmt;
    const gale = frame.indoor ? 0 : frame.galeAmt;
    activeAsh = ashPool = 0;
    updateAsh(flakes, dt, ash);
    updateAsh(embers, dt, ash);
    updateGust(dt, gale);
    updateLeaves(dt, gale);
  }

  function stats(){
    return {
      ash: activeAsh, ashCap: ASH_DARK + ASH_EMBER,
      ashLevel: +frame.ashAmt.toFixed(2), ashPool,
      gust: activeLeaves + activeGust, gustCap: LEAF_MAX + MAX_GUST,
      leaves: activeLeaves, dust: activeGust
    };
  }
  return {stats, buildAsh, buildGust, update};
}
