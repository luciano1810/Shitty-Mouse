// 老城外景和室内共享同一组可见性设置，建筑进出时由世界管理交还控制。
const OldTownView=(()=>{
  const {itemLift}=ActorModels;
  let streetGroup = null, furn0 = null, furn1 = null;
  function buildStatic(){
    for (const group of [streetGroup, furn0, furn1]){
      if (!group) continue;
      R3.remove(group);
      disposeObject(group);
    }
    streetGroup = furn0 = furn1 = null;

    streetGroup=OldFixtures.buildStreet(R3.scene);
    R3.add(streetGroup);
    furn0=OldFixtures.buildInterior(0);
    R3.add(furn0);
    furn1=OldFixtures.buildInterior(1);
    furn1.position.y=FLOOR1_Y;
    R3.add(furn1);
  }
  function syncIndoorView(){
    // 老城家具只在原场景显示，窗外的街景单独管理。
    const legacy=!G.inBuilding;
    const eye=R3.camera?.position;
    const ex=eye?eye.x:rat.x/TILE, ez=eye?eye.z:rat.y/TILE;
    const oldDist=Math.hypot(ex-55,ez-50);
    // 老城楼体由 W3 维护。只有街灯、树木等街具按距离休眠。
    if(streetGroup)streetGroup.visible=!G.inBuilding?.building?.airport && oldDist<420;
    // 老城家具在远离老城(49,47) 110 格外保持隐藏，不要每帧被重新打开。
    // 二楼露台栏杆与阁楼外墙在一楼/街面可见并参与投射阴影，furn1 与 furn0 同步显隐。
    const showOldFurn=legacy && Math.hypot(rat.x/TILE-49,rat.y/TILE-47)<110;
    if(furn0)furn0.visible=showOldFurn;
    if(furn1)furn1.visible=showOldFurn;
  }
  /* 2D 里道具可以放在「台面」格上；3D 的台面是有厚度的模型，
     道具留在 y=0 会埋进柜子里，看起来就像物件位置错了。
     这里从上方打一条竖线，落在台面上就把道具抬到台面高度。 */
  function surfaceYAt(x, y, floor){
    const base = floor === 1 ? FLOOR1_Y : 0;
    const groups = floor === 1 ? [furn1] : [furn0, streetGroup];
    const ray = new THREE.Raycaster(
      new THREE.Vector3(w3x(x), base + 4.2, w3z(y)),
      new THREE.Vector3(0, -1, 0)
    );
    ray.far = 6.0;
    const hits = ray.intersectObjects(groups, true);
    for (const h of hits){
      if(h.point.y>base+.052 && h.point.y<base+1.28)return h.point.y+.002;
    }
    return base;
  }
  function placeItems(){
    itemLift.clear();
    furn0.updateMatrixWorld(true);
    furn1.updateMatrixWorld(true);
    streetGroup.updateMatrixWorld(true);
    for(const it of G.items){
      if(it.city)continue;
      // 粗格记录的是家具所在区域。把物件摆在可用台面内，避开电视、砧板和水果。
      if(it.id==='pot'){it.x-=.467*TILE;it.y-=.30*TILE;}
      if(it.id==='can2'){
        const tray=fixtureCenter(MAP.attic.objs.find(o=>o.kind==='readingtable'));
        it.x=tray.x*TILE;it.y=tray.z*TILE;
      }
      if(it.id==='lamp2')it.y=HY(8.95)*TILE;
      if(it.id==='clock')it.x-=.32*TILE;
      itemLift.set(it,it.support==='ceiling'?FLOOR1_Y:surfaceYAt(it.x,it.y,it.floor));
    }
  }
  // 台面被撤走时只重采样原占地上方的物品。地面物品和吊装件不依赖这件家具。
  function releaseSurface(o,floor){
    const base=floor?FLOOR1_Y:0;
    for(const [it,y] of itemLift){
      if(it.floor!==floor||it.broken||y<=base)continue;
      const x=it.x/TILE,z=it.y/TILE;
      if(x>=o.x&&x<o.x+o.w&&z>=o.y&&z<o.y+o.h)
        itemLift.set(it,surfaceYAt(it.x,it.y,floor));
    }
  }
  function update(){
    syncIndoorView();
  }
  return {update,buildStatic,placeItems,releaseSurface,surfaceYAt,syncIndoorView};
})();
