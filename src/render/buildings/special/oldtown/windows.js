function oldTownWindows(OUTDOOR,isWallChar,fx){
  let windowSets=null;
  // 旧城与房间共用一张地图。只给背后有空间的墙格开窗，转角不打交叉孔。
  function layout(){
    const grid = MAP[0].grid;
    const items = [];
    const dirs = [
      { dx: 0, dy: 1, ry: 0,             ox: 0.5, oz: 1.006 },
      { dx: 0, dy: -1, ry: Math.PI,      ox: 0.5, oz: -0.006 },
      { dx: 1, dy: 0, ry: Math.PI / 2,   ox: 1.006, oz: 0.5 },
      { dx: -1, dy: 0, ry: -Math.PI / 2, ox: -0.006, oz: 0.5 }
    ];
    for (let y = 1; y < WORLD_H - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < WORLD_W - 1; x++){
        if (!isWallChar(row[x])) continue;
        // 老宅按家具位置开窗。窗扇、破碎玻璃与墙洞使用同一个朝向。
        if(x>=HOUSE.dx&&x<=HX(HOUSE.iw)&&y>=HOUSE.dy&&y<=HY(17)){
          const u=x-HOUSE.dx,v=y-HOUSE.dy;
          const north=v===0&&(u>=7&&u<=9||u>=14&&u<=16);
          const south=v===15&&(u>=8&&u<=10||u>=20&&u<=23);
          const east=u===HOUSE.iw&&v>=4&&v<=6;
          const landing=u===0&&(v===13||v===14);
          if(north||south||east||landing){
            const d=dirs[landing?3:north?1:east?2:0];
            items.push({x,y,d,r:.142,wy:landing?2.15:north?1.63:east?1.47:1.36,
              wx:x+.5+d.dx*.04,wz:y+.5+d.dy*.04,nx:d.dx,nz:d.dy,
              shattered:false,idx:items.length,parlour:true});
          }
          continue;
        }
        for (const d of dirs){
          const nx = x + d.dx, ny = y + d.dy;
          const nch = (grid[ny] || [])[nx];
          if (!OUTDOOR.has(nch)) continue;
          const r = hash(x * 13 + d.dx * 3, y * 17 + d.dy * 5);
          if (r > 0.24) continue;
          const inside=grid[y-d.dy]?.[x-d.dx];
          if(!inside||isWallChar(inside)||OUTDOOR.has(inside))continue;
          const wy = 1.55 + hash(x, y) * 0.55;
          items.push({
            x, y, d, r, wy,
            wx: x + d.ox, wz: y + d.oz,
            nx: d.dx, nz: d.dy,
            shattered: false, idx: items.length
          });
          break;
        }
      }
    }
    return items;
  }
  // 碎窗只剩边缘的三角片，中心仍能看到原房间。
  function shards(){
    const positions=[];
    for(let edge=0;edge<4;edge++){
      const horizontal=edge<2,sign=edge%2?1:-1;
      const point=(u,depth)=>{
        const v=sign*(1-depth);
        positions.push(.31*(horizontal?u:v),.43*(horizontal?v:u),0);
      };
      for(let i=0;i<8;i++){
        const u=i*.25-1;
        point(u,0);point(u+.25,0);point(u+.075+hash(edge,i)*.1,.03+.15*hash(i,edge+7));
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.computeVertexNormals();
    return g;
  }
  function build(group,items){
    windowSets=null;
    if(!items.length)return;
    const base=new THREE.InstancedMesh(new THREE.PlaneGeometry(.62,.86),windowGlass(),items.length);
    base.name='w3:windows';
    base.material.tideSurface.courtyard=true;
    base._openPanes=new Set(items.filter(it=>it.parlour).map(it=>it.idx));
    base._windowBounds=new THREE.Box3();
    base.frustumCulled=false;
    const broken=new THREE.InstancedMesh(shards(),new THREE.MeshStandardMaterial({
      color:0x8ebac9,roughness:.14,side:THREE.DoubleSide
    }),items.length);
    broken.name='w3:windowBroken';
    broken.frustumCulled=false;
    broken.visible=false;
    const matrix=new THREE.Matrix4(),zero=new THREE.Matrix4().makeScale(0,0,0),color=new THREE.Color();
    const matrixPoint=new THREE.Vector3();
    for(const it of items){
      matrix.makeRotationY(it.d.ry).setPosition(it.wx,it.wy,it.wz);
      base.setMatrixAt(it.idx,matrix);
      base._windowBounds.expandByPoint(matrixPoint.set(it.wx,it.wy,it.wz));
      base.setColorAt(it.idx,color.setRGB(.44+it.r*2.3,.46+it.r,.37));
      broken.setMatrixAt(it.idx,zero);
    }
    base._windowBounds.expandByScalar(.43);
    windowSets={base,broken,items};
    group.add(base,broken);
  }
  function shatterWindow(it, power, hideOnly){
    if (!it || it.shattered || !windowSets) return;
    it.shattered = true;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    windowSets.base.setMatrixAt(it.idx, zero);
    windowSets.base.instanceMatrix.needsUpdate = true;
    if (!hideOnly){
      const m=new THREE.Matrix4().makeRotationY(it.d.ry).setPosition(it.wx,it.wy,it.wz);
      windowSets.broken.setMatrixAt(it.idx, m);
      windowSets.broken.visible = true;
      windowSets.broken.instanceMatrix.needsUpdate = true;
    }
    fx.emitGlass(it.wx, it.wy, it.wz, it.nx, it.nz, 6 + Math.round(power * 3), power);
  }

  function shatterWindowsAtTile(t){
    if (!windowSets) return;
    for (let i = 0; i < windowSets.items.length; i++){
      const it = windowSets.items[i];
      if (it.x !== t.x || it.y !== t.y) continue;
      // 爆炸可能先于墙体同步震碎玻璃。墙消失时清掉破窗层，避免重复生成碎片。
      if (it.shattered){
        windowSets.broken.setMatrixAt(it.idx, new THREE.Matrix4().makeScale(0, 0, 0));
        windowSets.broken.instanceMatrix.needsUpdate = true;
      } else {
        shatterWindow(it, 1.0, true);
      }
    }
  }

  function shatterWindowsNear(x, z, R, power){
    if (!windowSets) return;
    let n = 0;
    for (let i = 0; i < windowSets.items.length && n < 26; i++){
      const it = windowSets.items[i];
      if (it.shattered) continue;
      const d = Math.hypot(it.wx - x, it.wz - z);
      if (d > R * 1.25 + 0.4) continue;
      const dot = ((x - it.wx) * it.nx + (z - it.wz) * it.nz) / Math.max(0.01, d);
      if (dot < -0.25) continue;
      shatterWindow(it, power * (1 - Math.min(0.7, d / Math.max(0.1, R * 1.25 + 0.4))));
      n++;
    }
  }
  function nearWindows(x,z,visit){
    if(!windowSets || x>WORLD_W+6 || z>WORLD_H+6)return;
    for(const p of windowSets.items){
      if(p.shattered||Math.abs(p.wx-x)>5||Math.abs(p.wz-z)>5)continue;
      if((x-p.wx)*p.nx+(z-p.wz)*p.nz>-.03)visit(p);
    }
  };

  return {layout,build,nearWindows,shatterWindowsNear,shatterWindowsAtTile};
}
