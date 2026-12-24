const DistrictPlay=Encounters.register({
  gain:.58,foodLimit:90,scatter:70,slip:2.4,push:155,fxLimit:96
},function register(api){
  'use strict';
  const {gap,now,tell,sound,available,groundAt,openSpot,isRoad,sync,updateFX}=api;
  const P=Math.PI, T=TILE;
  const px=(x,z)=>({x:x*T,y:z*T});
  const allowed=available;
  // 厂区只单选设施事件，地面追击与白帆北共用。
  const eventAreaAt=(tx,tz)=>{
    if(TIDE_SITE.plantZone(tx,tz))return 'sail-energy';
    return CITY3D.districtAt(tx,tz)?.id||null;
  };

  let root=null, activeEvt=null, nextEvtT=0, lastDistrict=null, pendingEvent=null;
  let props=[], sewerHoles=[], builtKey='', recentEvts=[];
  let commercialChain=new WeakSet(), commercialChainCount=0;

  const metro=metroEncounters(api);
  const services={...api,Casebook,EventNPCs,addNoise,npcMakeCrowd,Stains,allowed,
    districtImpact:encounterImpact(sound,true),registerCommercialHit,stunCat,slowPursuer,
    onOutdoorCinema:p=>Chapter2Arcade.onOutdoorCinema(p),impactCars:CL3.impactCars};
  const {triggerProp}=venueActions(services);
  const {tickProps}=venueMotion({...services,triggerProp});
  const {disruptEvent}=districtActions(services);
  const {perform}=districtMotion({...services,disruptEvent});

  function clearRoot(){
    despawnEvent();
    metro.clear();
    for(const p of props)api.remove(p);
    lostProps.clear();
    EncounterScene.close(root);
    root=null;props=[];builtKey='';
  }
  function registerCommercialHit(actors){
    if(!actors||!actors.length)return;
    for(const a of actors){
      if(!a||commercialChain.has(a))continue;
      commercialChain.add(a);
      commercialChainCount++;
    }
    if(commercialChainCount>=3)Casebook.event('commercialChain',commercialChainCount);
  }
  function stunCat(c,dur=3.2,msg){
    if(!c||c.dead)return;
    c.stun=Math.max(c.stun||0,dur);
    c.state='patrol';c.hunt=false;
    Antics.hit(c,false);
    if(msg)tell(c,msg,'#a9e8ff',14);
  }
  function slowPursuer(u,dur=3.2,msg){
    if(!u||u.dead)return;
    u.slipT=Math.max(u.slipT||0,dur);
    u.cooldown=Math.max(u.cooldown||0,dur+1);
    if(msg)tell(u,msg,'#ffb699',14);
  }
  function findAnchor(distId,preferredKinds,fits){
    const rx=rat.x/T,rz=rat.y/T;
    const cands=[];
    if(preferredKinds?.length){
      for(const f of CITY3D.fillers){
        if(!preferredKinds.includes(f.kind))continue;
        const cx=f.x0+(f.w||4)*.5,cz=f.y0+(f.h||4)*.5;
        const d=Math.hypot(cx-rx,cz-rz);
        if(d<10||d>38||eventAreaAt(cx,cz)!==distId||!fits(cx*T,cz*T))continue;
        cands.push({x:cx*T,y:cz*T,d});
      }
    }
    if(cands.length){
      cands.sort((a,b)=>a.d-b.d);
      const pickIdx=Math.floor(Math.random()*Math.min(3,cands.length));
      return {x:cands[pickIdx].x,y:cands[pickIdx].y};
    }
    for(let k=0;k<64;k++){
      const ang=Math.random()*TAU;
      const d=16+Math.random()*20;
      const tx=rx+Math.cos(ang)*d,tz=rz+Math.sin(ang)*d;
      if(eventAreaAt(tx,tz)!==distId)continue;
      const pt=px(tx,tz);
      if(fits(pt.x,pt.y))return pt;
    }
    return null;
  }

  // ---- 西关里(3) + 白帆北(2) 下水道鼠洞 ----
  function initSewerHoles(){
    sewerHoles=[];
    const desired=[
      {name:'西关下水道口 · 菜园巷',district:'residential-west',x:176,z:236},
      {name:'西关下水道口 · 遛狗径',district:'residential-west',x:114,z:168},
      {name:'西关下水道口 · 榕荫南',district:'residential-west',x:196,z:356},
      {name:'白帆北下水道口 · 风帆湾',district:'sail-north',x:1284,z:150},
      {name:'白帆北下水道口 · 风铃巷',district:'sail-north',x:1360,z:130}
    ];
    for(const d of desired){
      let best=null;
      for(let r=0;r<=12&&!best;r+=2){
        for(let a=0;a<8&&!best;a++){
          const tx=d.x+Math.cos(a*P/4)*r,tz=d.z+Math.sin(a*P/4)*r;
          if(eventAreaAt(tx,tz)!==d.district||isRoad(tx,tz))continue;
          const pt=px(tx,tz);
          if(openSpot(pt.x,pt.y,12))best={x:tx,y:tz,px:pt.x,py:pt.y,name:d.name};
        }
      }
      if(!best)best={x:d.x,y:d.z,px:d.x*T,py:d.z*T,name:d.name};
      sewerHoles.push({
        kind:'hole',
        district:d.district,
        label:'下水道鼠洞',
        name:best.name,
        floor:0,
        doorFocus:true,
        x:best.px,
        y:best.py,
        r:T*.98,
        ref:{x:best.x,y:best.y,kind:'hole',broken:false,district:d.district,sewer:true}
      });
    }
  }

  // ---- 构建永久常驻幽默机关 ----
  const lostProps=new Set();
  const propKey=p=>p.kind+'/'+p.x+'/'+p.y;
  function addProp(def){
    if(lostProps.has(propKey(def)))return;
    props.push(def);
    const ca=Math.cos(def.ang||0),sa=Math.sin(def.ang||0);
    const put=(dx,dz)=>({x:def.x+(ca*dx-sa*dz)*T,y:def.y+(sa*dx+ca*dz)*T});
    if(def.kind==='newsVan'){
      const pt=put(1.2,1.25);
      def.npcs=EventNPCs.spawnGroup(def,[{
        name:'潮湾一线直播记者',look:'reporter',ai:'photographer',
        x:pt.x,y:pt.y,ang:(def.ang||0)+P/2,indoor:false,
        idleLines:['各位观众，这里是潮湾一线现场！','导播准备切主镜头！'],
        disruptLines:['导播快切画面！！快切！！']
      }]);
    }else if(def.kind==='anglerBucket'){
      const pt=put(0,0);
      def.npcs=EventNPCs.spawnGroup(def,[{
        name:'空军六小时钓鱼佬',look:'angler',ai:'seated_victim',seated:true,
        x:pt.x,y:pt.y,ang:(def.ang||0)+P/2,indoor:false,
        idleLines:['坐了六小时终于钓上这一条…','千万别惊动水面！'],
        disruptLines:['我坐了六个小时就钓这一条啊！！']
      }]);
    }
    return def;
  }
  // 开局先生成陈设，等实铺路面和工地踏面就绪后再放置并登记碰撞。
  function mountVenues(){
    for(const def of props){
      if(!def.mesh)continue;
      def.baseY=groundAt(def.x,def.y);
      def.mesh.position.set(def.x/T,def.baseY,def.y/T);
      if(def.ang)def.mesh.rotation.y=-def.ang;
      root.add(def.mesh);
      api.prop(def,def.propType);
    }
  }
  function buildPermanentProps(){
    for(const p of props){
      if(p.part?.broken)lostProps.add(propKey(p));
      api.remove(p);
    }
    props=[];
    const key=G.inBuilding||G.floor?WorldManager.layer():'street';
    builtKey=key;
    if(G.inBuilding||G.floor)return;
    districtVenues(CITY3D,StoryRoutes.outdoor,sewerHoles,{addProp,px,isRoad,openSpot});
    if(CITYGAME.ready)mountVenues();
  }
  function spawnEvent(distId,forcedId=null,forcedPos=null){
    const pool=DistrictEvents[distId];
    if(!pool||!pool.length)return null;
    let spec=forcedId?pool.find(e=>e.id===forcedId):null;
    if(!spec){
      const fresh=pool.filter(e=>!recentEvts.includes(e.id));
      const list=fresh.length?fresh:pool;
      spec=list[Math.floor(Math.random()*list.length)];
    }
    const npcDefs=DistrictCast[spec.id];
    const placed=StreetModels.assemble(spec,npcDefs,()=>DistrictScene.buildEventMesh(spec.id),shape=>
      forcedPos||findAnchor(distId,spec.kinds,SpawnSites.street(shape)));
    if(!placed){pendingEvent=spec.id;return null;}
    pendingEvent=null;
    despawnEvent();
    activeEvt=EncounterScene.mount(root,spec,placed,65,{district:distId,title:spec.title,mode:''});
    api.prop(activeEvt,spec.propType);
    EncounterScene.cast(activeEvt,npcDefs);
    recentEvts.push(spec.id);
    if(recentEvts.length>4)recentEvts.shift();
    return activeEvt;
  }

  function despawnEvent(){
    if(activeEvt)api.remove(activeEvt);
    activeEvt=null;
  }
  function tickEvent(dt){
    const t=now();
    if(!G.inBuilding&&!G.floor&&!rat.deck&&!BAYRAIL.active()&&allowed()){
      const distId=eventAreaAt(rat.x/T,rat.y/T);
      if(distId!==lastDistrict){
        lastDistrict=distId;pendingEvent=null;
        nextEvtT=Math.max(nextEvtT,t+6);
        if(!activeEvt&&DistrictEvents[distId]&&nextEvtT>t+18)nextEvtT=t+12+Math.random()*8;
      }
      if(!activeEvt&&t>=nextEvtT&&DistrictEvents[distId]&&api.streetReady()){
        if(spawnEvent(distId,pendingEvent))nextEvtT=t+44+Math.random()*24;
        else nextEvtT=t+14;
      }
    }
    if(!activeEvt)return;
    const ev=activeEvt;
    if(ev.part?.broken||t>=ev.expire||gap(ev,rat)>68*T){
      despawnEvent();
      nextEvtT=Math.max(nextEvtT,t+34+Math.random()*16);
      return;
    }
    const m=ev.mesh;
    m.visible=!G.inBuilding&&!G.floor;
    if(!m.visible)return;
    StreetModels.detail(m,gap(ev,rat)/T);
    perform(ev,m,t,dt);
  }
  function begin(){
    lastDistrict=pendingEvent=null;
    nextEvtT=now()+16+Math.random()*10;
    recentEvts=[];
    commercialChain=new WeakSet();
    commercialChainCount=0;
    initSewerHoles();
    root=EncounterScene.group('潮湾区域奇遇');
    metro.begin();
    buildPermanentProps();
  }
  function emit(kind,data){
    if(kind==='drop'){
      if(G.inBuilding||G.floor)return;
      const p=data.p;
      if(activeEvt&&!activeEvt.disrupted&&gap(p,activeEvt)<3.2*T){
        disruptEvent(activeEvt,'poop');
      }
      for(const pr of props){
        if(pr.kind==='pigeons'&&pr.cool<=now()&&p.runny>=.85&&gap(p,pr)<3.2*T)triggerProp(pr);
        if((pr.kind==='newsVan'||pr.kind==='artPedestal'||pr.kind==='dinoFossil'||pr.kind==='wetConcrete'||pr.kind==='birdStation')&&pr.cool<=now()&&gap(p,pr)<2.4*T)triggerProp(pr);
        if((pr.kind==='insSign'||pr.kind==='quietBoard')&&pr.cool<=now()&&p.runny>=.85&&gap(p,pr)<3.2*T)triggerProp(pr);
      }
    }
    if(kind==='hole'&&sewerHoles.some(h=>gap(rat,h)<2.2*T)){
      Casebook.event('westHole');
    }
  }
  function offer(){
    if(G.inBuilding||G.floor)return null;
    const event=EncounterScene.offer('district',[activeEvt],2.1,.65);
    return EncounterScene.offer('district',props,1.85,.6,event,true);
  }
  function use(t){
    if(t.isEvent)return disruptEvent(t.ref,'use');
    return triggerProp(t.ref);
  }
  function hide(){
    if(root)root.visible=false;
    metro.hide();
  }
  function update(dt){
    if(!G3.paused&&dt>0)metro.tickMetro(dt);
    const key=G.inBuilding||G.floor?WorldManager.layer():'street';
    if(key!==builtKey)buildPermanentProps();
    if(!EncounterScene.visible(root,dt))return;
    tickProps(props,dt);
    tickEvent(dt);
    updateFX();
  }
  function target(id){
    if(id==='commercial'){
      const cin=CITY3D.allBuildings.find(b=>b.district==='commercial'&&(b.name==='星光影城'||b.use==='cinema'));
      if(cin?.entrance)return [cin.entrance.x+.5,cin.entrance.y+.5,cin.name];
      const f=CITY3D.fillers.find(x=>x.district==='commercial'&&x.kind==='opencinema');
      if(f)return [f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5,'骑楼露天影院'];
    }
    if(id==='west'){
      const f=CITY3D.fillers.find(x=>x.district==='residential-west'&&x.kind==='allotment');
      if(f)return [f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5,'西关里菜园洒水器'];
      if(sewerHoles[0])return [sewerHoles[0].x/T,sewerHoles[0].y/T,sewerHoles[0].name];
    }
    if(id==='downtown'){
      const van=props.find(p=>p.kind==='newsVan');
      if(van)return [van.x/T,van.y/T,'潮湾电视台直播车'];
      return [622,188,'环球金融大厦直播车'];
    }
    if(id==='banyan'){
      const c=CITY3D.fillers.find(x=>x.district==='residential-mid'&&x.kind==='basketball');
      if(c)return [c.x0+(c.w||8)*.5,c.y0+(c.h||8)*.5,'榕荫里街头篮球场'];
      return [449,380,'榕荫里街头篮球场'];
    }
    if(id==='mirror'){
      const mus=CITY3D.allBuildings.find(b=>b.district==='civic-park'&&b.name==='自然博物馆'&&b.entrance);
      if(mus)return [mus.entrance.x+.5,mus.entrance.y+.5,'自然博物馆化石展台'];
      return [732,495,'镜湖公园'];
    }
    if(id==='industrial'){
      const c=CITY3D.allBuildings.find(b=>b.district==='industrial'&&/冷链|恒温|冷库|分拨|物流/.test(b.name)&&b.entrance);
      if(c)return [c.entrance.x+.5,c.entrance.y+.5,c.name];
      return [115,572,'南港工业区'];
    }
    if(id==='waterfront'){
      const pf=(CITY3D.piers||[]).find(x=>x.id==='pier-fish');
      if(pf)return [pf.x0,(pf.y0+pf.y1)*.5,'东埠鱼市活鱼缸'];
      return [934,353,'东埠港'];
    }
    if(id==='village'){
      const st=CITY3D.allBuildings.find(b=>b.district==='cape-village'&&b.name==='鹭湾戏台'&&b.entrance);
      if(st)return [st.entrance.x+.5,st.entrance.y+.5,'鹭湾戏台'];
      return [341,834,'鹭湾渔村'];
    }
    if(id==='cape'){
      const b=CITY3D.allBuildings.find(x=>x.district==='cape-park'&&x.name==='观鸟站'&&x.entrance);
      if(b)return [b.entrance.x+.5,b.entrance.y+.5,'清岬观鸟站'];
      return [755,828,'清岬湿地'];
    }
    if(id==='strand'){
      const lh=(CITY3D.beacons||[]).find(x=>x.id==='cape-light')||{x:970,z:915};
      return [lh.x,(lh.z??lh.y)-4,'青岬灯塔摩斯发报机'];
    }
    if(id==='sailNorth'){
      const nlh=(CITY3D.beacons||[]).find(x=>x.id==='sail-light')||{x:1397,z:55};
      return [nlh.x,(nlh.z??nlh.y)+4,'北角灯塔气象探空气球'];
    }
    if(id==='sailCity'){
      const c=CITY3D.allBuildings.find(b=>b.district==='sail-city'&&b.name==='国际帆船会馆'&&b.entrance);
      if(c)return [c.entrance.x+.5,c.entrance.y+.5,'国际帆船会馆测风风机'];
      const zone=CITY3D.districts.find(d=>d.id==='sail-city');
      return [zone.labelX,zone.labelY,zone.name];
    }
    return null;
  }
  return {
    root:()=>root,begin,allowed,clearRoot,hide,update,emit,railDrop:metro.drop,offer,use,
    api:{
      target,mountVenues,
      metroOffer:metro.metroOffer,metroUse:metro.metroUse,syncMetroCar:metro.syncMetroCar,
      holes:()=>{if(!sewerHoles.length)initSewerHoles();return sewerHoles;},
      props:()=>props,
      activeEvent:()=>activeEvt,
      metroEvent:metro.active,
      debugSpawn:(distId,evId,pos)=>{sync();return spawnEvent(distId,evId,pos);},
      debugMetro:(evId,pos)=>{sync();return metro.spawn(evId,pos);}
    }
  };
});
