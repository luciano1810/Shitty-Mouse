function stepSound(speed,onFerry){
  Senses.steps(speed);
  AU.emit('footstep',{x:rat.x,y:rat.y,surface:onFerry?'wood':surfaceAt(rat.x,rat.y,G.floor),speed});
}

// 站厅、楼梯和站台共享连续高度。已经在载具或专用地面上移动时，不再套用街道碰撞。
function moveOnSurface(dt,m){
  if(BusRide.move(dt,m))return 'bus';
  if(TIDE_FERRY.move(rat,dt))return 'ferry';
  if(!rat.deck&&BAYRAIL.move(rat,dt))return 'rail';
  if(G.inBuilding)return CITYGAME.moveVertical(dt,m)?'indoor':null;
  if(TideSewer.active()&&TideSewer.move(rat,dt))return 'sewer';
  if(G.floor===0){
    if(!rat.deck&&SITE3.move(rat,dt))return 'site';
    if(CITYDECK.move(rat,dt))return 'deck';
  }
  return OLDSTAIRS3.move(dt,m)?'stairs':null;
}

function moveRat(dt){
  const m = sprayInput(dt,PlayInput.movement(dt));
  if(Burrow.rest(m,dt)){stopSpray();recoverMouse(dt,0);return;}
  playerVelocity(m,dt,tryDash);
  const stepPX = rat.x, stepPY = rat.y;
  if(!BusRide.active())updateJump(dt);
  if(CONTACT3.ready)CONTACT3.remember(rat,stepPX,stepPY);
  let surface=moveOnSurface(dt,m);
  if(!surface){
    rat.x += rat.vx*dt;
    rat.y += rat.vy*dt;
    resolveTile(rat, 11, stepPX, stepPY);
    if(!G.floor&&!G.inBuilding&&!rat.deck&&BAYRAIL.fromStreet())surface='rail';
    if((G.inBuilding||G.floor)&&StructuralFalls.player())return;
    if(G.inBuilding&&CITYGAME.jumpOffRoof())return;
  }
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

  const sp=playerFootsteps(dt,m.x,m.y,stepPX,stepPY,groundMove,ferryMove,stepSound);
  advanceSpray(dt,stepPX,stepPY);
  recoverMouse(dt,sp);
  if(groundMove&&canDribble()&&rat.leakCd<=0){
    rat.leakCd=1.05-(rat.slack-CFG.leakThreshold);
    dribble();
  }
  Burrow.step(m,sp,dt);
  if(!G.inHole&&groundMove)checkPlayerSlip(Stains.contact,samePoopSurface);
}
