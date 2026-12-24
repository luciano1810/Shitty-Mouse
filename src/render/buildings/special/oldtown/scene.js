// 旧城保留单一实景，阁楼和一楼共用墙、窗和屋面遮挡。
function oldTownScene({kit,fx},partition,building){
  const WALL_H = 2.70;
  const ATTIC_H = 2.45;
  let lastSyncT = -1;
  let lastBlastT = 0;
  const _wc = new THREE.Color();
  const OUTDOOR = new Set(['=','y','c','a','z','g','o','t','w2','pit','x']);

  const floors=oldTownFloors(partition);
  const walls=oldTownWalls(partition,WALL_H,ATTIC_H);
  const roofs=oldTownRoofs({WALL_H,ATTIC_H,OUTDOOR,isWallChar:walls.isWallChar,building,partition});
  const windows=oldTownWindows(OUTDOOR,walls.isWallChar,fx);
  const facades=oldTownFacades(OUTDOOR,walls.moulding,kit);
  const weather=oldTownWeather(OUTDOOR);
  let root,attic,ground,upper,groundWalls,upperWalls;

  function darkenTile(t, k){
    if (!t || !t.mesh || !t.col || t.dead) return;
    const nd = Math.min(t.dark === undefined ? 1 : t.dark, k);
    t.dark = nd;
    _wc.copy(t.col).multiplyScalar(nd);
    t.mesh.setColorAt(t.slot, _wc);
    if (t.mesh.instanceColor) t.mesh.instanceColor.needsUpdate = true;
  }

  function damageWallsNear(x, z, R, power){

    const all=groundWalls.tiles;
    const grid = MAP[0].grid;
    const dirs = [
      { nx: 0, nz: 1, ry: 0 }, { nx: 0, nz: -1, ry: Math.PI },
      { nx: 1, nz: 0, ry: Math.PI / 2 }, { nx: -1, nz: 0, ry: -Math.PI / 2 }
    ];
    let n = 0;
    for (let i = 0; i < all.length && n < 10; i++){
      const t = all[i];
      if (t.dead) continue;
      const cx = t.x + 0.5, cz = t.y + 0.5;
      const dist = Math.hypot(cx - x, cz - z);
      if (dist > R * 1.35 + 0.5) continue;
      let best = null, bd = -2;
      for (let d = 0; d < 4; d++){
        const dd = dirs[d];
        const nch = (grid[t.y + dd.nz] || [])[t.x + dd.nx];
        if (!OUTDOOR.has(nch)) continue;
        const dot = ((x - cx) * dd.nx + (z - cz) * dd.nz) / Math.max(0.01, dist);
        if (dot > bd){ bd = dot; best = dd; }
      }
      if (!best) continue;

      const wx=cx+best.nx*.512,wz=cz+best.nz*.512;
      const rad = 0.9 + hash(t.x, t.y) * 0.75;
      const slot = fx.wallDecal(wx, 1.18 + hash(t.x + 2, t.y) * 1.05, wz, best.ry, rad, power);
      if (slot !== undefined && slot >= 0){
        if (!t.decals) t.decals = [];
        t.decals.push(slot);
      }
      darkenTile(t, 0.62 + hash(t.x, t.y + 3) * 0.18);
      n++;
    }
    /* 墙皮/砖块碎片：在爆点附近的地面飞出来 */
    fx.emitBits(x, 0.6, z, 8 + Math.round(Math.min(8, R * 2)), {
      colors: [0x9a8a76, 0x8e5a48, 0x6a3f32, 0x5e5c56, 0xaaa69a],
      speed: 2.2 + power * 0.9, up: 2.6 + power * 1.1, size: 0.085
    });
  }

  function blast(x,z,r,power,t){
    lastBlastT=t;
    damageWallsNear(x,z,r,power);
    windows.shatterWindowsNear(x,z,r,power);
  }
  function onWallBroken(t){
    const cx = t.x + 0.5, cz = t.y + 0.5;
    fx.emitBits(cx, 1.0, cz, 9, {
      colors: [0x9a8a76, 0x8e5a48, 0x6a3f32, 0x5e5c56, 0xaaa69a, 0x3a2d24],
      speed: 2.6, up: 3.0, size: 0.10
    });
    fx.groundDecal(cx, cz, 1.0, 0xffffff);
    /* 这一格的立面小件和墙上的焦痕一起藏掉，别让招牌/藤蔓悬空 */

    facades.remove(t);
    if(t.decals)for(const slot of t.decals)fx.hideDecal(slot);
    windows.shatterWindowsAtTile(t);
    weather.hideRoofSnow(t);
    if(!lastBlastT||G.t-lastBlastT>=2){
      windows.shatterWindowsNear(cx,cz,2.2,.8);
      fx.emitGlass(cx,1.5,cz,0,1,4,.7);
    }
    floors.breakTile(ground,t,0);
  }

  function build(scene){
    if(root){
      weather.reset();
      for(const mesh of [ground,upper]){
        const map=mesh.material.map;
        if(mesh===upper)releaseInk(map.image);
        map.dispose();
      }
      for(const group of [root,attic]){
        group.removeFromParent();
        disposeObject(group);
      }
    }
    root=new THREE.Group();
    ground=floors.build();
    root.add(ground);
    weather.buildWet(root);
    groundWalls=walls.build(root);
    const {street}=groundWalls;
    const openings=windows.build(street.group);
    const gaps=roofs.build(root);
    street.group.add(facades.build(street.tiles,openings,roofs));
    roofs.buildRoofAccess();
    weather.buildSnow(root,groundWalls.tiles,roofs.roofTop);

    attic=new THREE.Group();
    upper=roofs.loft(floors,gaps);
    attic.add(upper);
    upperWalls=walls.loft(attic,HOUSE.iw+1,TERRACE.r1+1-HOUSE.dy);
    scene.add(root,attic);
    lastBlastT=0;
    lastSyncT=-1;
  }
  function sync(dt){
    weather.update(dt,ground);
    windows.light();
    facades.update();
    if(lastSyncT>=0&&G.t-lastSyncT<.18)return;
    lastSyncT=G.t;
    const {street,house}=groundWalls;
    walls.sync(street,MAP[0].grid,onWallBroken);
    walls.sync(house,MAP[0].grid,onWallBroken);
    walls.sync(upperWalls,MAP[1].grid,t=>floors.breakTile(upper,t,1));
  }
  function setVisible(v){
    root.visible=attic.visible=v;
  }
  return {build,sync,blast,setVisible,invalidateWalls(){lastSyncT=-1;},
    wallHeight:WALL_H,puddleAt:weather.puddleAt,nearWindows:windows.nearWindows,
    slabs:roofs.slabs,oldRoofs:roofs.oldRoofs,ceilingAt:roofs.ceilingAt,roofAt:roofs.roofAt,
    removeFloor:roofs.removeFloor};
}
