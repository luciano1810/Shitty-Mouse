function tickShelter(n,dt,background){
  if(!background && npcAvoidFire(n,dt))return;
  /* 跑到屋檐下抱头蹲着；雨停 / 打雷结束就出来 */
  const pt2 = n.shelter;
  const stillWet = n.wxType === 'storm' || (n.wxType === 'rain' && n.wet > 0.35);
  if (!pt2 || !stillWet || n.t > n.shelterT){
    n.state = 'walk'; n.t = 0; n.shelter = null; n.path = [];
    n.shelterCd = rnd(4, 9);
    if (!stillWet && !n.bubble){
      n.restT = 0.65;
      if (Math.random() < 0.38){
        n.bubble = { txt: pick(['终于停雨了，抖抖水。','雨小了，赶紧走吧。']), life: 1.9, max: 1.9 };
      }
    }
    return;
  }
  if (dist(n.x, n.y, pt2.x, pt2.y) > 18){
    if (!n.path.length && n.pathT <= 0){
      n.path = npcFindPath(n, pt2.x, pt2.y, n.floor || 0, 0.9);
      if (!n.path.length){ n.state = 'walk'; n.t = 0; n.shelter = null; n.shelterCd = rnd(5, 10); return; }
    }
    npcFollowPath(n, dt, n.def.speed * 1.45 * (n.persona.speedK || 1));
  } else {
    const damp = Math.exp(-14 * dt);
    n.vx *= damp; n.vy *= damp;
    n.bob += dt * 8;              // 在屋檐下发抖
    // 同在屋檐下躲雨的路人互相吐槽天气
    if ((G._shelterChatAt || 0) <= G.t && dist(n.x, n.y, rat.x, rat.y) < 360){
      for (const o of G.npcs){
        if (o === n || o.dead || o.state !== 'shelter' || o.floor !== n.floor) continue;
        if (dist(n.x, n.y, o.x, o.y) > 95) continue;
        G._shelterChatAt = G.t + 10;
        n.bubble = { txt: pick(['这雨下得太大了，先挤挤！','没带伞真是失策……','等雨小点再走吧。']), life: 2.4, max: 2.4 };
        o.bubble = { txt: pick(['是啊，浑身都淋透了！','来来，往里站一点。','还好这儿有屋檐。']), life: 2.4, max: 2.4 };
        npcLook(n, o.x, o.y, 0.05, 1.5);
        npcLook(o, n.x, n.y, 0.05, 1.5);
        break;
      }
    }
  }
}
