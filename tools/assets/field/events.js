// views daily-time_morning_tree=66 daily-time_noon_lockers=66 daily-time_dusk_crayfish=136 daily-time_night_drunk=66 daily-time_night_snackcart=66 daily-street_claw_machine=66
// views daily-street_arch_roll=66 daily-street_driving_school=66 daily-street_magic_box=66 daily-street_bronze_statue=66 daily-street_proposal_drone=136 daily-street_barber_stall=136
// views daily-street_carwash_foam=136 daily-indoor_hotel_luggage=136 daily-indoor_gym_protein=136 daily-indoor_hospital_needle=66 daily-indoor_apt_cabbage=136 daily-roving_sprinkler=66
// views daily-roving_bots_deadlock=66 daily-roving_wedding_convoy=66 daily-roving_sofa_movers=88 daily-wx_rain_puddle=66 daily-wx_storm_selfie=88 daily-indoor_food_photo=66
// views daily-indoor_boss_ppt=66 daily-indoor_egg_rush=66 daily-street_window_rig=88 daily-street_wanted_poster=66 daily-street_champion_poodle=66 daily-roving_icecream_van=66
// views daily-roving_armored_cash=66 daily-roving_dog_walker=66 daily-roving_street_sweeper=66 daily-roving_fruit_pickup=66 daily-roving_lion_dance=66 daily-street_fortune_teller=66
// views daily-street_karaoke_booth=66 daily-street_sugar_art=66 daily-street_massage_chair=66 daily-street_pancake_flip=66 daily-street_bubble_tea_line=66 daily-street_drone_show=88
// views daily-street_treadmill_demo=66 daily-street_cotton_candy=66 daily-street_photobooth=66 daily-street_trampoline_promo=66 daily-street_manhole_steam=88 daily-street_balloon_arch_clown=66
// views daily-wx_fog_mimic=66 daily-wx_rain_delivery_boat=66 daily-wx_heat_iceblock=66 daily-time_morning_jianbing=66 daily-time_noon_nap_hammock=66 daily-time_night_square_projector=66
// views daily-indoor_cafe_latte_art=66 daily-indoor_office_coffee_flood=66 daily-indoor_mall_mannequin=88 daily-indoor_hotel_buffet_choco=66 daily-indoor_gym_yoga_balls=88 daily-indoor_apt_mahjong=66
// views localshow-hygiene_award=66 localshow-steamer_stall=66 localshow-quilt_line=66 localshow-inflatable_cat=66 localshow-nightmarket_tasting=66 localshow-street_busker=66
// views localshow-square_dance=66 localshow-dog_leash_tangle=66 localshow-matchmaking_corner=66 localshow-ribbon_cut=66 localshow-coffee_relay=66 localshow-soap_bubble=66
// views localshow-chess_disaster=66 localshow-school_balloons=66 localshow-viaduct_top=195 localshow-taichi_squad=66 localshow-lake_wedding=66 localshow-goose_patrol=66
// views localshow-forklift_drift=195 localshow-paint_spill=66 localshow-blindbox_qc=66 localshow-fish_escape=66 localshow-crab_auction=66 localshow-seagull_raid=66
// views localshow-dried_fish=66 localshow-sandcastle_contest=66 localshow-shrimp_paste=66 localshow-birdwatching_masters=66 localshow-wetland_sketch=66 localshow-camping_mattress=195
// views localshow-cliff_meditation=66 localshow-wig_escape=66 localshow-tidal_selfie=66 localshow-rc_regatta=66 localshow-kindergarten_walk=66 localshow-windchime_alley=66
// views localshow-symphony_tuba=66 localshow-robot_launch=195 localshow-art_heist_swap=66 localshow-zero_days_sign=66 localshow-geiger_panic=127 localshow-delay_lunchbox=66
// views localshow-vip_honor_guard=66
// views district-pigeons=66 district-teapot=66 district-pollen=66 district-cinema=66 district-shutter=66 district-durianRack=66
// views district-sprinkler=66 district-seesaw=66 district-trashStation=66 district-newsVan=66 district-artPedestal=66 district-insSign=66
// views district-basketball=66 district-flourSack=66 district-hedgeMaze=66 district-dinoFossil=66 district-hospitalBed=66 district-lakeFountain=66
// views district-quietBoard=66 district-conveyorBelt=66 district-magnetCrane=66 district-cryoValve=66 district-wetConcrete=66 district-portaPotty=66
// views district-towerCraneCtrl=66 district-siteMegaphone=66 district-fishTank=66 district-champagnePier=66 district-foghorn=66 district-operaGong=66
// views district-saltPile=66 district-fishNetTrap=66 district-birdStation=66 district-waveTank=66 district-reedBounce=66 district-morseKey=66
// views district-vinylDeck=66 district-sailWindmill=66 district-lifeboatSled=66 district-weatherBalloon=66 district-anglerBucket=66 district-windTunnel=66
// views district-conductor=66 district-cuckooClock=66 district-hazmatInflate=66 district-glowMicrowave=66
// views daily-time_morning_tree-drop=66 daily-street_treadmill_demo-dash=66 daily-roving_wedding_convoy-drop=66
// views localshow-robot_launch-dash=195 localshow-tidal_selfie-drop=66 localshow-zero_days_sign-drop=66 localshow-geiger_panic-dash=127 localshow-street_busker-drop=132
// views district-hedgeMaze-dash=66 district-fishNetTrap-dash=66 district-siteMegaphone-dash=66 district-hospitalBed-dash=66 district-lifeboatSled-dash=66
// views district-insSign-drop=66 district-quietBoard-drop=66 district-pigeons-drop=66 district-wetConcrete-drop=66 district-artPedestal-drop=66
// views district-birdStation-drop=66 district-dinoFossil-drop=66 district-newsVan-drop=66
// views railshow-metro_rush_door-dash=132 railshow-metro_cabin_swing-drop=132
// views railshow-metro_busker=132 railshow-metro_rush_door=132 railshow-metro_cabin_swing=132
{
  const pop=WorldEncounters,city=DistrictPlay;
  function place(x,z){
    Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,inv:120,dashT:0});
  }
  const hasRoom=id=>Object.entries(RoomEncounters).find(([k,list])=>list.includes(id))?.[0];
  function room(id){
    const program=hasRoom(id);
    if(!program)throw Error('unknown venue '+id);
    const sites=[];
    for(const b of CITY3D.allBuildings)if(b.floors?.length&&b.enterable!==false&&!b.infill&&!b.newBay&&!b.airport&&!b.marina){
      for(let level=0;level<Math.min(b.floors.length,6);level++)
        if(indoorRoomKind({building:b,level})===program&&!/停车|车库|车场/.test(b.name)&&!/(parking|garage)/.test(b.floors[level].program))sites.push([b,level]);
    }
    sites.sort((a,b)=>b[0].w*b[0].h-a[0].w*a[0].h);
    for(const [b,level] of sites.slice(0,17)){
      if(StoryRoutes.reserved(b)||!CITYGAME.enterBuilding(b.id,level))continue;
      let spot,high=-1;
      for(const f of MAP[0].free){
        const x=f.x+.5,z=f.y+.5;
        if(isBlockedAt(x*TILE,z*TILE,15))continue;
        let score=0;
        for(const [u,v] of [[-1,0],[1,0],[0,1],[0,-1],[.76,.83],[-.87,.76],[.79,-.7],[-.76,-.82]]){
          if(!isBlockedAt((x+u*1.62)*TILE,(z+v*1.62)*TILE,13))score+=4;
          if(!isBlockedAt((x+u*2.66)*TILE,(z+v*2.66)*TILE,10))score++;
        }
        if(score>high){spot={x:x*TILE,y:z*TILE,baseY:CITYGAME.floorBaseY(),yaw:0};high=score;}
        if(score>=40)break;
      }
      if(high>=24)return spot;
      CITYGAME.leaveBuilding();
    }
    throw Error('no floors for '+program);
  }
  function camera(ev,side=0,fit=1){
    const m=ev.mesh;
    m.updateWorldMatrix(true,true);
    const box=new THREE.Box3();
    MeshKit.bounds(m,box);
    const sz=box.getSize(new THREE.Vector3()),p=box.getCenter(new THREE.Vector3());
    const h=ev.baseY??m.position.y??0;
    const big=sz.length()>17||box.isEmpty()||!Number.isFinite(p.x+p.z+p.y);
    if(big)p.set(ev.x/TILE,h+1,ev.y/TILE);
    const scale=big?3.54:Math.min(6.1,Math.max(1.32,sz.y*1.12,Math.hypot(sz.x,sz.z)*.78));
    const people=EventNPCs.actors(ev);
    const useHeight=people.length||ev.id==='street_bronze_statue';
    const indoor=G.inBuilding||BAYRAIL.active();
    const C=Math.min(Math.max(p.y,h+(useHeight?.875:.42)),h+2.04);
    let d=Math.max(useHeight?2.21:1.57,scale)*fit;
    if(ev.id==='street_drone_show')d=4.55;
    if(['crab_auction','goose_patrol','dog_leash_tangle','school_balloons'].includes(ev.id))d=4.38;
    const extra=['indoor_apt_cabbage','indoor_gym_yoga_balls','indoor_gym_protein','street_barber_stall'].includes(ev.id);
    if(extra){
      p.z+=Math.cos(m.rotation.y)*.8;p.x+=Math.sin(m.rotation.y)*.8;
      d=Math.max(d,3.041);
    }
    const views=[];
    for(const a0 of [extra?1.14:.39,-.34,.733,-.812,.036,1.27,-1.38,2.7,-2.62]){
      const a=side||m.rotation.y+a0;
      const eye=[p.x+Math.sin(a)*d,Math.min(h+(indoor?2.56:6.71),Math.max(h+1.327,C+d*(extra?.611:.503))),p.z+Math.cos(a)*d];
      let weight=0;
      if(!side){
        for(const person of people){
          const dx=person.x/TILE-p.x,dz=person.y/TILE-p.z,along=dx*Math.sin(a)+dz*Math.cos(a);
          if(along<.116||along>d+.27||eye[1]>h+3.78&&along>2)continue;
          weight+=Math.max(0,1-Math.abs(dx*Math.cos(a)-dz*Math.sin(a))/.733)*8;
        }
        if(!BAYRAIL.active())for(const v of [.08,.54]){
          if(!CONTACT3.sight(eye[0]*TILE,eye[2]*TILE,p.x*TILE,p.z*TILE,ev.part,eye[1]-h,C-h+v))weight+=16;
        }
        if(!BAYRAIL.active())for(const v of [.62,.819,1]){
          if(isBlockedAt((p.x+(eye[0]-p.x)*v)*TILE,(p.z+(eye[2]-p.z)*v)*TILE,8))weight+=3;
        }
        weight+=a0* a0*(extra?.25:.49);
      }
      views.push({eye,weight});
      if(side||weight<.1)break;
    }
    const eye=views.sort((a,b)=>a.weight-b.weight)[0].eye;
    return {eye,focus:[p.x,C,p.z],size:sz.toArray(),gaze(){look(eye,[p.x,C,p.z],61);}};
  }
  const shown=m=>{
    while(m&&m!==R3.scene){if(!m.visible)return false;m=m.parent;}
    return m===R3.scene;
  };
  function approach(o,api){
    for(const d of [1.73,1.412,1.059,.826])for(const i of [0,1,-1,2,-2,3,-3,4]){
      const a=(o.yaw||0)+i*.785398,x=o.x/TILE+Math.sin(a)*d,z=o.y/TILE+Math.cos(a)*d;
      if(isBlockedAt(x*TILE,z*TILE,9))continue;
      place(x,z);
      if(api.offer()?.ref===o)return true;
    }
    place(o.x/TILE+.122,o.y/TILE+.92);
    return false;
  }
  function direct(o,api,via){
    if(via==='drop'){
      api.emit('drop',{p:{x:o.x,y:o.y,floor:G.floor,fromRat:true,runny:1}});
    }else if(via==='dash'){
      place(o.x/TILE+.18,o.y/TILE+1.139);
      rat.dashT=.16;
      api.update(1/60);
      rat.dashT=0;
    }
  }
  function localSet(id,which,via){
    const district=which==='localshow',inside=id.startsWith('indoor_');
    const area=district&&Object.keys(DistrictEvents).find(k=>DistrictEvents[k].some(o=>o.id===id));
    if(inside&&G.inBuilding)CITYGAME.leaveBuilding();
    pop.reset();Encounters.reset();
    if(!district){
      const expect=Object.keys(WorldEncounters.ids());
      if(pop.ids().length!==60)throw Error('new encounter '+pop.ids().length);
    }
    const api=district?city:pop;
    const energy=area==='sail-energy';
    if(id.startsWith('time_'))VisualSettings.setHour(({morning:7,noon:12.4,dusk:17.89,night:21.28})[id.split('_')[1]]);
    if(id.startsWith('wx_'))WX.set(id.includes('fog')?'fog':id.includes('storm')?'storm':id.includes('rain')?'rain':'clear',{instant:true});
    const vehicle=['street_driving_school','roving_sprinkler','roving_wedding_convoy','roving_icecream_van','roving_armored_cash','roving_fruit_pickup','roving_street_sweeper','roving_bots_deadlock'].includes(id);
    let spot;
    if(inside)spot=room(id);
    else if(energy){
      CITYGAME.goto(1461,133);
      for(let j=0;j<128&&!spot;j++){
        const x=1444.5+j%13*2.93,z=126.5+Math.floor(j/13)*2.1;
        if(!TIDE_SITE.plantZone(x,z))continue;
        if(![[0,0],[1.71,0],[-1.71,0],[0,1.59],[0,-1.59],[1.61,2.18],[-1.61,2.18]].every(([a,b])=>!isBlockedAt((x+a)*TILE,(z+b)*TILE,21)))continue;
        spot={x:x*TILE,y:z*TILE,baseY:StreetScene.groundAt(x*TILE,z*TILE),yaw:0};
      }
      if(!spot)throw Error('no site inside plant');
    }else{
      const region=CITY3D.districts.find(d=>d.id===area);
      const zone=region||CITY3D.districts.find(d=>d.id==='civic-park');
      const list=CITY3D.fillers.filter(f=>f.district===zone.id&&f.w*f.h>50);
      let x=zone.labelX,z=zone.labelY,high=-1;
      list.sort((a,b)=>b.w*b.h-a.w*a.h);
      CITYGAME.goto(x-.5,z-.5);
      for(let i=0;i<810;i++){
        const f=list[i];
        const tx=f?f.x0+f.w*.5:Math.floor(zone.x0+(zone.x1-zone.x0)*(i*.618033%1))+.5;
        const tz=f?f.y0+f.h*.5:Math.floor(zone.y0+(zone.y1-zone.y0)*(i*.284171%1))+.5;
        const h=StreetScene.groundAt(tx*TILE,tz*TILE);
        const fits=(a,b)=>!CITY3D.isSea(a,b)&&!isRoadCell(Math.floor(a),Math.floor(b))&&!isBlockedAt(a*TILE,b*TILE,20)&&
          Math.abs(StreetScene.groundAt(a*TILE,b*TILE)-h)<.09;
        if(CITY3D.districtAt(tx,tz)?.id!==zone.id||!fits(tx,tz))continue;
        if(id==='robot_launch'&&Math.hypot(tx-1161,tz-390)<12)continue;
        if(id==='time_morning_tree'&&Math.hypot(tx-150.5,tz-21.5)<12)continue;
        if(id==='hygiene_award'&&Math.hypot(tx+29.5,tz+25.5)<22)continue;
        let score=0;
        for(let j=0;j<12;j++){
          const u=Math.sin(j*Math.PI/6),v=Math.cos(j*Math.PI/6);
          if(!fits(tx+u*2.21,tz+v*2.21))continue;
          score+=4;
          if(fits(tx+u*4.72,tz+v*4.72))score+=2;
          if(fits(tx+u*6.62,tz+v*6.62))score++;
        }
        if(score>high){high=score;x=tx;z=tz;}
        if(score===84)break;
      }
      CITYGAME.goto(x-.5,z-.5);
      if(high<0){x=rat.x/TILE;z=rat.y/TILE;}
      spot={x:x*TILE,y:z*TILE,baseY:StreetScene.groundAt(x*TILE,z*TILE),yaw:vehicle?Math.PI/2:0};
    }
    if(id==='roving_wedding_convoy'&&via){
      // 在宽阔路段俯看整支车队和事故末端，避免被窄街骑楼的雨棚遮挡。
      CITYGAME.goto(175,31);
      spot={x:175.5*TILE,y:31.5*TILE,baseY:StreetScene.groundAt(175.5*TILE,31.5*TILE),yaw:Math.PI/2};
    }
    const load=()=>district?api.debugSpawn(area,id,spot):api.debugSpawn(id,spot);
    let e;
    if(vehicle&&!(id==='roving_wedding_convoy'&&via)){
      for(const [x,z] of [[175,31],[442,373],[737,443],[147,467]]){
        CITYGAME.goto(x,z);
        for(let i=0;i<4&&!e;i++)e=api.debugSpawn(id);
        if(e)break;
      }
      if(e){
        spot={x:e.x,y:e.y,baseY:e.baseY,yaw:e.mesh.rotation.y};
        CITYGAME.goto(e.x/TILE-.5,e.y/TILE+2.65);
      }
    }
    e??=load();
    if(!e||!e.mesh)throw Error('not mounted '+id);
    const entered=approach(e,api);
    const frame=m=>{
      const x=m.x/TILE,z=m.y/TILE,h=m.baseY||0;
      const eye={
        street_treadmill_demo:[-.341,1.503,2.318,0,.943,0,52],
        tidal_selfie:[-.794,2.269,4.718,0,1.077,0,54],
        time_morning_tree:[1.944,4.672,3.957,0,1.62,0,63],
        robot_launch:[1.757,2.513,3.964,0,.846,0,55],
        roving_wedding_convoy:[-4.1,13.733,6.2,-4.325,.626,0,54],
        street_busker:[1.69,2.723,3.922,0,.752,0,51]
      }[id];
      return eye?{gaze:()=>look([x+eye[0],h+eye[1],z+eye[2]],[x+eye[3],h+eye[4],z+eye[5]],eye[6])}:camera(m);
    };
    let camera0=frame(e);
    camera0.gaze();
    let used,retired,back,air,fixture,fresh,tow,placed,actors=0;
    const coords=()=>[Math.round(e.x/TILE*10)/10,Math.round(e.y/TILE*10)/10,+(e.baseY||0).toFixed(2)];
    const spawn=coords();
    const late=Tide.fieldFrames>80?Tide.fieldFrames-70:0;
    const stage={};
    drive=()=>{
      rat.inv=100;
      if(frames===2&&!vehicle){camera0=frame(e);camera0.gaze();}
      if(frames===5){
        if(e.id==='zero_days_sign')check(e.mesh.ok.visible&&!e.mesh.zero.visible,'initial digits');
        placed=shown(e.mesh);actors=EventNPCs.actors(e).length;}
      if(frames===12&&!e.disrupted){
        const touch=api.offer();
        if(touch?.ref!==e)approach(e,api);
        const turn=api.offer();
        if(via)direct(e,api,via);
        else if(turn?.ref===e)api.use(turn);
        else api.use({ref:e,isEvent:true});
        fixture=turn?.ref===e;
      }
      if(frames===17){
        used=e.disrupted;air=shown(e.mesh);
        if(e.part?.broken){
          const remnants=[];
          R3.scene.traverse(o=>{if(o.name==='奇遇散件 · '+id&&shown(o))remnants.push(o.children.length);});
          stage.remnants=remnants;
        }
      }
      if(vehicle&&!via&&frames<43&&e.mesh.parent&&!e.part?.broken){
        if(e.id==='roving_wedding_convoy'){
          const a=e.mesh.rotation.y,x=e.x/TILE-4.92*Math.sin(a),z=e.y/TILE-4.92*Math.cos(a);
          look([x+8*Math.cos(a)+5*Math.sin(a),e.baseY+6,z-8*Math.sin(a)+5*Math.cos(a)],[x,e.baseY+.794,z],56);
        }else camera(e,e.mesh.rotation.y+.984,1.08).gaze();
      }
      if(district&&['viaduct_top','forklift_drift','camping_mattress'].includes(id)&&frames>12&&frames<43+late&&shown(e.mesh)){
        const x=e.x/TILE,z=e.y/TILE+(e.mesh.mat?.position.z||0),y=e.baseY;
        const d=id==='viaduct_top'?2.39:4.23;
        look([x+.659*d,y+.83*d,z+.753*d],[x,y+.228*d,z],57);
        stage.movement=Math.max(stage.movement||0,Math.hypot(x-spawn[0],z-spawn[1]));
      }
      if(late){
        Tide.fieldShot=frames===late+39?label+'-settled':district&&[63,94,121].includes(frames)?label+'-t'+frames:'';
      }
      if(frames===43+late){
        stage.hit=coords();stage.broken=!!e.part?.broken;
        if(e.id==='zero_days_sign')check(!e.mesh.ok.visible&&e.mesh.zero.visible,'cleared digits');
        tow=!!EncounterFleet.awaiting(e);
        if(!tow&&e.mesh.parent){
          G.t=Math.max(G.t,e.expire+.02);Encounters.reset();api.update(1/60);
        }
        retired=tow||(!e.mesh.parent&&EventNPCs.actors(e).length===0&&!CITYPARTS.dynamicSolids().some(o=>o.group===e.mesh));
      }
      if(frames===54+late){
        if(tow)pop.reset();
        if(e.part?.broken){G.t+=1.85;Encounters.reset();api.update(1/60);}
        const next=load();
        if(!next)return;
        back=next;
        approach(next,api);frame(next).gaze();
      }
    };
    report=()=>{
      fresh=!!back&&back!==e&&back.mesh!==e.mesh&&!back.disrupted&&shown(back.mesh);
      if(energy)check(TIDE_SITE.plantZone(e.x/TILE,e.y/TILE),'outside plant');
      if(district&&via)check(e.mode===(via==='drop'?'poop':via),'wrong disruption branch');
      note('event',{id,via,name:e.name||e.title,area,inside,spawn,...stage,entered,actors,placed,fixture,used,air,retired,tow,fresh});
      check(placed&&used&&retired&&fresh,'missing life stage');
      if(id==='zero_days_sign')check(back.mesh.ok.visible&&!back.mesh.zero.visible,'fresh digits');
    };
  }
  routes.railshow=(id,key,via)=>{
    const cabin=id==='metro_cabin_swing',rush=id==='metro_rush_door';
    const go=xs=>xs.split(' ').forEach(a=>routes.interchange(a));
    if(!BAYRAIL.active())go('entry lift first second arc hall');
    if((rush||cabin)&&Tide.railState().mode==='hall')go('gates stairs platform');
    if((rush||cabin)&&Tide.railState().mode==='platform')go('arrival');
    if(cabin&&Tide.railState().mode==='platform')go('board');
    const s=Tide.railState();
    if(!s||!MetroEvents[id].modes.includes(s.mode))throw Error('rail state '+s?.mode);
    city.update(1/60);
    const car=cabin?RailTrain.carAt(s.train,s.along):null;
    if(!cabin&&!rush)go('gates');
    const u=s.u+(rush?0:-1.52),v=rush?s.dir*(s.st.island?2.646:3.447):s.v;
    const load=()=>{
      const p=car?RailTrain.floorPoint(car,0,0):BAYRAIL.stationSpot(u,v);
      const yaw=car?0:Math.atan2(-p.dz,p.dx)+((rush?s.dir:v)>0?Math.PI:0);
      return city.debugMetro(id,{x:p.x*TILE,y:p.z*TILE,baseY:p.y,yaw,car});
    };
    const ev=load();
    if(!ev?.mesh)throw Error('rail event absent');
    let seen,entered,used,retired,second,error=0;
    const mode=s.mode,actors=EventNPCs.actors(ev).length;
    drive=()=>{
      rat.inv=100;
      if(frames===5)seen=shown(ev.mesh);
      if(frames===12){
        entered=city.metroOffer()?.ref===ev;
        if(via==='drop'){
          city.emit('drop',{p:{x:rat.x,y:rat.y,fromRat:true,railCar:car,railStation:s.st,deckY:s.y}});
          used=ev.disrupted;
        }else if(via==='dash'){
          rat.dashT=.148;city.update(1/60);rat.dashT=0;used=ev.disrupted;
        }else used=city.metroUse();
      }
      if(frames===107){
        G.t=Math.max(G.t,ev.expire+.021);
        Encounters.reset();city.update(1/60);
        retired=!ev.mesh.parent&&city.metroEvent()!==ev&&!EventNPCs.actors(ev).length;
      }
      if(frames===118)second=load();
      if(car){
        const p=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(VehicleFrame.orientation(car)).add(RailTrain.floorPoint(car,0,0));
        const m=(second||ev).mesh;
        if(m.parent)error=Math.max(error,p(0,0,0).distanceTo(m.position));
        look(p(.483,1.331,.912).toArray(),p(-.054,.518,-.074).toArray(),77);
      }else{
        const origin=ev.mesh.position,a=ev.yaw;
        const local=(x,y,z)=>[origin.x+x*Math.cos(a)+z*Math.sin(a),origin.y+y,origin.z-x*Math.sin(a)+z*Math.cos(a)];
        if(rush)look(local(-.191,1.041,-1.428),local(.071,.821,-.422),77);
        else look(local(1.52,1.109,.829),local(0,.423,.524),68);
      }
      Tide.fieldShot=frames===81||frames===110?label+'-'+frames:'';
    };
    report=()=>{
      const fresh=!!second&&shown(second.mesh)&&!second.disrupted;
      note('metro',{id,name:ev.name,mode,via,deck:ev.baseY,foot:s.y,actors,seen,entered,used,retired,fresh,error});
      check(seen&&entered&&used&&retired&&fresh&&error<.3,'rail life cycle');
    };
  };
  routes.daily=routes.localshow=localSet;
  // 常驻机关取已登记的实物，只有原物确实损毁才在隔离实例中重建场景作恢复对照。
  function siteCamera(p){
    const x=p.x/TILE,z=p.y/TILE,h=p.baseY||0;
    const front={
      cinema:[-2.07,2.581,.216,0,1.843,4.466,52],
      sprinkler:[1.199,1.328,1.386,0,.516,0,58],
      anglerBucket:[2.306,1.216,1.624,.416,.523,.438,52],
      newsVan:[4.315,2.547,3.624,0,1.365,-.185,51],
      hospitalBed:[1.712,1.528,-3.813,.351,.814,.125,49],
      lakeFountain:[2.785,1.788,3.517,0,1.501,0,57],
      morseKey:[-1.079,1.738,1.316,0,.789,0,56],
      fishNetTrap:[-1.625,3.641,-1.211,0,.941,0,67],
      siteMegaphone:[.449,3.814,-.983,0,1.695,0,54],
      wetConcrete:[2.016,2.286,2.884,0,.063,0,52],
      vinylDeck:[1.031,2.713,3.233,0,.619,0,59],
      hedgeMaze:[.498,1.642,.988,0,.643,.405,61],
      seesaw:[1.518,1.517,2.249,0,.759,0,56],
      basketball:[.573,.72,.935,0,.413,0,58],
      waveTank:[1.872,1.989,2.219,0,1.062,0,58],
      shutter:[1.251,1.736,3.337,0,1.382,0,55]
    }[p.kind];
    if(!front)return camera(p);
    const [a,b,c,u,v,w,fov]=front;
    return {gaze:()=>look([x+a,h+b,z+c],[x+u,h+v,z+w],fov)};
  }
  routes.district=(id,which,via)=>{
    Encounters.reset();
    city.update(1/60);
    const options=()=>city.props().filter(p=>p.kind===id&&p.mesh&&!p.part?.broken);
    if(!options().length)city.reset();
    const p=options()[0];
    if(!p){
      note('absent',{id,kinds:Array.from(new Set(city.props().map(p=>p.kind)))});
      check(false,'absent '+id);return;
    }
    CITYGAME.goto(p.x/TILE-.5,p.y/TILE+2.61);
    const x=p.x/TILE,z=p.y/TILE;
    if(p.cool>G.t)G.t=p.cool+.1;
    place(x,z+3.237);
    let o=p,view=siteCamera(p),used,entered=false,locked,restored,broken,ready,reset=false,visible;
    const counts={};
    view.gaze();
    drive=()=>{
      rat.inv=100;
      if(frames===2){
        view=siteCamera(p);view.gaze();
      }
      Tide.fieldShot='';
      if(frames===5)visible=shown(p.mesh);
      if(frames===10&&['basketball','durianRack','hospitalBed','lifeboatSled','champagnePier','anglerBucket','trashStation','lakeFountain'].includes(id)){
        const H=p.baseY||0;
        if(id==='hospitalBed')look([x+3.035,H+1.993,z-3.942],[x+.89,H+.764,z-.276],55);
        else if(id==='lifeboatSled')look([x+1.318,H+5.441,z-.751],[x+.916,H+.562,z],52);
        else look([x+2.619,H+3.29,z+3.619],[x,H+1.516,z],58);
      }
      if(frames===20&&['basketball','durianRack','hospitalBed','lifeboatSled','champagnePier','anglerBucket','trashStation','lakeFountain'].includes(id)){
        Tide.fieldShot=label+'-launch';
      }
      if(frames===42)view.gaze();
      if(frames===11){
        entered=approach(p,city);
        const turn=city.offer();
        if(turn?.ref!==p){place(x+.187,z+.873);}
        const offer=city.offer();
        if(via==='dash'||via==='drop'){
          direct(p,city,via);
          used=p.cool>G.t;
        }else if(offer?.ref===p)used=city.use(offer);
        else if(p.cool>G.t)used=true;
        counts.firedAt=G.t;counts.cool=p.cool;
      }
      if(frames===17){
        broken=!!p.part?.broken;
        locked=city.offer()?.ref!==p&&p.cool>G.t;
      }
      if(frames===39&&!broken){
        const age=G.t-counts.firedAt;
        for(const k in p)if(k.endsWith('Until')&&p[k]>G.t)counts[k]=+(p[k]-G.t+age).toFixed(2);
      }
      if(frames===43){
        place(x,z+3.43);
        if(!p.part?.broken){
          const until=Math.max(p.cool,...Object.keys(p).filter(k=>k.endsWith('Until')).map(k=>+p[k]||0));
          G.t=Math.max(G.t,until+.11);
          Encounters.reset();
          for(let i=0;i<28;i++)city.update(.037);
        }else{
          broken=true;reset=true;
          city.reset();
          o=options()[0];
          if(!o)return;
          CITYGAME.goto(o.x/TILE-.5,o.y/TILE+2.42);
          siteCamera(o).gaze();
        }
      }
      if(frames===56&&o){
        restored=shown(o.mesh)&&!o.part?.broken&&o.cool<=G.t;
        ready=approach(o,city);
        if(!ready)ready=city.offer()?.ref===o;
        place(o.x/TILE+2.434,o.y/TILE+2.434);
      }
    };
    report=()=>{
      note('fixture',{id,via,label:p.label,point:[x,p.baseY,z],entered,visible,used,locked,broken,reset,restored,ready,...counts});
      check(visible&&used&&locked&&restored&&ready,'missed fixture step');
    };
  };
}
