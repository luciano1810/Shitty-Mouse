// 只读写理赔记录。历史分数 shitty-mouse.scores.v1 保留原值，不换算为金额。
const CLAIMS_KEY = 'shitty-mouse.claims.v1';
const CLAIMS_MAX = 12;

function recentClaims(list){
  return list.sort((a,b)=>b.d-a.d).slice(0,CLAIMS_MAX);
}

function loadClaims(){
  const records=Preferences.json(CLAIMS_KEY);
  if(!Array.isArray(records))return [];
  return recentClaims(records.filter(x=>Number.isFinite(x?.s)&&x.s>=0&&Number.isFinite(x.d)));
}

function saveClaims(list){
  Preferences.save(CLAIMS_KEY,list);
}

/* 存一条，返回 {rank, isBest, list} */
function recordClaim(entry){
  const list = loadClaims();
  const prevBest = Math.max(0,...list.map(x=>x.s));
  list.push(entry);
  const trimmed=recentClaims(list);
  saveClaims(trimmed);

  const idx = trimmed.indexOf(entry);
  return {
    rank: idx >= 0 ? idx + 1 : null,
    isBest: entry.s > prevBest && entry.s > 0,
    prevBest,
    list: trimmed
  };
}
