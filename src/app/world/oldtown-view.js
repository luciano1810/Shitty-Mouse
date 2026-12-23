// 老城外景和室内共享同一组可见性与遮挡设置，建筑进出时由世界管理交还控制。
const OldTownView=(()=>{
  const {itemLift}=ActorModels;
  let showingFloor=null;
  let streetGroup = null, furn0 = null, furn1 = null;
  function buildStatic(){
    for (const group of [streetGroup, furn0, furn1]){
      if (!group) continue;
      R3.remove(group);
      disposeObject(group);
    }
    streetGroup = furn0 = furn1 = null;

    streetGroup=P3.buildStreet(R3.scene);
    R3.add(streetGroup);
    furn0=F3.buildInterior(R3.scene,0);
    R3.add(furn0);
    furn1=F3.buildInterior(R3.scene,1);
    furn1.position.y=FLOOR1_Y;
    R3.add(furn1);
    updateOcclusion();
  }
  function updateOcclusion(){
    showingFloor=G.inBuilding?null:G.floor;
    if(!G.inBuilding)C3.setOccluders(G.floor===1?[furn1]:[streetGroup,furn0],[streetGroup,furn0,furn1]);
  }
  function syncIndoorView(){
    // 房屋始终封顶。仅当切到独立的城市室内场景时才隐藏旧城。
    const legacy=!G.inBuilding;
    C3.setIndoor(!legacy || (!rat.deck && !BAYRAIL.active() &&
      Number.isFinite(W3.ceilingAt(rat.x/TILE,rat.y/TILE,G.floor))));
    const eye=R3.camera?.position;
    const ex=eye?eye.x:rat.x/TILE, ez=eye?eye.z:rat.y/TILE;
    const oldDist=Math.hypot(ex-55,ez-50);
    // camera.far=340m 且老城半径 ~70m，超过 420m 时整片老城必在远裁面之外
    if(streetGroup)streetGroup.visible=legacy && oldDist<420;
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
      if(it.id==='remote'){it.x-=.224*TILE;it.y+=.096*TILE;}
      if(it.id==='pot'){it.x-=.467*TILE;it.y-=.30*TILE;}
      const hanging=it.id==='fan2'||it.id==='bell';
      itemLift.set(it,hanging?FLOOR1_Y:surfaceYAt(it.x,it.y,it.floor));
    }
  }
  function update(){
    syncIndoorView();
    if(showingFloor!==(G.inBuilding?null:G.floor))updateOcclusion();
  }
  return {update,buildStatic,placeItems,syncIndoorView};
})();
