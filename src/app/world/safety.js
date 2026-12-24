// 热区与路面断口使用米制世界坐标。建筑、站台和街道即使投影重叠也不互相阻断。
function safeSurface(x,z,base,space){
  const room=G.inBuilding;
  if(space==='attic'&&BuildingDamage.missing(OldTownBuildings.home.id,1,x,z))return false;
  if(room&&space===room.id+':'+room.level&&BuildingDamage.missing(room.id,room.level,x,z))return false;
  if(space==='street'&&(RoadCuts.gap(x,z,base)||RoadCuts.craterAt(x,z,base)))return false;
  return !TideFire.hotAt(x,base,z,space);
}
