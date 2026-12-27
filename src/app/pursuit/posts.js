const PATROL_POSTS=(()=>{
  'use strict';
  const {walkable,near:nearby,maxShift}=planPatrolPosts();
  const city=CITY3D;
  function flyable(x,z){
    // 机身四周留出净空，防止斜切楼角、越过高架边缘或擦进机场。
    const pad=.78;
    if(!walkable(x,z) || STREET_SPACE.clearway(x,z) || city.site.airfield(x+4,z+4))return false;
    for(let j=Math.floor(z-pad);j<=Math.floor(z+pad);j++)
      for(let i=Math.floor(x-pad);i<=Math.floor(x+pad);i++){
        if(!walkable(i+.5,j+.5) || STREET_SPACE.clearway(i+.5,j+.5))return false;
      }
    return !CONTACT3.ready || CONTACT3.airClear(x,z);
  }
  function allowed(role,x,z){
    // 复用街面净空规则，排除实际车道、门扇、站口楼梯及临街泊位。
    if(!walkable(x,z) || CATPLACES.outdoor(x,z)<0)return false;
    if(role==='drone')return flyable(x,z);
    if(role!=='police' && role!=='dog')return false;
    return !CONTACT3.ready || (!CONTACT3.aiBlocked(Math.floor(x),Math.floor(z),0) &&
      !CONTACT3.blocked(x*TILE,z*TILE,role==='dog'?24:15,0,role==='police'?1.85:1));
  }
  const offsets=[],adjacent=[[1,0],[0,1],[-1,0],[0,-1]];
  for(let j=-maxShift;j<=maxShift;j++)for(let i=-maxShift;i<=maxShift;i++){
    const d=i*i+j*j;
    if(d<=maxShift*maxShift)offsets.push({i,j,d});
  }
  offsets.sort((a,b)=>a.d-b.d);
  // 每个岗位只规划一次。优先沿街直走，走不通再拐弯，回程重走原路。
  function patrolRoute(role,x,z){
    let best=[];
    const limit=role==='dog'?11:9;
    for(let start=0;start<4;start++){
      const route=[{x:x*TILE,y:z*TILE}];
      let dir=start;
      while(route.length<=limit){
        const prev=route[route.length-1];
        let next=null;
        for(const turn of route.length===1?[0]:[0,1,3]){
          const heading=(dir+turn)%4,[dx,dz]=adjacent[heading];
          const a=prev.x+dx*TILE,b=prev.y+dz*TILE;
          if(route.some(q=>q.x===a && q.y===b) || !allowed(role,a/TILE,b/TILE))continue;
          if(isBlockedAt(a,b,12) || isBlockedAt((prev.x+a)/2,(prev.y+b)/2,12) ||
             (CONTACT3.ready && CONTACT3.blocked((prev.x+a)/2,(prev.y+b)/2,role==='dog'?18:13,0,role==='police'?1.85:1)) ||
             !lineOfSight(prev.x,prev.y,a,b))continue;
          next={x:a,y:b};dir=heading;break;
        }
        if(!next)break;
        route.push(next);
      }
      if(route.length>best.length)best=route;
      if(best.length>limit)break;
    }
    return best;
  }
  function locate(p){
    const {id,role,area}=p;
    let fallback=null;
    for(const {i,j,d} of offsets){
      if(d>p.radius*p.radius)break;
      const x=p.x+i,z=p.z+j;
      if(!allowed(role,x,z))continue;
      let exits=0;
      for(const [dx,dz] of adjacent){
        const a=x+dx,b=z+dz;
        if(role==='drone'?flyable(a,b):walkable(a,b) &&
           (!CONTACT3.ready || !CONTACT3.aiBlocked(Math.floor(a),Math.floor(b),0)))exits++;
      }
      if(role==='drone'){
        if(exits>=3)return {id,role,x,z,area};
      }else if(exits>=2){
        const route=patrolRoute(role,x,z);
        if(route.length>=5)return {id,role,x,z,area,route};
        if(route.length>(fallback?.route.length||1))fallback={id,role,x,z,area,route};
      }
    }
    return fallback;
  }
  // 随车警员的归岗点和整段巡线都按街面警岗选址，避开车道、车库出口和门洞。
  function roadside(id,x,z){
    return locate({id,role:'police',x:Math.floor(x)+.5,z:Math.floor(z)+.5,radius:maxShift});
  }
  let grid,ready,posts;
  function post(site){
    if(!posts.has(site))posts.set(site,locate(site));
    return posts.get(site);
  }
  function near(x,z){
    if(G.inBuilding || G.floor || !MAP.ground.grid)return [];
    if(grid!==MAP.ground.grid || ready!==CONTACT3.ready){
      grid=MAP.ground.grid;ready=CONTACT3.ready;
      posts=new Map();
    }
    return nearby(x,z,post);
  }
  return {near,allowed,walkable,flyable,roadside};
})();
