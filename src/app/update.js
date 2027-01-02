// 显示时间独立于命中顿帧。暂停重绘的镜头用零步长，保持上一个模拟状态。
let displayDt=.016;
function advanceGame(dt){
  displayDt = Math.min(0.05, dt);
  // 暂停重绘也由 renderFrame 统一更新一次镜头。
  if (!G3.started || G3.paused)return;
  if (G.over){ if (I3.busy()) I3.cancel(); return; }
  VisualSettings.advance(dt);
  update(dt);
  if(!G.over && G.running)Comedy.update(dt);

  if(G.inHole&&!G3.wasInHole&&!I3.busy())I3.play('hole',null,null);
  G3.wasInHole=G.inHole;
}

const roundSystems={
  fatal:()=>TIDE_RUNAWAY.fatal()||TIDE_DISTRICT.fatal()||TIDE_CAPSIZE.fatal(),
  weather:dt=>WX.update(dt),
  events:updateEvents,
  record:dt=>Casebook.update(dt),
  gut:updateGut
};

function update(rawDt){
  const dt=advanceSimulation(rawDt,roundSystems);
  Bite.tick();
  HomeDoors.advance(dt);
  let aboard=TIDE_ISLES.tick(dt);
  const runaway=TIDE_RUNAWAY.active();
  if(rat.poopTrail && (runaway || G.fall || aboard))stopSpray();
  if(runaway)TIDE_RUNAWAY.update(dt);
  else if(G.fall)updateFall(dt);
  else if(!aboard||TIDE_FERRY.riding()&&!TIDE_CAPSIZE.active())moveRat(dt);
  // 同一帧踏上舷梯时已经切换了活动空间。
  if(TIDE_FERRY.riding()||BusRide.active())aboard=true;
  if(G.over)return;
  if(G.pursuit&&dt>0)PursuitRegions.sync(G.pursuit);
  const profile=Tide.benchMode?Tide.prof:null;
  profile?.start();
  WorldManager.update();
  profile?.mark('u.cityplay');

  /* 街面使用道路模拟，建筑使用本层的角色、物件和碰撞网格。 */
  const inDrain = TideSewer.active();
  const offStreet = inDrain || aboard || BAYRAIL.active();
  const room = G.inBuilding && !G.inBuilding.riding && WorldManager.inside();
  // 先结算主动冲撞，再计算行车伤害。建筑、桥面和车站各自查询这一层的物件。
  rat.smashCool = Math.max(0, (rat.smashCool||0) - dt);
  if(!runaway&&!inDrain&&(!aboard||BusRide.active())&&!rat.deck?.roof&&!rat.stairway&&!G.fall&&(!G.inBuilding || room))ratSmashCheck();
  if(runaway&&!G.inBuilding){
    updateNPCs(dt,true);
    if(TIDE_RUNAWAY.fatal())CX.update(dt);
  }else if(!G.inBuilding && (offStreet || rat.deck)){
    // 车窗外仍在通行，地面碰撞和拾取不应穿到另一层。
    updateNPCs(dt,true);
  }else if(G.inBuilding){
    // 室内透过窗户或破墙仍能看见室外，后台继续推进街面行人（不穿入室内碰撞/交互）。
    WorldManager.tickOutdoor(dt);
  }
  TideFire.tick(dt);
  profile?.mark('u.cars_fire');
  const walkable=!runaway && !offStreet && !G.fall && !rat.deck && !rat.stairway && (!G.inBuilding || room);
  if (G.pursuit){
    const transitCount=TRANSIT_CATS.update(dt);
    if (walkable) CITYCATS.update();
    else G.pursuit.nearCats=G.inBuilding?.riding || rat.stairway ? CITYGAME.transitCats().length : transitCount;
  }
  profile?.mark('u.citycats');
  if (walkable){
    ratHitNPCs();
    updateHouseholds(dt,(step,o)=>{if(!Bite.stepOther(o,step))updateOwner(step,o);},nearestThreatOwner);
    profile?.mark('u.owners');
    updateNPCs(dt);
    profile?.mark('u.npcs');

    for (const c of G.cats){
      if (Math.hypot(c.x - rat.x, c.y - rat.y) > 36 * TILE) continue;
      updateCat(c, dt);
    }
    profile?.mark('u.cats');
    /* 火/爆炸/碎片/播报/灾难等级：必须放在所有 AI 之后，
       这样它在同一帧里写回的死亡、抛飞、焦黑不会被 AI 覆盖。 */
    CX.update(dt);
    CITYCATS.finishMoves(actorInView);
    checkCatch();
    profile?.mark('u.cx_catch');
  } else {
    G.owner = null;
  }

  if (G.pursuit){
    PURSUIT.update(dt,walkable&&(G.inBuilding||G.floor||!TIDE_SITE.sanctuary(rat.x/TILE,rat.y/TILE)));
    if(!aboard)TIDE_JET_HAZARD.update(dt);
    CITY_NEWS.update();
  }
  profile?.mark('u.pursuit');
  SITE3.advance(dt);
  Response3.update(dt);
  profile?.mark('u.response');
  ageTrails(dt);
  updatePoops(dt);
  updateMess();
  if (!runaway && !offStreet && !(G.inBuilding && G.inBuilding.riding)){
    updateFoods(dt);
    ItemStore.tickItems(dt);
  }
  updateFX(dt);
  CrowdArea.followPlayer(dt);

  hud();
}

function draw(){
  G3.renderFrame();
}
