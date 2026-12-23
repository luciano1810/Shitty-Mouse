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
  Casebook.reset();Senses.reset();Response3.reset();
  placeHouseholds();
  resetPlayer();
  buildSources();
  Equipment.reset();
  buildNPCs();

  CrowdArea.reset();
  hud();

  TIDE_JET_HAZARD.reset();
  DAY3.reset();
  FINISH3.reset();
  NEAR3.reset();
  G3.afterReset();
}

Tide.resetRound=()=>{
  CITYUI.reset();UI3.reset();Tide.conclusion=null;Tide.struggle=null;
  G.paused=false;
  StoryKit.reset();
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
