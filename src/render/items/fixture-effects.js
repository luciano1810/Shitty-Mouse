// 地面特效沿用 FX3。室内粒子保留所在层的实际高度。
function fixtureEffects(getScene,baseGeo){
  const parts = {
    max: 420, list: [], points: null, pos: null, col: null, geo: null, dirty: false
  };
  const _pc = new THREE.Color();
  function ownParticles(){
    if (parts.points) return parts.points;
    const pos = new Float32Array(parts.max * 3);
    const col = new Float32Array(parts.max * 3);
    const geo=MeshKit.geometry({position:pos,color:col,sphere:false});
    geo.setDrawRange(0, 0);
    const mat = new THREE.PointsMaterial({
      size: 0.11, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
      toneMapped: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    if (getScene()) getScene().add(pts);
    parts.points = pts; parts.geo = geo; parts.pos = pos; parts.col = col;
    return pts;
  }
  function ownBurst(wx, wy, wz, color, count, power, kind){
    if (!ownParticles()) return;
    const c = _pc.set(color == null ? 0xffffff : color);
    const n = Math.min(60, Math.max(1, count | 0));
    const spd = (power || 120) / 38;
    for (let i = 0; i < n && parts.list.length < parts.max; i++){
      let vx, vy, vz;
      if (kind === 'jet'){
        vx = (Math.random() - 0.5) * 0.9;
        vy = 1.6 + Math.random() * 2.4;
        vz = (Math.random() - 0.5) * 0.9;
      } else if (kind === 'up'){
        const a = Math.random() * Math.PI * 2;
        vx = Math.cos(a) * spd * 0.5; vz = Math.sin(a) * spd * 0.5;
        vy = 1.6 + Math.random() * 2.6;
      } else {
        const a = Math.random() * Math.PI * 2;
        vx = Math.cos(a) * spd * (0.3 + Math.random() * 0.8);
        vz = Math.sin(a) * spd * (0.3 + Math.random() * 0.8);
        vy = 0.8 + Math.random() * 2.0;
      }
      parts.list.push({
        x: wx, y: wy + 0.16 + Math.random() * 0.2, z: wz,
        vx: vx, vy: vy, vz: vz,
        life: 0.35 + Math.random() * 0.45, max: 0.8,
        r: c.r, g: c.g, b: c.b
      });
    }
    parts.dirty = true;
  }
  function emit(rec, color, count, power, kind){
    const wx = w3x(rec.px), wz = w3z(rec.py);
    const wy = (rec.baseY || 0)+(rec.variant?.effect ? .88 : 0);
    /* 室内用自带粒子：FX3 的 y 是地面高度，会把室内粒子撒到楼外 */
    if(!rec.indoor)FX3.burst(wx,wz,color,count,power);
    else ownBurst(wx,wy,wz,color,count,power,kind);
  }
  function ring(rec,color,r0,r1,dur){
    if(!rec.indoor)FX3.ring(w3x(rec.px),w3z(rec.py),color,r0,r1,dur);
  }
  function floatText(rec,str,color,size){
    if(!rec.indoor)FX3.text(w3x(rec.px),w3z(rec.py),str,color||'#ffe6ae',size||1.1);
  }
  function updateOwnParticles(dt){
    if (!parts.points) return;
    const list = parts.list;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--){
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0){ list.splice(i, 1); continue; }
      p.vy -= 6.2 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05){ p.y = 0.05; p.vy *= -0.22; p.vx *= 0.6; p.vz *= 0.6; }
    }
    n = list.length;
    for (let i = 0; i < n; i++){
      const p = list[i];
      parts.pos[i * 3] = p.x; parts.pos[i * 3 + 1] = p.y; parts.pos[i * 3 + 2] = p.z;
      parts.col[i * 3] = p.r; parts.col[i * 3 + 1] = p.g; parts.col[i * 3 + 2] = p.b;
    }
    parts.geo.setDrawRange(0, n);
    parts.geo.attributes.position.needsUpdate = true;
    parts.geo.attributes.color.needsUpdate = true;
  }
  function clearParticles(){
    parts.list.length = 0;
    if (parts.geo) parts.geo.setDrawRange(0, 0);
  }

  /* 小飞物：汽水罐 / 纸片 / 纸箱 / 钞票 / 音符牌 */
  const debris = [];
  const debrisGeo = {};
  const debrisMat = {};
  function dgeo(kind){
    if (debrisGeo[kind]) return debrisGeo[kind];
    baseGeo();
    if (kind === 'disc') debrisGeo[kind]=new THREE.CylinderGeometry(.174,.174,.018,14);
    else if(kind==='lid')debrisGeo[kind]=new THREE.CylinderGeometry(.26,.26,.052,14);
    else if(kind==='petal')debrisGeo[kind]=new THREE.SphereGeometry(.051,5,4);
    else if (kind === 'can') debrisGeo[kind] = new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8);
    else if (kind === 'paper') debrisGeo[kind] = new THREE.PlaneGeometry(0.18, 0.24);
    else if (kind === 'box') debrisGeo[kind] = new THREE.BoxGeometry(0.22, 0.16, 0.18);
    else if (kind === 'cash') debrisGeo[kind] = new THREE.PlaneGeometry(0.20, 0.09);
    else if (kind === 'food') debrisGeo[kind] = new THREE.BoxGeometry(0.16, 0.10, 0.06);
    else if (kind === 'pebble') debrisGeo[kind] = new THREE.DodecahedronGeometry(0.07, 0);
    else debrisGeo[kind] = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    return debrisGeo[kind];
  }
  function dmat(color){
    const k = String(color);
    if (debrisMat[k]) return debrisMat[k];
    const m = new THREE.MeshLambertMaterial({ color: color, transparent: true, opacity: 0.98 });
    debrisMat[k] = m;
    return m;
  }
  function spawnDebris(rec, kind, color, n, opts){
    if (!getScene()) return;
    opts = opts || {};
    const wx=w3x(rec.px),wz=w3z(rec.py),base=rec.baseY||0,wy=base+(opts.height??.5);
    for (let i = 0; i < n && debris.length < 26; i++){
      const mesh = new THREE.Mesh(dgeo(kind), dmat(color));
      mesh.position.set(wx + (Math.random() - 0.5) * 0.3, wy, wz + (Math.random() - 0.5) * 0.3);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      mesh.scale.setScalar(0.9 + Math.random() * 0.5);
      mesh.renderOrder = 2;
      getScene().add(mesh);
      const spread=opts.spread||1.2;
      debris.push({
        mesh: mesh, ground:base+.03, t: 0, life: opts.life || 1.5,
        vx: (opts.vx || 0) + (Math.random() - 0.5) * spread,
        vy: 1.8 + Math.random() * 2.2,
        vz: (opts.vz || 0) + (Math.random() - 0.5) * spread,
        spin: (Math.random() - 0.5) * 9
      });
    }
  }
  function updateDebris(dt){
    for (let i = debris.length - 1; i >= 0; i--){
      const d = debris[i];
      d.t += dt;
      d.vy -= 7.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.spin * dt;
      d.mesh.rotation.z += d.spin * 0.7 * dt;
      if (d.mesh.position.y < d.ground){
        d.mesh.position.y = d.ground;
        d.vy = Math.abs(d.vy) * 0.28;
        d.vx *= 0.72; d.vz *= 0.72;
      }
      if(d.t>d.life){
        d.mesh.removeFromParent();
        debris.splice(i, 1);
      }
    }
  }
  function clearDebris(){
    for(const d of debris)d.mesh.removeFromParent();
    debris.length = 0;
  }
  return {ownParticles,emit,ring,floatText,updateOwnParticles,clearParticles,spawnDebris,updateDebris,clearDebris};
}
