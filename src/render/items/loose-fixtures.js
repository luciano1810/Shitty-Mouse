function looseFixtures(kit,state,CONTACT3,STREET,FURN){
  const {Bake, Kit, PI, _c, _e, _m4, _p, _q, _s, initPoolMesh} = kit;
  /* ---------- 动态物件池（≤48，同类共用 InstancedMesh） ---------- */
  const DYN_CAP = 48;
  const DYN = { items: [], cats: {}, byObj: new WeakMap() };
  const mDyn = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, metalness: 0.04
  });
  SURFACE3.apply(mDyn,'mixedProp',true);

  const DYN_DEF = {
    seat:   { kind: 'bench',       w: 1.8, h: 0.8, cap: 14 },
    table:  { kind: 'diningtable', w: 1.8, h: 1.0, cap: 10 },
    case:   { kind: 'fridge',      w: 0.9, h: 0.9, cap: 10 },
    bin:    { kind: 'trash',       w: 0.9, h: 0.9, cap: 14 },
    sign:   { kind: 'sign',        w: 1.2, h: 0.8, cap: 8 },
    generic:{ kind: 'crate',       w: 1.0, h: 1.0, cap: 14 }
  };

  const DYN_CAT = {
    bench: 'seat', chair: 'seat', stool: 'seat', sofa: 'seat', armchair: 'seat',
    diningtable: 'table', table: 'table', desk: 'table', deskL: 'table',
    coffee: 'table', island: 'table',
    fridge: 'case', wardrobe: 'case', cabinet: 'case', shelf: 'case',
    bookshelf: 'case', sideboard: 'case', tv: 'case', counter: 'case',
    counter2: 'case', freezer: 'case',
    trash: 'bin', bin: 'bin', barrel: 'bin', basket: 'bin', cart: 'bin',
    box: 'bin', junk: 'bin', planter: 'bin',
    sign: 'sign', traffic: 'sign'
  };

  function dynCatOf(kind){ return DYN_CAT[kind] || 'generic'; }

  function buildDynGeo(kind, w, h){
    const b = new Bake();
    b.solid = true;
    b.origin(0, 0, 0);
    const o = b.collider = { kind, x: 0, y: 0, w, h, _dyn: 1 };
    const fn=FURN[kind]||STREET[kind]||STREET.__fallback;
    fn(new Kit(b,w,h,o));
    b.origin(0, 0, 0);
    const g = b.finish('dyn:' + kind);
    let src = null;
    for (let i = 0; i < g.children.length; i++){
      const ch = g.children[i];
      if (ch.isMesh && ch.geometry && ch.geometry.attributes.position.count){
        if (!src || ch.geometry.attributes.position.count > src.geometry.attributes.position.count) src = ch;
      }
    }
    if (!src) return null;
    const geo = src.geometry;
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const cx = (bb.min.x + bb.max.x) / 2;
    const cy = (bb.min.y + bb.max.y) / 2;
    const cz = (bb.min.z + bb.max.z) / 2;
    geo.translate(-cx, -cy, -cz);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const bx = geo.boundingBox;
    return {
      geo, collider:o, cx,cy,cz,
      half: {
        x: Math.max(0.06, (bx.max.x - bx.min.x) / 2),
        y: Math.max(0.06, (bx.max.y - bx.min.y) / 2),
        z: Math.max(0.06, (bx.max.z - bx.min.z) / 2)
      },
      w: w, h: h
    };
  }

  function ensureDynCat(cat,kind,w,h){
    if (!state.scene) return null;
    const id=kind+'@'+w+'x'+h;
    if(DYN.cats[id])return DYN.cats[id];
    // 同种同尺寸共用一批实例，保留原来的桌脚、沙发靠背和衣柜比例。
    const exact=w>0 && w<=6 && h>0 && h<=6 && Object.keys(DYN.cats).length<40 &&
      !!(STREET[kind]||FURN[kind]);
    const key=exact?id:cat;
    let C0 = DYN.cats[key];
    if (C0) return C0;
    const def = DYN_DEF[cat] || DYN_DEF.generic;
    const tpl = exact?buildDynGeo(kind,w,h):buildDynGeo(def.kind,def.w,def.h);
    if (!tpl) return null;
    const mesh = new THREE.InstancedMesh(tpl.geo, mDyn, def.cap);
    mesh.name = 'p3:dyn:' + key;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    initPoolMesh(mesh, def.cap);
    state.scene.add(mesh);
    C0 = { cat: cat, def: def, tpl: tpl, mesh: mesh, items: new Array(def.cap).fill(null), next: 0, dirty: false, colorDirty: false };
    C0.exact=exact;
    DYN.cats[key] = C0;
    return C0;
  }

  const orientation=new THREE.Matrix4(),up=new THREE.Vector3(0,1,0),face=new THREE.Vector3();
  function restRotation(q){
    // 以最接近水平的一个面着地，保留绕竖轴的旋转。
    face.copy(up).applyQuaternion(_q.copy(q).invert());
    const x=Math.abs(face.x),y=Math.abs(face.y),z=Math.abs(face.z);
    if(x>y && x>z)face.set(Math.sign(face.x),0,0);
    else if(y>z)face.set(0,Math.sign(face.y),0);
    else face.set(0,0,Math.sign(face.z));
    return new THREE.Quaternion().setFromUnitVectors(face.applyQuaternion(q),up).multiply(q).normalize();
  }
  function supportY(q, half){
    const e = orientation.makeRotationFromQuaternion(q).elements;
    return Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z;
  }

  function dynRemove(item){
    if (!item || item.dead) return;
    item.dead = true;
    state.dynamics.detach(item);
    CONTACT3.removeMovable(item);
    const C0 = item.C0;
    if (C0){
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      C0.mesh.setMatrixAt(item.slot, zero);
      C0.items[item.slot] = null;
      C0.dirty = true;
      C0.mesh.instanceMatrix.needsUpdate = true;
    }
    const i = DYN.items.indexOf(item);
    if (i >= 0) DYN.items.splice(i, 1);
    if (item.o) DYN.byObj.delete(item.o);
  }

  function dynEvictFarthest(x, z){
    let best = null, bd = -1;
    for (let i = 0; i < DYN.items.length; i++){
      const it = DYN.items[i];
      const d = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
      if (d > bd){ bd = d; best = it; }
    }
    if(best)dynRemove(best);
  }

  function dynSpawn(o, opts){
    opts = opts || {};
    if (!o || !state.scene) return null;
    if (DYN.byObj.has(o)) return DYN.byObj.get(o);
    if (DYN.items.length >= DYN_CAP){
      const bx = opts.bx === undefined ? 0 : opts.bx;
      const bz = opts.bz === undefined ? 0 : opts.bz;
      dynEvictFarthest(bx, bz);
    }
    const kind = o.kind || opts.kind || 'crate';
    const cat = opts.cat || dynCatOf(kind);
    const C0 = ensureDynCat(cat,kind,Number(o.w)||1,Number(o.h)||1);
    if (!C0) return null;

    let slot = -1;
    for (let i = 0; i < C0.items.length; i++){
      const s = (C0.next + i) % C0.items.length;
      if (!C0.items[s]){ slot = s; C0.next = s + 1; break; }
    }
    if (slot < 0){ slot = C0.next % C0.items.length; const old = C0.items[slot]; if (old) dynRemove(old); C0.next = slot + 1; }

    const baseY = opts.baseY === undefined ? 0 : opts.baseY;
    const tpl = C0.tpl;
    const sw = Number(o.w) > 0 ? Number(o.w) : 1;
    const sh = Number(o.h) > 0 ? Number(o.h) : 1;
    const sx = Math.max(0.55, Math.min(1.9, sw / tpl.w));
    const sz = Math.max(0.55, Math.min(1.9, sh / tpl.h));
    const syScale = Math.max(0.18, Math.min(1.4, opts.sy === undefined ? 1 : opts.sy));
    const yaw = C0.exact ? 0 : (hash((o.x | 0) * 3 + 1, (o.y | 0) * 7 + 5) * PI * 2);

    let x, z, y, vx = 0, vy = 0, vz = 0, spin = 0;
    const th = o.thrown;
    if (th && th.x !== undefined){
      x = th.x/ TILE; z = th.y/ TILE;
      vx = (th.vx || 0)/ TILE; vz = (th.vy || 0)/ TILE; vy = th.vz || 0;
      spin = th.spin || 0;
      y = baseY + Math.max(0, th.z || 0) + tpl.half.y * syScale;
    } else {
      x = opts.x === undefined ? (Number(o.x) || 0) + sw / 2 : opts.x;
      z = opts.z === undefined ? (Number(o.y) || 0) + sh / 2 : opts.z;
      vx = opts.vx || 0; vz = opts.vz || 0; vy = opts.vy || 0;
      spin = opts.spin || 0;
      y = baseY + tpl.half.y * syScale;
    }

    if(C0.exact){x+=tpl.cx;z+=tpl.cz;}
    _q.setFromEuler(_e.set(0, yaw, 0));
    const item = {
      o: o, C0: C0, slot: slot, cat: cat,
      x: x, z: z, y: y, baseY: baseY,
      vx: vx, vy: vy, vz: vz,
      q: new THREE.Quaternion(_q.x, _q.y, _q.z, _q.w),
      wx: (hash(slot + 3, 7) - 0.5) * spin * 2,
      wy: (hash(slot + 9, 2) - 0.5) * spin * 2,
      wz: spin,
      sx: sx, sy: syScale, sz: sz,
      half: { x: tpl.half.x * sx, y: tpl.half.y * syScale, z: tpl.half.z * sz },
      mode: opts.mode || 'phys',
      swayT: 0, swayAmp: opts.swayAmp || 0.18, yaw: yaw,
      landed: false, char: 0, age: 0, dead: false
    };
    if (item.mode === 'sway'){
      item.y = baseY + tpl.half.y * syScale;
      item.vx = item.vy = item.vz = 0;
    }
    C0.items[slot] = item;
    DYN.items.push(item);
    DYN.byObj.set(o, item);
    if(item.mode!=='sway')state.dynamics.launch(item);


    _p.set(item.x, item.y, item.z);
    _s.set(item.sx, item.sy, item.sz);
    _m4.compose(_p, item.q, _s);
    CONTACT3.movable(item,_m4);
    C0.mesh.setMatrixAt(slot, _m4);
    _c.setRGB(1, 1, 1);
    C0.mesh.setColorAt(slot, _c);
    C0.dirty = true;
    C0.colorDirty = true;
    C0.mesh.visible = true;
    C0.mesh.count = C0.def.cap;
    C0.mesh.instanceMatrix.needsUpdate = true;
    if (C0.mesh.instanceColor) C0.mesh.instanceColor.needsUpdate = true;
    return item;
  }

  const advance=looseFixtureMotion({
    swing(it,ax,az){it.q.setFromEuler(_e.set(ax,it.yaw,az));},
    spin(it,dt){it.q.multiply(_q.setFromEuler(_e.set(it.wx*dt,it.wy*dt,it.wz*dt))).normalize();},
    settle(it,t){it.q.slerp(it.rest,t);},
    restRotation,supportY
  });
  function updateDyn(dt, wind){
    if (!DYN.items.length) return;
    for (let i = DYN.items.length - 1; i >= 0; i--){
      const it = DYN.items[i];
      if (it.dead){ DYN.items.splice(i, 1); continue; }
      const C0 = it.C0;
      advance(it,dt,wind);
      _p.set(it.x, it.y, it.z);
      _s.set(it.sx, it.sy, it.sz);
      _m4.compose(_p, it.q, _s);
      CONTACT3.movable(it,_m4);
      const th=it.o?.thrown;
      if(th){
        th.x=it.x*TILE;th.y=it.z*TILE;
        th.z=Math.max(0,it.y-supportY(it.q,it.half)-it.baseY);
        th.vx=it.vx*TILE;th.vy=it.vz*TILE;th.vz=it.vy;
      }
      C0.mesh.setMatrixAt(it.slot, _m4);
      C0.dirty = true;
      if (it.char > 0){
        const k = 1 - it.char * 0.62;
        _c.setRGB(k, k * 0.94, k * 0.9);
        C0.mesh.setColorAt(it.slot, _c);
        C0.colorDirty = true;
      }
    }
    for (const k in DYN.cats){
      const C0 = DYN.cats[k];
      if (!C0) continue;
      if (C0.dirty) C0.mesh.instanceMatrix.needsUpdate = true;
      if (C0.colorDirty && C0.mesh.instanceColor) C0.mesh.instanceColor.needsUpdate = true;
      C0.dirty = false; C0.colorDirty = false;
      C0.mesh.visible = C0.items.some(Boolean);
    }
  }

  function dynClear(){
    for (let i = DYN.items.length - 1; i >= 0; i--) dynRemove(DYN.items[i]);
    DYN.items.length = 0;
    DYN.byObj = new WeakMap();

    for (const k in DYN.cats){
      const C0 = DYN.cats[k];
      if (!C0) continue;
      for (let i = 0; i < C0.items.length; i++) C0.items[i] = null;
      initPoolMesh(C0.mesh, C0.def.cap);
    }
  }
  return {spawn:dynSpawn,reset:dynClear,update:updateDyn};
}
