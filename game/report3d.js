/* 潮湾保险 · 金额来自本局账本，现场观察独立列示，不参与计价。 */
const REPORT3 = (function(){
  'use strict';

  const money = n => '¥' + n.toLocaleString('zh-CN');
  const pad = n => String(n).padStart(2, '0');

  function statistics(g){
    const p = g.pursuit;
    const count = key => p.ledger[key]?.count || 0;
    const direct = (p.directBroken || 0) + (p.directWalls || 0);
    // 当前场景的污物与本局累计产量不同。阁楼、其他建筑楼层和道路碎片不能混入。
    const onRail = typeof BAYRAIL !== 'undefined' && BAYRAIL.active();
    const deck = typeof rat !== 'undefined' && rat.deck;
    const here = onRail ? BAYRAIL.actors().poops : g.poops || [];
    const remaining = onRail && BAYRAIL.onTrack() ? BAYTRACK.stats().stains :
      here.filter(o => !o.debris && o.floor === g.floor &&
        (onRail || (deck ? o.deckY!=null : o.deckY==null))).length;
    const where = onRail ? '轨交残留' : deck?.roof ? '屋顶残留' : deck ? '高架残留' :
      g.inBuilding || g.floor === 1 ? '本层残留' : '地面残留';
    return {
      groups:[
        [HERO3.active.name+'行踪', [
          ['s1','拉屎总数',count('poops'),'坨'],
          ['s4','最高连拉',g.maxCombo,'连'],
          ['s8','最高补刀',g.bestChain,'连'],
          ['s19','钻进鼠洞',g.holeSaves,'次'],
          ['s20','成功挣脱',p.escapes,'次']
        ]],
        ['追逐现场', [
          ['s3','猫滑倒',count('catSlips'),'次'],
          ['s21','追兵滑倒',count('ownerSlips'),'次'],
          ['s7','被住户抓住',g.ownerCatches,'次'],
          ['s12','吓到路人',count('npcStartles'),'次'],
          ['s14','路人踩屎滑倒',count('npcSlips'),'次']
        ]],
        ['财物损失', [
          ['s22','亲手撞坏物件',p.directBroken,'件'],
          ['s23','亲手撞穿墙体',p.directWalls,'处'],
          ['s24','连带物损',count('broken')+count('wallsBroken')-direct,'处'],
          ['s25','设施复原',count('cleanup'),'次'],
          ['s13','抢走物品',count('npcSteals'),'件']
        ]],
        ['道路事故', [
          ['s5','车辆打滑',count('carSlips'),'次'],
          ['s6','车辆报废',count('carCrashes'),'台'],
          ['s10','猫被撞',count('catHits'),'次'],
          ['s11','住户被撞',count('ownerHits'),'次'],
          ['s15','行人被撞',count('npcHitsMine'),'次']
        ]]
      ],
      scene:[
        ['s2',where,remaining,'摊'],
        ['s16','最多围观',g.crowdPeak,'人'],
        ['s17','市民恐慌',g.npcPanics,'人次'],
        ['s18','路人清扫',g.npcMops,'次'],
        ['reportMess','城市脏乱',Math.round(g.mess||0),'%'],
        ['reportBroken','拆毁总数',count('broken')+count('wallsBroken'),'处']
      ]
    };
  }

  function compute(opts = {}){
    const g = opts.G || G;
    const p = g.pursuit;
    const items = Object.values(p.ledger).flatMap(entry=>Object.values(entry.lines));
    items.sort((a,b) => b.amount - a.amount);
    const now = new Date();
    const id = [now.getFullYear() % 100, now.getMonth()+1, now.getDate(),
                now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join('');
    return {
      number:'TW-' + id,
      damage:p.loss,
      level:p.peak??p.level,
      pursuer:PURSUIT.label(PURSUIT.tiers[(p.peak??p.level)-1]),
      lived:Math.floor(g.livedTime),
      stats:statistics(g),
      incidents:p.incidents.slice(),
      items
    };
  }

  return {compute,apply(report){Tide.report=report;}};
})();
