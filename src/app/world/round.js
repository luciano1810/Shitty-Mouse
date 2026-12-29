// 一局的准备顺序由宿主入口和标题页共用，场景在地图和角色就绪后绑定。
function reset(){
  CONTACT3.clearLegacy();
  ROOFS3.reset();
  WorldManager.reset();
  resizeListeningArea();
  buildGround();
  buildAttic();

  resetSimulation(Burrow,WX);
  PURSUIT.reset();
  CITY_NEWS.reset();
  Casebook.reset();Senses.reset();Response3.reset();
  placeHouseholds();
  resetPlayer();
  buildSources();
  Equipment.reset();
  buildNPCs();

  CrowdArea.reset();
  hud();

  TIDE_JET_HAZARD.reset();
  VisualSettings.reset();
  FINISH3.reset();
  NEAR3.reset();
  G3.afterReset();
}

function clearRound(){
  CITYUI.reset();UI3.reset();Tide.conclusion=null;Tide.struggle=null;
  G.paused=false;
  StoryKit.reset();
}

Tide.resetRound=()=>{
  clearRound();
  const begun=performance.now();Tide.loading=!G3.booted;reset();
  CB3.prewarm(rat.x/TILE,rat.y/TILE,84);
  CITYACT.prewarm(rat.x,rat.y,24);
  Tide.gpuWarmed=false;
  Tide.loading=false;
  console.log('场景准备',Math.round(performance.now()-begun),'ms');
};
Tide.beginRun=origin=>{
  Tide.roomSerial=Tide.sentDamage=undefined;
  Tide.origin=origin==='airport'?'airport':'home';
  if(Tide.origin==='airport'){
    TIDE_FRAME.start();
  }
  Assignments.start(Tide.origin);
};

// 一次进入和分帧进入共用开局流程。分帧时把交互物、地标及显卡预热留到 start_ai。
function warmScene(nearby){
  if(Tide.gpuWarmed)return;
  const x=rat.x/TILE,z=rat.y/TILE;
  if(nearby){
    CB3.prewarm(x,z,84);
    CITYACT.prewarm(rat.x,rat.y,24);
  }
  CBAY.prewarm();
  SceneSubmit.prewarmGpu(R3.scene,x,z);
  // 初始地点可以远在另一片城区。长窗里的常设展品和标牌应早于首个街景就绪。
  if(MUSEUM.root)SceneSubmit.prewarmGpu(MUSEUM.root);
  Tide.gpuWarmed=true;
}

function startWorld(origin,staged){
  // 分帧开局在按下按钮时已由宿主播放确认音。
  if(!staged)sfx.click();
  G3.start();
  Tide.beginRun(origin);
  if(staged)CB3.prewarm(rat.x/TILE,rat.y/TILE,84);
  else{
    CityRooms.warm();
    warmScene(true);
  }
  if(Tide.replacedBuildings?.length)applyReplacements();
}

function returnToMenu(){
  if(CITYUI.isOpen())CITYUI.close();
  clearRound();
  musicBank.stop();
  G3.returnToTitle();
}
