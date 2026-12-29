// 墙段和楼板都属于本局建筑记录。模板、材质和区块缓存只读取这些结果。
const BuildingDamage=(()=>{
  const states=new Map();
  const key=(level,x,z)=>level+':'+x+','+z;
  function state(b){
    let rec=states.get(b.id);
    if(!rec){
      rec={b,wounds:new Map(),holes:new Map(),bearingBroken:new Set(),ruined:false,pending:null,
        structure:null,revision:0};
      states.set(b.id,rec);
    }
    return rec;
  }
  const ruined=id=>!!states.get(id)?.ruined;
  const floor=(id,level)=>states.get(id)?.structure?.floors[level];
  function missing(id,level,x,z){
    const f=floor(id,level);
    return !!f&&f.gap(x,z);
  }
  // 斜穿楼层的直梯没有共用梯井，靠上下两端的实际落脚点判断是否通行。
  function flightOpen(id,g){
    return !ruined(id)&&!missing(id,g.lower,...g.entry)&&!missing(id,g.upper??g.lower+1,...g.door);
  }
  // 井道和门前落脚格分开。电梯可能跨两格，楼梯的上下行分别占一侧。
  function landing(plan,shaft,dir=0){
    const c=plan[shaft];
    if(!c)return null;
    const fd=BuildingDamage.floor(plan.buildingId,plan.level);
    if(fd)for(let j=0;j<c.h;j++)for(let i=0;i<c.w;i++)
      if(fd.gap(plan.x0+c.gx+i,plan.y0+c.gy+j))return null;
    if(plan.skyline){
      const q=c.landingPoints?.[dir]??{x:c.landingX,z:c.landingZ};
      const x=Math.floor(q.x),z=Math.floor(q.z);
      return fd?.gap(x,z)?null:{left:x,right:x,z};
    }
    if(plan.hospital&&c.landingX!=null){
      const x=Math.floor(c.landingX-(dir?dir*plan.flight.mid:0)),z=Math.floor(c.landingZ);
      return fd?.gap(x,z)?null:{left:x,right:x,z};
    }
    if(c.landingX!=null){
      const x=Math.floor(c.landingX),z=Math.floor(c.landingZ-dir*.612);
      return fd?.gap(x,z)?null:{left:x,right:x,z};
    }
    const z=plan.y0+c.gy+c.h;
    const x=dir?c.x-dir*(shaft==='stairs'?plan.flight:plan.arrivalFlight).mid:c.x;
    let left=Math.floor(x),right=left;
    if(!dir&&Number.isInteger(x))left--;
    if(fd){
      if(fd.gap(left,z))left++;
      if(fd.gap(right,z))right--;
      if(left>right)return null;
    }
    return {left,right,z};
  }
  function aligned(from,to,shaft){
    const a=from[shaft],b=to[shaft];
    return a&&b&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;
  }
  function roofMissing(b,x,z){
    const fs=b.floors;
    const top=floor(b.id,fs.at(-1)?.mezzanine?0:fs.length-1);
    // 老城顶棚跨过梯井，落掉整跨时井口上方的顶棚也要撤掉。
    return !!top&&(b.legacy?top.cleared(x,z):top.exposed(x,z));
  }
  function open(id,level,x,z){
    const rec=states.get(id);
    if(!rec)return false;
    const floor=rec.structure?.floors[level+(rec.b.streetLevel||0)];
    return rec.holes.has(key(level,x,z))||!!floor?.cleared(x,z);
  }
  function roofFixture(r,o){
    if(o.wall?.dead||roofMissing(r.b,o.x,o.z))return false;
    if(!r.ladder||o.kind!=='hatch')return true;
    const x=Math.floor(o.x),z=Math.floor(o.z);
    return !r.b.floors.some(f=>!f.mezzanine&&open(r.b.id,f.level,x,z));
  }
  const beside=(h,k)=>h.facets
    ?key(h.lv,h.x+Math.round(h.dx)*k,h.z+Math.round(h.dz)*k)
    :key(h.lv,h.x+h.nz*k,h.z+h.nx*k);
  return {states,state,key,ruined,floor,missing,flightOpen,landing,aligned,open,beside,roofMissing,roofFixture};
})();

