function seaView(group,map,cityRef,WATER_Y,plan){
  const PI=Math.PI;
  const {worldCols,worldRows,cellAt,rectInfo,waterOwner}=plan;
  let swell;
  function buildSwell() {
    const geo = new THREE.PlaneGeometry(2, 2, 88, 88);
    geo.rotateX(-PI/2);
    const pos = geo.attributes.position;
    const stretch = a => a * (32 + 118 * a * a);
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, stretch(pos.getX(i)), WATER_Y, stretch(pos.getZ(i)));
    geo.computeBoundingSphere();
    swell = new THREE.Mesh(geo, map.sea);
    swell.name = 'cwater:swell';
    swell.matrixAutoUpdate = false;
    swell.visible = false;
    swell.castShadow = false;
    group.add(swell);
  }

  function prepare(camera) {
    const view = camera.matrixWorld.elements;
    const x = view[12], y = view[13], z = view[14];
    const u = Math.floor(x), v = Math.floor(z);
    const inland = u >= 0 && u < worldCols && v >= 0 && v < worldRows &&
      cityRef.shoreDistance[v * worldCols + u] > 198;
    swell.visible = !inland && y < 90 && y > -.2;
    map.water.tideSurface.patch = swell.visible ? 0 : -1;
    if (swell.visible) {
      swell.position.set(x,0,z);
      // 交给场景提交更新世界矩阵和裁剪包围球。提前清掉脏标记会沿用上个视点的水面范围。
      swell.updateMatrix();
    }
  }
  /* ---------------- 水面 ---------------- */
  function buildWaterSurfaces() {
    for (let ri = 0; ri < rectInfo.length; ri++) {
      const info = rectInfo[ri];
      if (!info.cells.length) continue;
      const pos = [], nor = [];
      const idx = [];
      let v = 0;
      for (let ci = 0; ci < info.cells.length; ci++) {
        const c = info.cells[ci];
        const x0 = c.x, x1 = c.x + 1;
        const z0 = c.y, z1 = c.y + 1;
        pos.push(x0, WATER_Y, z0, x1, WATER_Y, z0, x1, WATER_Y, z1, x0, WATER_Y, z1);
        nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
        v += 4;
      }
      const geo=MeshKit.geometry({position:pos,normal:nor,index:idx});
      const mesh = new THREE.Mesh(geo, map.water);
      mesh.name = 'cwater:surface:' + ri;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.renderOrder = 0;
      group.add(mesh);
    }
    /* 开阔海面 / 潟湖：所有不在 9 个精细港池内的 w2，按行合并成 run，1 个 mesh */
    const pos = [], nor = [], idx = [];
    let v = 0;
    // The outer island has no retaining wall to hide a one-metre raster
    // edge. Replace just its offshore rectangle with a continuous water
    // surface. Keep the same material, batch, grid and outer water level.
    const island=cityRef.landforms.find(s=>s.id==='cat-island');
    let west=0,eastEdge=0,north=0,southEdge=0;
    if(island){
      const xs=island.points.map(p=>p[0]),zs=island.points.map(p=>p[1]);
      west=Math.floor(Math.min(...xs))-8;eastEdge=Math.ceil(Math.max(...xs))+8;
      north=Math.floor(Math.min(...zs))-8;southEdge=Math.ceil(Math.max(...zs))+8;
      const vec=([x,z])=>new THREE.Vector2(x,-z);
      const patch=new THREE.Shape([[west,north],[eastEdge,north],[eastEdge,southEdge],[west,southEdge]].map(vec));
      patch.holes.push(new THREE.Path(island.points.map(vec)));
      const surface=new THREE.ShapeGeometry(patch),xy=surface.attributes.position;
      for(let i=0;i<xy.count;i++){
        const x=xy.getX(i),z=-xy.getY(i);
        const outer=x===west||x===eastEdge||z===north||z===southEdge;
        pos.push(x,outer?WATER_Y:.008,z);nor.push(0,1,0);
      }
      idx.push(...surface.index.array);v=xy.count;
      surface.dispose();
    }
    for (let z = 0; z < worldRows; z++) {
      const patchRow=z>=north&&z<southEdge;
      let x = 0;
      while (x < worldCols) {
        if(patchRow&&x>=west&&x<eastEdge){
          x++;continue;
        }
        const inRect = waterOwner[z * worldCols + x] >= 0;
        if (cellAt(x, z) === 'w2' && !inRect) {
          const sx = x;
          const end=patchRow&&x<west?west:worldCols;
          while (x < end && cellAt(x, z) === 'w2' && waterOwner[z * worldCols + x] < 0) x++;
          const ex = x;
          const x0 = sx, x1 = ex, z0 = z, z1 = z + 1;
          const seaY = WATER_Y;
          pos.push(x0, seaY, z0, x1, seaY, z0, x1, seaY, z1, x0, seaY, z1);
          nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
          v += 4;
        } else {
          x++;
        }
      }
    }
    if (v) {
      const geo=MeshKit.geometry({position:pos,normal:nor,index:idx});
      const sea = new THREE.Mesh(geo, map.water);
      sea.name = 'cwater:sea';
      sea.matrixAutoUpdate = false;
      sea.updateMatrix();
      sea.renderOrder = 0;
      group.add(sea);
    }
    // 世界外的地平线接海：压低到地面以下，只补地图边缘以外的视野，不遮陆地/W2 内水面。
    const sheet=(x0,z0,x1,z1)=>[
      new THREE.Vector2(x0,-z0),new THREE.Vector2(x1,-z0),
      new THREE.Vector2(x1,-z1),new THREE.Vector2(x0,-z1)];
    const shape=new THREE.Shape(sheet(-900,-900,worldCols+900,worldRows+900));
    if(cityRef.railCut){
      const {x0,z0,x1,z1}=cityRef.railCut;
      shape.holes.push(new THREE.Path(sheet(x0,z0,x1,z1).reverse()));
    }
    for(const hole of cityRef.stationCuts||[]){
      shape.holes.push(new THREE.Path(hole.points.map(([x,z])=>new THREE.Vector2(x,-z))));
    }
    const geo=new THREE.ShapeGeometry(shape);
    geo.rotateX(-PI/2);geo.translate(0,WATER_Y-0.08,0);
    const ocean=new THREE.Mesh(geo,map.water);
    ocean.name='cwater:ocean';
    ocean.matrixAutoUpdate=false;ocean.updateMatrix();
    group.add(ocean);
  }
  buildWaterSurfaces();
  buildSwell();
  return prepare;
}
