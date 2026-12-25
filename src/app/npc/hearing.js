// 噪音按原顺序通知追捕、住户与步行者。站内人员不收听街面事件。
const HEAR_GAIN = 6.0;     // 噪音 → 主人们听觉刺激的换算（一坨普通屎约 0.36）

function addNoise(amount,x,y,at=WorldManager.playerSurface()){
  const silent=at.scope==='metro'||at.scope!==WorldManager.layer();
  amount *= G.evt?.noise ?? 1;
  if (G.quietT > 0) amount *= 0.45;
  if(!silent)Senses.noise(x,y,amount,'sound',at);
  G.noise = Math.min(CFG.noiseMax, G.noise + amount);
  if (G.pursuit && amount>0 && !silent && sameSurface(at,WorldManager.layer(),WorldManager.playerBase(),1.3) && (x==null || Math.hypot(x-rat.x,y-rat.y)<3*TILE))
    G.pursuit.noiseUntil = G.t + 1.15;

  /* 声音按距离送到每户人家。
     全局 G.noise 只留给 HUD 和猫；真正决定"主人醒不醒"的是
     每个主人自己那一份 —— 远的声音到他耳朵里已经很小了。
     墙会挡掉一部分：在同一栋房子里听得最清楚，隔着街基本听不见。 */
  if (!silent && x !== undefined && y !== undefined && G.owners){
    for (const o of G.owners){
      if (!o) continue;
      const d = dist(x, y, o.x, o.y);
      // 40px 以内是满的；800px 以外基本为零
      let k = 1 - (d - 40) / 760;
      if(k<=0||!NpcSafety.sameLevel(o,at,1.3))continue;
      k = k*k;
      // 同屋加成：如果发声点就在他家四壁里，听得更清
      if (o.box && x > o.box.x0*TILE && x < (o.box.x1+1)*TILE &&
                   y > o.box.y0*TILE && y < (o.box.y1+1)*TILE) k *= 1.55;
      /* 换算系数：一坨屎的动静(约4)在同一个房间里，
         乘完大约是 30 —— 拉三坨他就该醒了（门槛是 100）。 */
      o.heardRaw = Math.min(160, (o.heardRaw || 0) + amount * k * HEAR_GAIN);
      o.heardT = G.t;
      // 足够响亮才值得改道。短时间内保留较响的声源，不追着沿途细小脚步抖动。
      if(amount*k>2 && (!o.sound || G.t-o.sound.t>.8 || amount*k>=o.sound.strength)){
        o.sound={x,y,t:G.t,strength:amount*k};
      }
    }
    if(amount>=7){
      for(const n of G.npcs || []){
        if(n.floor!==G.floor || n.dead || n.state!=='walk' || n.seesRat)continue;
        const range=Math.min(230,58+amount*6)*(n.persona.oblivious?.54:1);
        if(dist(x,y,n.x,n.y)>range||!NpcSafety.sameLevel(n,at,1.3))continue;
        if(n.meeting && amount>=14)npcEndMeeting(n);
        if(!n.meeting)npcHear(n,x,y,.52+(n.seed%9)*.04);
      }
    }
  }

  if (amount > 6 && x !== undefined) ring(x, y, '#9cbcff', 4, 34, 0.35);
}
