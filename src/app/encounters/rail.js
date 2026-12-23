// 在实体站厅、站台和同一列车内找位置。道具与乘客都使用运营系统的局部坐标。
function metroEncounterSite(spec,state,shape,point){
  const v=state.dir||1;
  function hidden(p,yaw){
    const b=EncounterPlacement.bounds(shape,p.x,p.z,yaw);
    return !EncounterView.visible(b,p.y)&&Math.hypot(rat.x/TILE-p.x,rat.y/TILE-p.z)>3.2;
  }
  if(state.mode==='train'){
    for(const car of state.train.cars){
      const p=BAYRAIL.carFloorPoint(car,0,0,point);
      if(hidden(p,car.rotation.y))return {x:p.x*TILE,y:p.z*TILE,baseY:p.y,car};
    }
    return null;
  }
  const st=state.st,platform=state.mode==='platform',rush=spec.id==='metro_rush_door';
  const space=platform?st.platformSpace:st.hallSpace;
  // 普通侧式站台向外排队，中央站岛式站台向内排队。厅内保留两侧闸机与楼梯。
  const dir=platform&&st.island?-v:v;
  const anchors=platform?[-10.5,-3.5,3.5,10.5]:[st.hallLeft+2,st.hallRight-2,(st.hallLeft+st.hallRight)/2];
  const rows=platform?[v*(st.island?(rush?2.78:2.22):(rush?3.36:4.04))]:[-2.8,0,2.8];
  for(const u of anchors)for(const z of rows){
    const sign=rush?-dir:dir;
    if(spec.npcs.some(p=>space.blocked(u+sign*p.dx,z+sign*p.dz,.26,1.65)))continue;
    const p=BAYRAIL.stationSpot(u,z);
    const yaw=Math.atan2(-p.dz,p.dx)+(sign>0?0:Math.PI);
    if(hidden(p,yaw))return {x:p.x*TILE,y:p.z*TILE,baseY:p.y,yaw};
  }
  return null;
}
