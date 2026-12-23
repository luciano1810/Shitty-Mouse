// 按本案累计定损评定，和结案时保险公司是否给钱无关。
const rankTable = [
  [0,        '无名小鼠',   '还没搞明白自己该在哪儿拉'],
  [500,      '拉屎练习生', '憋了半天，拉在自家门口'],
  [2000,     '拖把克星',   '一坨屎，拖匀了三室一厅'],
  [8000,     '气味艺术家', '每一坨都有构图'],
  [20000,    '押金终结者', '屎抠掉了，押金也扣掉了'],
  [50000,    '扫把通缉犯', '你在前面拉，住户在后面扫'],
  [100000,   '臭名远扬',   '一楼拉的，六楼先骂的'],
  [180000,   '保洁队宿敌', '吸尘器一开，整栋楼都闻到了'],
  [300000,   '马路祸害',   '司机躲过了屎，没躲过树'],
  [450000,   '猫的梦魇',   '猫追了你三步，滑了两条街'],
  [650000,   '一屎成名',   '你的屎上了头版，还打了码'],
  [800000,   '保单天敌',   '保单上多了四个字「鼠屎除外」'],
  [1000000,  '百万鼠患',   '屎就一小坨，账单七位数'],
  [1600000,  '头号通缉鼠', '警犬闻了一下，改用眼睛找'],
  [3500000,  '理赔部红人', '定损员用鞋底取了样'],
  [6500000,  '屎界泰斗',   '你一撅屁股，三座岛同时关窗'],
  [12000000, '潮湾传说',   '据说潮湾的第四座岛是你拉的']
];

function rankOf(score){
  let out = rankTable[0];
  for (const r of rankTable) if (score >= r[0]) out = r;
  return out;
}
function nextRankOf(score){
  for (const r of rankTable) if (score < r[0]) return r;
  return null;
}

// 跨过门槛时直接拒赔，不消耗随机数。结案后由 UI 与历史记录共享本次结果。
function settleClaim(p,kind,livedTime,date,random){
  const loss=p.loss,rank=rankOf(loss),next=nextRankOf(loss);
  const rate=loss<150000?2+Math.floor(random()*19):0;
  const ratio=next?(loss-rank[0])/(next[0]-rank[0]):1;
  return {
    entry:{s:loss,r:rank[1],d:date,t:Math.round(livedTime),k:kind,rate,payout:Math.round(loss*rate/100)},
    rank:rank[1],slogan:rank[2],progress:Number((ratio*100).toFixed(1))*.01,
    next:next?'再造成 ¥'+(next[0]-loss).toLocaleString('zh-CN')+' 损失可获「'+next[1]+'」':'已获得最高称号'
  };
}
