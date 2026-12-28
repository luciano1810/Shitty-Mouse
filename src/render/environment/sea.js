function seaView(group,map,cityRef,WATER_Y,plan){
  const PI=Math.PI;
  const {worldCols,worldRows,cellAt,rectInfo,waterOwner}=plan;
  let swell;
  function buildSwell() {
    const divisions=88;
    const geo = new THREE.PlaneGeometry(2,2,divisions,divisions);
    geo.rotateX(-PI/2);
    const {position:pos,uv}=geo.attributes;
    const stretch = a => a * (32 + 118 * a * a);
    // seaDepth 为曼哈顿距离。每个顶点到相邻格最远角的距离可在建网时
    // 确定，并复用本来未参与水面采样的 UV.y。粗网格移过浅滩时，只有
    // 触及拼接带的三角形需要保持平整，不压低近处正常的海浪。
    const span=a=>stretch(Math.abs(a)+2/divisions)-stretch(Math.abs(a));
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      pos.setXYZ(i,stretch(x),WATER_Y,stretch(z));
      uv.setXY(i,0,span(x)+span(z));
    }
    geo.computeBoundingBox();
    geo.boundingBox.min.y-=.8;geo.boundingBox.max.y+=.8;
    geo.computeBoundingSphere();
    geo.boundingSphere.radius+=.8;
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
      // 岸边水面较低，原来从岛边一直斜到外矩形。深度格到 3 时着色器切到
      // 等高的近镜网格，低机位会透过两层间的窄缝看见底色。只在首米内
      // 抬升近岸水面，切换带两边都严格等高。栈桥凹角沿同一轮廓延伸。
      const cx=(west+eastEdge)/2,cz=(north+southEdge)/2;
      const flat=island.points.map(([x,z])=>[x+(x-cx)*.016,z+(z-cz)*.016]);
      patch.holes.push(new THREE.Path(flat.map(vec)));
      const surface=new THREE.ShapeGeometry(patch),xy=surface.attributes.position;
      for(let i=0;i<xy.count;i++){
        pos.push(xy.getX(i),WATER_Y,-xy.getY(i));nor.push(0,1,0);
      }
      idx.push(...surface.index.array);v=xy.count;
      surface.dispose();
      for(let i=0;i<flat.length;i++){
        const [x,z]=island.points[i],[a,b]=flat[i];
        pos.push(x,.008,z,a,WATER_Y,b);nor.push(0,1,0,0,1,0);
        const j=v+2*i,k=v+2*((i+1)%flat.length);
        idx.push(j,k,j+1,j+1,k,k+1);
      }
      v+=flat.length*2;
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
    const margin=CITY_FAR+256;
    const shape=new THREE.Shape(sheet(-margin,-margin,worldCols+margin,worldRows+margin));
    if(cityRef.railCut){
      const {x0,z0,x1,z1}=cityRef.railCut;
      shape.holes.push(new THREE.Path(sheet(x0,z0,x1,z1).reverse()));
    }
    for(const hole of cityRef.stationCuts||[]){
      shape.holes.push(new THREE.Path(hole.points.map(([x,z])=>new THREE.Vector2(x,-z))));
    }
    // The default horizon also extends below dry land. Leave the two
    // underground shopping floors and the garage dry even after a slab
    // collapses. Follow the recess at the south ramp, outside station cuts.
    if(cityRef.stationCuts?.some(h=>h.hub==='xinwancheng')){
      const {left,right,north,marketSouth,garageSouth}=newBayRoads.basement;
      shape.holes.push(new THREE.Path([[left,north],[right,north],[right,garageSouth],
        [613,garageSouth],[613,marketSouth],[left,marketSouth]].map(([x,z])=>new THREE.Vector2(x,-z)).reverse()));
    }
    const geo=new THREE.ShapeGeometry(shape);
    // ShapeGeometry 默认把平面米坐标写入 UV。水材质的 U>1.5 表示海岸冲滩带，
    // V 则是起浪高度。清零整个海平线，防止跨越地图的三角形随浪抬升并产生泡沫。
    geo.attributes.uv.array.fill(0);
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

// 仅给沉船后的小件取样。与 surface.txt 的 sea_swell、sea_energy 共用时钟、岸距和波段。
// 漂浮物开始出现时推进器已经停转，不加船头推进波。
function seaDrift(city,level){
  const modes=[[.239,.109,1.605,.139],[.384,-.133,1.997,.084],[.117,.569,2.386,.058],[-.684,.447,2.831,.031]];
  const smooth=CityMath.smooth01;
  return (out,x,z,time,eye)=>{
    const coast=city.seaDepth[Math.floor(z)*city.COLS+Math.floor(x)]||0;
    const margin=Math.min(x,z,city.COLS-x,city.ROWS-z);
    const wind=Math.min(1,.66*(Tide.lighting?.cloud||0)+.6*(Tide.lighting?.wet||0));
    const distance=Math.hypot(x-eye.x,z-eye.z);
    const energy=smooth((coast-5.5)/18.5)*smooth((margin-3)/9)*(1-smooth((distance-74)/44))*
      (1-smooth((eye.y-42)/44))*(.77+.71*wind);
    let h=level,dx=0,dz=0;
    for(const [kx,kz,speed,amp] of modes){
      const a=kx*x+kz*z-time*speed,s=Math.sin(a);
      const slope=amp*Math.cos(a)*(1+.51*s)*energy;
      h+=amp*(s+.255*(s*s-.5))*energy;
      dx+=slope*kx;dz+=slope*kz;
    }
    return out.set(dx,h,dz);
  };
}
