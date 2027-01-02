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

// views squarejet-low=12 squarejet-rim=16 squarejet-upper=16
routes.squarejet=view=>{
  const fountain=MAP[0].objs.find(o=>o.kind==='fountain'&&!o.fixture);
  const {x,z}=fixtureCenter(fountain);
  CITYGAME.goto(x-.5,z+1.7);
  const r=view==='low'?2.14:view==='rim'?1.25:.27;
  const px=x-r*.6,pz=z+r*.8;
  const support=CONTACT3.fixtureSupportAt(px,pz,0,1.52,-1);
  playerSupport(support);
  Object.assign(rat,{x:px*TILE,y:pz*TILE,ang:.45,vx:0,vy:0,inv:30,jumpVy:0});
  rat.jumpY=support?support.top-WorldManager.playerBase():0;
  if(view==='low')look([x+.48,.94,z+3.84],[x,.73,z],33);
  else if(view==='rim')look([x+.98,1.72,z+3.35],[x,.71,z],37);
  else look([x-2.5,2.47,z+2.21],[x,.73,z],41);
  report=()=>{
    const y=WorldManager.playerBase()+rat.jumpY;
    note('fountain',{x,z,y,platform:rat.onPlatform});
    if(view!=='low')check(rat.onPlatform&&Math.abs(y-(view==='rim'?.455:1.03))<.002,'lost fountain support');
  };
};
