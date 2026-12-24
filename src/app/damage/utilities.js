// 市政连锁只调度生效顺序。寿命、范围和引燃判定由模拟保存，滑行与击退交回 NPC。
const DamageUtilities=(()=>{
  const fields=damageFields(WorldManager.layer,()=>Evidence.active,(x,y,base,scope)=>surfaceWetness(x,y,base,scope));
  const {pulse,ignites,lists,api}=fields;
  const {wetZones,oilZones,dustZones,sprinklerZones,crossFloorLeaks,cementZones,
    fallenObstacles,seawallGaps,geysers,electricZones}=lists;
  const people=fieldContacts((n,p)=>NpcSafety.sameLevel(n,p));
  function addElectricZone(p,fromRat,opts={}){
    const z=api.addElectricZone(p,fromRat,opts);
    if(z.scope==='street')CL3.breakSignal(z.x,z.z,fromRat,opts.tripRadius??26);
    return z;
  }
  function addCementZone(p,r,duration){
    const c=api.addCementZone(p,r,duration);
    WRECK3.scar({x:c.x,z:c.z,base:c.base,y:c.base+.02,scope:c.scope},'cement');
    return c;
  }
  function addOilZone(p,fromRat,opts){
    const oz=api.addOilZone(p,fromRat,opts);
    if(oz.flammable)TideFire.spillFuel(oz.x,oz.base,oz.z,oz.scope,Math.min(2.2,oz.r*.7),oz.fromRat);
    return oz;
  }
  function onSurface(p,zone){
    return !p.debris&&!p.expired&&!p.rail&&NpcSafety.sameLevel(p,zone);
  }
  function soak(p){
    TideWorldSystems.onWetSpread(p.x,p.z,p.base,p.r,p.scope,p.fromRat);
  }
  function wet(w){
    soak(w);
    for(const p of G.poops){
      if(Math.hypot(p.x/TILE-w.x,p.y/TILE-w.z)>w.r||!onSurface(p,w))continue;
      p.r=Math.min(52,(p.r||20)*1.08);
      p.smear=Math.max(p.smear||0,.85);
      p.slipLife=Math.max(p.slipLife||0,12);
    }
  }
  function skid(p,radius,margin,minSpeed,message){
    if(p.scope!=='street'||G.inPipe)return;
    CL3.impactCars(p.x,p.base,p.z,radius+margin,(car,mesh)=>{
      if(car.effect?.crashed||car.effect?.slipT>0||car.speed<minSpeed)return;
      if(Math.hypot(car.x-p.x,car.z-p.z)>radius)return;
      const crash=p.heavy&&car.speed>7.2;
      Evidence.within(p.cause,crash?TrafficContact.crashTraffic:TrafficContact.skidTraffic,
        car,mesh,p.fromRat,crash?'impact':message);
    });
  }
  function oil(oz){
    people.oil(oz);
    skid(oz,oz.r,.6,3.2,'油污打滑！');
    if(!ignites(oz,1.5,onSurface))return;
    oz.lit=true;oz.life=Math.min(oz.life,.2);
    const pt={x:oz.x,z:oz.z,base:oz.base,y:oz.base+.28,scope:oz.scope};
    Evidence.within(oz.cause,()=>{
      TideFire.light(pt,oz.scale==='large'?28:20,oz.fromRat);
      WRECK3.scatter(pt,'fire',10,1);
      if(oz.fromRat)bookIncident('oilFire',null,{at:pt});
      addText(oz.x*TILE,oz.z*TILE-34,'漏油起火了！','#ff7a3c',16);
    });
  }
  function dust(dz){
    WRECK3.plume({x:dz.x+(Math.random()-.5)*dz.r*.6,z:dz.z+(Math.random()-.5)*dz.r*.6,
      base:dz.base,y:dz.base+.42,scope:dz.scope},'dust',.62,.75);
    people.dust(dz);
    if(!ignites(dz,1.4,onSurface))return;
    dz.lit=true;dz.life=0;
    const pt={x:dz.x,z:dz.z,base:dz.base,y:dz.base+.45,scope:dz.scope};
    Evidence.within(dz.cause,()=>{
      WRECK3.scatter(pt,'fire',10,1.05);
      WRECK3.plume(pt,'dust',1.35,1.25);
      TideFire.light(pt,16,dz.fromRat);
      people.flash(dz);
      G.shake=Math.max(G.shake,.55);G.shakeT=.16;
      AU.emit('boom',{x:dz.x*TILE,y:dz.z*TILE,gain:.52});
      if(dz.fromRat)bookIncident('dustBlast',null,{at:pt});
      addText(dz.x*TILE,dz.z*TILE-38,'粉尘闪燃！噗通一声熏黑全场！','#ffaa52',16);
    });
  }
  function sprinkler(sp){
    const x=sp.x+(Math.random()-.5)*sp.r*.9,z=sp.z+(Math.random()-.5)*sp.r*.9;
    WRECK3.scatter({x,z,base:sp.base,y:sp.base+2.45,scope:sp.scope},'water',5,1.1);
    TideFire.douse(sp.x,sp.base,sp.z,sp.r,sp.scope);
    soak(sp);
  }
  function leak(lk){
    const base=CITYGAME.floorBaseY();
    const pt={x:lk.x,z:lk.z,base,y:base+2.75,scope:lk.scope};
    WRECK3.scatter(pt,'water',6,.95);
    api.addWetZone(pt,2.8,5.5);
    if(!lk.billed&&lk.fromRat){
      lk.billed=true;
      Evidence.within(lk.cause,bookIncident,'ceilingLeak',null,{at:pt});
      addText(lk.x*TILE,lk.z*TILE-36,'楼上漏水渗穿天花板了！','#88ddff',16);
    }
    people.visit(G.npcs,pt,4.2,n=>{
      if((n._leakMsg||0)>=G.t)return;
      n._leakMsg=G.t+4.5;
      addText(n.x,n.y-28,'楼上谁家水管爆了？！','#9be6ff',13);
      if(n.state==='walk'&&Math.random()<.45)beginHumanSlip(n,1);
    });
  }
  function obstacle(ob){
    skid(ob,ob.r,.8,3.6,'撞上倒伏路障！');
  }
  function checkPlunge(a,label){
    if(a.floor||a.dead||a.rail||a.vehicleSeat||a.seaCool>G.t)return;
    const ax=a.x/TILE,az=a.y/TILE;
    const velocity=a.launched||a;
    const vx=a.state==='slip'?a.slipVx:a.slideT>0?a.slideVX:velocity.vx;
    const vy=a.state==='slip'?a.slipVy:a.slideT>0?a.slideVY:velocity.vy;
    if(Math.hypot(vx,vy)<70&&a.state!=='slip'&&!a.launched)return;
    const g=api.seawallGapNear(ax,az,2.2);
    if(!g||Math.abs(NpcSafety.heightAt(a))>.86)return;
    if(!CITY3D.isSea(ax,az)&&vx*g.seaX+vy*g.seaZ<=35)return;
    a.seaCool=G.t+3.5;
    const wx=g.x+g.seaX*2.4,wz=g.z+g.seaZ*2.4;
    WRECK3.plume({x:wx,z:wz,base:0,y:.25,scope:'street'},'water',2.2,2.4);
    WRECK3.scatter({x:wx,z:wz,base:0,y:.35,scope:'street'},'water',18,1.85);
    addText(wx*TILE,wz*TILE-36,label+'掉进海里了！','#8ee6ff',16);
    a.x=(g.x-g.seaX*2.4)*TILE;a.y=(g.z-g.seaZ*2.4)*TILE;
    a.launched=null;
    a.vx=a.vy=0;
    if(a.def){a.slideT=0;a.stun=Math.max(a.stun,2.2);}
    else{a.state='downed';a.downT=Math.max(a.downT||0,2.2);}
  }
  function geyser(g){
    WRECK3.plume({x:g.x,z:g.z,base:g.base,y:g.base+.28,scope:g.scope},'water',.85,1.35);
    WRECK3.scatter({x:g.x,z:g.z,base:g.base,y:g.base+1.15,scope:g.scope},'water',6,1.45);
    TideFire.douse(g.x,g.base,g.z,g.r,g.scope);
    soak(g);
    people.geyser(g);
    skid(g,3.4,.2,4.2,'水柱打滑！');
  }
  function electric(ez){
    const effR=api.electricRadius(ez);
    const conducted=effR>ez.r*1.1;
    const sx=ez.x+(Math.random()-.5)*effR*.75,sz=ez.z+(Math.random()-.5)*effR*.75;
    WRECK3.scatter({x:sx,z:sz,base:ez.base,y:ez.base+.42,scope:ez.scope},'fire',conducted?6:3,conducted?1.2:0.85);
    // 只有高压强电弧（变电站/大型服务器/配电柜）才引燃紧贴着的汽油池；普通电器进水短路只电麻不引火
    if(ez.highVoltage){
      Evidence.within(ez.cause,TideFire.igniteFuelAt,ez.x,ez.base,ez.z,Math.min(2.6,effR),ez.scope,ez.fromRat);
    }
    people.shock(ez,effR);
    if(G.inHole||rat.inv>0||Math.abs(ez.base-WorldManager.playerBase())>1.2)return;
    const rdx=rat.x-ez.x*TILE,rdz=rat.y-ez.z*TILE,rd=Math.hypot(rdx,rdz);
    if(rd>=effR*TILE)return;
    const a=rd>1?Math.atan2(rdz,rdx):Math.random()*Math.PI*2;
    rat.vx=Math.cos(a)*260;rat.vy=Math.sin(a)*260;
    rat.dazed=Math.max(rat.dazed||0,.45);
    rat.inv=.75;
    G.shake=Math.max(G.shake,.48);G.shakeT=.12;
    addText(rat.x,rat.y-34,conducted?'积水导电！麻了！':'漏电！麻了！','#7ee8ff',15);
  }
  function update(dt){
    const scope=WorldManager.layer();
    pulse(wetZones,dt,scope,.55,wet);
    pulse(oilZones,dt,scope,.26,oil);
    pulse(dustZones,dt,scope,.34,dust);
    pulse(sprinklerZones,dt,scope,.36,sprinkler);
    if(G.inBuilding)pulse(crossFloorLeaks,dt,scope,.48,leak);
    pulse(cementZones,dt,scope,0,people.cement);
    pulse(fallenObstacles,dt,scope,0,obstacle);
    if(scope==='street'&&!G.inPipe&&seawallGaps.length){
      for(const n of G.npcs)checkPlunge(n,'路人');
      for(const c of G.cats)checkPlunge(c,'猫');
      for(const o of G.owners)checkPlunge(o,'路人');
    }
    pulse(geysers,dt,scope,.22,geyser);
    pulse(electricZones,dt,scope,.24,electric);
  }
  return {update,reset:fields.reset,lists,api:{...api,addElectricZone,addCementZone,addOilZone}};
})();
