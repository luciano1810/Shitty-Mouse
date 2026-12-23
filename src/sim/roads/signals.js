// 接机环线和普通车道共享相位，也共享同一个损坏标记。
const RoadSignals = {
  cycle: 16,
  green(time, node, vertical, rush = false) {
    if (node.signalBroken) return true;
    const phase = CityMath.wrap(time + node.sigOff, rush ? 20 : this.cycle);
    if (vertical) return phase < (rush ? 7.2 : 7.4);
    return rush ? phase >= 9 && phase < 16.2 : phase >= 8 && phase < 15.4;
  }
};
