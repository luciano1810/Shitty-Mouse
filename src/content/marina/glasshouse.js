// 车站实况镜头读取正在运营的线路。机台损坏、换层或玩家移动时立即退出。
function gardenCamera(departure,open){
  const F=TIDE_MARINA_FORM;
  let live=null;
  function watch(ref){
    if(live?.ref===ref){live=null;return '已回到列车花园。';}
    if(!ref.line||ref.owner.broken)return '';
    const stop=ref.line.stations.find(s=>s.hubId==='marina');
    const trip=departure(stop,ref.owner.railDir);
    if(!trip)return '该方向暂不提供站台实况。';
    live={x:rat.x,y:rat.y,player:rat,start:G.t,ref,stop,side:trip.side};
    return trip.label+'。移动或再次操作退出实况。';
  }
  function camera(cam){
    if(!live)return;
    const {player,start,x,y,ref,stop}=live;
    const dt=G.t-start;
    if(dt>10||dt<0||rat!==player||Math.hypot(rat.x-x,rat.y-y)>.078*TILE||
       G.inBuilding?.id!==F.id||G.inBuilding.level!==3||G.over||G.floor||rat.deck||
       ref.owner.broken||ref.owner._hidden||G.inBuilding.riding||!open()){
      live=null;
      return;
    }
    // A real view along the waiting track. Exit immediately on movement.
    const eye=ref.line.at(stop.s-15.66,live.side*4.62),look=ref.line.at(stop.s-1.38,live.side*3.77);
    cam.position.set(eye.x,eye.y+2.18,eye.z);
    cam.lookAt(look.x,look.y+2.02,look.z);
    cam.updateMatrixWorld(true);
  }
  return {watch,camera,watching:()=>live?.ref?.line?.code||''};
}
