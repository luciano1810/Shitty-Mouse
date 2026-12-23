/* 3D 中 3 格和 5 格宽的路都将两向车流分配到各自的半幅。
   路网从正 X 朝东、正 Y 朝南，和曲线路网一样靠右通行。 */
function gridLaneCenter(bands,start,positive){
  const band=bands.find(b=>b[0]===start);
  const width=band?band[1]-band[0]+1:3;
  return (start+width*(positive?.75:.25))*TILE;
}
function laneY(ry0, dir){
  return gridLaneCenter(CITY.roadsY,ry0,dir>0);
}
function laneX(rx0, dir){
  return gridLaneCenter(CITY.roadsX,rx0,dir<0);
}