// 一楼与地基分开。贴地楼面可以计损、拆墙，地形仍可踩踏。
// 损毁精度跟随原有一米楼板单元。连续单元合并为矩形，供外壳、剖面和地图共用。
function structuralFloor(layout){
  const {x0,z0,w,d,slab,level,base,suspended}=layout;
  const damage=new Uint8Array(w*d);
  const x1=x0+w,z1=z0+d;
  const index=(x,z)=>(Math.floor(z)-z0)*w+Math.floor(x)-x0;
  const inside=(x,z)=>x>=x0&&z>=z0&&x<x1&&z<z1;
  const lost=(x,z)=>inside(x,z)&&damage[index(x,z)]!==0;
  // 3 是直接落在地基上的部分。例如新湾城首层只有部分面积跨在地下室上。
  const gap=(x,z)=>suspended&&lost(x,z)&&slab[index(x,z)]!==3;
  const exposed=(x,z)=>inside(x,z)&&damage[index(x,z)]===2;
  const bays=[];
  const cleared=(x,z)=>bays.some(r=>x>=r.x0&&x<r.x1&&z>=r.z0&&z<r.z1);
  let area=0,removed=0,sections=[],outline=[];
  for(const cell of slab)if(cell)area++;
  function consolidate(){
    const spans=[],ends=new Map();
    for(let z=z0;z<z1;z++){
      let x=x0;
      while(x<x1){
        const kind=damage[index(x,z)];
        if(!kind){x++;continue;}
        const left=x,unsupported=gap(x,z);
        do{x++;}while(x<x1&&damage[index(x,z)]===kind&&gap(x,z)===unsupported);
        const id=left+':'+x+':'+kind+':'+unsupported;
        const prior=ends.get(id);
        if(prior?.z1===z)prior.z1++;
        else{
          const span={x0:left,z0:z,x1:x,z1:z+1,level,bay:kind===2,suspended:unsupported};
          spans.push(span);ends.set(id,span);
        }
      }
    }
    sections=spans;
    // 只保留仍有材料的一侧。相邻坑洞合并后，中间的断面也随之撤掉。
    outline=[];
    function edge(x,z,nx,nz){
      const a=x-nx,b=z-nz;
      if(!inside(a,b)||lost(a,b)||!slab[index(a,b)])return;
      outline.push({cx:x+.5-.5*nx,cz:z+.5-.5*nz,nx,nz,base,level,bay:exposed(x,z),suspended:gap(x,z),slab:true});
    }
    for(const span of spans){
      const {x0:l,x1:r,z0:t,z1:b}=span;
      for(let i=l;i<r;i++){edge(i,t,0,1);edge(i,b-1,0,-1);}
      for(let j=t;j<b;j++){edge(l,j,1,0);edge(r-1,j,-1,0);}
    }
  }
  function cut(region){
    let changed=false,delta=0;
    const {x0:l,z0:t,x1:r,z1:b}=region;
    const kind=region.bay?2:1;
    for(let z=Math.max(z0,t);z<Math.min(z1,b);z++){
      for(let x=Math.max(x0,l);x<Math.min(x1,r);x++){
        const i=index(x,z);
        if(damage[i]>=kind||slab[i]!==1&&!(region.bay&&slab[i]===3))continue;
        if(!region.bay&&Math.hypot(x+.5-region.x,z+.5-region.z)>region.r)continue;
        if(!damage[i])delta++;
        damage[i]=kind;
        changed=true;
      }
    }
    if(!changed)return null;
    if(region.bay)bays.push(region);
    removed+=delta;
    consolidate();
    return {level,delta,region};
  }
  return {level,base,area,suspended,cut,exposed,cleared,lost,gap,bays,get outline(){return outline;},get sections(){return sections;},get removed(){return removed;}};
}

// 一次失稳只沿该跨的承重连接向上扩展。命中同一楼板或先有爆破孔再塌落，面积不会重复累计。
function buildingStructure(layout){
  const floors=layout.floors.map(structuralFloor);
  const area=floors.reduce((n,f)=>n+f.area,0);
  const settled=new Set(),warnings=new Map();
  let removed=0;
  function cut(level,region){
    const change=floors[level].cut(region);
    if(change)removed+=change.delta;
    return change;
  }
  function blast(level,x,z,r){
    if(!floors[level].suspended)return null;
    return cut(level,{x,z,r,x0:Math.floor(x-r),z0:Math.floor(z-r),x1:Math.ceil(x+r),z1:Math.ceil(z+r)});
  }
  function warn(zone,level,job){
    const bay=layout.bays.get(zone);
    if(!bay)return false;
    let queued=false;
    for(let i=level;i<floors.length;i++){
      if(i>level&&!bay.linked(i))break;
      const id=zone+':'+i;
      if(settled.has(id))continue;
      const delay=(i-level)*.115,at=job.at+delay;
      const previous=warnings.get(id);
      if(previous&&previous.at<=at)continue;
      warnings.set(id,{...job,id,at,delay,level:i,region:bay.region(i)});
      queued=true;
    }
    return queued;
  }
  function advance(time,notify){
    for(const [id,job] of warnings){
      if(job.at>time)continue;
      warnings.delete(id);
      settled.add(id);
      const change=cut(job.level,job.region);
      if(change)notify(job,change);
    }
  }
  return {floors,area,blast,warn,advance,get pending(){return warnings.size;},
    get removed(){return removed;},get ratio(){return area?removed/area:0;}};
}

// 外墙中段有两侧墙垛可分担。承重角两面都断，或同侧两端与中间墙段全部断开，才失去该跨。
function failedSupports(rec,info,hit){
  const damaged=k=>rec.holes.has(hit.lv?k.replace(/^0:/,hit.lv+':'):k);
  const affected=new Set();
  const corner=info.cellToZones.get(BuildingDamage.key(0,hit.x,hit.z));
  if(corner)for(const id of corner)if([...info.zones.get(id)].every(damaged))affected.add(id);
  for(const face of info.faces){
    const k=BuildingDamage.key(0,hit.x,hit.z);
    if(!face.includes(k)||!face.every(damaged))continue;
    for(const cell of face)for(const id of info.cellToZones.get(cell)||[])affected.add(id);
  }
  return affected;
}
