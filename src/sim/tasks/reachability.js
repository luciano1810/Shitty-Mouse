// 图纸只提供几何。本局损毁和可用入口决定能否到达，临时关门与模型缓存不参与。
function storyConnectivity(query){
  'use strict';
  const cache=new Map();
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  let run;

  function walkable(b,plan,x,z,fd){
    if(x<plan.x0||z<plan.y0||x>plan.x1||z>plan.y1||fd?.gap(x,z))return false;
    const ch=plan.grid[z-plan.y0][x-plan.x0];
    if(!ch||ch==='V')return false;
    if(ch==='#')return query.wallOpen(b,plan.level,x,z,fd);
    if(ch==='X'){
      for(let i=0;i<plan.objs.length;i++){
        const o=plan.objs[i];
        if(!o||o.solid===false||x<o.x||x>=o.x+(o.w||1)||z<o.y||z>=o.y+(o.h||1))continue;
        if(!query.objBroken(plan,o,i,fd))return false;
      }
    }
    return true;
  }

  function reachable(b,level,tx,tz,radius=query.reach){
    if(!b?.floors[level]||BuildingDamage.ruined(b.id)||BuildingDamage.floor(b.id,level)?.lost(tx,tz))return false;
    const current=query.run();
    if(current!==run){
      cache.clear();
      run=current;
    }
    const inside=query.playerInside(b.id);
    const access=b.airport?query.terminalAccess():null;
    const cell=inside?inside.level+':'+Math.floor(inside.x)+','+Math.floor(inside.z):'out';
    const k=[b.id,level,tx,tz,radius,BuildingDamage.states.get(b.id)?.revision||0,
      query.assetRev(),cell,access?.curb,access?.station].join('|');
    if(!cache.has(k)){
      if(cache.size>=256)cache.clear();
      // 二楼的任务先从街道和本层查找。仅在损毁后可能要从高层绕行时才展开整座塔。
      const extent=level+1;
      const near=b.skyline&&extent<b.floors.length&&search(b,level,tx,tz,radius,inside,access,extent);
      cache.set(k,near||search(b,level,tx,tz,radius,inside,access));
    }
    return cache.get(k);
  }

  function search(b,targetLevel,tx,tz,radius,inside,access,count=b.floors.length){
    const plans=Array.from({length:count},(_,lv)=>query.plan(b,lv));
    const floors=plans.map(p=>BuildingDamage.floor(b.id,p.level));
    const visited=plans.map(p=>new Uint8Array(p.w*p.h));
    const queue=[];
    function add(lv,x,z){
      const p=plans[lv],i=(z-p.y0)*p.w+x-p.x0;
      if(visited[lv][i]||!walkable(b,p,x,z,floors[lv]))return;
      visited[lv][i]=1;
      queue.push([lv,x,z]);
    }
    const street=b.streetLevel||0,entry=plans[street];
    if(!b.airport&&entry.spawn)add(street,Math.floor(entry.spawn.x/query.tile),Math.floor(entry.spawn.y/query.tile));
    for(const h of query.breaches(b.id)){
      const x=Math.floor(h.x),z=Math.floor(h.z);
      add(street,x,z);
      if(h.leanX!=null)add(street,Math.floor(h.cx-h.nx*.72),Math.floor(h.cz-h.nz*.72));
      else if(h.nx||h.nz)add(street,x-h.nx,z-h.nz);
    }
    for(const e of query.specialEntries(b,entry,access))add(e.level,e.x,e.z);
    if(inside&&inside.level<count)add(inside.level,Math.floor(inside.x),Math.floor(inside.z));

    // 楼梯的入口和出口位于不同的梯跑。电梯在门口任一有支撑的格子都能进出。
    const links=plans.map(()=>[]);
    function connect(from,to,shaft,dir){
      if(!BuildingDamage.aligned(plans[from],plans[to],shaft))return;
      const a=BuildingDamage.landing(plans[from],shaft,dir);
      const b=BuildingDamage.landing(plans[to],shaft,-dir);
      if(a&&b)links[from].push({a,b,to});
    }
    const landingCell=([x,z])=>({left:Math.floor(x),right:Math.floor(x),z:Math.floor(z)});
    const stops=[];
    for(const p of plans){
      const lv=p.level;
      // 两层图纸共用同一梯段。只在下层登记一次，双向均由原队列检查落脚格。
      for(const g of p.galleryFlights||[]){
        if(g.lower!==lv||!BuildingDamage.flightOpen(b.id,g))continue;
        const below=landingCell(g.entry),above=landingCell(g.door);
        const to=g.upper??lv+1;
        links[lv].push({a:below,b:above,to});
        links[to].push({a:above,b:below,to:lv});
      }
      if(p.elevator&&b.floors[lv].enterable!==false)stops[lv]=BuildingDamage.landing(p,'elevator');
      if(!lv)continue;
      // 白帆之门有两套独立梯井。南翼电梯也可跨越受损的楼梯。
      if(p.skyElevators?.[1]){
        const landing=q=>BuildingDamage.landing({...q,elevator:q.skyElevators[1]},'elevator');
        const a=landing(p);
        if(a)for(let to=0;to<lv;to++){
          if(!BuildingDamage.aligned(p,plans[to],'arrivalStairs'))continue;
          const dest=landing(plans[to]);
          if(dest){
            links[lv].push({a,b:dest,to});
            links[to].push({a:dest,b:a,to:lv});
          }
        }
      }
      connect(lv-1,lv,'stairs',1);
      connect(lv,lv-1,'stairs',-1);
      if(p.arrivalStairs)connect(lv,lv-1,'arrivalStairs',-1);
      if(p.arrivalStairs?.axis!=null||p.skyline&&p.arrivalStairs)connect(lv-1,lv,'arrivalStairs',1);
    }
    // 第一次抵达电梯即可展开全部停靠层，避免每层两两连边。
    const at=(p,x,z)=>p&&z===p.z&&x>=p.left&&x<=p.right;
    function exit(lv,p){
      for(let x=p.left;x<=p.right;x++)add(lv,x,p.z);
    }
    let usedLift=false;
    const gx=Math.floor(tx),gz=Math.floor(tz);
    for(let i=0;i<queue.length;i++){
      const [lv,x,z]=queue[i],p=plans[lv];
      if(lv===targetLevel&&Math.hypot(x+.5-tx,z+.5-tz)<=radius&&
         query.targetOpen(b,p,lv,x,z,gx,gz,floors[lv]))return true;
      for(const [dx,dz] of dirs){
        const nx=x+dx,nz=z+dz;
        // 坠落只能向下，穿过连续缺口直到实际有支撑的一层。
        const dest=query.landingLevel(b,lv,nx+.5,nz+.5);
        add(dest,nx,nz);
      }
      if(!usedLift&&at(stops[lv],x,z)){
        usedLift=true;
        for(let j=0;j<stops.length;j++)if(stops[j]&&BuildingDamage.aligned(p,plans[j],'elevator'))exit(j,stops[j]);
      }
      for(const link of links[lv])if(at(link.a,x,z))exit(link.to,link.b);
      if(p.newBay&&lv>=2&&lv<=4){
        for(const e of query.galleryLinks(b,lv,x,z))add(e.level,e.x,e.z);
      }
    }
    return false;
  }
  return {reachable};
}
