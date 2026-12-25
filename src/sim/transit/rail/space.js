// 站厅、站台、电梯和每节车厢都有自己的接触空间。乘客、污迹和现场交互共享查询。
function railSpace({pos,liftAt,currentCar}){
  const {platformY}=RailSection.station;
  function sameSpace(a,b){
    if(a.railLift || b.railLift)return a.railLift===b.railLift;
    if(a.onTrack || b.onTrack)return !!a.onTrack===!!b.onTrack && Math.abs(a.deckY-b.deckY)<.35;
    if(a.railCar || b.railCar)return a.railCar===b.railCar;
    return a.railStation===b.railStation && Math.abs(a.deckY-b.deckY)<.44;
  }
  function reachable(s,a){
    if(!s || !['hall','platform','stairs','train'].includes(s.mode))return false;
    if(s.train || a.railCar)return currentCar(s)===a.railCar;
    if(a.railLift)return a.railLift===liftAt(s);
    if(s.st!==a.railStation || Math.abs(s.y-a.deckY)>.44)return false;
    // 站台上不能隔着两股轨道互相影响。
    if(s.mode==='platform'&&!s.st.island){
      const track=pos(s.st,s.u,0,platformY);
      if(((a.y/TILE-track.z)*track.dx-(a.x/TILE-track.x)*track.dz)*s.dir<2.38)return false;
    }
    return true;
  }
  return {sameSpace,reachable};
}
