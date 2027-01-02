function stepSound(speed,onFerry){
  Senses.steps(speed);
  AU.emit('footstep',{x:rat.x,y:rat.y,surface:onFerry?'wood':surfaceAt(rat.x,rat.y,G.floor),speed});
}

// 站厅、楼梯和站台共享连续高度。已经在载具或专用地面上移动时，不再套用街道碰撞。
function moveOnSurface(dt,m){
  if(BusRide.move(dt,m))return 'bus';
  if(TIDE_FERRY.move(rat,dt))return 'ferry';
  if(!rat.deck&&BAYRAIL.move(rat,dt))return 'rail';
  if(G.inBuilding)return CITYGAME.moveVertical(dt)?'walk':null;
  if(TideSewer.active()&&TideSewer.move(rat,dt))return 'sewer';
  if(G.floor===0){
    if(!rat.deck&&SITE3.move(rat,dt))return 'walk';
    if(CITYDECK.move(rat,dt))return 'deck';
  }
  return OLDSTAIRS3.move(dt)?'walk':null;
}

function walkingHeight(){
  return rat.stairway?.y??WorldManager.playerBase();
}

function moveRat(dt){
  const m = sprayInput(dt,PlayInput.movement(dt));
  const view=G.inBuilding?.roofView;
  if(view&&(rat.jumpBuf||rat.jumpY||rat.dashT||Math.hypot(rat.x-view.x,rat.y-view.y)>.12*TILE))ROOFS3.stopView();
  if(Burrow.rest(m,dt)){rat.slam=null;stopSpray();recoverMouse(dt,0);return;}
  if(rat.slam&&rat.slam.scope!==slamSpace())rat.slam=null;
  playerVelocity(m,dt,tryDash);
  // 等待轻点/长按判定时先站稳，否则一步就会越过门沿的咬取范围。
  if(rat.bitePending?.door)rat.vx=rat.vy=0;
  if(rat.bite?.door)DoorPull.steer(rat.bite.door,m,dt);
  if(G.inBuilding?.building.museum)MUSEUM.steer(dt);
  const stepPX = rat.x, stepPY = rat.y;
  if(!BusRide.active())updateJump(dt);
  if(CONTACT3.ready)CONTACT3.remember(rat,stepPX,stepPY);
  const airborne=rat.jumpY>0&&!rat.onCar;
  const base=airborne?walkingHeight():0;
  let surface=moveOnSurface(dt,m);
  // 腾空时脚底沿抛物线运动，换层或踏面升降只改变离地距离。
  if(airborne&&surface==='walk'){
    rat.jumpY=Math.max(0,rat.jumpY+base-walkingHeight());
    if(!rat.jumpY&&rat.jumpVy<0)rat.jumpVy=0;
  }
  if(!surface){
    rat.x += rat.vx*dt;
    rat.y += rat.vy*dt;
    resolveTile(rat, 11, stepPX, stepPY);
    if((G.inBuilding||G.floor)&&StructuralFalls.player())return;
    if(G.inBuilding&&CITYGAME.jumpOffRoof())return;
  }
  // 离开屋檐后仍由屋顶系统推进水平位置，落到道床时也要切换支撑和碰撞层。
  if((!surface||surface==='deck')&&!G.floor&&!G.inBuilding&&(!rat.deck||rat.deck.air)&&
      !G.fall&&BAYRAIL.fromStreet())surface='rail';
  if (rat.carFling && dt > 0){
    const wantD = Math.hypot(rat.vx, rat.vy) * dt;
    const realD = Math.hypot(rat.x - stepPX, rat.y - stepPY);
    if (wantD > 4 && realD < wantD * 0.35){
      rat.carFling.vx *= 0.35;
      rat.carFling.vy *= 0.35;
    }
  }
  const ferryMove=surface==='ferry',sewerMove=surface==='sewer';
  const groundMove=!sewerMove&&!ferryMove&&surface!=='rail'&&surface!=='bus';
  if(groundMove){
    syncCarSupportAfterMove();
    TrafficContact.underCar();
  }
  if(!sewerMove){
    const shore=G.floor===0&&CITY3D.fringe;
    rat.x=clamp(rat.x,shore?shore.left*TILE+12:TILE+12,W-TILE-12);
    rat.y=clamp(rat.y,shore?shore.top*TILE+12:TILE+12,H-TILE-12);
  }

  if(rat.bite?.door)DoorPull.follow(rat.bite.door,stepPX,stepPY);
  const sp=playerFootsteps(dt,m.x,m.y,stepPX,stepPY,groundMove,ferryMove,stepSound);
  advanceSpray(dt,stepPX,stepPY);
  recoverMouse(dt,sp);
  if(groundMove&&canDribble()&&rat.leakCd<=0){
    rat.leakCd=1.05-(rat.slack-CFG.leakThreshold);
    dribble();
  }
  Burrow.step(m,sp,dt);
  Slam.aim();
  if(!G.inHole&&groundMove)checkPlayerSlip(Stains.contact,samePoopSurface);
}
