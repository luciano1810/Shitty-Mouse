const EncounterDraw = (() => {
  'use strict';
  function currentTimeOfDay(){
    const h=CityTime.hour;
    if(h>=5&&h<11)return 'morning';
    if(h>=11&&h<15)return 'noon';
    if(h>=15&&h<20)return 'dusk';
    return 'night';
  }
  function pickOutdoorId(specs,outdoorEvts,recentOut,theme){
    const liveIds=new Set(outdoorEvts.map(e=>e.id));
    const wx=G.weather?.type||'clear';
    if(wx==='storm'&&Math.random()<.45){
      const c=['wx_storm_selfie','wx_rain_puddle','wx_rain_delivery_boat'].filter(id=>!liveIds.has(id));
      if(c.length)return c[Math.floor(Math.random()*c.length)];
    }
    if(wx==='rain'&&Math.random()<.42){
      const c=['wx_rain_puddle','wx_rain_delivery_boat'].filter(id=>!liveIds.has(id));
      if(c.length)return c[Math.floor(Math.random()*c.length)];
    }
    if(wx==='fog'&&Math.random()<.45&&!liveIds.has('wx_fog_mimic')){
      return 'wx_fog_mimic';
    }
    if(wx==='clear'&&Math.random()<.16&&!liveIds.has('wx_heat_iceblock')){
      return 'wx_heat_iceblock';
    }
    // 昼夜时段专属奇遇优先加权
    const tod=currentTimeOfDay();
    const timePool=Object.values(specs).filter(s=>s.kind==='time'&&s.timeOfDay===tod&&!liveIds.has(s.id)).map(s=>s.id);
    if(timePool.length&&Math.random()<.32){
      return timePool[Math.floor(Math.random()*timePool.length)];
    }
    const basePool=Object.values(specs).filter(s=>(s.kind==='roving'||s.kind==='street')&&!liveIds.has(s.id)).map(s=>s.id);
    // 叠加本局《今日潮湾头条》主题加权
    const weighted=basePool.slice();
    for(const bid of theme.boost||[]){
      if(specs[bid]&&specs[bid].kind!=='indoor'&&!liveIds.has(bid))weighted.push(bid,bid);
    }
    const fresh=weighted.filter(id=>!recentOut.includes(id));
    const list=fresh.length?fresh:(weighted.length?weighted:basePool);
    if(!list.length)return 'roving_sprinkler';
    const picked=list[Math.floor(Math.random()*list.length)];
    recentOut.push(picked);
    if(recentOut.length>10)recentOut.shift();
    return picked;
  }

  return {currentTimeOfDay, pickOutdoorId};
})();
