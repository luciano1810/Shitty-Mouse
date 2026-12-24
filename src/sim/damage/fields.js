// 可传播的局部环境。坐标和半径用米，所属空间与实际高度一起决定相邻关系。
function damageFields(layer,cause,exposure){
  const lists={wetZones:[],oilZones:[],dustZones:[],sprinklerZones:[],crossFloorLeaks:[],
    cementZones:[],fallenObstacles:[],seawallGaps:[],geysers:[],electricZones:[]};
  const {wetZones,oilZones,dustZones,sprinklerZones,crossFloorLeaks,cementZones,
    fallenObstacles,seawallGaps,geysers,electricZones}=lists;
  function add(list,p,r,life,fromRat,details,limit){
    const zone={x:p.x,z:p.z,base:p.base??0,scope:p.scope??'street',r,life,maxLife:life,
      fromRat:!!fromRat,cause:cause(),tick:0,...details};
    list.push(zone);
    if(limit&&list.length>limit)list.shift();
    return zone;
  }
  function addElectricZone(p,fromRat,opts={}){
    return add(electricZones,p,opts.r??3.4,opts.life??10.5,fromRat,{highVoltage:!!opts.highVoltage});
  }
  function addGeyser(p,fromRat,duration=12){
    return add(geysers,p,4.5,duration,fromRat);
  }
  function addWetZone(p,r=5.5,duration=14){
    return add(wetZones,p,r,duration,true);
  }
  function addCementZone(p,r=4.5,duration=25){
    return add(cementZones,p,r,duration);
  }
  function addFallenObstacle(p,fromRat,opts={}){
    const id=opts.id||('ob:'+G.t+':'+Math.random().toString(36).slice(2,6));
    return add(fallenObstacles,p,opts.r??1.35,opts.life??120,fromRat,{id,heavy:!!opts.heavy},64);
  }
  function removeFallenObstacle(id){
    for(let i=fallenObstacles.length-1;i>=0;i--){
      if(fallenObstacles[i].id===id)fallenObstacles.splice(i,1);
    }
  }
  function addDustZone(p,fromRat,opts={}){
    return add(dustZones,p,opts.r??2.8,opts.life??22,fromRat,{
      scale:opts.scale??'medium',color:opts.color??0xf4ebd6,flammable:!!opts.flammable,
      triedPoops:new WeakSet(),lit:false
    },28);
  }
  function addOilZone(p,fromRat,opts={}){
    return add(oilZones,p,opts.r??2.6,opts.life??26,fromRat,{
      scale:opts.scale??'small',flammable:!!opts.flammable,lit:false
    },32);
  }
  function addCrossFloorLeak(buildingId,level,x,z,duration=36,fromRat=true){
    if(!buildingId || level<0)return null;
    for(const l of crossFloorLeaks){
      if(l.buildingId===buildingId && l.level===level && Math.hypot(l.x-x,l.z-z)<2.2){
        l.life=Math.max(l.life,duration);return l;
      }
    }
    const lk={buildingId,level,scope:buildingId+':'+level,x,z,life:duration,maxLife:duration,tick:0,fromRat:!!fromRat,billed:false,cause:cause()};
    crossFloorLeaks.push(lk);
    if(crossFloorLeaks.length>32)crossFloorLeaks.shift();
    return lk;
  }
  function addSprinklerZone(p,fromRat,opts={}){
    const buildingId=opts.buildingId??G.inBuilding?.id;
    const level=opts.level??G.inBuilding?.level??0;
    const sp=add(sprinklerZones,{...p,scope:p.scope??layer()},opts.r??11,opts.life??18,
      fromRat,{buildingId,level},12);
    addWetZone(sp,sp.r,sp.life+8);
    if(buildingId&&level>0)addCrossFloorLeak(buildingId,level-1,sp.x,sp.z,sp.life+24,fromRat);
    return sp;
  }
  const water=[geysers,wetZones,sprinklerZones];
  function wetAt(x,z,y=0,scope='street'){
    let best=0;
    for(const list of water){
      for(const p of list){
        if(!sameSurface(p,scope,y,1.2))continue;
        const d=Math.hypot(x-p.x,z-p.z);
        if(d>p.r)continue;
        const k=1-d/(p.r*1.15);
        const strength=list===geysers?clamp(k,.45,1):list===wetZones?clamp(k,.4,.95):.85;
        best=Math.max(best,strength);
      }
    }
    return best;
  }
  function electricRadius(ez){
    if(exposure(ez.x*TILE,ez.z*TILE,ez.base,ez.scope)>.35)return ez.r*1.85;
    for(const g of geysers){
      if(sameSurface(g,ez.scope,ez.base,1.2)&&Math.hypot(g.x-ez.x,g.z-ez.z)<=ez.r+g.r+1.2)return ez.r*1.85;
    }
    return ez.r;
  }
  // 新加入的水洼从下一帧起计时。离开的楼层只让时效流逝。
  function pulse(list,dt,scope,period,apply){
    for(let i=list.length-1;i>=0;i--){
      const z=list[i];
      z.life-=dt;
      if(z.life<=0){list.splice(i,1);continue;}
      if(z.scope!==scope)continue;
      if(period){
        z.tick-=dt;
        if(z.tick>0)continue;
        z.tick=period;
      }
      apply(z,dt);
    }
  }
  function ignites(zone,fireReach,sameStain){
    if(!zone.flammable||zone.lit)return false;
    for(const f of G.fires){
      if(f.life>0&&sameSurface(f,zone.scope,zone.base)&&
        Math.hypot(f.x/TILE-zone.x,f.y/TILE-zone.z)<=zone.r+fireReach)return true;
    }
    // 可燃油膜还会被高压电弧点燃。食用油和饮料只能引起滑倒。
    if(!zone.triedPoops)for(const ez of electricZones){
      if(ez.highVoltage&&sameSurface(ez,zone.scope,zone.base,1.2)&&
        Math.hypot(ez.x-zone.x,ez.z-zone.z)<=zone.r+electricRadius(ez))return true;
    }
    for(const p of G.poops){
      if(!spicyStain(p)||Math.hypot(p.x/TILE-zone.x,p.y/TILE-zone.z)>zone.r+1.1||!sameStain(p,zone))continue;
      if(!zone.triedPoops)return true;
      if(zone.triedPoops.has(p))continue;
      zone.triedPoops.add(p);
      if(Math.random()<.20)return true;
    }
    return false;
  }
  function seawallGapNear(x,z,r=3.6){
    for(const g of seawallGaps){
      if(Math.hypot(x-g.x,z-g.z)<=r+g.r*.45)return g;
    }
    return null;
  }
  function reset(){
    for(const list of Object.values(lists))list.length=0;
  }
  return {lists,reset,pulse,ignites,
    api:{addElectricZone,addGeyser,addWetZone,addCementZone,addDustZone,addOilZone,
      addSprinklerZone,addFallenObstacle,removeFallenObstacle,addCrossFloorLeak,
      wetAt,electricRadius,seawallGapNear}};
}
