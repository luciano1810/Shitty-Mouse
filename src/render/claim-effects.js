// 使用抵扣后的实际金额。震动和粒子只影响表现。
function presentClaim(key,kind,amount,at){
  // 物损按发生处的世界坐标显示，金额采用抵扣后的实际入账值，并给近身破坏/撞车/滑倒补足打击感微震与粒子。
  if(at){
    const dAt=Math.hypot(at.x-rat.x/TILE,at.z-rat.y/TILE);
    if(dAt<28){
      FX3.text(at.x,at.z,'+¥'+amount.toLocaleString('zh-CN'),'#ffda91',21,at.base??at.y);
    }
    if(dAt<22){
      const prox=Math.pow(1-dAt/22,1.6);
      const heavy=key==='carCrashes'||key==='train'||key==='rail'||(key==='broken'&&kind==='building');
      const crack=key==='wallsBroken'||(key==='broken'&&amount>=600);
      const slip=key==='carSlips'||key==='npcSlips'||key==='catSlips'||key==='ownerSlips';
      if(heavy){
        C3.kick(Math.min(1.05,0.42+0.62*prox),0.26);
        FX3.burst(at.x,at.z,0xffa43b,Math.round(8+10*prox),0.8+0.6*prox);
      }else if(crack){
        C3.kick(Math.min(0.55,0.18+0.34*prox),0.16);
        if(dAt<14)FX3.burst(at.x,at.z,0xffe094,Math.round(5+6*prox),0.45+0.4*prox);
      }else if(slip&&dAt<13){
        C3.kick(0.14+0.14*prox,0.12);
        FX3.burst(at.x,at.z,0xfff2a8,4,0.35);
      }
    }
  }
}
