function facadeOptions(){
  const FACADE_COLS = 6, FACADE_ROWS = 12;
  const CHUNK = 32;
  const LOD_NEAR = 70;
  const LOD_MID = 195;
  const CHUNK_VIEW = 230;
  // 近景按画质限制楼数，中景使用整面贴图，天际线共用实例。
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
  /* 窗格选择：lit=false 走暗窗，lit=true 走亮窗；底商走 24-31 的亮橱窗 */
  const WIN_DARK = [0, 1, 2, 3, 4, 5, 6, 7, 52, 53, 54, 55];
  const WIN_LIT_WARM = [8, 9, 10, 11, 32, 33, 34, 35];
  const WIN_LIT_COOL = [12, 13, 14, 15, 36, 37, 38, 39];
  const WIN_SHOP = [56, 57, 58, 59, 26, 27, 28, 29];
  const WIN_LOBBY_WARM = [32, 33, 34, 35, 26, 27, 30, 31];
  const WIN_LOBBY_COOL = [40, 41, 42, 43, 24, 25, 44, 45];
  const WIN_RIBBON_DARK = [16, 18, 20, 22, 48, 49, 50, 51];
  const WIN_RIBBON_LIT = [17, 19, 21, 23, 40, 41, 42, 43];
  return {CHUNK, FACADE_COLS, FACADE_ROWS, PI, TAU, WIN_DARK, WIN_LIT_COOL,
    WIN_LIT_WARM, WIN_LOBBY_COOL, WIN_LOBBY_WARM, WIN_RIBBON_DARK, WIN_RIBBON_LIT, WIN_SHOP,
    detailCap, lodRanges};
}
