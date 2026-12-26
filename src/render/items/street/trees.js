function streetTreeCrown(bc,C,level=0){
  const leaf=i=>level===0?leafyCrown(i%2):level===1?FORM3.crown(i%2):far;
  const far=level===2?new THREE.IcosahedronGeometry(1,0):null;
  const cols = [C.greenD, C.green, C.greenL, C.leaf, C.green];
  for(let i=0;i<12;i++){
    const a=i*2.3999,ring=i<7;
    const dist=ring?.69+hash(i,8)*.19:.22+hash(i,6)*.32;
    const size=ring?.594+hash(i,7)*.16:.711;
    if(level===2&&i>=7)continue;
    bc.add(leaf(i),cols[(i+2)%cols.length],'rough',
      Math.cos(a)*dist,(ring?3.29:3.96)+hash(i,11)*.41,Math.sin(a)*dist,
      i*.21,a,0,size*1.13,size*.972,size);
  }
  if(level===2)bc.add(far,0x517543,'rough',-.04,4.09,0,0,.43,0,1.22,.92,1.18);
  else bc.add(leaf(1),0x517543,'rough',-.04,4.353,0,0,.43,0,.758,.689,.65);
}

function streetTrees(kit,emitBits){
  const {Bake, C, PI, _c, _e, _m4, _p, _q, _s, firstGeo, initPoolMesh, mLeaves} = kit;
  /* =========================================================
     树干与树冠独立摆动，受冲击时会掉叶
     ========================================================= */
  const TREE = { group: null, list: [], trunk: null, canopy: null, t: 0 };

  // 保存全量姿态供相机射线查询。仅将视锥或阴影范围内的实例按原顺序
  // 写进绘制缓冲，树木摇动时也按实际姿态更新包围球。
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

    const timber=KerbModels.model('planeTree');
    const canopies=[0,1,2].map(level=>{
      const bc=new Bake();
      bc.solid=true;
      bc.origin(0,0,0);
      streetTreeCrown(bc,C,level);
      return firstGeo(bc.finish('treecanopy'));
    });
    const canopyGeo=canopies[0];
    canopyGeo.computeBoundingSphere();
    canopyGeo.lods=canopies.map((geometry,i)=>({pixels:[113,38,0][i],geometry}));
    const trunk=new THREE.InstancedMesh(timber.geometry,timber.material,trees.length);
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
        span:.91+.178*hash(o.x+7,o.y+21),depth:.91+.148*hash(o.x+13,o.y+3),
        yaw: hash((o.x | 0) + 7, (o.y | 0) + 1) * PI * 2,
        amp: 0, t: 0, phase: hash(i, 5) * PI * 2
      };
      TREE.list.push(T);
      trunk.setMatrixAt(i, zero); canopy.setMatrixAt(i, zero);
      const warm=hash(o.x+37,o.y+17);
      _c.setRGB(.787+warm*.52,.87+hash(i,4)*.218,1.153-warm*.425);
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
        const r=T.s*(1+Math.abs(shake)*.1);
        _s.set(r*T.span,T.s,r*T.depth);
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
