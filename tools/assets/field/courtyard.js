// views seedbed-close=12 seedbed-low=10 seedbed-approach=10
// 用实际院子里可搜索的物主定位。木沿、土面和叶丛共享同一套世界坐标。
routes.seedbed=view=>{
  const box=MAP[0].objs.find(o=>o.kind==='garden'&&o.src==='garden');
  const {x,z}=fixtureCenter(box);
  CITYGAME.goto(x-.5,z+.5);
  Object.assign(rat,{x:(x+.32)*TILE,y:(z+.89)*TILE,jumpY:0,vx:0,vy:0,inv:80});
  if(view==='close')look([x+.16,1.26,z+1.63],[x,.375,z],40);
  else if(view==='low')look([x+1.32,.58,z+1.69],[x,.35,z],37);
  else look([x-.65,1.37,z+2.42],[x-.25,.42,z],49);
  report=()=>{
    const source=SOURCES.find(s=>s.obj===box);
    const at=(u,v)=>CONTACT3.fixtureSupportAt(x+u,z+v,0,.82,-1);
    const rim=at(0,.41),earth=at(0,0);
    note('planter',{x,z,rim:rim?.top,soil:earth?.top,source:source?.label});
    check(source&&ItemStore.searchable(source),'missing garden search');
    check(rim?.platform===box&&Math.abs(rim.top-.376)<.002,'timber rim');
    for(const dx of [-.58,0,.58])for(const dz of [-.15,0,.15]){
      const hit=at(dx,dz);
      check(hit?.platform===box&&Math.abs(hit.top-.336)<.002,'invalid planting surface');
    }
    check(CONTACT3.bounds(box).high<.38,'flowers block movement');
  };
};
