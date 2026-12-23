// 热度独立于账本。跨区只共享升警，不复制目击点和本区的连续作案时间。
const RegionalHeat=(()=>{
  const {tiers}=PursuitRules;
  const seconds=[0,0,15,20,25,30,35];
  function publish(p){
    const r=p.region;
    p.level=r.level;p.tier=tiers[r.level-1];p.next=tiers[r.level]||null;
  }
  function add(r,amount,indirect,key,now){
    const direct=!indirect&&['broken','wallsBroken','carCrashes','train','rail'].includes(key);
    const repeat=direct&&now-r.lastCrime<8;
    if(direct)r.lastCrime=now;
    const before=r.level;
    r.heat+=Math.round(amount*(repeat?1.5:1));
    let level=before;
    while(tiers[level]?.min<=r.heat)level++;
    return {direct,before,level};
  }
  function advance(p,dt,now){
    if(!dt)return;
    for(const r of p.regions.values()){
      if(r.memory<=now)r.peak=r.level;
      if(r.level===1||r.seen||r.level<=3&&r.floorUntil>now)continue;
      r.quiet+=dt*(r===p.region?1:.75);
      while(r.level>1&&r.quiet+1e-8>=seconds[r.level]){
        r.quiet=Math.max(0,r.quiet-seconds[r.level]);
        r.level--;
        r.heat=tiers[r.level-1].min;
        r.memory=now+30;
        if(r===p.region)publish(p);
      }
    }
  }
  return {publish,add,advance};
})();
