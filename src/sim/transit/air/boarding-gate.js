// 闸扇尚未让开时阻挡通行。廊桥不可用时，落下独立的全高卷闸。
function boardingGate(gate,x,z,available,request){
  const stop={outer:true,broken:false},closed={outer:true,broken:true};
  let open=0;
  function step(dt){
    closed.broken=!gate||available(gate);
    const intended=closed.broken&&request(gate,x,z);
    open=clamp(open+(intended?1:-1)*dt*3.3,0,1);
    stop.broken=closed.broken&&open>.82;
    return open;
  }
  return {stop,closed,step};
}
