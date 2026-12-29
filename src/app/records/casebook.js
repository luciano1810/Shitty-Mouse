// 持久记录只保存稳定 ID 和摘要。每局重新建立运行中的人物、目标和挑战进度。
function caseArchive(achievements,quests,challenges){
  const key='tide.casebook.v1';
  let data;
  function book(){
    if(data)return data;
    const raw=Preferences.json(key);
    const integer=v=>Number.isSafeInteger(v)&&v>=0?v:0;
    const valid=(rows,list)=>Array.isArray(rows)?[...new Set(rows.filter(id=>list.some(r=>r[0]===id)))]:[];
    const best={};
    for(const id of ['loss','drop','chain','longest','escape','paid','slam']){
      const v=raw?.best?.[id];
      best[id]={value:integer(v?.value),note:typeof v?.note==='string'?v.note.slice(0,54):''};
    }
    if(!raw)for(const entry of loadClaims()){
      if(entry.s>best.loss.value)best.loss={value:entry.s,note:'往期案件'};
      if(entry.payout>best.paid.value)best.paid={value:entry.payout,note:'往期案件'};
    }
    const known=valid(raw?.known,quests);
    const unlocked=Array.isArray(raw?.unlocked)?[...new Set(raw.unlocked.filter(id=>achievements.byId.has(id)))]:[];
    data={best,rounds:integer(raw?.rounds),tasks:Math.max(integer(raw?.tasks),known.length),stamps:integer(raw?.stamps),
      breeds:valid(raw?.breeds,Object.entries(CATS)),lines:valid(raw?.lines,CITY3D.railways.map(l=>[l.id])),
      known,unlocked,districts:valid(raw?.districts,challenges)};
    if(achievements.collect(data,null).length)save();
    return data;
  }
  function save(){Preferences.save(key,book());}
  return {book,save};
}
