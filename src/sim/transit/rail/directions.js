// 站序固定，只缓存候选行程。每次导乘按本局运营、实体站台和出入口状态筛选。
function railDirections({hubs,lines,hubOf,levelFor,platforms},running){
  const entrancesClosed=hub=>hub._entryRuined&&(!hub.branches||Object.values(hub.branches).every(e=>e._entryRuined));
  const hubRuined=hub=>!!hub&&(entrancesClosed(hub)||platforms(hub).every(s=>s._ruined));
  const serves=(hub,id)=>running(id)&&!levelFor(hub,id)._ruined;
  const available=hub=>hub.lines.filter(id=>serves(hub,id)).map(id=>lines.get(id));
  function served(st){
    const hub=hubOf(st);
    return !hubRuined(hub)&&hub.lines.some(id=>serves(hub,id));
  }
  function canTransfer(hub,from,to){
    // 共用站台和中央站的付费区直梯不经过街面入口。
    return !hub._entryRuined||hub.id==='central'||levelFor(hub,from)===levelFor(hub,to);
  }
  function transfers(hub,line){
    return available(hub).filter(l=>l!==line&&canTransfer(hub,line.id,l.id));
  }
  const choices=new Map();
  function itineraries(start,end){
    const key=start.id+'>'+end.id;
    if(choices.has(key))return choices.get(key);
    const options=[];
    function visit(hub,legs,count){
      for(const id of hub.lines){
        if(legs.some(l=>l.line.id===id))continue;
        const line=lines.get(id),chain=line.stations;
        const from=chain.findIndex(st=>st.hubId===hub.id);
        for(let i=0;i<chain.length;i++){
          const to=hubOf(chain[i]);
          if(i===from||legs.some(l=>l.from===to)||to!==end&&to.lines.length===1)continue;
          const stops=Math.abs(i-from);
          const path=legs.concat({line,from:hub,to,stops});
          if(to===end)options.push({legs:path,count:count+stops});
          else visit(to,path,count+stops);
        }
      }
    }
    visit(start,[],0);
    options.sort((a,b)=>a.legs.length-b.legs.length||a.count-b.count);
    choices.set(key,options);
    return options;
  }
  function route(from,to,inside=false){
    const start=hubs.get(from),end=hubs.get(to);
    if(!inside&&hubRuined(start)||hubRuined(end))return null;
    const trip=itineraries(start,end).find(({legs})=>legs.every((leg,i)=>
      serves(leg.from,leg.line.id)&&!levelFor(leg.to,leg.line.id)._ruined&&
      (!i||canTransfer(leg.from,legs[i-1].line.id,leg.line.id))));
    return trip?.legs||null;
  }
  return {hubRuined,available,served,transfers,route};
}
