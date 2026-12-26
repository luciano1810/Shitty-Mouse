function metroEncounters(api){
  'use strict';
  const T=TILE;
  const {emitNews, emitQuote, gap, knockPerson, now, sound, tell} = api;
  let metroEvt=null, nextMetroT=0, metroModeKey='';
  let metroRoot=null;
  function begin(){
    metroRoot=EncounterScene.group('潮湾地铁奇遇',false);
    nextMetroT=now()+8;
  }
  function clear(){
    despawnMetroEvent();
    metroModeKey='';
    EncounterScene.close(metroRoot);
    metroRoot=null;
  }
  function hide(){if(metroRoot)metroRoot.visible=false;}
  function dropRailFood(ev,kind){
    const x=ev.x+(Math.random()-.5)*60,y=ev.y+(Math.random()-.5)*60;
    const food={type:kind,floor:0,fresh:1,t:0,vx:0,vy:0};
    BAYRAIL.dropFood({x,y,...spaceOf(ev)},food);
  }
  function spaceOf(ev){
    return {railCar:ev.car,railStation:ev.st,deckY:ev.baseY};
  }
  function drop(p){
    if(metroEvt&&!metroEvt.disrupted&&BAYRAIL.sameSpace(p,spaceOf(metroEvt))&&gap(p,metroEvt)<3.2*T){
      disruptMetroEvent(metroEvt,'poop');
    }
  }
  function despawnMetroEvent(){
    if(metroEvt)api.remove(metroEvt);
    metroEvt=null;
  }
  function spawnMetroEvent(evId,overridePos){
    const s=Tide.railState();
    const mode=s.mode;
    let spec=evId?MetroEvents[evId]:null;
    if(!spec){
      const list=Object.values(MetroEvents).filter(e=>e.modes.includes(mode));
      if(!list.length)return null;
      spec=list[Math.floor(Math.random()*list.length)];
    }
    const placed=StreetModels.assemble(spec,spec.npcs,spec.build,shape=>
      overridePos||metroEncounterSite(spec,s,shape));
    if(!placed)return null;
    despawnMetroEvent();
    metroEvt=EncounterScene.mount(metroRoot,spec,placed,55,{
      mode,car:placed.spot.car,st:s.st,railRef:s,localX:0,localZ:0
    });
    EncounterScene.cast(metroEvt,spec.npcs);
    return metroEvt;
  }
  function disruptMetroEvent(ev,via='use'){
    if(!api.beginDisruption(ev,via))return false;
    const spot={x:ev.x,y:ev.y,floor:0};
    const space=spaceOf(ev);
    const nearRail=BAYRAIL.actors().people.filter(n=>BAYRAIL.sameSpace(n,space)&&gap(n,ev)<5.5*T);
    if(ev.id==='metro_busker'){
      if(ev.mesh?.poopInCase)ev.mesh.poopInCase.visible=true;
      sound(ev,'click');
      tell(ev,'观众鼓掌狂扔硬币：太先锋的行为艺术！！吉他手弦都吓断了！','#ffd84d',18);
      for(const n of nearRail)knockPerson(n,ev,'大师！请收下我的硬币！！',2.4);
      dropRailFood(ev,'coffee');dropRailFood(ev,'cheese');
      emitNews('metroBusker',spot);emitQuote('buskerCase');
    }else if(ev.id==='metro_rush_door'){
      sound(ev,'crash');
      tell(ev,'早高峰挤门拉锯战彻底崩盘！公文包被门夹成电风扇！！','#ff9c5a',18);
      for(const n of nearRail)knockPerson(n,ev,'别挤了！我的衬衫和早饭！！',2.8);
      dropRailFood(ev,'cheese');dropRailFood(ev,'coffee');
      emitNews('metroRushDoor',spot);emitQuote('briefcase');
    }else if(ev.id==='metro_cabin_swing'){
      sound(ev,'crash');
      tell(ev,'车厢急刹！买菜推车翻倒香蕉滚满过道，吊环乘客变大摆锤！！','#ffe159',18);
      for(const n of nearRail)knockPerson(n,ev,'抓稳吊环！我的特价香蕉！！',2.8);
      dropRailFood(ev,'banana');dropRailFood(ev,'rice');
      emitNews('metroCabinSwing',spot);
    }
    return true;
  }
  function syncMetroCar(){
    const ev=metroEvt;
    if(!ev?.car)return;
    if(ev.car.derailed){despawnMetroEvent();return;}
    const pos=RailTrain.floorPoint(ev.car,ev.localX,ev.localZ,ev.mesh.position);
    ev.mesh.quaternion.copy(VehicleFrame.orientation(ev.car));
    ev.x=pos.x*T;ev.y=pos.z*T;ev.baseY=pos.y;
  }
  function tickMetro(dt){
    const railOn=BAYRAIL.active();
    if(metroRoot)metroRoot.visible=!!railOn;
    if(!railOn){
      if(metroEvt)despawnMetroEvent();
      metroModeKey='';
      return;
    }
    const s=Tide.railState();
    const mode=s?.mode||'';
    if(s.st._ruined&&mode!=='train'){
      despawnMetroEvent();
      return;
    }
    const key=mode==='train'?s.train:mode+':'+(s.st?.id||'');
    const t=now();
    const canHost=mode==='platform'||mode==='hall'||mode==='train';
    if(key!==metroModeKey){
      metroModeKey=key;
      if(metroEvt)despawnMetroEvent();
      if(canHost){
        nextMetroT=Math.max(t+6,Math.min(nextMetroT,t+7+Math.random()*5));
      }
    }
    if(!metroEvt&&canHost&&t>=nextMetroT&&!G.fall&&!G.inHole){
      nextMetroT=spawnMetroEvent()?t+38+Math.random()*18:t+4;
    }
    if(!metroEvt)return;
    const ev=metroEvt,m=ev.mesh;
    if(t>=ev.expire){despawnMetroEvent();nextMetroT=t+28;return;}
    StreetModels.detail(m,gap(ev,rat)/T);
    if(m.briefcase){
      const bag=m.briefcase;
      if(!ev.disrupted)bag.rotation.z=Math.sin(t*12)*.28;
      else{
        const u=Math.min(1,(t-ev.disruptAt)/1.128);
        bag.rotation.z=2*Math.PI*(1-(1-u)**2);
        bag.rotation.x=-1.53*u;
        bag.position.x=.057+.424*u;
        MeshKit.rest(bag);
        bag.position.y+=(1.027-bag.position.y)*(1-u*u);
      }
    }
    if(m.trolley&&ev.disrupted){
      m.trolley.rotation.z+=(1.42-m.trolley.rotation.z)*Math.min(1,dt*10);
      MeshKit.rest(m.trolley);
    }
    if(rat.dashT>0&&withinMetro(ev,2.1)){
      disruptMetroEvent(ev,'dash');
    }
  }
  function withinMetro(ev,range){
    if(!ev||ev.disrupted||gap(rat,ev)>range*T)return false;
    return BAYRAIL.reachable(Tide.railState(),{...spaceOf(ev),x:ev.x,y:ev.y});
  }
  function metroOffer(){
    if(!G3.started||G.over||!G.running||!withinMetro(metroEvt,2.45))return null;
    return {
      kind:'railAction',ref:metroEvt,isMetroEvent:true,
      x:metroEvt.x,y:metroEvt.y,label:metroEvt.label,
      anchor:{x:metroEvt.x/T,z:metroEvt.y/T,base:metroEvt.baseY||0,r:.7,h:1.3}
    };
  }
  function metroUse(){
    if(!withinMetro(metroEvt,2.45))return false;
    return disruptMetroEvent(metroEvt,'use');
  }

  // ---- 交互与事件监听接口 ----
  return {begin, clear, hide, drop, tickMetro, metroOffer, metroUse, syncMetroCar, active:()=>metroEvt, spawn:spawnMetroEvent};
}
