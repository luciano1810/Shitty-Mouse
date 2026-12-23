// 只有重物第一次硬接触或轻物到达断裂时间才向破坏系统结算。
const LooseDamage=(()=>{
  function stress(o,fromRat){
    // Light shells burst while airborne. Heavier loads split on their first
    // hard contact, with a deadline in case they leave the Jolt island.
    const contact=['bottle','bucket','crate','trolley','shopping','cone'].includes(o.kind);
    const at=G.t+(contact?1.43:.15+(o.id%6)*.028);
    if(o.fracture)o.fracture.fromRat ||= fromRat;
    else o.fracture={at,contact,fromRat};
  }
  function wear(o,speed,impulse,groundHit){
    if(o.family!=='loose'||o.broken||o.fracture||o.kind==='ball'||G.t-o.hit<.16)return;
    let damage=0;
    if(o.kind==='bottle'&&speed>2.9&&impulse>.33)damage=2;
    else if(o.kind==='drum'&&speed>4.1&&impulse>6.5)damage=impulse>9?4:2;
    else if(impulse>(groundHit?5:3.5))damage=impulse>7?2:1;
    if(!damage)return;
    o.hit=G.t;
    return damage;
  }
  function relay(o){
    if(o.charged>G.t)return;
    o.charged=G.t+2.15;o.secondary=true;
  }
  return {stress,wear,relay};
})();
