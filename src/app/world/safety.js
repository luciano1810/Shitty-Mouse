// 热区与路面断口使用米制世界坐标。建筑、站台和街道即使投影重叠也不互相阻断。
function safeSurface(x,z,base,space){
  if(space==='street'&&(RoadCuts.gap(x,z,base)||RoadCuts.craterAt(x,z,base)))return false;
  return !TideFire.hotAt(x,base,z,space);
}
