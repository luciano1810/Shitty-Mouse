/* ---- 可交互物清单：道具 / 楼梯 / 管道 / 洞 / 街上的人 ---- */
function interactables(){
  const out = [];
  // 城市室内的容器由 CITYGAME 提供。人物和道具已随楼层切换。
  if(G.inPipe||G.fall)return out;
  if(rat.deck?.h?.id==='fy-dep')return TIDE_AIRPORT.nearby(null);
  if(rat.deck || rat.stairway || G.inBuilding?.riding)return out;
  if(BAYRAIL.active()){
    const t=BAYRAIL.target();return t?[t]:out;
  }
  const entrance=Burrow.focus();
  if(entrance)return [entrance];
  const rx = rat.x, ry = rat.y;
  if (!G.inBuilding) _nearbySources(rx, ry, G.floor, out);
  for (let i = 0; i < G.items.length; i++){
    const it = G.items[i];
    if (it.floor !== G.floor || it.cd > 0) continue;
    if (Math.abs(it.x - rx) > 320 || Math.abs(it.y - ry) > 320) continue;
    out.push({ kind:'item', ref:it, x:it.x, y:it.y, r:26, label:it.name });
  }
  if (G.floor === 0){
    for (let i = 0; i < G.npcs.length; i++){
      const n = G.npcs[i];
      if (n.dead || n.state === 'slip') continue;
      if (Math.abs(n.x - rx) > 320 || Math.abs(n.y - ry) > 320) continue;
      if(n.floorRole){
        if(!n.launched && !n.burning && n.state!=='downed')
          out.push({kind:'npc',ref:n,x:n.x,y:n.y,r:22,talk:true,label:'询问'+n.floorRole[1]});
        continue;
      }
      out.push({
        kind:'npc', ref:n, x:n.x, y:n.y, r:22,
        label: n.name + ' · ' + (n.state==='walk' && n.routine ? n.kindName+' · '+(n.shiftExit?'离开':n.routine.label) : n.persona.label) +
               (n.carries ? '（拎着' + FOOD[n.carry].name + '）' : '')
      });
    }
  }
  if (!G.inBuilding && rx < 110 * TILE && ry < 110 * TILE){
    const fl = MAP[G.floor];
    let pipes = fl?._pipes;
    if (fl && !pipes){
      pipes = [];
      for (let i = 0; i < fl.objs.length; i++){
        const o = fl.objs[i];
        if (o.solid === false && o.kind === 'pipe') pipes.push(o);
      }
      fl._pipes = pipes;
    }
    if (pipes) for (let i = 0; i < pipes.length; i++){
      const o = pipes[i];
      if (o.broken) continue;
      const px = o.x * TILE + TILE / 2, py = o.y * TILE + TILE / 2;
      if (Math.abs(px - rx) > 320 || Math.abs(py - ry) > 320) continue;
      out.push({ kind:o.kind, ref:o, x:px, y:py, r:.98*TILE, label:'管道' });
    }
  }
  /* 20× 城市：建筑入口 / 电梯 / 出口 / 楼梯是虚拟目标，
     由 city3d 提供，不依赖 MAP.objs。 */
  for(const t of CITYGAME.interactables())out.push(t);
  return out;
}
