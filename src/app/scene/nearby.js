// 近景取实际通行层。上桥仍能看见桥下地面，进入独立的乘坐空间才隐藏。
const NearbyGround={
  height:(x,z)=>CITYGAME.groundYAt(x*TILE,z*TILE),
  wallFace:(i,j,dx,dz,floor)=>CONTACT3.wallFace(i,j,dx,dz,floor),
  pavingYAt:(x,z)=>stationGround(x,z)??CR3.pavingYAt(x,z),
  base:WorldManager.layerHeight,
  floor:()=>BuildingDamage.floor(G.inBuilding?.id??OldTownBuildings.home.id,G.inBuilding?.level??G.floor),
  damage:(x,z)=>!G.inBuilding&&!G.floor&&RoadCuts.near(x,z,11)?RoadCuts.revision:0,
  inTransit:()=>BAYRAIL.active()||TIDE_FERRY.riding()||G.inBuilding?.riding
};
