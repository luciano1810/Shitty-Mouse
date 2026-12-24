// 跳跃只从所在空间获取实际支撑面，音效与刚体冲击在这里交给相应系统。
function canRatJump(){
  return G.running&&!G.over&&!G.inHole&&!G.inPipe&&!G.fall&&!rat.jetLift&&
    !Capture.active()&&!TIDE_RUNAWAY.active()&&!TIDE_ISLES.locked()&&
    !G.inBuilding?.riding&&!CITYUI.isPickerOpen();
}
function ratBaseGroundY(){
  if(rat.deck)return rat.deck.y;
  if(G.inBuilding)return CITYGAME.floorBaseY();
  if(G.floor===1)return FLOOR1_Y;
  return CITYGAME.groundYAt(rat.x,rat.y);
}
function queryCarSupport(curY, vy, x=rat.x, y=rat.y){
  if (rat.deck?.roof || TideSewer.active()) return null;
  const ground=ratBaseGroundY();
  let sup=TrafficContact.carSupportAt(x/TILE,y/TILE,ground,curY,vy,rat.rideCar);
  const ecoSup=TideStreetEcology.supportAt(x/TILE,y/TILE,ground,curY,vy);
  if (ecoSup && (!sup || ecoSup.top > sup.top)) sup = ecoSup;
  if(!G.inBuilding&&!G.floor&&!rat.deck&&!rat.bayTunnel){
    const rubble=CONTACT3.ruins.supportAt(x/TILE,y/TILE,ground,curY,vy);
    if(rubble&&(!sup||rubble.top>sup.top))sup=rubble;
  }
  return sup;
}

const {tryJump,syncCarSupportAfterMove,updateJump}=jumpMotion({
  canRatJump,queryCarSupport,
  dropFloor:()=>StructuralFalls.player(),
  inSewerPipe:()=>TideSewer.atPipe(),
  takeoff(){
    const baseHz = rat.hero === 'capybara' ? 190 : rat.hero === 'hamster' ? 340 : 270;
    AU.tone(AU.now(), baseHz, baseHz * 2.05, 0.085, 'sine', 0.068);
  },
  land(postSup){
    const toneHz = postSup ? (rat.hero === 'capybara' ? 150 : 210) : (rat.hero === 'capybara' ? 105 : 138);
    AU.tone(AU.now(), toneHz, 64, 0.075, 'triangle', 0.06);
  },
  rumble(){
    const baseY = G.inBuilding ? CITYGAME.floorBaseY() : G.floor ? FLOOR1_Y : 0;
    TideDynamics.rumble({ x: rat.x, y: rat.y }, baseY);
  }
});
