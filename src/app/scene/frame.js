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
  let fpsAcc=0,fpsN=0;
  function preBoot(){
    R3.init();
    C3.init(R3.camera);
    FX3.init(R3.scene,R3.camera);
    WX3.init(R3.scene,R3.camera);
    UI3.showStart();
    FocusView.init();
    api.pauseGame=setPaused;
    api.booted = true;
  }

  function stopPlaying(){
    PlayInput.clear();
    I3.cancel();
    FocusView.hide();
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
    CITYGAME.onStart();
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
    Comedy.emit('reset');
    TideSpeech.reset();
    /* 重开时把被抓演出与镜头偏移一起清掉，避免停在半路 */
    Capture.reset();
    C3.setTargetOffset(0, 0);
    ActorModels.clearModels();

    // 本局的家具布局可能改变。用现有碰撞网格确认出生点。
    if(isBlockedAt(rat.x,rat.y,11)){
      const spot=nearestFreeSpot(rat.x,rat.y,0);
      if(spot){rat.x=spot.x;rat.y=spot.y;}
    }
    W3.build(R3.scene);
    W3.setFloor(G.floor);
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
    // 在实际的主场景渲染目标上预编译，重开沿用已有缓存。
    if (!api.ready) FINISH3.compile(R3.scene, R3.camera);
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
    C3.update(dt);
    TIDE_ISLES.camera(R3.camera);
    R3.setFocus(rat.x, rat.y);
    R3.updateSky();
    W3.setFloor(G.floor);
    if (!G.inBuilding) W3.sync(G.t);
    profile?.mark('r.cam_w3');
    ActorModels.syncWorld();
    profile?.mark('r.syncWorld');

    /* 交互演出：必须放在 syncWorld 之后，根节点的位移/缩放才是叠加
       在“本帧正确位置”上的，而不是被 syncWorld 覆盖掉。 */
    I3.update(dt);

    /* 被抓演出：必须在 syncWorld / I3 之后，位移与姿态是叠在
       本帧正确位置上的，不会被同步逻辑覆盖掉 */
    if(Capture.active()&&!api.paused)Capture.update(dt);
    if(ratModel.group.visible&&!Capture.active()){
      if(TIDE_RUNAWAY.active())TIDE_RUNAWAY.hero(ratModel.group);
      else if(TIDE_FERRY.riding()){
        if(TIDE_CAPSIZE.active())ShipwreckView.hero(ratModel.group,TIDE_FERRY.boat());
        else CONTACT3.fitStreet(ratModel.group,ratModel.feet);
      }
      else if(G.pipe){
        const f=Math.sin(Math.PI*G.pipe.height/FLOOR1_Y);
        ratModel.group.rotateX((G.pipe.to?-.83:.71)*f);
        ratModel.group.position.y+=HERO3.active.body.back*.6*f;
      }
      else if(!TIDE_FRAME.inside()||!TIDE_AIRPORT.state().rest){
        CONTACT3.fitPose(ratModel.group);
        CONTACT3.fitStreet(ratModel.group,ratModel.feet);
      }
      Capture.landing(dt,ratModel.group);
      ratModel.fitTail?.();
      const depth=Burrow.depth();
      ratModel.group.position.y-=depth*(HERO3.active.body.height+.085);
      if(depth>=.999)ratModel.group.visible=false;
    }

    if (api._i3Floor !== G.floor){
      api._i3Floor = G.floor;
      if(I3.busy())I3.cancel();
    }

    P3.update(dt);
    F3.update(dt);
    profile?.mark('r.pose_pf3');
    const fxPolice=PATROL3.policeList();
    const fxNpcs = fxPolice.length ? (G.npcs || []).concat(fxPolice) : G.npcs;
    FX3.update(dt, {
      rat, owners: G.owners, cars: G.cars, npcs: fxNpcs, riders:BAYRAIL.actors().people, cats: G.cats,
      fires: G.fires, parts: G.parts, texts: G.texts, rings: G.rings,
      debris: G.debris, scorch: G.scorch, blasts: G.blasts,
      weather: G.weather, killfeed: G.killfeed,
      floor: G.floor, roomY: G.inBuilding ? CITYGAME.floorBaseY() : undefined
    });
    profile?.mark('r.fx3');
    WX3.update(dt,{rat,floor:G.floor,weather:G.weather,fires:G.fires,debris:G.debris,camera:R3.camera});
    profile?.mark('r.wx3');
    CITYGAME.applyAtmosphere();

    /* 20× 城市：道路/建筑/街景/车流的更新与室内电梯动画 */
    CITYGAME.update(dt,{verticalDone:true});
    if (rat._carCarried && ratModel){
      rat._carCarried = false;
      const gy=G.inBuilding?CITYGAME.floorBaseY():CITYGAME.groundYAt(rat.x,rat.y);
      const y = rat.deck ? rat.deck.y : gy;
      ratModel.group.position.set(w3x(rat.x), rat.jetLift || (y + (rat.prankLift || 0) + (rat.jumpY || 0)), w3z(rat.y));
      ratModel.fitTail?.();
    }
    profile?.mark('r.citygame');

    C3.finishFrame();
    // 在 Three.js 渲染前同步逆矩阵，投影使用本帧最终的镜头姿态。
    C3.camera.updateMatrixWorld();
    FocusView.update();
    profile?.mark('r.pointer');
    DAY3.rate(performance.now(),api.started && !api.paused && !G.over);
    R3.render();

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
