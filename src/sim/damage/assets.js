// 可卸载物件保留稳定键和局部凹陷，常驻物件只在本局按引用记住耐久。
const AssetDamage=(()=>{
  const {strength,heavyConcrete,core}=DamageMaterial;
  const lost=new Set(),wounds=new Map(),versions=new Map();
  let health=new WeakMap();
  const destroyed=key=>lost.has(key);
  // 重建街具和路网后，实体标记与本局损毁登记仍指向同一件设施。
  const broken=o=>!!(o.broken || o.wreckKey&&destroyed(o.wreckKey));
  function remove(key){
    // 物件和隔墙共用 buildingId:level: 前缀。碎门或别栋楼受损无需重建整条街。
    const room=/^(.+?:\d+):(?:\d+:|wall:|stage:)/.exec(key);
    if(room)versions.set(room[1],(versions.get(room[1])||0)+1);
    lost.add(key);
    wounds.delete(key);
  }
  function wall(key,amount){
    const hp=(wounds.get(key)?.hp??4)-amount;
    if(hp>0)wounds.set(key,{hp});else remove(key);
    return hp;
  }
  function hit(o,t,amount,direct,at,floor){
    const key=o.wreckKey;
    const maxHp=strength(t);
    const before=(key?wounds.get(key)?.hp:health.get(o))??maxHp;
    const boost=direct&&heavyConcrete(t)&&rat.hero==='capybara';
    const hp=before-amount*(boost?1.8:1);
    if(o.family==='room')o.hp=hp;
    if(hp<=0){
      if(o.family==='room')delete o.dent;
      if(key)remove(key);else health.delete(o);
      return null;
    }
    const dent={...hitDirection(at),x:at.x,z:at.z,y:at.y-floor};
    if(o.family==='room')o.dent=dent;
    if(key)wounds.set(key,{hp,dent});else health.set(o,hp);
    return {hp,dent,severity:1-hp/maxHp};
  }
  // 沿坐标轴的冲击保留另一轴上的零分量，不引入主角朝向的偏转。
  function hitDirection(p){
    if(p.dx||p.dz)return {dx:p.dx,dz:p.dz};
    const dx=p.x-rat.x/TILE,dz=p.z-rat.y/TILE;
    return dx||dz?{dx,dz}:{dx:Math.cos(rat.ang),dz:Math.sin(rat.ang)};
  }
  function fixtureKey(plan,o,i){
    if(o.skyStory)return plan.buildingId+':'+plan.level+':stage:'+o.skyStory;
    if(o.fixture&&o.kind==='fountain')return plan.buildingId+':pool';
    return plan.buildingId+':'+plan.level+':'+i+':'+o.kind+':'+o.x+','+o.y;
  }
  function roomPlan(source,erase){
    const p={...source,template:source,grid:source.grid.map(row=>Array.from(row))};
    const prefix=p.buildingId+':'+p.level+':';
    p.objs=source.objs.map((obj,i)=>{
      const o={...obj,roomSlot:i};
      if(o.core||core.has(o.kind))return o;
      o.wreckKey=fixtureKey(source,o,i);
      o.family='room';o.breakable=true;o.maxHp=strength(o.kind);
      const wound=wounds.get(o.wreckKey);
      o.hp=wound?.hp??o.maxHp;
      if(wound)o.dent=wound.dent;
      if(lost.has(o.wreckKey)){
        o.broken=true;o.solid=false;
      }
      return o;
    });
    // 机位停用会从活动物件中移走整个客舱。岗位和库存始终按生成时的序号查找。
    p.slots=p.objs;
    for(const o of p.slots)if(o.broken)erase(p,o);
    for(let z=0;z<p.h;z++)for(let x=0;x<p.w;x++)
      if(p.grid[z][x]==='#' && lost.has(prefix+'wall:'+(p.x0+x)+','+(p.y0+z)))p.grid[z][x]='x';
    return p;
  }
  function reset(){
    lost.clear();wounds.clear();versions.clear();health=new WeakMap();
  }
  return {hitDirection,wall,hit,remove,wound:key=>wounds.get(key),fixtureKey,roomPlan,reset,destroyed,broken,roomVersion:id=>versions.get(id)||0,roomDamage:()=>lost.size};
})();
