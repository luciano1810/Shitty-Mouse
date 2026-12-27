/* =========================================================
   围观 / 拍视频
   ========================================================= */
function npcMakeCrowd(x,y,radius,cause,chance=.75,at=WorldManager.playerSurface()){
  const present=p=>NpcSafety.sameLevel(p,at,1.3);
  let n = 0;
  for (const p of G.npcs){
    if (p.floor!==G.floor||p.rail||p.airportStaff||p.post?.care||p.seatMix||p.state==='mop'||p.dead || p.state==='downed' || p.state==='slip' || p.state==='poopBuried' || p.state==='poopFaint' || p.state==='rage' || p.state==='cross') continue;
    if(p.state==='flee' && (p.persona.flee>.6 || p.fear>1.2))continue;
    if (p.burning || p.launched || p.charred) continue;
    if (p.state === 'watch') continue;
    if(dist(p.x,p.y,x,y)>radius||!present(p))continue;
    if(!lineOfSight(p.x,p.y,x,y))continue;
    // 冷漠的人懒得凑热闹
    if (p.persona.key === 'cold' && Math.random() < 0.7) continue;
    // 清洁工 / 洁癖不围观拍视频：如果是踩屎滑倒，直接过去拖地
    if (p.persona.mop){
      if (cause === 'slip' && !p.post?.office){
        const tgt = nearestPoopTo(p,x,y,130);
        if (tgt){
          npcEndMeeting(p);
          p.state = 'mop'; p.mopTarget = tgt; p.t = 0; p.path = [];
          p.bubble = { txt: pick(['我来清理！','别围观了，让一让！']), life: 1.8, max: 1.8 };
        }
      }
      continue;
    }
    if (Math.random() > chance) continue;
    npcEndMeeting(p);
    p.state = 'watch';
    p.t = 0;
    p.watchT = rnd(4.5, 8.5);
    const isGuard = p.kind === 'guard';
    const isBuried = cause === 'buried';
    const isAccident = cause === 'slip' || cause === 'bump' || cause === 'hit';
    const isHelper = !isGuard && isAccident &&
      (p.persona.key === 'elder' || p.persona.key === 'timid' ||
       (n > 0 && p.persona.key !== 'gossip' && p.persona.key !== 'cold' && p.persona.key !== 'hothead' && (p.seed % 3 === 0)));
    const angle=Math.atan2(p.y-y,p.x-x)+rnd(-.26,.26);
    const radius2=isBuried?rnd(128,168):isHelper?rnd(40,62):rnd(57,98);
    const pt={x:x+Math.cos(angle)*radius2,y:y+Math.sin(angle)*radius2};
    p.watchPt=npcPassable(pt.x,pt.y)?pt:{x:p.x,y:p.y};
    p.watchSource={x,y,cause,film:!isGuard && !isHelper && n===0,helper:isHelper};
    p.backed=p.cameraman=false;p.photoT=.52;
    p.path = [];
    p.watchLook = Math.atan2(y - p.y, x - p.x);
    if (isGuard){
      p.evidence = Math.max(p.evidence || 0, 0.5);
      p.bubble = { txt: pick(['都散开，注意安全！','保持秩序，别挤！','怎么回事？都让开！']), life: 2.1, max: 2.1 };
    } else if (isBuried){
      p.stinkUntil = Math.max(p.stinkUntil || 0, G.t + 3.5);
      p.bubble = { txt: pick(['天哪太惨了，快拍下来！','离远点拍，好臭啊！','这辈子没见过这么惨的！']), life: 2.3, max: 2.3 };
    } else if (isHelper){
      p.bubble = { txt: pick(['你没事吧？快起来！','哎呀摔得重不重？','小心点，我扶你一下！']), life: 2.2, max: 2.2 };
    } else {
      npcSay(p, 'watch');
    }
    n++;
  }
  if (n >= 2){
    Comedy.emit('crowd',{x,y,count:n});
    const nowWatching=npcCrowdCount(x,y,240,present);
    G.crowdPeak = Math.max(G.crowdPeak || 0, nowWatching);
    addText(x, y - 58, n + ' 个人围过来了', '#c8d8ff', 12);
    if (nowWatching >= 3) Assignments.tick('crowd', 1);
  }
}

function tickWatch(n,dt,background){
  if(!background&&npcDiverted(n,dt))return;
  // 围观：站定，掏手机拍
  const pt = n.watchPt;
  if(n.backUntil>G.t){
    const a=n.watchLook??n.ang;
    n.vx=-Math.cos(a)*54;n.vy=-Math.sin(a)*54;
    if(!npcPassable(n.x+n.vx*dt,n.y+n.vy*dt)||!G.inBuilding&&isRoadPoint(n.x+n.vx*dt,n.y+n.vy*dt)){
      n.vx=n.vy=0;n.backUntil=0;
    }
    return;
  }
  if (pt && dist(n.x, n.y, pt.x, pt.y) > 26){
    if (!n.path.length || n.pathT <= 0){
      n.path = npcFindPath(n, pt.x, pt.y, 0, 0.9);
    }
    npcFollowPath(n, dt, 78);
  } else {
    n.vx *= 0.8; n.vy *= 0.8;
    if(n.watchSource)n.watchLook=Math.atan2(n.watchSource.y-n.y,n.watchSource.x-n.x);
  }
  n.photoT -= dt;
  if(n.photoT<=0 && (!pt || dist(n.x,n.y,pt.x,pt.y)<=26)){
    n.photoT = rnd(1.1, 2.2);
    if (n.kind === 'guard'){
      if (!n.bubble || n.bubble.life <= 0.3){
        n.bubble = { txt: pick(['别靠太近！','大家往后退一步！']), life: 1.8, max: 1.8 };
      }
    } else if (n.watchSource?.helper){
      if (!n.bubble || n.bubble.life <= 0.3){
        n.bubble = { txt: pick(['慢点起，别扭着腰！','没事吧，坐一会吗？']), life: 1.9, max: 1.9 };
      }
    } else {
      n.flash = 1;
      npcSay(n, 'photo');Antics.snap(n);
    }
  }
  if (n.t > n.watchT && !n.pressActor){
    n.state = 'walk'; n.t = 0; n.pathT = 0; n.watchPt = n.watchSource = null;n.cameraman=false;
  }
}
