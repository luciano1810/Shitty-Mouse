function streetTrees(kit,emitBits){
  const {Bake, C, PI, _c, _e, _m4, _p, _q, _s, firstGeo, initPoolMesh, mLeaves, mWood} = kit;
  /* =========================================================
     树：所有树共用 2 个 InstancedMesh，炸到会摇、会掉叶
     ========================================================= */
  const TREE = { group: null, list: [], trunk: null, canopy: null, t: 0 };

  // 保存全量姿态供相机射线查询。仅将视锥或阴影范围内的实例按原顺序
  // 写进绘制缓冲，保持两次绘制，树木摇动时也按实际姿态更新包围球。
  function treeBatch(mesh){
    const matrices = mesh.instanceMatrix.clone(), colors = mesh.instanceColor.clone();
    const bounds = Array.from({length: mesh.count}, () => new THREE.Sphere());
    const slots = new Int32Array(mesh.count).fill(-1);
    const cast = mesh.raycast;
    mesh.raycast = function(ray, hits){
      const count = this.count, draw = this.instanceMatrix;
      this.count = matrices.count;
      this.instanceMatrix = matrices;
      try { cast.call(this, ray, hits); }
      finally { this.instanceMatrix = draw; this.count = count; }
    };
    return {
      setMatrixAt(i, matrix){
        matrix.toArray(matrices.array, i * 16);
        const sphere = bounds[i].copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
        sphere.radius += .001;
        slots[i] = -1;
      },
      cull(view, shadow){
        let count = 0, changed = false;
        for (let i = 0; i < bounds.length; i++){
          if (view && !view.intersectsSphere(bounds[i]) && !shadow.intersectsSphere(bounds[i])){
            slots[i] = -1;
            continue;
          }
          if (slots[i] !== count){
            mesh.instanceMatrix.copyAt(count, matrices, i);
            mesh.instanceColor.copyAt(count, colors, i);
            slots[i] = count;
            changed = true;
          }
          count++;
        }
        mesh.count = count;
        if (changed){
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      }
    };
  }

  function cullTrees(view, shadow){
    if (!TREE.group || !TREE.group.parent?.visible) return;
    TREE.trunk.cull(view, shadow);
    TREE.canopy.cull(view, shadow);
  };

  function buildTreeRig(objs){
    const trees = [];
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (o && o.kind === 'tree') trees.push(o);
    }
    if (!trees.length) return null;

    const bt = new Bake(); bt.solid = true; bt.origin(0, 0, 0);
    const trunkShape=FORM3.loft('y',[
      [0,.199,.183],[.073,.168,.153],[.165,.139,.14],[.34,.11,.11,.01],
      [.91,.098,.1,.017,-.015],[1.67,.087,.09,-.018,-.016],
      [2.28,.076,.08,-.025,.019],[2.83,.063,.064,.07,.011],[3.68,.024,.027,.12]
    ],12);
    bt.add(trunkShape,C.woodD,'rough',0,0,0);
    for(let i=0;i<7;i++){
      const a=i*2.3999,c=Math.cos(a),s=Math.sin(a),y=1.8+i*.169;
      const v=(r,h,b=0)=>new THREE.Vector3(c*r-s*b,h,s*r+c*b);
      const branch=FORM3.tube([v(0,y),v(.21,y+.32),v(.47,y+.51,.06),
        v(.683,y+.776,.126),v(.875,y+1.223,.219)],[.062,.054,.045,.028,.01],7);
      bt.add(branch,i%3?C.woodD:0x563d2b,'rough');
      bt.add(FORM3.tube([v(.446,y+.49,.05),v(.57,y+.78,-.14),v(.654,y+1,-.24)],
        [.035,.021,.009],6),C.woodD,'rough');
      bt.add(FORM3.tube([v(.071,.136),v(.142,.068),v(.26,.022),v(.395,.007)],
        [.057,.054,.029,.005],7),C.woodD,'rough');
    }
    const gt = bt.finish('treebody');
    const trunkGeo = firstGeo(gt);

    const bc = new Bake(); bc.solid = true; bc.origin(0, 0, 0);
    const cols = [C.greenD, C.green, C.greenL, C.leaf, C.green];
    for(let i=0;i<12;i++){
      const a=i*2.3999,ring=i<7;
      const dist=ring?.69+hash(i,8)*.19:.22+hash(i,6)*.32;
      const size=ring?.594+hash(i,7)*.16:.711;
      bc.add(leafyCrown(i%2),cols[(i+2)%cols.length],'rough',
        Math.cos(a)*dist,(ring?3.29:3.96)+hash(i,11)*.41,Math.sin(a)*dist,
        i*.21,a,0,size*1.13,size*.972,size);
    }
    bc.add(leafyCrown(1),0x517543,'rough',-.04,4.353,0,0,.43,0,.758,.689,.65);
    const gc = bc.finish('treecanopy');
    const canopyGeo = firstGeo(gc);
    if (!trunkGeo || !canopyGeo) return null;

    const trunk = new THREE.InstancedMesh(trunkGeo, mWood, trees.length);
    trunk.name = 'p3:treeTrunk';
    trunk.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trunk.frustumCulled = false; trunk.castShadow = true; trunk.receiveShadow = false;
    initPoolMesh(trunk, trees.length);

    const canopy = new THREE.InstancedMesh(canopyGeo, mLeaves, trees.length);
    canopy.name = 'p3:treeCanopy';
    canopy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    canopy.frustumCulled = false; canopy.castShadow = true; canopy.receiveShadow = false;
    initPoolMesh(canopy, trees.length);

    const grp = new THREE.Group(); grp.name = 'p3:trees';
    grp.add(trunk); grp.add(canopy);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < trees.length; i++){
      const o = trees[i];
      const sw = Number(o.w) > 0 ? Number(o.w) : 1;
      const sh = Number(o.h) > 0 ? Number(o.h) : 1;
      const T = {
        o: o, i: i, x: (Number(o.x) || 0) + sw / 2, z: (Number(o.y) || 0) + sh / 2,
        s: 0.86 + hash((o.x | 0) + 3, (o.y | 0) + 9) * 0.30,
        yaw: hash((o.x | 0) + 7, (o.y | 0) + 1) * PI * 2,
        amp: 0, t: 0, phase: hash(i, 5) * PI * 2
      };
      TREE.list.push(T);
      trunk.setMatrixAt(i, zero); canopy.setMatrixAt(i, zero);
      _c.setRGB(0.92 + hash(i, 2) * 0.16, 0.92 + hash(i, 4) * 0.16, 0.92 + hash(i, 6) * 0.14);
      canopy.setColorAt(i, _c);
    }
    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    trunk.visible = true; canopy.visible = true;
    TREE.group = grp; TREE.trunk = treeBatch(trunk); TREE.canopy = treeBatch(canopy);
    TREE.t = 0;
    TREE.update(0.016, 0);
    return grp;
  }

  function treeMatrix(T, shake, outMat){
    _p.set(T.x, 0, T.z);
    _q.setFromEuler(_e.set(shake * 0.70, T.yaw + shake * 0.22, shake * 0.52));
    _s.set(T.s, T.s, T.s);
    return outMat.compose(_p, _q, _s);
  }

  TREE.shakeNear = function(x, z, r, power){
    for (let i = 0; i < TREE.list.length; i++){
      const T = TREE.list[i];
      const d = Math.hypot(T.x - x, T.z - z);
      if (d <= r + 1.0){
        const k = 1 - Math.min(1, d / Math.max(0.1, r + 1.0));
        const wasStill = T.amp <= 0.002;
        T.amp = Math.min(0.24, T.amp + 0.06 + k * 0.14 * Math.min(1.3, power || 1));
        if (wasStill) T.t = 0;
        const n = 2 + Math.round(k * 5);
        emitBits(T.x + (hash(i, 7) - 0.5) * 0.8, 3.78, T.z + (hash(i, 9) - 0.5) * 0.8, n, {
          colors: [0x2f4a26, 0x3f5f2e, 0x557338, 0x2a3f22],
          speed: 1.4, up: 0.35, size: 0.045, life: 7
        });
      }
    }
  };

  TREE.update = function(dt, wind){
    if (!TREE.group || !TREE.list.length) return;
    const cam=R3.camera?.position;
    for (let i = 0; i < TREE.list.length; i++){
      const T = TREE.list[i];
      /* 镜头钻进树冠下方：只把这一棵的 canopy 缩到 0，树干保留；
         离开后恢复。每帧只对状态变化的实例重写矩阵。 */
      const dist = cam ? Math.hypot(cam.x - T.x, cam.z - T.z) : 999;
      const hideCam=!!T.o?.broken || !!(cam && cam.y>2.56*T.s && cam.y<4.83*T.s && dist<1.56*T.s);
      const hideTrunk=!!T.o?.broken || !!(cam && dist < .096*T.s && cam.y < 3.5*T.s);
      const changed = (!!T.hideCam !== hideCam) || (!!T.hideTrunk !== hideTrunk);
      T.hideCam = hideCam;
      T.hideTrunk = hideTrunk;
      if (!changed && T.amp <= 0.0005 && T._vis) continue;
      T._vis = true;
      T.t += dt;
      T.amp *= Math.exp(-dt * 2.4);
      if (T.amp < 0.002) T.amp = 0;
      const gust = wind ? Math.min(0.035, Math.hypot(wind.x || 0, wind.y || 0) * 0.004) : 0;
      const shake = T.amp > 0
        ? (Math.sin(T.t * 8.2 + T.phase) * T.amp + gust * Math.sin(T.t * 1.7 + T.phase) * Math.min(1, T.amp * 8))
        : 0;
      if (hideTrunk){
        _m4.makeScale(0, 0, 0);
        TREE.trunk.setMatrixAt(i, _m4);
      } else {
        treeMatrix(T, shake, _m4);
        TREE.trunk.setMatrixAt(i, _m4);
      }
      if (hideCam){
        _m4.makeScale(0, 0, 0);
        TREE.canopy.setMatrixAt(i, _m4);
      } else {
        _p.set(T.x, 0, T.z);
        _q.setFromEuler(_e.set(shake * 0.92, T.yaw + shake * 0.30, shake * 0.70));
        _s.set(T.s * (1 + Math.abs(shake) * 0.10), T.s, T.s * (1 + Math.abs(shake) * 0.10));
        _m4.compose(_p, _q, _s);
        TREE.canopy.setMatrixAt(i, _m4);
      }
    }
  };

  function build(objs){
    TREE.list.length=0;
    TREE.group=null;
    return buildTreeRig(objs);
  }
  return Object.assign(TREE,{build,cull:cullTrees});
}
