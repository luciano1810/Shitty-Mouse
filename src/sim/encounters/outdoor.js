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
    const weather=Object.values(specs).filter(s=>s.kind==='weather'&&s.weather.includes(wx)&&!liveIds.has(s.id));
    const weatherChance={storm:.45,rain:.42,fog:.45,clear:.16};
    if(weather.length&&Math.random()<weatherChance[wx]){
      return weather.length===1?weather[0].id:pick(weather).id;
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
      // 主题加权只能提高当下合格项的概率，不能把夜间或雷暴现场塞进晴天早晨。
      if(basePool.includes(bid)||timePool.includes(bid)||weather.some(s=>s.id===bid))weighted.push(bid,bid);
    }
    const fresh=weighted.filter(id=>!recentOut.includes(id));
    return pick(fresh.length?fresh:weighted);
  }

  return {currentTimeOfDay, pickOutdoorId};
})();
