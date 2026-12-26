/* 打开一个容器翻一份出来 */
function searchSource(src){
  if(src.searching>0||!ItemStore.registered(src))return false;
  if (src.stock <= 0){ note(src.label + ' 空了'); return false; }

  src.searching = src.searchTime;
  ItemStore.searches.add(src);
  addText(src.x, src.y - 30, '翻' + src.label + '…', '#d8c8a8', 12);
  sfx.click();
  return true;
}

/* 翻完，真正掉一份出来 */
function finishSearch(src){
  src.searching = 0;
  if (src.stock <= 0){ note(src.label + ' 空了'); return; }
  let bx = src.x, by = src.y, ok = false;
  for (let k=0;k<28;k++){
    const a = rnd(0, TAU), d = rnd(44, 78);
    const x = src.x + Math.cos(a)*d, y = src.y + Math.sin(a)*d + 8;
    if (isBlockedAt(x, y, 12) || (src.city && !lineOfSight(rat.x,rat.y,x,y))) continue;
    if (dist(x, y, rat.x, rat.y) < 34) continue;
    bx = x; by = y; ok = true; break;
  }
  if (!ok){
    for (let k=0;k<24;k++){
      const a = rnd(0, TAU), d = rnd(30, 56);
      const x = src.x + Math.cos(a)*d, y = src.y + Math.sin(a)*d + 12;
      if (!isBlockedAt(x, y, 12) && (!src.city || lineOfSight(rat.x,rat.y,x,y))){ bx = x; by = y; ok = true; break; }
    }
  }
  if (!ok){
    for (let k=0;k<20;k++){
      const a = rnd(0, TAU), d = rnd(20, 44);
      const x = rat.x + Math.cos(a)*d, y = rat.y + Math.sin(a)*d;
      if (!isBlockedAt(x, y, 12) && (!src.city || lineOfSight(rat.x,rat.y,x,y))){ bx = x; by = y; ok = true; break; }
    }
  }
  if (!ok){ note('这里放不下'); return; }
  src.stock--;
  Casebook.event('find',src);
  if(src.obj?.kind==='coffee'&&!src.city)TideDynamics.fruit();
  const type = src.loot.length ? src.loot.shift() : pick(src.per?.length?src.per:DEFAULT_LOOT);
  if (src.city) Assignments.tick('citysearch',1);

  const food=ItemStore.dropFood({x:bx,y:by,type,floor:src.floor,source:src.key,seed:Math.random()*TAU});
  G.evt?.onSearch?.(food,src);
  addNoise(src.noise || 8, src.x, src.y);
  ring(bx, by, FOOD[type].hex, 5, 30, 0.35);
  sfx.click();
  if (src.stock === 0) addText(src.x, src.y-46, '见底了', '#9c9080', 11);
}
// 食物的楼层已由所在列表筛选。显式承载高度和无标记的普通地面都按实际落点比较。
function canPickUpFood(actor,food){
  const feet=WorldManager.standingHeight(actor)+(actor.jumpY||0);
  return Math.abs(WorldManager.standingHeight(food)-feet)<=.32;
}
function updateFoods(dt){
  for (let i=G.foods.length-1;i>=0;i--){
    const f = G.foods[i];
    const close=ItemStore.tickFood(f,dt);
    if(close&&f.floor===G.floor&&!G.inHole&&!G.fall&&!G.over&&canPickUpFood(rat,f))eat(f,i);
  }
  // 只推进正在翻找的容器。切换楼层不能把街上的掉落结算到室内。
  const room=G.inBuilding;
  for(const s of ItemStore.searches){
    const local=room?s.buildingId===room.id&&s.level===room.level:!s.buildingId&&s.floor===G.floor;
    if(local&&ItemStore.searchable(s)){
      s.searching-=dt*(G.evt?.search||1);
      if(s.searching>0)continue;
      finishSearch(s);
    }
    s.searching=0;
    ItemStore.searches.delete(s);
  }
}
