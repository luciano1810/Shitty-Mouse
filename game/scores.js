/* =========================================================
   scores —— 排行榜与历史成绩
   ---------------------------------------------------------
   存在 localStorage，一条记录只放必要字段：
     { s: 本局定损, rate: 赔付百分比, payout: 实际赔付（2D 备份为分数）, r: 等级名, d: 时间戳, t: 活了多久, k: 死因 }
   最多留 12 条，理赔按时间降序。清空要去结算面板点按钮。
   ========================================================= */

// 旧记录是分数，不能按元换算；2D 备份继续使用旧键。
const CLAIMS_MODE = typeof PURSUIT !== 'undefined';
const SCORE_KEY = CLAIMS_MODE ? 'shitty-mouse.claims.v1' : 'shitty-mouse.scores.v1';
const SCORE_MAX = 12;

function loadScores(){
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(x => x && Number.isFinite(x.s) && x.s >= 0)
              .sort((a,b) => CLAIMS_MODE ? b.d - a.d : b.s - a.s)
              .slice(0, SCORE_MAX);
  } catch (e){
    return [];
  }
}

function saveScores(list){
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(list.slice(0, SCORE_MAX))); }
  catch (e){ /* 隐私模式下写不进去，不影响玩 */ }
}

function bestScore(){
  const l = loadScores();
  return Math.max(0,...l.map(x=>x.s));
}

/* 存一条，返回 {rank, isBest, list} */
function recordScore(entry){
  const list = loadScores();
  const prevBest = Math.max(0,...list.map(x=>x.s));
  list.push(entry);
  list.sort((a,b) => CLAIMS_MODE ? b.d - a.d : b.s - a.s);
  const trimmed = list.slice(0, SCORE_MAX);
  saveScores(trimmed);

  const idx = trimmed.indexOf(entry);
  return {
    rank: idx >= 0 ? idx + 1 : null,
    isBest: entry.s > prevBest && entry.s > 0,
    prevBest,
    list: trimmed
  };
}

function clearScores(){
  try { localStorage.removeItem(SCORE_KEY); } catch (e){}
}

/* 排行榜渲染 */
function renderLeaderboard(list, highlight){
  const box = el('lb');
  if (!box) return;
  if (!list || !list.length){
    box.innerHTML = '<div class="lbEmpty">还没有记录，这一局算第一次</div>';
    return;
  }
  const rows = list.map((e, i) => {
    const hi = highlight && e === highlight ? ' hi' : '';
    const d = new Date(e.d || Date.now());
    const stamp = (d.getMonth()+1) + '/' + d.getDate();
    return '<div class="lbRow' + hi + '">' +
      '<div class="lbNo">' + (i+1) + '</div>' +
      '<div class="lbSc">' + (CLAIMS_MODE ? '¥' + e.s.toLocaleString('zh-CN') : Math.round(e.s)) + '</div>' +
      '<div class="lbRk">' + escapeHtml(e.r || (CLAIMS_MODE ? rankOf(e.s)[1] : '—')) + '</div>' +
      '<div class="lbDt">' + stamp + '</div>' +
    '</div>';
  }).join('');
  box.innerHTML = rows;
}

function escapeHtml(t){
  return String(t).replace(/[&<>"']/g, c => (
    { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]
  ));
}

// 按本案累计定损评定，和结案时保险公司是否给钱无关。
const CLAIM_RANKS = [
  [0,        '无名小鼠',   '还没搞明白自己该在哪儿拉'],
  [500,      '拉屎练习生', '憋了半天，拉在自家门口'],
  [2000,     '拖把克星',   '一坨屎，拖匀了三室一厅'],
  [8000,     '气味艺术家', '每一坨都有构图'],
  [20000,    '押金终结者', '屎抠掉了，押金也扣掉了'],
  [50000,    '臭名远扬',   '一楼拉的，六楼先骂的'],
  [100000,   '马路祸害',   '司机躲过了屎，没躲过树'],
  [200000,   '一屎成名',   '你的屎上了头版，还打了码'],
  [400000,   '扫把通缉犯', '你在前面拉，住户在后面扫'],
  [700000,   '理赔部红人', '定损员用鞋底取了样'],
  [1000000,  '百万鼠患',   '屎就一小坨，账单七位数'],
  [1500000,  '保洁队宿敌', '吸尘器一开，整栋楼都闻到了'],
  [3000000,  '猫的梦魇',   '猫追了你三步，滑了两条街'],
  [5000000,  '保单天敌',   '保单上多了四个字「鼠屎除外」'],
  [6500000,  '屎界泰斗',   '你一撅屁股，三座岛同时关窗'],
  [8000000,  '头号通缉鼠', '警犬闻了一下，改用眼睛找'],
  [12000000, '潮湾传说',   '据说潮湾的第四座岛是你拉的']
];
const rankTable = CLAIMS_MODE ? CLAIM_RANKS : RANKS;

function rankOf(score){
  let out = rankTable[0];
  for (const r of rankTable) if (score >= r[0]) out = r;
  return out;
}
function nextRankOf(score){
  for (const r of rankTable) if (score < r[0]) return r;
  return null;
}
