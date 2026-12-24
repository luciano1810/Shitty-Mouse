// 地面细节复用道路与室内的通行面。镜头随载具运动时暂停地面痕迹。
const NearbyGround={
  height:(x,z)=>CITYGAME.groundYAt(x*TILE,z*TILE),
  wallFace:(i,j,dx,dz,floor)=>CONTACT3.wallFace(i,j,dx,dz,floor),
  pavingYAt:(x,z)=>CR3.pavingYAt(x,z),
  damage:()=>RoadDamage.count,
  inTransit:()=>BAYRAIL.active()||TIDE_FERRY.riding()||rat.deck||G.inBuilding?.riding||CITYGAME.mode==='climbing'||CITYGAME.ride()
};
