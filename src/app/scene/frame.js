// 单局场景的装配与帧顺序。镜头取本帧轨道姿态，交互投影取遮挡校正后的最终镜头。
const G3 = (function(){
  const api = {
    started: false,
    paused: false,
    booted: false,
    ready: false,
    get hero(){return HERO3.active.id;}
  };
  rat.hero=HeroChoice.load().id;
  let fpsAcc=0,fpsN=0,lastVisualTime=0;
  // 相机和光源矩阵均就位后再裁剪，保留画面外投进来的阴影。
  function prepareInstances(camera,sun,view){
    VISIBILITY3.beginFrame(camera,view);
    BAYRAIL.prepareCover(view);
    CWATER?.prepareCover(camera,view);
    TIDE_MARINA_SKIN.prepareCover(camera,view);
    MarinaGardenView.prepareCover(camera,view);
    TIDE_FRAME.prepareCover(view);
    W3.prepareCover(camera);
    CB3.prepareCover(view);
    SITE3.prepareCover(camera,view);
    JINGHU.prepareCover(camera,view);
    HOSPITAL.prepareCover(camera,view);
    TVTOWER.prepareCover(camera,view);
    POLICE_STATION.prepareCover(camera,view);
    TIDE_ISLES.prepareCover(camera,view);
    CBAY.cull(view,camera,RoadDamage.count>0);
    CP3.cull(view,camera);
    CR3.cull(view,camera);
    sun.shadow.updateMatrices(sun);
    const shadow=sun.shadow.getFrustum();
    CB3.prepareShadows();
    OldFixtures.cullTrees(view,shadow);
  }
  function locateLight(){
    const underground=TideSewer.active()||(BAYRAIL.active()?BAYRAIL.height()<-1:
      G.inBuilding?CITYGAME.floorBaseY()<-1:rat.bayTunnel&&CITYGAME.ratGroundY()<-1);
    DAY3.locate(CITY3D.districtAt(rat.x/TILE,rat.y/TILE),!!underground);
  }
  function preBoot(){
    R3.init(prepareInstances);
    VisualSettings.syncParticles();
    locateLight();
    C3.init(R3.camera);
    FX3.init(R3.scene,R3.camera);
    WX3.init(R3.scene,R3.camera,G.weather,weatherOutside,RainCover);
    UI3.showStart();
    FocusView.init();
    api.pauseGame=setPaused;
    api.booted = true;
  }

  function stopPlaying(){
    PlayInput.clear();
    I3.cancel();
  }
  api.returnToTitle=function(){
    stopPlaying();
    api.started=api.paused=false;
    reset();
    UI3.showStart();
  };
  api.start=function(){
    if(api.started)return;
    api.started=true;
    api.paused=false;
    UI3.hideStart();
    UI3.setPaused(false);
    musicBank.start();
    C3.resumeLook();
    const touch=Tide.mobile;
    UI3.teach(touch?'touch':'mouse',touch?'左半屏移动，长按蓄力 · 右半屏转视角 · 满蓄松手喷射':'空格跳跃 · 左键拉屎/空中推进缓降 · M 地图 · Esc 暂停');
  };

  function setPaused(on){
    if(api.paused===on)return;
    api.paused=on;
    if(on)stopPlaying();
    else C3.resumeLook();
    UI3.setPaused(on);
  }
  api.afterReset = function(){
    if(!api.booted)preBoot();
    api.wasInHole=false;
    PlayInput.clear();
    Interactions.reset();
    /* 如果上一局在楼里/电梯里，先把城市状态复位到室外。 */
    CITYGAME.afterReset();
    FX3.reset();
    WX3.reset();
    Comedy.emit('reset');
    TideSpeech.reset();
    /* 重开时把被抓演出与镜头偏移一起清掉，避免停在半路 */
    Capture.reset();
    ActorModels.clearModels();

    // 本局的家具布局可能改变。用现有碰撞网格确认出生点。
    if(isBlockedAt(rat.x,rat.y,11)){
      const spot=nearestFreeSpot(rat.x,rat.y,0);
      if(spot){rat.x=spot.x;rat.y=spot.y;}
    }
    HomeDoors.reset();
    W3.build(R3.scene);
    /* 新城只建一次；重置时保留静态城市，不重复吃构建时间。 */
    CITYGAME.build(R3.scene);
    OldTownView.syncIndoorView();
    if(Tide.loading)__bridge(8,88);
    OldTownView.buildStatic();
    if(Tide.loading)__bridge(8,96);
    CONTACT3.bindLegacy();
    TideDynamics.reset();
    OLDSTAIRS3.bind();
    seedLocalLife();
    CITYCATS.update();
    hud();
    OldTownView.placeItems();
    ActorModels.preparePlayer();
    C3.reset();
    api.ready = true;

    hud();
  };
  /* ---------- 渲染 ---------- */
  function render(){
    if (!api.booted || !api.ready) return;
    const dt = displayDt;
    const profile=Tide.benchMode?Tide.prof:null;
    profile?.start();
    // 轿厢、乘客与镜头共用这一帧的高度，不能先渲染角色再移动电梯。
    if(!api.paused && !G.over)CITYGAME.updateVertical(dt);
    OldTownView.update();
    const ratModel=ActorModels.player;
    // 列车、脚下位置、模型和镜头同帧更新，避免高速移动时镜头落后一帧。
    BAYRAIL.update(dt,{paused:G.paused,player:{x:rat.x/TILE,z:rat.y/TILE}});
    profile?.mark('r.bayrail');
    CITYGAME.updateTraffic(dt);
    // 抓取点要等追兵和主角的模型同步后才确定。其余帧先更新镜头供角色裁剪。
    const held=Capture.active();
    if(!held)C3.update(dt);
    const base=playerSceneGround();
    R3.setFocus(rat.x,rat.y,base);
    // 仅重绘时两组视觉效果仍沿用一帧的步长，镜头和模拟保留零步长。
    const effectDt=dt||1/60;
    locateLight();
    WX3.update(effectDt,{rat,floor:G.floor,baseY:base,weather:G.weather,flash:G.flash,
      fxQuality:FX3.quality,cabin:BusRide.shelter(),cinematic:!!TIDE_DISTRICT.show()});
    profile?.mark('r.wx3');
    if (!G.inBuilding) W3.sync(dt);
    profile?.mark('r.cam_w3');
    ActorModels.syncWorld();
    profile?.mark('r.syncWorld');

    /* 交互演出：必须放在 syncWorld 之后，根节点的位移/缩放才是叠加
       在“本帧正确位置”上的，而不是被 syncWorld 覆盖掉。 */
    I3.update(dt);

    /* 被抓演出：必须在 syncWorld / I3 之后，位移与姿态是叠在
       本帧正确位置上的，不会被同步逻辑覆盖掉 */
    if(held){
      Capture.update(dt);
      C3.update(dt);
    }
    if(ratModel.group.visible&&!Capture.active()){
      if(TIDE_RUNAWAY.active())TIDE_RUNAWAY.hero(ratModel.group);
      else if(TIDE_FERRY.riding()){
        if(TIDE_CAPSIZE.active())ShipwreckView.hero(ratModel.group,TIDE_FERRY.boat());
        else CONTACT3.fitStreet(ratModel.group,ratModel.feet);
      }
      else if(!TIDE_FRAME.inside()||!TIDE_AIRPORT.state().rest){
        CONTACT3.fitPose(ratModel.group);
        CONTACT3.fitStreet(ratModel.group,ratModel.feet);
      }
      Capture.landing(dt,ratModel.group);
      Ragdoll.update(ratModel,rat,G.hitStop>.015?0:dt,true);
      if(!ratModel.doll?.frame)ratModel.fitTail?.(CONTACT3.fitTail);
      const depth=Burrow.depth();
      ratModel.group.position.y-=depth*(HERO3.active.body.height+.085);
      if(depth>=.999)ratModel.group.visible=false;
    }

    if (api._i3Floor !== G.floor){
      api._i3Floor = G.floor;
      if(I3.busy())I3.cancel();
    }

    OldFixtures.update(dt);
    profile?.mark('r.pose_pf3');
    const fxPolice=PATROL3.policeList();
    const fxNpcs = fxPolice.length ? (G.npcs || []).concat(fxPolice) : G.npcs;
    const cars=G.inBuilding&&WorldManager.streetVisible()?WorldManager.streetActors().cars:G.cars;
    FX3.update(effectDt, {
      owners: G.owners, ownerModels: ActorModels.tracked.owners, cars, npcs: fxNpcs, cats: G.cats,
      fires:G.fires,localFire:TideFire.local, parts: G.parts, texts: G.texts, rings: G.rings,
      debris:G.debris,scope:WorldManager.layer(),
      floor: G.floor, roomY: G.inBuilding ? CITYGAME.floorBaseY() : undefined
    });
    profile?.mark('r.fx3');
    CITYGAME.applyAtmosphere();

    /* 20× 城市：道路/建筑/街景/车流的更新与室内电梯动画 */
    CITYGAME.update(dt,{verticalDone:true});
    profile?.mark('r.citygame');

    C3.finishFrame();
    // 在 Three.js 渲染前同步逆矩阵，投影使用本帧最终的镜头姿态。
    C3.camera.updateMatrixWorld();
    if(held)Capture.clearView(C3.camera);
    FocusView.update();
    profile?.mark('r.pointer');
    const playing=api.started&&!api.paused&&!G.over;
    VisualSettings.rate(performance.now(),playing);
    const visualDt=playing?clamp(CityTime.elapsed-lastVisualTime,0,.05):0;
    lastVisualTime=CityTime.elapsed;
    SceneLights.update(visualDt,R3.target);
    profile?.mark('r.light3');
    NEAR3.update(visualDt,R3.scene,R3.target,NearbyGround);
    profile?.mark('r.near3');
    Pranks.frame(R3.camera);
    profile?.mark('r.surf_prank');
    R3.render(SceneSubmit.draw);

    fpsAcc += dt; fpsN++;
    if (fpsAcc > 0.5){
      const fpsShow = Math.round(fpsN / Math.max(0.001, fpsAcc));
      fpsAcc = 0; fpsN = 0;
      UI3.setFps(fpsShow);
    }
  }
  api.renderFrame = render;

  return api;
})();
