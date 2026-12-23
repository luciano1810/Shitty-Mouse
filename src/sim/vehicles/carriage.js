// 玩家沿整列车行走，失足乘客只占用本节车厢。统一从实际车厢取已损坏的构件。
const RailCabin=(()=>{
  const {seatU,seatV,poleU,poleV}=RailSection.carriage;
  const spaces=new WeakMap();
  function install(cabin,mid,current){
    for(const k of [-1,1])for(const side of [-1,1]){
      cabin.box(mid+k*seatU,side*1.01,2.56,.13,-.01,2.05);
      // 车内碰撞坐标通用，座椅和扶杆的损坏状态取决于当前列车及车厢。
      const owner=type=>({get broken(){
        return current()?.fittings[type+':'+k+':'+side]?.broken;
      }});
      const seat=owner('seat');
      cabin.box(mid+k*seatU,side*.81,2.15,.23,.027,.46,false,seat);
      cabin.box(mid+k*seatU,side*seatV,2.13,.393,.401,.501,false,seat);
      cabin.box(mid+k*poleU,side*poleV,.046,.046,0,2.02,true,owner('pole'));
      if(!mid||Math.sign(mid)!==k)cabin.box(mid+k*3.51,.77*side,.43,.37,0,2.015);
      else if(side===1)cabin.box(mid+k*3.39,0,.16,2,0,2.04);
    }
  }
  function space(car){
    let cabin=spaces.get(car);
    if(!cabin){
      cabin=localContactSpace(()=>null);
      install(cabin,0,()=>car);
      spaces.set(car,cabin);
    }
    return cabin;
  }
  return {install,space};
})();
