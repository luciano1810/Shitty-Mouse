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
    if(!s)return false;
    if(s.entry&&(s.mode==='lobby'||s.mode==='flight')){
      // 两座前室的标高相同，只有当前支线的步行乘客可接触。
      // 轿厢内不能隔着门板碰到等候者，电梯按键始终留给乘梯。
      if(a.railBranch!==s.entry||Math.abs(s.a)<1.45&&Math.abs(s.b)<1.53)return false;
    }else if(!['hall','platform','stairs','train'].includes(s.mode))return false;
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
