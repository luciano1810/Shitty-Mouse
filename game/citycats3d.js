/* 一局只给每个街区、楼层分配一次住猫。活动列表和休眠表移交同一个对象，
   不按玩家位置、视野或损失补猫。老宅和其他建筑沿用各层自己的角色数组。 */
const CITYCATS = (function(){
  'use strict';
  const breeds=Object.keys(CATS), side=18;
  const offsets=[[1,0],[0,1],[-1,0],[0,-1]];
  const key=(x,y)=>x+y*4096;
  const tile=a=>Math.floor(a/TILE);
  const center=a=>(a+.5)*TILE;
  const location=a=>key(tile(a.x),tile(a.y));
  const range=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/TILE;
  const hunters=[1,2,2,3,3,4];
  function huntLimit(p){return hunters[p.level-1];}
  function pressure(p){
    // 一级内只扩大常住猫的索敌范围，不增派猫。二级之前分三次升温。
    const heat=p.region?.heat??p.loss;
    return p.level-1 + Number(heat>=15000) + Number(heat>=70000) + Number(heat>=150000);
  }
  function available(c){
    return !c.dead && !c.onFire && c.stun<=0 && c.slideT<=0 && c.chaos<=0 && c.state!=='lured';
  }
  function chasing(c){return c.hunt && c.state==='chase' && available(c);}

  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),body=new THREE.Sphere();
  function inView(x,y,height){
    const cam=R3.camera;
    if(!cam || !G3.started)return false;
    if(height==null)height=G.inBuilding ? CITYGAME.floorBaseY() :
      G.floor===1 ? FLOOR1_Y : CITY3D.walkHeightAt(x/TILE,y/TILE)||0;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    body.center.set(x/TILE,height+.24,y/TILE);
    body.radius=.85;
    return frustum.intersectsSphere(body);
  }

  // 坐标用米。追逐、道具诱导和外力只受实体和水域限制。
  function forbidden(x,y){
    return !G.inBuilding && !G.floor && CATPLACES.hard(x,y);
  }
  function clearOfEntries(entries,x,y,extra=0){
    return entries.every(p=>{
      if(p.w)return x<p.x || x>=p.x+p.w || y<p.y || y>=p.y+p.h;
      return (x-p.x)**2+(y-p.y)**2>=(p.gap+extra)**2;
    });
  }
  function canPatrol(c,x,y){
    if(c.visit)return false;
    if(G.inBuilding || G.floor)return !!c.entries && clearOfEntries(c.entries,x,y);
    return CATPLACES.outdoor(x,y)>=0;
  }
  function direct(c,x,y,patrol=false){
    if(!lineOfSight(c.x,c.y,x,y))return false;
    if(!patrol && (G.inBuilding || G.floor))return true;
    const steps=Math.max(1,Math.ceil(Math.hypot(x-c.x,y-c.y)/(TILE*.3)));
    for(let i=1;i<=steps;i++){
      const a=(c.x+(x-c.x)*i/steps)/TILE,b=(c.y+(y-c.y)*i/steps)/TILE;
      if(patrol ? !canPatrol(c,a,b) : forbidden(a,b))return false;
    }
    return true;
  }
  function zone(){
    const b=G.inBuilding;
    return b?b.id+':'+b.level:G.floor?'attic':'street';
  }
  function settle(list,area,homeZone,spot,patrol,entries,id){
    const {x,y}=spot,seed=npcHash32('cat:'+area);
    const c=makeCat(id||breeds[seed%breeds.length],x+.5,y+.5,homeZone==='attic'?1:0);
    c.area=area;c.homeZone=homeZone;c.cityHome={x,y};c.entries=entries;
    c.safeX=c.x;c.safeY=c.y;c.roamR=6*TILE;c.ang=npcRng(seed)()*TAU;
    c.patrol=patrol.filter(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<=5);
    list.push(c);
  }
  // 每个地块用固定种子选窝。老宅的两只家猫离玩家初始位置至少六米。
  function resident(area,spots,prefer,id){
    const random=npcRng(npcHash32('cat:'+area));
    let best=null,score=-Infinity;
    for(const p of spots){
      const {x,y}=p;
      if(id && Math.hypot(x-22,y-16)<6)continue;
      const value=CATPLACES.outdoor(x+.5,y+.5);
      if(value<0)continue;
      const rank=random()+value-Math.hypot(x-prefer.x,y-prefer.y)*.11;
      if(rank<=score || CONTACT3.aiBlocked(x,y,0) || isBlockedAt(center(x),center(y),15))continue;
      best=p;score=rank;
    }
    if(!best)return;
    const patrol=rectangle(best.x-5,best.y-5,11,11).filter(({x,y})=>
      Math.abs(x-best.x)+Math.abs(y-best.y)<=5 && CATPLACES.outdoor(x+.5,y+.5)>=0 &&
      !CONTACT3.aiBlocked(x,y,0) && !isBlockedAt(center(x),center(y),10));
    settle(G.cats,area,'street',best,patrol,null,id);
  }
  // 住宅楼按地址固定挑选至多一个养猫家庭。门户、楼梯和电梯前要留出通道。
  function household(list,b,level,plan,map){
    rooms.add(list);
    const area=b?b.id+':'+level:'attic';
    const entries=[];
    if(b){
      if(b.airport || plan.program!=='apartment' || plan.work ||
          (b.kind!=='house' && b.kind!=='apartment'))return list;
      const seed=npcHash32('household:'+b.id);
      const homes=b.floors.filter(f=>f.program==='apartment');
      if(seed%3===0 || !homes.length || homes[Math.floor(seed/3)%homes.length]!==b.floors[level])return list;
      for(const p of [plan.spawn,plan.elevator?.approach,plan.stairs?.approach]){
        if(p)entries.push({x:p.x/TILE,y:p.y/TILE,gap:1.45});
      }
      for(const core of [plan.elevator,plan.stairs]){
        if(core)entries.push({x:plan.x0+core.gx,y:plan.y0+core.gy,w:core.w,h:core.h+1});
      }
      for(const p of plan.doors)entries.push({x:p.x,y:p.y,gap:.85});
    }else entries.push({x:HX(3)+.5,y:HY(13),gap:2});
    const free=map.free.filter(({x,y})=>clearOfEntries(entries,x+.5,y+.5) &&
      (plan ? !CONTACT3.roomBlocked(plan,x+.5,y+.5,.32) :
        !CONTACT3.aiBlocked(x,y,1) && !isBlockedAt(center(x),center(y),13)));
    const spots=free.filter(p=>clearOfEntries(entries,p.x+.5,p.y+.5,.55));
    if(spots.length)settle(list,area,area,spots[npcHash32(area)%spots.length],free,entries);
    return list;
  }
  function rectangle(x0,y0,w,h,skipOld=false){
    const spots=[];
    for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
      if(skipOld && x>=0 && y>=0 && x<CITY3D.LEGACY.w && y<CITY3D.LEGACY.h)continue;
      spots.push({x,y});
    }
    return spots;
  }
  const districts=new Set(),sleeping=new Map();
  let run,grid,origin,refresh,wave,routes,unitRoutes,rooms,streetOrigin,lastForbidden=false;
  function sleep(c){
    const k=key(Math.floor(c.x/TILE/side),Math.floor(c.y/TILE/side));
    if(!sleeping.has(k))sleeping.set(k,[]);
    sleeping.get(k).push(c);
  }
  function firstVisit(id){
    if(districts.has(id))return false;
    districts.add(id);
    return true;
  }
  function cityIsland(i,j){
    return [i*side,(i+1)*side-1].some(x=>[j*side,(j+1)*side-1].some(z=>CITY3D.site?.sanctuary(x,z)));
  }
  function streets(){
    if(streetOrigin && range(streetOrigin,rat)<4)return;
    streetOrigin={x:rat.x,y:rat.y};
    const x=rat.x/TILE,y=rat.y/TILE;
    // 模型在 32 米内显示。越过显示范围前唤醒，远离后按实际位置休眠。
    for(let k=G.cats.length-1;k>=0;k--){
      const c=G.cats[k];
      if(range(c,rat)<=56)continue;
      G.cats.splice(k,1);
      if(!c.dead)sleep(c);
    }
    for(let i=Math.floor((x-40)/side);i<=Math.floor((x+40)/side);i++){
      for(let j=Math.floor((y-40)/side);j<=Math.floor((y+40)/side);j++){
        const k=key(i,j),group=sleeping.get(k);
        if(group){G.cats.push(...group);sleeping.delete(k);}
        const area='street:'+i+','+j;
        if(!firstVisit(area))continue;
        // Smaller, fixed territories on Cat Island. The same resident
        // objects sleep and wake with the normal 18 m street buckets.
        if(cityIsland(i,j)){
          const size=j*side>=CITY3D.site.offshore.land-30&&Math.abs((i+.5)*side-CITY3D.site.offshore.x)<24?3:6;
          for(let u=0;u<side;u+=size)for(let v=0;v<side;v+=size){
            const left=i*side+u,top=j*side+v;
            resident(area+':'+u+','+v,rectangle(left,top,size,size,true),{x:left+size/2,y:top+size/2});
          }
          continue;
        }
        const spots=rectangle(i*side,j*side,side,side,true);
        resident(area,spots,{x:i*side+side/2,y:j*side+side/2});
      }
    }
    // 老城按实际路口分隔，出生屋的两只家猫分别住在卧室和厨房。
    for(const [a,b] of CITY.blocksX)for(const [u,v] of CITY.blocksY){
      if(x<a-40 || x>b+40 || y<u-40 || y>v+40 || !firstVisit('old:'+a+','+u))continue;
      if(a===HOUSE.dx && u===HOUSE.dy){
        resident('home:bed',rectangle(HX(1),HY(1),11,7),{x:11,y:10},'kitten');
        resident('home:kitchen',rectangle(HX(13),HY(1),12,7),{x:24,y:8},'orange');
      }else resident('old:'+a+','+u,rectangle(a,u,b-a+1,v-u+1),{x:(a+b)/2,y:(u+v)/2});
    }
  }
  function ensureRun(){
    if(run!==G.pursuit){
      run=G.pursuit;districts.clear();sleeping.clear();rooms=new WeakSet();
      streetOrigin=grid=origin=null;refresh=0;
    }
  }
  function preview(building,level,plan,map){
    ensureRun();
    return household([],building,level,plan,map);
  }
  function ensureArea(){
    ensureRun();
    if(!G.inBuilding && G.floor===0){streets();return;}
    if(rooms.has(G.cats))return;
    const b=G.inBuilding && CITYGAME.current();
    if(G.inBuilding && !b)return;
    household(G.cats,b?.building,b?.level,b?.plan,MAP[G.floor]);
  }
  function take(radius,filter){
    const list=G.cats.filter(c=>c.floor===G.floor && chasing(c) && range(c,rat)<=radius && (!filter || filter(c)) &&
      direct(c,rat.x,rat.y)).sort((a,b)=>range(a,rat)-range(b,rat)).slice(0,huntLimit(G.pursuit));
    for(const c of list)G.cats.splice(G.cats.indexOf(c),1);
    return list;
  }
  function arrive(c){
    if(c.dead)return;
    c.floor=G.floor;
    // 跨层跟随只记本次落脚点，原窝和巡逻地盘始终不变。
    c.visit=c.homeZone===zone()?null:{x:c.x,y:c.y};
    c.returning=false;c.displaced=!c.visit;c.safeX=c.x;c.safeY=c.y;
    c.path=[];c.pathT=0;c.stuck=0;
    c.deckY=undefined;c.hunt=c.hunt && available(c);c.state=c.hunt?'chase':'patrol';
    c.vx=c.vy=0;
    if(!G.cats.includes(c))G.cats.push(c);
    refresh=0;
  }
  const floors=new WeakMap();
  function changeFloor(from,to){
    let saved=floors.get(G.pursuit);
    if(!saved)floors.set(G.pursuit,saved=[]);
    saved[from]=G.cats;
    G.cats=saved[to] || [];
    streetOrigin=null;refresh=0;
  }

  // 只有猫不能走的地面才需要为人另算一份路径。
  function explore(cats, maxSteps=26){
    const start={x:tile(rat.x),y:tile(rat.y),steps:0};
    const paths=new Map();
    if(cats && forbidden(rat.x/TILE,rat.y/TILE))return paths;
    if(cats)unitRoutes=paths;
    const q=[start];
    paths.set(location(rat),start);
    for(let i=0;i<q.length;i++){
      const a=q[i];
      if(a.steps>=maxSteps)continue;
      for(const [dx,dy] of offsets){
        const x=a.x+dx,y=a.y+dy,k=key(x,y);
        if(paths.has(k) || isBlockedTile(x,y) || CONTACT3.aiBlocked(x,y,G.floor))continue;
        if(cats && forbidden(x+.5,y+.5)){unitRoutes=null;continue;}
        const cell={x,y,steps:a.steps+1,prev:a};
        paths.set(k,cell);q.push(cell);
      }
    }
    return paths;
  }
  function route(a,paths){
    if(paths===undefined)paths=routes??=explore(true);
    const path=[];
    for(let b=paths?.get(location(a))?.prev;b;b=b.prev)path.push({x:center(b.x),y:center(b.y)});
    return path;
  }
  function humanRoute(a){
    return route(a,unitRoutes??=explore(false));
  }
  function assign(){
    unitRoutes=null;
    const earlyGrace=typeof TideStory!=='undefined'&&TideStory.isEarlyQuestGrace&&TideStory.isEarlyQuestGrace();
    const ready=[],reach=earlyGrace?6.5:(13+wave+(G.noise>35?2:0));
    const maxHome=earlyGrace?10:(21+wave);
    let anyCandidate=false;
    for(let i=0;i<G.cats.length;i++){
      const c=G.cats[i];
      if(available(c) && range(c.visit||c.home,rat)<=maxHome && range(c,rat)<=reach+4){
        anyCandidate=true; break;
      }
    }
    routes=anyCandidate?explore(true,Math.min(26,Math.ceil(reach)+2)):null;
    lastForbidden=forbidden(rat.x/TILE,rat.y/TILE);
    for(const c of G.cats){
      const d=routes?.get(location(c))?.steps;
      if(available(c) && d<=reach && range(c.visit||c.home,rat)<=maxHome){
        ready.push({c,steps:d-(c.hunt?2:0)-(earlyGrace?0:(Senses.sees(c,range(c,rat)*TILE)?6:0))});
      }
      c.hunt=false;
    }
    ready.sort((a,b)=>a.steps-b.steps);
    const lim=earlyGrace?Math.min(1,huntLimit(run)):huntLimit(run);
    for(const {c} of ready.slice(0,lim))c.hunt=true;
    for(const c of G.cats){
      if(!c.hunt && c.state==='chase'){
        c.state='patrol';c.path=[];c.pathT=c.lost=c.alert=0;
      }
    }
  }
  // 只有离开原地盘的真实移动才允许沿路折返。走失的猫不能在另一层另设新窝。
  function needsReturn(c){
    const d=range(c,c.home);
    if(c.displaced && d<=1 && canPatrol(c,c.x/TILE,c.y/TILE))c.displaced=false;
    return c.displaced || d>(c.returning?1:c.roamR/TILE);
  }
  function homePath(c){
    const avoid=c.displaced?forbidden:(x,y)=>!canPatrol(c,x,y);
    return findPath(c.x,c.y,c.home.x,c.home.y,G.floor,false,avoid)||[];
  }
  // 自发疯跑、让路和惯性也要守住边界。道具、扑追和撞击允许越区，水面始终不可走。
  function finishMoves(){
    for(let i=G.cats.length-1;i>=0;i--){
      const c=G.cats[i];
      if(c.dead && c.deadT<=0 && !inView(c.x,c.y)){G.cats.splice(i,1);continue;}
      if(c.x===c.safeX && c.y===c.safeY)continue;
      const forced=c.forcedStep || c.avoidingFire || c.launched || c.slideT>0 || c.stun>0 || c.onFire;
      const wild=c.chaos>0 && !c.spicy;
      const driven=forced || !wild && (c.state==='chase' || c.state==='lured' && !c.laser);
      const routine=!driven && (wild || !c.returning || !c.displaced);
      if(forbidden(c.x/TILE,c.y/TILE) || routine && !canPatrol(c,c.x/TILE,c.y/TILE)){
        c.x=c.safeX;c.y=c.safeY;c.vx=c.vy=c.slideT=0;c.path=[];c.pathT=0;
        if(wild)c.ang+=Math.PI*.8;
        if(c.launched)c.launched.vx=c.launched.vy=0;
      }else if(driven && !c.visit)c.displaced=true;
      c.safeX=c.x;c.safeY=c.y;
    }
  }
  function update(){
    ensureArea();
    const next=pressure(run);
    const inSewer = typeof TideSewer!=='undefined' && TideSewer.active();
    if(inSewer && routes){ routes=null; }
    if(!inSewer && !G.inPipe && !G.inHole && !G3.catchState() && rat.hidden<=0 &&
        (grid!==MAP[G.floor].grid || next!==wave || G.t>=refresh || range(rat,origin)>4 ||
         forbidden(rat.x/TILE,rat.y/TILE)!==lastForbidden)){
      origin={x:rat.x,y:rat.y};
      grid=MAP[G.floor].grid;wave=next;refresh=G.t+.32;
      assign();
    }
    run.nearCats=0;
    for(const c of G.cats)if(!c.dead && c.floor===G.floor && range(c,rat)<=16)run.nearCats++;
  }
  return {update,ensureArea,preview,finishMoves,needsReturn,homePath,route,humanRoute,inView,direct,forbidden,pressure,huntLimit,chasing,take,arrive,changeFloor};
})();
