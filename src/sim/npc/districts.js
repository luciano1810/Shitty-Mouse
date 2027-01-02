// 按玩家位置激活原有街区。已生成的分组仍持有原对象，休眠只改变在场名单。
const DistrictPopulation=(()=>{
  const SIDE=18,WAKE=48,SLEEP=66;
  const districts=new Map(),awake=new Set(),offDuty=new Set();
  let lastX,lastZ,streetMinute=-1;
  function invalidate(){lastX=lastZ=NaN;}
  function reset(){
    districts.clear();awake.clear();offDuty.clear();
    streetMinute=-1;invalidate();
  }
  function streetHours(state,x,z,unit,daily,visible){
    const m=daily.minute();
    if(m===streetMinute)return;
    streetMinute=m;
    const away=n=>(n.routine.id==='home' && n.post?.type!=='queue') || n.kind==='kid' && n.routine.id==='study' ||
      n.siteWorker && n.routine.id==='standby' && n.post?.type==='carry';
    const hidden=n=>{
      const ax=n.x/unit,az=n.y/unit,d=Math.hypot(ax-x,az-z);
      return d>9&&(d>160||!visible(ax,az));
    };
    for(const n of offDuty){
      daily.assign(n);
      if(!away(n) && hidden(n)){offDuty.delete(n);state.npcs.push(n);}
    }
    for(let i=state.npcs.length-1;i>=0;i--){
      const n=state.npcs[i];
      if(n.airportStaff||n.fromCrowd||n.ebikeTemp||n.roadVisitor||n.eventTemp||n.state!=='walk'||n.dead||n.meeting||n.onFire||n.burning||n.launched||n.alarm||n.fear>0)continue;
      daily.assign(n);
      if(away(n) && hidden(n)){offDuty.add(n);state.npcs.splice(i,1);}
    }
  }
  function retire(group,state){
    for(const n of group.npcs)offDuty.delete(n);
    for(const key of ['npcs','items'])for(const obj of group[key])NpcRoster.remove(state[key],obj);
    awake.delete(group);
  }
  function update(state,x,z,unit,strict,population,daily,visible){
    if(Math.hypot(x-lastX,z-lastZ)<3)return streetHours(state,x,z,unit,daily,visible);
    lastX=x;lastZ=z;
    for(const g of awake){
      if(Math.hypot((g.i+.5)*SIDE-x,(g.j+.5)*SIDE-z)<SLEEP)continue;
      // 离开出生街区但仍在追逐或在镜头内的角色要保留。
      if(g.npcs.some(a=>{
        const ax=a.x/unit,az=a.y/unit,d=Math.hypot(ax-x,az-z);
        return d<WAKE||(d<160&&visible(ax,az));
      }))continue;
      retire(g,state);
    }
    const {isOld,populate}=population;
    const toBuild=[];
    for(let i=Math.floor((x-WAKE)/SIDE);i<=Math.floor((x+WAKE)/SIDE);i++){
      for(let j=Math.floor((z-WAKE)/SIDE);j<=Math.floor((z+WAKE)/SIDE);j++){
        const d=Math.hypot((i+.5)*SIDE-x,(j+.5)*SIDE-z);
        if(d>WAKE) continue;
        if(isOld(i*SIDE,j*SIDE) && isOld((i+1)*SIDE-1,(j+1)*SIDE-1)&&!population.hasQueue(i,j))continue;
        const key=i+','+j;
        let g=districts.get(key);
        if(!g){
          toBuild.push({i,j,key,d});
        } else if(!awake.has(g)){
          for(const k of ['npcs','items']) state[k].push(...g[k].filter(o=>!o.broken&&!o.prankVisitor));
          if(g.queueVacancies){
            population.placeCrew(g,g.queueVacancies);
            g.queueVacancies=null;
          }
          awake.add(g);
        }
      }
    }
    if(toBuild.length){
      if(!strict)toBuild.sort((a,b)=>a.d-b.d);
      const count=strict?toBuild.length:1;
      for(let i=0;i<count;i++){
        const c=toBuild[i],g=populate(c.i,c.j,x,z);
        districts.set(c.key,g);awake.add(g);
      }
      if(count<toBuild.length)invalidate();
    }
    streetMinute=-1;
    streetHours(state,x,z,unit,daily,visible);
  }
  // 过车门时将人从原街区交给车辆，避免再次唤醒时复制一名候车人。
  function board(n,street){
    const key=Math.floor(n.cityHome.x/SIDE)+','+Math.floor(n.cityHome.y/SIDE);
    const g=districts.get(key);
    if(g){
      NpcRoster.remove(g.npcs,n);
      (g.queueVacancies??=new Set()).add(n.anchorId);
      n.anchorId=null;
    }
    offDuty.delete(n);
    NpcRoster.remove(street,n);
  }
  return {SIDE,update,invalidate,reset,board};
})();
