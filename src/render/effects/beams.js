function beamEffects(frame,kit){
  const {_dummy, makePoints} = kit;
  const MAX_CAR    = 48;      // 每辆车 2 束前灯 → 96 实例
  const MAX_TORCH  = 6;
  let carLit = 0, torchLit = 0;
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const COLOR_DOWN = new THREE.Vector3(0, -1, 0);
  /* =========================================================
     手电 / 车灯（InstancedMesh 锥体 + Point 灯点）
     ========================================================= */
  const CONE_GEO = new THREE.CylinderGeometry(0.02, 1, 1, 18, 1, true);
  let torchWide = null, torchCore = null;
  let carWide = null, carCore = null;
  let glowSys = null;
  let torchMatWide = null, torchMatCore = null;
  let carMatWide = null, carMatCore = null;

  const BEAM_VS = [
    'varying float vV;',
    'void main(){',
    '  vV = uv.y;',
    '  vec4 mv;',
    '  #ifdef USE_INSTANCING',
    '    mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);',
    '  #else',
    '    mv = modelViewMatrix * vec4(position, 1.0);',
    '  #endif',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');
  const BEAM_FS = [
    'uniform vec3 uColor;',
    'uniform float uOpacity;',
    'varying float vV;',
    'void main(){',
    '  float a = pow(clamp(vV, 0.0, 1.0), 1.45) * uOpacity;',
    '  if (a < 0.003) discard;',
    '  gl_FragColor = vec4(uColor, a);',
    '}'
  ].join('\n');

  /* 沿长度渐隐的锥体：灯头亮、远端化进雾里，不会把整条街涂白 */
  function makeBeamMat(color, opacity){
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity }
      },
      vertexShader: BEAM_VS,
      fragmentShader: BEAM_FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    });
  }

  function buildBeams(){
    torchMatWide = makeBeamMat(0xffb860, 0.030);
    torchMatCore = makeBeamMat(0xffdfa0, 0.045);
    carMatWide  = makeBeamMat(0xffeccb, 0.045);
    carMatCore  = makeBeamMat(0xfff8e6, 0.070);

    torchWide = new THREE.InstancedMesh(CONE_GEO, torchMatWide, MAX_TORCH);
    torchCore = new THREE.InstancedMesh(CONE_GEO, torchMatCore, MAX_TORCH);
    carWide = new THREE.InstancedMesh(CONE_GEO, carMatWide, MAX_CAR * 2);
    carCore = new THREE.InstancedMesh(CONE_GEO, carMatCore, MAX_CAR * 2);

    for (const m of [torchWide, torchCore, carWide, carCore]){
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 7;
      frame.scene.add(m);
    }

    glowSys = makePoints(220, THREE.AdditiveBlending, glowTexture(), 6);
  }

  function beamMatrix(mesh, idx, ox, oy, oz, dx, dy, dz, len, radius){
    _v1.set(dx, dy, dz).normalize();
    _v2.set(ox, oy, oz).addScaledVector(_v1, len * 0.5);
    _dummy.position.copy(_v2);
    _q.setFromUnitVectors(COLOR_DOWN, _v1);
    _dummy.quaternion.copy(_q);
    _dummy.scale.set(radius, len, radius);
    _dummy.updateMatrix();
    mesh.setMatrixAt(idx, _dummy.matrix);
  }

  /* 镜头钻进锥形光束里时，加法混合的锥面会糊满整块屏幕（粉色大斜带）。
     这里判断镜头是否落在光锥体积内，命中就不画这束光。 */
  function camInBeam(ox, oz, dx, dz, len, rad, cam){
    const tx = cam.x - ox, tz = cam.z - oz;
    const along = tx * dx + tz * dz;
    if (along < 0.15 || along > len) return false;
    const lat = Math.abs(tx * (-dz) + tz * dx);
    return lat < rad;
  }

  function updateBeams({owners,cars}){
    glowSys.begin();

    const cam = frame.camera.position;
    let torchCount = 0;
    let bestTorch = null, bestTorchD = 1e9;

    for (let i = 0; i < owners.length && torchCount < MAX_TORCH; i++){
      const o = owners[i];
      if (!o) continue;
      const torch = clamp(o.torch || 0, 0, 1);
      if (torch < 0.04) continue;
      if (typeof o.floor === 'number' && o.floor !== frame.simFloor) continue;

      const ox = w3x(o.x), oz = w3z(o.y);
      const d2c = (ox - cam.x) * (ox - cam.x) + (oz - cam.z) * (oz - cam.z);
      if (d2c > 30 * 30) continue;
      /* 近处只保留实际照明，避免镜头穿过光锥。 */
      if (d2c < 6 * 6){
        if (d2c < bestTorchD){ bestTorchD = d2c; bestTorch = o; }
        continue;
      }

      let a = (typeof o.ang === 'number' && isFinite(o.ang)) ? o.ang : 0;
      const dx = Math.cos(a), dz = Math.sin(a);
      const handY = frame.floorY + 1.22 * ((o.look && o.look.scale) || 1);
      const bdx = dx, bdy = -0.10, bdz = dz;

      const len = 4.7 + torch * 1.0;
      if (d2c < bestTorchD){ bestTorchD = d2c; bestTorch = o; }
      /* 镜头在光锥里只保留实际照明。 */
      if (camInBeam(ox, oz, dx, dz, len, 1.15, cam)) continue;
      beamMatrix(torchWide, torchCount, ox, handY, oz, bdx, bdy, bdz, len, 0.90);
      beamMatrix(torchCore, torchCount, ox, handY, oz, bdx, bdy, bdz, len * 0.96, 0.44);
      torchCount++;

      /* 灯头亮点 + 脚前的一小片光 */
      glowSys.push(ox + dx * 0.18, handY - 0.02, oz + dz * 0.18,
        1.0, 0.86, 0.55, 0.70 * torch, 0.28 + 0.18 * torch);
      glowSys.push(ox + dx * 2.9, frame.floorY + 0.03, oz + dz * 2.9,
        1.0, 0.82, 0.54, 0.10 * torch, 1.6);

    }

    torchWide.count = torchCount;
    torchCore.count = torchCount;
    torchWide.visible = torchCore.visible = torchCount > 0;
    torchWide.instanceMatrix.needsUpdate = true;
    torchCore.instanceMatrix.needsUpdate = true;
    torchLit = torchCount;

    // The nearest flashlight has its own cone and never steals the fire light.
    frame.torchLight.intensity=0;
    if(bestTorch && bestTorchD<15*15){
      const a=Number.isFinite(bestTorch.ang)?bestTorch.ang:0;
      const x=w3x(bestTorch.x),z=w3z(bestTorch.y),y=frame.floorY+1.22*(bestTorch.look?.scale||1);
      frame.torchLight.position.set(x,y,z);
      frame.torchLight.target.position.set(x+5*Math.cos(a),y-.5,z+5*Math.sin(a));
      frame.torchLight.intensity=1.68*clamp(bestTorch.torch,0,1)*(1-THREE.MathUtils.smoothstep(bestTorchD,9*9,15*15));
    }

    /* ---------- 车灯 ---------- */
    const gain=LIGHT3.headlightsGain(DAY3.view);
    carMatWide.uniforms.uOpacity.value=.045*gain;
    carMatCore.uniforms.uOpacity.value=.070*gain;
    let beamCount = 0;
    carLit = 0;

    for (let i = 0; i < cars.length && carLit < MAX_CAR; i++){
      const c = cars[i];
      if (!c || c.crashed || c.exploded) continue;
      const cx = w3x(c.x), cz = w3z(c.y);
      const dxc = cx - cam.x, dzc = cz - cam.z;
      const d2c = dxc * dxc + dzc * dzc;
      if (d2c > 30 * 30) continue;
      if (d2c < 5 * 5) continue;

      const yaw=carYaw(c);
      const fdx=Math.sin(yaw),fdz=Math.cos(yaw);
      const lx = -fdz, lz = fdx;   // 侧向
      const mount=c.mount;
      if(!mount||c.launched)continue;
      const {nose:half,side:offset,y}=mount;
      const baseY=(c.deckY||0)+y;
      const fx0 = cx + fdx * half, fz0 = cz + fdz * half;
      /* 镜头贴着车头/在灯柱里：跳过锥面，避免整屏泛白 */
      if (gain>.01 && !camInBeam(fx0, fz0, fdx, fdz, 10.0, 1.1, cam)){
        /* 两束前灯 */
        for (let s = -1; s <= 1; s += 2){
          const ox = fx0 + lx * offset * s;
          const oz = fz0 + lz * offset * s;
          beamMatrix(carWide, beamCount, ox, baseY, oz, fdx, (.05-y)/6, fdz, 10.0, 0.90);
          beamMatrix(carCore, beamCount, ox, baseY, oz, fdx, (.05-y)/6, fdz, 9.6, 0.40);
          beamCount++;
        }

        /* 地面光池 */
        glowSys.push(fx0 + fdx * 3.2, baseY - y + .03, fz0 + fdz * 3.2,
          1.0, 0.86, 0.60, 0.075*gain, 2.4);
      }

      /* 尾灯（红） */
      const rx = cx - fdx * (half + 0.02), rz = cz - fdz * (half + 0.02);
      const brake = (c.brake || 0) > 0.4;
      for (let s = -1; s <= 1; s += 2){
        glowSys.push(rx + lx * offset * s, baseY + 0.02, rz + lz * offset * s,
          1.0, brake ? 0.18 : 0.10, 0.06,
          brake ? 0.95 : 0.65, brake ? 0.34 : 0.22);
      }
      carLit++;
    }

    carWide.count = beamCount;
    carCore.count = beamCount;
    carWide.visible = carCore.visible = beamCount > 0;
    carWide.instanceMatrix.needsUpdate = true;
    carCore.instanceMatrix.needsUpdate = true;

    glowSys.end();
  }

  function reset(){
    carLit=torchLit=0;
    if(frame.torchLight)frame.torchLight.intensity=0;
    for(const mesh of [torchCore,torchWide,carCore,carWide]){
      if(mesh){mesh.visible=false;mesh.count=0;}
    }
  }
  return {buildBeams,updateBeams,reset,stats:()=>({cars:carLit,torches:torchLit})};
}
