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

  G3.closeClaim();
  G.deathBy=kind;
  const report=REPORT3.compute({G});
  report.requests=Satire.attachment();
  const claim=settleClaim(G.pursuit,kind,G.livedTime,Date.now(),Math.random);
  const {entry}=claim;
  if(!entry.rate)entry.denial=Satire.denial(entry.d);
  const result=recordScore(entry);
  CITYUI.close();
  document.exitPointerLock();
  Casebook.finish(entry);
  const story=TideStory.resolveEnding(kind);
  Tide.conclusion={title:t[0],reason:t[1],...claim,result,report,story};
  sfx.gameOver();
}
