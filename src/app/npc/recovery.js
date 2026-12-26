function tickDowned(n,dt){
  /* 被炸飞落地：致命抛飞直接判死，轻的趴一下再爬起来 */
  if (n._fatalLaunch){
    n._fatalLaunch = 0;
    npcDie(n, 'blast', { deadT: 8 });
    return;
  }
  n.vx *= 0.80; n.vy *= 0.80;
  n.downT = Math.max(0, (n.downT || 0) - dt);
  const riseDur = (n.kind === 'elder' || n.look?.gait === 'old') ? 0.96 : 0.78;
  n.getUp = (n.downT > 0 && n.downT < riseDur && !(n.poopStruggleUntil > G.t))
    ? clamp(1 - n.downT / riseDur, 0, 1) : 0;
  if (n.downT <= 0){
    n.getUp = 0;
    n.state = n.fear > 0.9 ? 'flee' : 'walk';
    n.t = 0; n.path = []; n.pathT = 0;
    n.fear = Math.max(n.fear, 0.8);
    n.deathKind = '';               // 爬起来了，不再是“炸死”状态
    npcSay(n, 'panic');
  }
}

function tickSlip(n,dt,background,stepPX,stepPY){
  const riseDur = (n.kind === 'elder' || n.look?.gait === 'old') ? 0.92 : (n.persona?.chase ? 0.68 : 0.76);
  const rem = (n.slipT || 0) - n.t;
  const rising = n.slipT > riseDur + 0.35 && rem > 0 && rem < riseDur && !(n.poopStruggleUntil > G.t);
  if (rising){
    const k = Math.exp(-18 * dt);
    n.slipVx *= k; n.slipVy *= k;
    n.getUp = clamp(1 - rem / riseDur, 0, 1);
  } else {
    n.getUp = 0;
  }
  npcSlide(n,dt,stepPX,stepPY,background);
  if (n.t > n.slipT){
    n.getUp = 0;
    n.fear = 1.0;
    n.state = 'flee'; n.t = 0;
    n.grudge = Math.min(3, n.grudge + 1);
    npcSay(n, 'panic');
    Antics.hop(n);
    if (n.persona.chase){ n.state = 'rage'; n.t = 0; }
  }
}

