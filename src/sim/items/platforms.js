// 平台和家具按同样的边缘余量与落地条件承接跳跃，保留从下方跃上的空间。
const ItemPlatforms=(()=>{
  const canLand=(y,vy,top)=>y>=top-.18&&(vy<=.6||y>=top-.06);
  function supports(x,z,y,vy,cx,cz,hw,hd,top){
    return Math.abs(x-cx)<=hw+.14&&Math.abs(z-cz)<=hd+.14&&canLand(y,vy,top);
  }
  function place(def,wx,wz,yaw,baseY){
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    return def.platforms.map(([lx, lz, hw, hd, topY, coverUnder]) => {
      const px = wx + lx * cos + lz * sin;
      const pz = wz - lx * sin + lz * cos;
      const effHw = Math.abs(hw * cos) + Math.abs(hd * sin);
      const effHd = Math.abs(hw * sin) + Math.abs(hd * cos);
      return { x: px, z: pz, hw: effHw, hd: effHd, top: topY, base: baseY, coverUnder };
    });
  }
  function supportAt(stalls,wx,wz,baseY,curJumpY,jumpVy){
    let best = null;
    for (const vig of stalls.values()) {
      if (Math.abs(vig.wx - wx) > 2.6 || Math.abs(vig.wz - wz) > 2.6) continue;
      for (const pl of vig.platforms) {
        const top=pl.top+pl.base-baseY;
        if(top<=.1||best&&top<=best.top)continue;
        if(supports(wx,wz,curJumpY,jumpVy,pl.x,pl.z,pl.hw,pl.hd,top)){
          best={top,moving:false,car:null,platform:pl,stallKey:vig.key};
        }
      }
    }
    return best;
  }
  return {canLand,supports,place,supportAt};
})();
