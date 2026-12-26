// 跳跃只从所在空间获取实际支撑面，音效与刚体冲击在这里交给相应系统。
function canRatJump(){
  return G.running&&!G.over&&!BusRide.active()&&!G.inHole&&!G.fall&&!rat.jetLift&&
    !Capture.active()&&!TIDE_RUNAWAY.active()&&!TIDE_ISLES.locked()&&
    !G.inBuilding?.riding&&!CITYUI.isPickerOpen();
}
function queryCarSupport(curY, vy, x=rat.x, y=rat.y){
  if (rat.deck?.roof || TideSewer.active() || BAYRAIL.active()) return null;
  if(BusRide.active()){
    const {car}=rat.ride,k=car.scale;
    const local=RigidSupport.local(VehicleSupport.road(car),x/TILE,rat.ride.y,y/TILE);
    if(Math.abs(local.lx)>.47*k||Math.abs(local.lz)>2.33*k)return null;
    return {car,moving:true,source:'traffic',top:0,lx:local.lx,lz:local.lz,h:BusCabin.floor*k};
  }
  const ground=WorldManager.playerBase();
  let sup=TrafficContact.carSupportAt(x/TILE,y/TILE,ground,curY,vy,rat.ride?.car);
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
    TideDynamics.rumble({ x: rat.x, y: rat.y }, WorldManager.layerHeight());
  }
});