function tickPoopBuried(n,dt){
  n.vx *= Math.exp(-14 * dt); n.vy *= Math.exp(-14 * dt);
  n.poopBuriedT = (n.poopBuriedT || 0) + dt;
  n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 2.5);
  // 阶段一中段：疯狂甩手，甩出褐色飞溅粒子
  if (!n._buriedFlingDone && n.poopBuriedT >= 0.85){
    n._buriedFlingDone = true;
    burst(n.x, n.y, 9, n.poopTint || '#7a4d1e', 135);
  }
  // 头被屎埋住：挣扎喘气后大概率直接熏晕过去！
  if (n.poopWillFaint && n.poopBuriedT >= 1.55){
    n.state = 'poopFaint'; n.t = 0; n.poopFaintT = 0; n.poopFaintDur = 7.5;
    G.npcFaints = (G.npcFaints || 0) + 1;
    const fee = bookIncident('npcSlips', null, { source: n });
    popText(n.x, n.y - 52, '熏晕过去了！ ' + fee, '#d8f07a', 26);
    n.bubble = { txt: pick(['喘…喘不过气……晕了……','好臭……眼前发黑……','唔……']), life: 2.2, max: 2.2 };
    burst(n.x, n.y, 10, '#a6df66', 95);
    Comedy.emit('faint', { x: n.x, y: n.y, actor: n });
    for (const o of G.npcs){
      if (o !== n && !o.dead && o.state === 'watch' && dist(o.x, o.y, n.x, n.y) < 240){
        o.bubble = { txt: pick(['天哪他晕过去了！快叫救护车！','还有气吗？！被屎埋晕了！快叫救护车！']), life: 2.4, max: 2.4 };
        break;
      }
    }
    if (!G.inBuilding && G.floor === 0){
      CL3.callAmbulance(n.x / TILE, n.y / TILE, n);
    }
    return;
  }
  // 阶段二：艰难跪坐抹脸 + 干呕 / 性格差异化反应
  if (n.poopBuriedPhase < 1 && n.poopBuriedT >= 1.4){
    n.poopBuriedPhase = 1;
    const key = n.persona?.key;
    const txt = (key === 'clean' || n.persona?.mop) ? '呕——我要疯了！！洗不干净了！！'
              : (key === 'hothead' || n.persona?.chase) ? '我要把你做成鼠干！！'
              : key === 'gossip' ? '别拍了！！删掉！！求你们别发网上！！'
              : pick(['呕……这辈子没这么丢人过！','全都是屎……救命啊！','呕——谁有纸巾！！']);
    n.bubble = { txt, life: 2.2, max: 2.2 };
    TideSpeech.npc(n, txt, 'gross');
    burst(n.x, n.y, 7, '#8ec85a', 85);
  }
  if (!n._buriedGagDone && n.poopBuriedT >= 2.25){
    n._buriedGagDone = true;
    if (n.persona?.key === 'hothead' || n.persona?.chase){
      G.shake = Math.max(G.shake || 0, 0.35);
      burst(n.x, n.y, 8, '#c8a882', 120);
    } else {
      burst(n.x, n.y, 6, '#96cf62', 75);
    }
  }
  // 阶段二末尾：从跪坐撑起，衔接逃亡或追杀
  n.getUp = (!n.poopWillFaint && n.poopBuriedT >= 2.82 && n.poopBuriedT < 3.5)
    ? clamp((n.poopBuriedT - 2.82) / 0.68, 0, 1) : 0;
  // 阶段三：社死爬起逃亡（暴躁型则满身屎进入狂暴追杀）
  if (n.poopBuriedT >= 3.5){
    n.getUp = 0;
    n.poopShameUntil = G.t + 15;
    n.poopCoat = 1;
    n.poopHits = 0;
    n.t = 0; n.path = []; n.pathT = 0;
    if ((n.persona?.chase || n.persona?.key === 'hothead')){
      n.state = 'rage'; n.lastX = rat.x; n.lastY = rat.y; n.seenT = 4;
      n.bubble = { txt: '你完蛋了！！站住！！', life: 2.2, max: 2.2 };
    } else {
      n.state = 'flee'; n.fear = 1.6; n.mood = 3;
      n.bubble = { txt: pick(['我要回家洗澡！！','别看我别拍我！！','救命啊好臭！！']), life: 2.4, max: 2.4 };
    }
    if (n.bubble) TideSpeech.npc(n, n.bubble.txt, 'panic');
  }
}

function tickPoopFaint(n,dt){
  n.vx *= Math.exp(-16 * dt); n.vy *= Math.exp(-16 * dt);
  n.poopFaintT = (n.poopFaintT || 0) + dt;
  n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 2.5);
  const faintDur = n.poopFaintDur || 7.5;
  const rem = faintDur - n.poopFaintT;
  n.getUp = (rem > 0 && rem < 1.05) ? clamp(1 - rem / 1.05, 0, 1) : 0;
  if (n.poopFaintT >= faintDur){
    n.getUp = 0;
    n.state = 'flee'; n.t = 0; n.fear = 1.4; n.mood = 3;
    n.poopShameUntil = G.t + 15; n.poopHits = 0; n.headPoopHits = 0;
    n.headBuried = false; n.poopWillFaint = false;
    n.path = []; n.pathT = 0;
    n.bubble = { txt: pick(['咳咳……我刚才昏过去了？！','天哪我怎么躺屎里了……','好晕……我要回家！']), life: 2.5, max: 2.5 };
    TideSpeech.npc(n, n.bubble.txt, 'panic');
  }
}
