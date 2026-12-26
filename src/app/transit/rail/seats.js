// 站台座椅、候车设施和列车优先座。
function stationSeating({session,pos,place,nearestGate,currentCar}){
  const {islandSeats,platformY}=RailSection.station;
  const {seatU}=RailSection.carriage;
  // 只在玩家按键时上座。保留过道内的落脚点，按移动键先下座再走原来的碰撞路径。
  function prioritySeat(s){
    if(s.mode!=='train'||s.entering||s.train.disabled)return null;
    if(s.priority)return s.priority;
    const car=currentCar(s),u=s.along-nearestGate(s.along),k=Math.sign(u);
    if(!car||Math.abs(Math.abs(u)-seatU-.708)>.46||s.cross*k<.045)return null;
    const slot='seat:'+k+':'+k;
    if(car.fittings[slot]?.broken)return null;
    return {car,slot,x:k*(seatU+.708),z:k*.71,until:session.time+2.5};
  }
  function islandSeat(s){
    if(!s.st.island||s.mode!=='platform'||Math.abs(s.v)>1.4||rat.jumpY>.05)return;
    return islandSeats.find(u=>Math.abs(s.u-u)<1.15&&!s.st.seats.get(u)?.broken);
  }
  function leaveSeat(s){
    const {u,v}=s.bench;
    s.bench=null;s.u=u;s.v=v;
    place(pos(s.st,u,v,platformY));
  }
  function restOnSeat(s,dt){
    const seat=s.bench;
    if(s.st.seats.get(seat.at)?.broken){leaveSeat(s);return;}
    seat.t=Math.min(1,seat.t+dt/.29);
    const k=seat.t*seat.t*(3-2*seat.t),side=Math.sign(seat.v)||1;
    s.u=seat.u+k*(clamp(seat.u,seat.at-.66,seat.at+.66)-seat.u);
    s.v=seat.v+k*(side*.055-seat.v);
    seat.lift=.46*k+.246*Math.sin(Math.PI*k);
    const q=pos(s.st,s.u,s.v,platformY+seat.lift);
    rat.ang=Math.atan2(q.dx*side,-q.dz*side);
    place(q);
  }
  function amenity(s){
    if(s.mode==='hall' && !s.st.vending?.broken && s.u>s.st.vendU && s.u<s.st.vendU+1.98 && Math.abs(s.v-3.76)<1.13)return 'vend';
    if(s.mode==='platform'&&s.st.island){
      if(islandSeat(s)!=null)return 'bench';
      return '';
    }
    if(s.mode==='platform' && Math.abs(s.v)>4.5){
      for(const u of [-16,-9])if(Math.abs(s.u-u)<1.33 && !s.st.seats.get(u*s.dir)?.broken)return 'bench';
    }
    return '';
  }
  return {prioritySeat,islandSeat,leaveSeat,restOnSeat,amenity};
}
