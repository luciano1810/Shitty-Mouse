// 旧城保留单一实景，阁楼和一楼共用墙、窗和屋面遮挡。
function oldTownScene({kit,fx},partition,building,doorState){
  const WALL_H = 2.70;
  const ATTIC_H = 2.45;
  let lastSyncT = -1;
  let lastBlastT = 0;
  const _wc = new THREE.Color();
  const OUTDOOR=SurfaceTiles.exposed;

  const floors=oldTownFloors(partition);
  const walls=oldTownWalls(partition,WALL_H,ATTIC_H);
  const roofs=oldTownRoofs({WALL_H,ATTIC_H,OUTDOOR,isWallChar:walls.isWallChar,building,partition});
  const windows=oldTownWindows(OUTDOOR,walls.isWallChar,fx);
  const facades=oldTownFacades(OUTDOOR,kit);
  const weather=oldTownWeather(OUTDOOR);
  // 切换房间时可先改变可见性，场景挂载后沿用同一状态。
  const root=new THREE.Group();
  let ground,upper,groundWalls,upperWalls;

  function darkenTile(t, k){
    if (!t || !t.mesh || !t.col || t.dead) return;
    const nd = Math.min(t.dark === undefined ? 1 : t.dark, k);
    t.dark = nd;
    _wc.copy(t.col).multiplyScalar(nd);
    t.mesh.setColorAt(t.slot, _wc);
    if(t.jambs!=null)for(let j=0;j<3;j++)t.mesh.setColorAt(t.jambs+j,_wc);
    if (t.mesh.instanceColor) t.mesh.instanceColor.needsUpdate = true;
  }

  const byCell=[new Map(),new Map()];
  function strike(x,z,floor,p,hp){
    const tile=byCell[floor]?.get(z*WORLD_W+x);
    if(!tile||tile.dead)return false;
    const across=Math.abs(p.dx)*tile.d>Math.abs(p.dz)*tile.w;
    const face=across?{nx:Math.sign(p.dx),nz:0}:{nx:0,nz:Math.sign(p.dz)};
    if(!face.nx&&!face.nz)return false;
    const y=Math.min(floor*FLOOR1_Y+(floor?ATTIC_H:WALL_H)-.025,p.y);
    fx.wallDecal(tile,face,y,.51+.087*(5-hp),5-hp,p);
    return true;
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

      const rad=.9+hash(t.x,t.y)*.75;
      fx.wallDecal(t,best,1.18+hash(t.x+2,t.y)*1.05,rad,power);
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
    roofs.syncFixtures(roofs.roofAt(t.x,t.y));
    if(t.decals)for(const slot of t.decals)fx.hideDecal(slot);
    windows.shatterWindowsAtTile(t);
    weather.hideRoofSnow(t);
    if(!lastBlastT||G.t-lastBlastT>=2){
      windows.shatterWindowsNear(cx,cz,2.2,.8);
      fx.emitGlass(cx,1.5,cz,0,1,4,.7);
    }
    floors.breakTile(ground,t,0);
  }

  const doors=[];
  function installDoors(){
    doors.length=0;
    for(const floor of [0,1]){
      const make=EntryPanels.houseKit(floor,floor?ATTIC_H:WALL_H);
      for(const door of doorState.levels[floor]){
        const group=make(floor===0&&door.across&&door.z===HY(15)+.5);
        group.rotation.y=door.across?0:Math.PI/2;
        group.position.set(door.x,floor*FLOOR1_Y,door.z);
        root.add(group);
        doors.push({group,door});
      }
    }
    syncDoors();
  }
  function syncDoors(){
    const rx=rat.x/TILE,rz=rat.y/TILE;
    for(const {group,door} of doors){
      const {x,z,k}=door;
      group.visible=(rx-x)**2+(rz-z)**2<80*80&&doorState.supported(door);
      if(!group.visible)continue;
      const [,left,right]=group.children;
      left.position.x=-(right.position.x=.5+k);
      left.visible=right.visible=k<1;
    }
  }
  function build(scene){
    if(ground){
      weather.reset();
      for(const mesh of [ground,upper]){
        const map=mesh.material.map;
        if(mesh===upper)releaseInk(map.image);
        map.dispose();
      }
      disposeObject(root);
      root.clear();
    }
    ground=floors.build();
    root.add(ground);
    weather.buildWet(root);
    const openings=windows.layout();
    groundWalls=walls.build(root,openings);
    const {street}=groundWalls;
    windows.build(street.group,openings);
    const gaps=roofs.build(root);
    street.group.add(facades.build(street.tiles,openings,roofs));
    roofs.buildRoofAccess();
    weather.buildSnow(root,groundWalls.tiles,roofs.roofTop);

    upper=roofs.loft(floors,gaps);
    root.add(upper);
    upperWalls=walls.loft(root,HOUSE.iw+1,TERRACE.r1+1-HOUSE.dy);
    for(const [i,set] of [groundWalls,upperWalls].entries()){
      byCell[i].clear();
      for(const tile of set.tiles)byCell[i].set(tile.y*WORLD_W+tile.x,tile);
    }
    installDoors();
    scene.add(root);
    lastBlastT=0;
    lastSyncT=-1;
  }
  function sync(dt){
    syncDoors();
    weather.update(dt,ground);
    facades.update();
    if(lastSyncT>=0&&G.t-lastSyncT<.18)return;
    if(!groundWalls)return;
    lastSyncT=G.t;
    const {street,house}=groundWalls;
    walls.sync(street,MAP[0].grid,onWallBroken);
    walls.sync(house,MAP[0].grid,onWallBroken);
    walls.sync(upperWalls,MAP[1].grid,t=>{
      if(t.decals)for(const mark of t.decals)fx.hideDecal(mark);
      roofs.syncFixtures(roofs.roofAt(t.x,t.y));
      floors.breakTile(upper,t,1);
    });
  }
  function clearBayFixtures(floor){
    if(!floor||!groundWalls)return;
    for(const list of [groundWalls.street?.tiles,groundWalls.house?.tiles]){
      if(!list)continue;
      for(const t of list){
        if(!floor.cleared(t.x+.5,t.y+.5)&&!floor.exposed(t.x,t.y))continue;
        if(t.parlour)t.parlour.visible=false;
        facades.remove(t);
        windows.shatterWindowsAtTile(t);
        weather.hideRoofSnow(t);
        if(t.decals){for(const slot of t.decals)fx.hideDecal(slot);t.decals=null;}
      }
    }
  }
  function setVisible(v){
    root.visible=v;
  }
  function prepareCover(camera){
    if(!groundWalls||!root.visible||!root.parent||!camera.isPerspectiveCamera)return;
    const {x,y,z}=camera.position;
    if(x< -64||x>WORLD_W+64||z< -64||z>WORLD_H+64||y>24)return;
    walls.prepareCover(groundWalls.street);
    walls.prepareCover(groundWalls.house);
    walls.prepareCover(upperWalls);
  }
  return {build,sync,blast,strike,setVisible,prepareCover,invalidateWalls(){lastSyncT=-1;},
    wallHeight:WALL_H,puddleAt:weather.puddleAt,nearWindows:windows.nearWindows,
    slabs:roofs.slabs,overhangs:facades.overhangs,oldRoofs:roofs.oldRoofs,ceilingAt:roofs.ceilingAt,roofAt:roofs.roofAt,
    removeFloor:roofs.removeFloor,syncFixtures:roofs.syncFixtures,clearBayFixtures};
}
