// 只读写理赔记录。历史分数 shitty-mouse.scores.v1 保留原值，不换算为金额。
const SCORE_KEY = 'shitty-mouse.claims.v1';
const SCORE_MAX = 12;

function loadScores(){
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(x => x && Number.isFinite(x.s) && x.s >= 0)
              .sort((a,b) => b.d - a.d)
              .slice(0, SCORE_MAX);
  } catch (e){
    return [];
  }
}

function saveScores(list){
  localStorage.setItem(SCORE_KEY, JSON.stringify(list));
}

/* 存一条，返回 {rank, isBest, list} */
function recordScore(entry){
  const list = loadScores();
  const prevBest = Math.max(0,...list.map(x=>x.s));
  list.push(entry);
  list.sort((a,b) => b.d - a.d);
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
