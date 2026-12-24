// 乘员仍是原 NPC。座位在移动空间内，换乘时只交接位移，不替换人物或重置行为。
const Passengers=(()=>{
  function board(n,vehicle,seat){
    n.vehicleSeat={vehicle,seat};
  }
  function leave(n){
    n.vehicleSeat=null;
    n.seatMix=0;
  }
  function riding(n){
    return n.vehicleSeat?.vehicle;
  }
  return {board,leave,riding,seatedHip:.52};
})();
