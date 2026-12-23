// 共享门洞只以两台读卡设备与航站楼的实际状态判定通行。
function stationLink(clear,ruined){
  let gate;
  function connect(centre,control,reader){
    gate={centre,control,reader};
  }
  function available(){
    return !!gate && !gate.control.broken && !gate.reader.broken && !ruined();
  }
  function open(v){
    return available() && (v===undefined || Number.isFinite(v) && Math.abs(v-gate.centre)<=clear+.00001);
  }
  return {connect,available,open};
}
