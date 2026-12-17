/* 街面岗位用米。先在地图设施旁划定执勤范围，再按需检查附近实物，
   不根据玩家朝向、警戒等级或查询顺序补设岗位。 */
const PATROL_POSTS=(()=>{
  'use strict';
  const city=CITY3D,old=city.LEGACY;
  const publicGround=new Set(['y','c','z','a','=']);
  const publicLots=new Set(['plaza','steps','art','pocketpark','communitygarden',
    'setbackgarden','market','nightmarket','tempmarket','fishmarket','cafe','newsstands']);
  const legacyClosed=new Uint8Array(old.w*old.h);
  const oldLots=[];
  for(let row=0;row<CITY.blocksY.length;row++)for(let col=0;col<CITY.blocksX.length;col++){
    const [x0,x1]=CITY.blocksX[col],[z0,z1]=CITY.blocksY[row],kind=LOT_PLAN[row][col];
    oldLots.push({x0,x1,z0,z1,kind});
    if(kind==='park' || kind==='square')continue;
    // 老宅连院子一起保留。其余街区沿街一格是公共人行道。
    const inset=kind==='house' || kind==='construction'?0:1;
    for(let z=z0+inset;z<=z1-inset;z++)
      legacyClosed.fill(1,z*old.w+x0+inset,z*old.w+x1+1-inset);
  }
  // 地下线不占用道路，但站口的直梯井、下行楼梯不能当作街面跨过去。
  const shafts=new Set(),stride=city.COLS+128;
  for(const hub of city.stations){
    const p=city.entryPoint(hub,0,3.5),cx=Math.floor(p.x),cz=Math.floor(p.z);
    for(let j=cz-6;j<=cz+6;j++)for(let i=cx-6;i<=cx+6;i++){
      const {a,b}=city.entryLocal(hub,i+.5,j+.5);
      if(Math.abs(a)<1.9 && (Math.abs(b)<1.75 || b>2.6 && b<8.6))shafts.add(j*stride+i);
    }
  }

  // 追逐和回岗可穿过普通街道。不能从被打穿的墙进入旧宅、商场或货场。
  function walkable(x,z){
    if(G.inBuilding || G.floor || !MAP.ground.grid || city.site?.sanctuary(x,z))return false;
    const i=Math.floor(x),j=Math.floor(z);
    const ch=i<0 || j<0 ? city.fringe.cell(i,j) : MAP.ground.grid[j]?.[i];
    if(!publicGround.has(ch) || shafts.has(j*stride+i) || city.site?.airfield(x,z))return false;
    if(i>=0 && j>=0 && i<old.w && j<old.h){
      if(legacyClosed[j*old.w+i])return false;
    }else{
      const lot=city.fillAt(i,j);
      if((lot && !publicLots.has(lot.kind)) || city.buildingAt(i,j))return false;
    }
    return !(city.bridgeAt(x,z) || city.pierAt(x,z) || city.isTrafficIsland(x,z) ||
      city.overheadAt(x,z) || city.railMarginAt(x,z) || city.railBedAt(x,z) ||
      city.worksite.contains(x,z,1) || city.worksite.access(x,z));
  }
  function flyable(x,z){
    // 机身四周留出净空，防止斜切楼角、越过高架边缘或擦进机场。
    const pad=.78;
    if(!walkable(x,z) || STREET_SPACE.clearway(x,z) || city.site?.airfield(x+4,z+4))return false;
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

  const side=48,reach=40,maxShift=6;
  const gap={police:22,dog:20,drone:36};
  const bins=new Map(),key=(i,j)=>j*128+i;
  function add(role,x,z,area,radius=maxShift){
    x=Math.floor(x)+.5;z=Math.floor(z)+.5;
    if(city.site?.airfield(x,z) || city.worksite.contains(x,z,1))return;
    const a=Math.floor(x/side),b=Math.floor(z/side);
    // 两端都向对方偏移至候选区边缘时，仍保留岗位间距。
    for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
      const group=bins.get(key(i,j));
      if(group)for(const p of group){
        const min=(role===p.role?gap[role]:7)+radius+p.radius;
        if((x-p.x)**2+(z-p.z)**2<min*min)return;
      }
    }
    const k=key(a,b);
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push({id:role+':'+x+','+z,role,x,z,area,radius});
  }
  function index(){
    for(const {x0,x1,z0,z1,kind} of oldLots){
      const x=(x0+x1+1)/2,z=(z0+z1+1)/2;
      if(kind==='park')add('dog',x,z,'公园步道',3);
      // 广场中央有喷泉，取北侧的开阔铺装。
      if(kind==='square')add('drone',x,z-4,'老城广场',3);
      if(kind==='mall' || kind==='supermarket')
        add('police',x0+(x1-x0)/3,z1,kind==='mall'?'商场外街':'超市外街',3);
    }
    // 老城路口没有收录在新城的 intersections 中。
    for(const [x,z] of [[39,23],[76,57],[39,74]])add('police',x,z,'老城街口',3);
    for(const s of city.stations){
      if(s.id==='airport')continue;
      const p=city.entryPoint(s,4,-2);
      if(s.lines.length>1)add('dog',p.x,p.z,'换乘站外');
      else add('police',p.x,p.z,'车站外街');
    }
    for(const b of city.allBuildings){
      const e=b.streetEntrance || b.entrance;
      if(!e || b.airport || b.infill)continue;
      if(b.use==='police')add('police',e.x,e.y,'警局外街');
      else if(b.kind==='warehouse' || ['port','customs','ferry'].includes(b.use))
        add('dog',e.x,e.y,b.kind==='warehouse'?'仓库外围':'港区外围');
      else if(b.kind==='mall' || b.use==='market')add('police',e.x,e.y,'商圈外街');
      else if(b.use==='civic' || b.kind==='civic' && !['health','clinic'].includes(b.use))
        add('police',e.x,e.y,'公共建筑外街');
    }
    for(const f of city.seamPlazas)add('drone',(f.x0+f.x1)/2,(f.y0+f.y1)/2,f.name);
    for(const f of city.fillers){
      if(STREET_SPACE.reservedLot(f))continue;
      const x=f.x0+f.w/2,z=f.y0+f.h/2;
      if(f.kind==='pocketpark')add('dog',x,z,'街心公园');
      if(f.kind==='plaza' && Math.min(f.w,f.h)>=5)add('drone',x,z,'市民广场');
      if(['market','nightmarket','tempmarket','fishmarket'].includes(f.kind))
        add('police',x,f.y1+1,'市集外围');
    }
    // 主岛 outline 包含旧城北、西两侧负坐标海岸，points 仍是旧版边框。
    for(const shore of [...city.landforms,...city.lagoons])
      for(const [x,z] of shore.outline || shore.points)add('drone',x,z,'滨水步道');
    for(const p of city.intersections){
      const kind=city.districtAt(p.x,p.z)?.kind;
      if((kind==='commercial' || kind==='downtown') && p.classes.some(c=>c==='arterial' || c==='street'))
        add('police',p.x,p.z,'商业街口');
    }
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
  let grid,ready;
  function near(x,z){
    if(G.inBuilding || G.floor || !MAP.ground.grid)return [];
    if(grid!==MAP.ground.grid || ready!==CONTACT3.ready){
      bins.clear();grid=MAP.ground.grid;ready=CONTACT3.ready;index();
    }
    const out=[],r=reach+maxShift;
    for(let j=Math.floor((z-r)/side);j<=Math.floor((z+r)/side);j++)
      for(let i=Math.floor((x-r)/side);i<=Math.floor((x+r)/side);i++){
        const group=bins.get(key(i,j));
        if(!group)continue;
        for(const p of group){
          if((x-p.x)**2+(z-p.z)**2>(reach+p.radius)**2)continue;
          if(p.post===undefined)p.post=locate(p);
          const q=p.post;
          if(q && (x-q.x)**2+(z-q.z)**2<=reach*reach)out.push(q);
        }
      }
    return out;
  }
  return {near,allowed,walkable,flyable};
})();
