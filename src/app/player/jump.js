// 跳跃只从所在空间获取实际支撑面，音效与刚体冲击在这里交给相应系统。
function canRatJump(){
  return G.running&&!G.over&&!BusRide.active()&&!G.inHole&&!G.fall&&!rat.jetLift&&
    !Capture.active()&&!TIDE_RUNAWAY.active()&&!TIDE_ISLES.locked()&&
    !CITYUI.isPickerOpen()&&Tide.railState()?.mode!=='choose';
}
function queryCarSupport(curY, vy, x=rat.x, y=rat.y){
  if (rat.deck?.roof || rat.stairway || G.inBuilding?.riding || TideSewer.active() || BAYRAIL.active()) return null;
  if(BusRide.active()){
    const {car,seat}=rat.ride,k=car.scale;
    const local=RigidSupport.local(VehicleSupport.road(car),x/TILE,rat.ride.y,y/TILE);
    if(seat){
      // 后胯超出坐垫时，污迹仍落在坐垫后缘，跟随原车而不穿到椅子底下。
      return {car,moving:true,cabin:true,source:'traffic',top:0,lx:seat.x*k,h:BusCabin.seatTop*k,
        lz:clamp(local.lz,(seat.z-.06)*k,(seat.z+.13)*k)};
    }
    if(Math.abs(local.lx)>.47*k||Math.abs(local.lz)>2.33*k)return null;
    return {car,moving:true,cabin:true,source:'traffic',top:0,lx:local.lx,lz:local.lz,h:BusCabin.floor*k};
  }
  const ground=WorldManager.playerBase();
  let sup=TrafficContact.carSupportAt(x/TILE,y/TILE,ground,curY,vy,rat.ride?.car);
  const ecoSup=TideStreetEcology.supportAt(x/TILE,y/TILE,ground,curY,vy);
  if (ecoSup && (!sup || ecoSup.top > sup.top)) sup = ecoSup;
  if(!rat.deck&&!rat.bayTunnel){
    const fixture=CONTACT3.fixtureSupportAt(x/TILE,y/TILE,ground,curY,vy);
    if(fixture&&(!sup||fixture.top>sup.top))sup=fixture;
  }
  if(!G.inBuilding&&!G.floor&&!rat.deck&&!rat.bayTunnel){
    const rubble=CONTACT3.ruins.supportAt(x/TILE,y/TILE,ground,curY,vy);
    if(rubble&&(!sup||rubble.top>sup.top))sup=rubble;
  }
  return sup;
}

// 只在普通步行层结算震圈，轨道、桥梁和载具保留自己的着陆规则。
function slamSpace(){
  if(rat.deck||rat.stairway||rat.bayTunnel||rat.siteY>.31||rat.pushed||rat.carFling||
     rat.spray||rat.jetLift||G.fall||G.inHole||onPassage()||BAYRAIL.active()||
     TideSewer.active()||TIDE_FERRY.riding()||BusRide.active()||Capture.active())return null;
  return WorldManager.layer();
}
const Slam=groundSlam({
  space:slamSpace,
  contact:(p,actor,pad)=>Stains.contact(p,actor,pad),
  support:()=>queryCarSupport(rat.jumpY,0),
  impact(p,chain,radius){
    const at=WorldManager.playerSurface();
    if(rat.hero!=='capybara')TideDynamics.rumble(rat,at.base);
    addNoise(p?18:10,rat.x,rat.y,at);
    if(!p){
      ring(rat.x,rat.y,'#e4cda8',5,radius,.21);
      return;
    }
    Casebook.event('slam',chain);
    const hits=hitByDrop(p,{radius,at});
    const fee=hits?bookIncident('slamHit',null,{source:p,at:{...at,x:p.x/TILE,z:p.y/TILE}}):'';
    const color=chain>=3?'#ffcf49':'#89ffce';
    const label=chain===3?'三连弹！体力全满':chain>1?'连弹 ×'+chain:
      p.type==='soda'&&!p.popped?'汽水跳！':'屁股墩！';
    popText(p.x,p.y-28,label+(hits?' 震翻 '+hits+' 个 '+fee:''),color,24);
    ring(p.x,p.y,color,9,radius,.34);
    ring(p.x,p.y,POO[p.type].light,6,radius*.72,.25);
    burst(p.x,p.y,24,POO[p.type].light,260);
    G.hitStop=Math.max(G.hitStop,.046);
    G.shake=Math.max(G.shake,.46);G.shakeT=Math.max(G.shakeT,.12);
    AU.emit('splat',{x:p.x,y:p.y});
    sfx.chain(Math.min(8,chain+2));
  }
});

const {tryJump,syncCarSupportAfterMove,updateJump}=jumpMotion({
  slam:Slam,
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
