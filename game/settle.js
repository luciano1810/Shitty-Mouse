/* =========================================================
   settle —— 结算、等级、排行榜
   ========================================================= */

const DEATH_TEXT = {
  nuclear: ['死于核爆', '白帆核电站的冲击波追上了你。地区挑战完成，印章 +3。'],
  airCrash: ['坠机爆炸', '你和客机一起炸了。'],
  shipwreck: ['随客轮沉没', '船员刚收好最后一只橘子，潮声号就沉了。'],
  engine: ['被飞机引擎吸入', '地勤封锁了机位。下次看到吸入警告，赶快向两侧冲刺。'],
  airportStaff: ['被机场工作人员抓住', '机场巡逻队拎走了这位没有登机牌的旅客。'],
  police: ['被警察抓住了', '巡警一把抓住了你。笔录上多了两排小爪印。'],
  dog: ['被警犬按住了', '警犬循着气味找到了你，还在结案单上盖了个爪印。'],
  train: ['被列车撞了', '你没能及时离开轨道。潮湾保险已收到站台监控录像。'],
  car:   ['被碾了',  '一辆车从你身上开过去，连减速都没有。'],
  explosion: ['炸没了', '车在你旁边炸了。整条街都在响。'],
  owner: ['被住户逮住', '躲过了扫把，没躲过伸来的手。'],
  broom: ['被扫把逮住', '刚绕过桌腿，扫把就堵住了退路。'],
  thrower: ['被投掷者抓住', '躲开了花盆，没躲开扔花盆的邻居。'],
  cat:   ['被家猫叼走', '钻进了桌底，尾巴还在外面。'],
  swarm: ['被猫群围攻致死', '返程的船照常靠岸，甲板上只剩一串梅花印。'],
  npc:   ['被踩扁了', '街上的人一脚下去，你连声都没出。'],
  lightning: ['遭遇雷击', '一场雷暴结束了这次出险。'],
  vacuum: ['被吸尘器收走了', '保洁员把你连同证物一起装进了集尘盒。'],
  agent: ['被理赔员抓获', '理赔员收起捕鼠网，在责任方一栏填下了你的爪印。'],
  army: ['围捕结束', '军队落下捕鼠笼。潮湾保险终于可以核对账单了。'],
  tank: ['被坦克炮轰飞了', '军队表示这发炮弹原本瞄准的是老鼠，旁边的车和楼只是顺带。'],
  time:  ['天亮了', '这间屋子已经没法住人了。']
};

function gameOver(byTime, cause){
  if (G.over || (G.pursuit && byTime)) return;
  G.over = true; G.running = false;

  const kind = byTime ? 'time' : (cause || 'unknown');
  const t = kind==='cat' && rat.hero==='capybara'
    ? ['被猫拦住了', '猫按住了你的鼻尖。你们大眼瞪小眼，一直等到住户赶来。']
    : DEATH_TEXT[kind] || ['意外出局', '潮湾保险正在调查现场。'];

  el('ttl').textContent = t[0];
  el('sub').textContent = t[1];
  const p=G.pursuit;
  if (p){
    G3.closeClaim();
    G.deathBy=kind;
    el('final').textContent=p.loss.toLocaleString('zh-CN');
    const rank=rankOf(p.loss), next=nextRankOf(p.loss);
    el('rank').textContent=rank[1];
    el('rankSlogan').textContent=rank[2];
    el('next').textContent=next
      ? '再造成 ¥' + (next[0]-p.loss).toLocaleString('zh-CN') + ' 损失可获「' + next[1] + '」'
      : '已获得最高称号';
    const ratio=next ? (p.loss-rank[0])/(next[0]-rank[0]) : 1;
    el('rankFill').style.width=(ratio*100).toFixed(1)+'%';
    const report=REPORT3.compute({G});
    report.requests=Satire.attachment();
    REPORT3.apply(report);
  } else {
    const sc = Math.round(G.score || 0);
    const rank = rankOf(sc), next = nextRankOf(sc);
    el('final').textContent = sc.toLocaleString('zh-CN');
    el('rank').textContent = rank[1];
    el('rankSlogan').textContent = rank[2];
    el('next').textContent = next
      ? '再差 ' + (next[0] - sc).toLocaleString('zh-CN') + ' 分可获「' + next[1] + '」'
      : '已获得最高称号';
    const ratio = next ? (sc - rank[0]) / (next[0] - rank[0]) : 1;
    el('rankFill').style.width = (ratio * 100).toFixed(1) + '%';
  }

  // 存档
  const entry = {
    s: p ? p.loss : Math.round(G.score),
    r: el('rank').textContent,
    d: Date.now(),
    t: Math.round(G.livedTime),
    k: kind
  };
  // 一案一次，翻页、重绘及历史记录复用同一笔赔款。
  entry.rate = entry.s < 150000 ? 2 + Math.floor(Math.random() * 19) : 0;
  entry.payout = Math.round(entry.s * entry.rate / 100);
  if(!entry.rate)entry.denial=Satire.denial(entry.d);
  const res = recordScore(entry);
  Tide.settlement(t,entry,res);
  sfx.gameOver();
}
