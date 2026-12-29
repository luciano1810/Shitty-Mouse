function facadeOptions(){
  const CHUNK = 32;
  const LOD_NEAR = 70;
  const LOD_MID = 195;
  const CHUNK_VIEW = 230;
  // 近景按画质限制楼数，中景按楼层和开间划分窗格，天际线共用实例。
  const LOD0_CAP = 10;
  const detailCap=()=>[3,6,LOD0_CAP,14][Graphics.level];
  const lodRanges=(elev=0)=>{
    // 俯视按斜距选档。升高时补回楼顶到相机的高度差，保留近几排楼的退台和设备。
    const bonus=elev>6?Math.min(55,(elev-6)*5)+Math.min(65,Math.max(0,elev-20)*.6):0;
    if(Tide.strictVerify)return [LOD_NEAR,LOD_MID+bonus,CHUNK_VIEW+bonus];
    const lv=Graphics.level;
    const base=[[50,150,180],[62,175,205],[LOD_NEAR,LOD_MID,CHUNK_VIEW],[82,225,255]][lv]||[LOD_NEAR,LOD_MID,CHUNK_VIEW];
    return bonus?[base[0],base[1]+bonus,base[2]+bonus]:base;
  };

  const PI=Math.PI,TAU=2*PI;
  return {CHUNK, PI, TAU, detailCap, lodRanges};
}
