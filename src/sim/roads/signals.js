// 同一相位控制停止线和灯泡。失灵时车辆沿用无信号让行规则，灯面熄灭。
const RoadSignals = {
  cycle:16,
  controlled(node){return node.airportSignal||node.edges.length>=3;},
  rush(node,planRush){
    return planRush&&!node.airportSignal&&node.edges.some(e=>e._hot);
  },
  indication(time,node,vertical,rush=false){
    if(node.signalBroken)return -1;
    const phase=CityMath.wrap(time+node.sigOff,rush?20:this.cycle);
    const change=rush?9:8;
    if(vertical)return phase<(rush?7.2:7.4)?2:phase<change?1:0;
    return phase<change?0:phase<(rush?16.2:15.4)?2:1;
  },
  green(time,node,vertical,rush=false){
    return node.signalBroken||this.indication(time,node,vertical,rush)===2;
  }
};
