// 专属任务、受力和自主行为按原优先级接管本帧。这里只分派当前状态。
function npcAct(n,dt,background,playerD,spreadNow,stepPX,stepPY){
  switch(n.state){
    case 'walk':return tickWalk(n,dt,background,playerD,spreadNow);
    case 'notice':return tickNotice(n,dt,background);
    case 'curious':return tickCurious(n,dt,background);
    case 'cross':return tickCross(n,dt,background);
    case 'flee':return tickFlee(n,dt,playerD);
    case 'rage':return tickRage(n,dt,background);
    case 'burn':return tickBurn(n,dt);
    case 'shelter':return tickShelter(n,dt,background);
    case 'downed':return tickDowned(n,dt);
    case 'smug':return tickSmug(n,dt);
    case 'slip':return tickSlip(n,dt,background,stepPX,stepPY);
    case 'poopBuried':return tickPoopBuried(n,dt);
    case 'poopFaint':return tickPoopFaint(n,dt);
    case 'mop':return tickMop(n,dt,background);
    case 'watch':return tickWatch(n,dt,background);
    case 'petgo':
    case 'pet':
      if(!background&&npcAvoidFire(n,dt))return;
      if(n.state==='petgo')npcPetGo(n,playerD,dt);
      else npcPetting(n,playerD,dt);
  }
}

function npcIndexPeople(){
  NpcSafety.begin();
  indexPedestrians(NpcSafety.burning);
}

