// 地铁现场要同时容纳道具和各个乘客。车内使用纵向过道，站台避开轨道边缘。
function metroEncounterSite(spec,state,shape){
  const v=state.dir||1;
  function available(p,yaw,car){
    const b=SpawnArea.bounds(shape,p.x,p.z,yaw);
    return SpawnSites.railSite(b,{deckY:p.y,railStation:state.st,railCar:car});
  }
  function clear(space,u,z,sign){
    const b=SpawnArea.bounds(shape.model,u,z,sign===1?0:Math.PI);
    return !space.occupied(b.x0,b.z0,b.x1,b.z1,b.top)&&
      spec.npcs.every(p=>!space.blocked(u+sign*p.dx,z+sign*p.dz,.27,1.65));
  }
  if(state.mode==='train'){
    for(const car of state.train.cars){
      if(car.derailed||!clear(RailCabin.space(car),0,0,1))continue;
      const p=RailTrain.floorPoint(car,0,0);
      if(available(p,car.rotation.y,car))return {x:p.x*TILE,y:p.z*TILE,baseY:p.y,car};
    }
    return null;
  }
  const st=state.st,platform=state.mode==='platform',rush=spec.id==='metro_rush_door';
  const space=platform?st.platformSpace:st.hallSpace;
  const dir=platform&&st.island?-v:v;
  const anchors=platform?[-10.5,-3.5,3.5,10.5]:[st.hallLeft+2,st.hallRight-2,(st.hallLeft+st.hallRight)/2];
  const rows=platform?[v*(st.island?(rush?2.7:2.22):(rush?3.45:4.04))]:[-2.8,0,2.8];
  // 普通侧式站台向外排队，岛式站台向内排队。厅内保留两侧闸机与楼梯。
  const sign=rush?-dir:dir;
  for(const u of anchors)for(const z of rows){
    const left=u+(sign>0?shape.left:-shape.right),right=u+(sign>0?shape.right:-shape.left);
    const back=z+(sign>0?shape.back:-shape.front),front=z+(sign>0?shape.front:-shape.back);
    if(platform){
      const {platformEnd,platformEdge}=RailSection.profile;
      if(left< -platformEnd||right>platformEnd)continue;
      if(st.island){
        if(Math.max(-back,front)>RailSection.station.islandEdge)continue;
      }else if((v>0?back:-front)<platformEdge||Math.max(-back,front)>7.1)continue;
    }else if(left<st.hallLeft||right>st.hallRight||Math.max(-back,front)>7.1)continue;
    if(!clear(space,u,z,sign))continue;
    const p=BAYRAIL.stationSpot(u,z);
    const yaw=Math.atan2(-p.dz,p.dx)+(sign>0?0:Math.PI);
    if(available(p,yaw))return {x:p.x*TILE,y:p.z*TILE,baseY:p.y,yaw};
  }
  return null;
}