function updateNPCs(dt,background=false){
  resetWalkBudget();
  if(G.inBuilding)RoomShifts.update(dt);
  npcIndexPeople();
  if(!background)TIDE_STAFF.assign();
  G.npcSpreadT = (G.npcSpreadT || 0) - dt;
  const spreadNow = G.npcSpreadT <= 0;
  if (spreadNow) G.npcSpreadT = 0.22;

  const player=background?null:WorldManager.playerSurface();
  const baseDt = dt;
  G._npcTick = ((G._npcTick || 0) + 1) & 1023;

  for (const n of G.npcs){
    dt=pedestrianStep(n,baseDt,G._npcTick,CL3.inView);
    if(dt===null)continue;
    // 后台暂停的临时动作和专属任务不能保留已经失效的岗位。
    const postGoneKind=npcPostBroken(n);
    if(postGoneKind&&n.post.type!=='patient')npcLosePost(n,postGoneKind,background);
    if(n.post?.type==='patient'&&(n.dead||n.launched))n.post=null;
    if(background){
      if(n.dead||n.launched||n.burning)continue;
      // 街上撞倒的接团人员由原楼层继续结算起身和逃离，随后照常返回岗位。
      if(n.state!=='walk'&&n.state!=='cross'&&
         !((n.state==='downed'||n.state==='flee')&&WorldManager.usesEntry(n,G.inBuilding?.id)))continue;
    }
    /* ---- 死：躺一会儿，从人行道另一头再来 ---- */
    if (n.dead){
      if (DeliveryRide.bike(n)) DeliveryTraffic.onRiderDisturbed(n);
      if(n.deathKind==='engine')continue;
      /* 焦尸/炸尸躺得久一点；deadT 到了就重生，重生会清空燃烧痕迹 */
      if (n.burning) n.burning = 0;
      if (n.onFire) n.onFire = null;
      // 行人最多等待 9 秒，重生点仍须避开玩家视野。
      if (n.deadT > 9) n.deadT = 9;
      n.deadT -= dt;
      if (n.deadT <= 0) npcRespawn(n);
      continue;
    }

    /* ---- 天气通道：湿衣 / 积雪 / 伞 / 缩脖 / 捂口鼻 / 眯眼 ---- */
    npcWeather(n, dt);

    // CX 统一计算抛飞，空中不推进步行或专属路线。
    if(n.launched){
      if(DeliveryRide.bike(n))DeliveryTraffic.onRiderDisturbed(n);
      n.state='launched';
      tickNpcBubble(n,dt);
      continue;
    }

    /* CX 落地后会把 state 设成 'downed'；如果它只清了 launched，
       这里补一个倒地，避免一直停在 'launched' 不爬起来。 */
    if (n.state === 'launched' && !n.launched){
      if (n._fatalLaunch){
        n._fatalLaunch = 0;
        npcDie(n, 'blast', { deadT: 8 });
        continue;
      }
      n.state = 'downed';
      n.downT = Math.max(n.downT || 0, 1.1);
      n.t = 0;
    }

    if(!background)npcFirePresentation(n,dt);
    if (n.dead) continue;

    n.bob += dt * (2 + Math.hypot(n.vx,n.vy)*0.045);
    let stepPX = n.x, stepPY = n.y;
    npcTickEmotion(n,dt);
    if(n.post?.type==='patient'){
      if(!n.post.asleep&&n.alarm)npcAlarm(n,dt);
      if(HospitalCare.patient(n,dt,background))continue;
      stepPX=n.x;stepPY=n.y;
    }
    if(DeliveryRide.bike(n)){
      if(n.burning || n.onFire || n.state!=='walk'){
        DeliveryTraffic.onRiderDisturbed(n);
        stepPX = n.x; stepPY = n.y;
      }else continue;
    }
    if(npcAssignment(n,dt,background)){
      if(!background)npcSlipCheck(n,dt);
      continue;
    }
    if(n.post?.seat?.sip)n.cup=n.state==='walk'&&n.seatMix>.6&&!n.shiftExit&&n.carries&&!n.dropped;
    if(n.post?.type==='sit' || n.tripT1?.seat || (n.seatMix>0 && !n.rail && !Passengers.riding(n) && !n.eventNpc)){
      if(npcSeatBroken(n)){
        npcLoseSeat(n,background);
      }else if(n.seatMix>0 && !n.rail && !Passengers.riding(n) && !n.eventNpc &&
               n.post?.type!=='sit' && !n.tripT1?.seat &&
               Pranks.chairNpc()!==n){
        n.seatMix=Math.max(0,n.seatMix-6*dt);
      }
    }
    if(n.tripT1&&n.state==='walk'&&!n.burning&&!n.onFire&&!n.launched&&!n.stun&&
       TIDE_PASSENGERS.move(n,dt,background))continue;
    if(n.airportStaff && NpcRoster.mobile(n)){
      TIDE_STAFF.move(n,dt,background);
      continue;
    }
    if(n.state!=='walk'){
      if(n.meeting)npcEndMeeting(n);
      n.activity=null;
      n.alarm=null;
      if(n.post){n.post.returning=true;n.post.retry=0;}
    }
    const playerD=background || G.floor!==n.floor || G.inHole || !NpcSafety.sameLevel(n,player,1.3)?Infinity:
      Math.hypot(n.x-rat.x,n.y-rat.y);
    n.avoidingPoop=false;
    n.avoidingHazard=false;
    npcObserve(n,playerD,dt,playerD<260 && !n.burning && n.state!=='downed' && n.state!=='slip');

    /* ---- 状态机 ---- */
    if(!background&&rat.bite?.n!==n&&Antics.step(n,dt)){npcSlipCheck(n,dt);continue;}

    if(background||!Bite.resist(n,dt))npcAct(n,dt,background,playerD,spreadNow,stepPX,stepPY);
    /* ---- 惊慌传染 ---- */
    if (!background && spreadNow && n.fear > 0.75 && n.persona.spread > 0.5){
      for (const o of G.npcs){
        if (o===n || o.dead || !sameWalkLayer(n,o) || o.state!=='walk' || o.alarm || o.fear>.3 || o.noticeCd>0)continue;
        if (dist(o.x, o.y, n.x, n.y) > 105 * n.persona.spread) continue;
        if (Math.random() > 0.32) continue;
        if(lineOfSight(n.x,n.y,o.x,o.y))npcWitness(o,n);
      }
    }

    integrateWalk(n,dt,stepPX,stepPY);
    if(background)continue;

    /* ---- 音频埋点：路人脚步（同一实体 >=0.18s，远处不发声） ---- */
    const nsp = Math.hypot(n.vx, n.vy);
    const nmoved = Math.hypot(n.x - stepPX, n.y - stepPY);
    if (n.footfall && nmoved > 0.25 && nsp > 26 &&
        n.state !== 'slip' && n.state !== 'watch' &&
        dist(n.x, n.y, rat.x, rat.y) < 720){
      AU.emit('footstep', {
        x:n.x, y:n.y,
        surface:surfaceAt(n.x, n.y, 0),
        speed:nsp
      });
    }

    /* ---- 被车撞 ---- */
    npcVsCars(n);

    /* 3D 版每人每帧只判定一次，躲雨和清扫也从这里走。 */
    if (n.state !== 'poopBuried' && n.state !== 'poopFaint') npcSlipCheck(n, dt);
  }

  // 避让和落地都可能在移动后把人挤进断口。统一在本帧位置确定后处理，
  // 包括本帧跳过步行逻辑的远处行人。完好的桥不额外遍历。
  if(!G.inBuilding&&RoadDamage.lowerGaps)for(const n of G.npcs)RoadDamage.rescueWalker(n);
  if(background)return;
  /* 靠近时自动抢：老鼠跑过手边，顺手就叼走了 */
  if (!G.inHole && rat.hidden <= 0 && !rat.deck && !rat.bayTunnel && (rat.dashT > 0 || Math.hypot(rat.vx, rat.vy) > 120)){
    for (const n of G.npcs){
      if (n.dead || n.rail || n.stolen > 0 || (n.floor || 0) !== (G.floor || 0)) continue;
      if (!n.carries) continue;
      if(dist(n.x,n.y,rat.x,rat.y)>19||!NpcSafety.sameLevel(n,player))continue;
      if (!lineOfSight(rat.x, rat.y, n.x, n.y)) continue;
      n.stolen = 6;
      npcSteal(n);
      break;
    }
  }
}
