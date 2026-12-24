function disasterBulletins(clock){
  const MAX_FEED=8;
  function pushKill(text,sub,color,kind,x,y,floor){
    const item = {
      id: ++G.incidentSequence,
      t: G.t,
      born: clock(),
      life: 4.6,
      maxLife: 4.6,
      kind: kind || 'burn',
      text: text || '无人生还',
      sub: sub || '',
      color: color || '#ff9a5a',
      x: x || 0, y: y || 0, floor: floor || 0
    };
    if(G.pursuit)G.pursuit.incidents.push({time:Math.floor(G.time),text:item.text,sub:item.sub});
    G.killfeed.push(item);
    while (G.killfeed.length > MAX_FEED) G.killfeed.shift();
    return item;
  }

  function entityName(ent, cause){
    if (!ent) return '某个倒霉蛋';
    if (ent.name) return ent.name;
    if (ent.kind && ent.kind.name) return ent.kind.name;
    if(NPC_KINDS[ent.kind])return NPC_KINDS[ent.kind].name;
    if (ent.id && ent.def) return '一只' + (ent.def.name || '猫');
    return cause === 'fire' ? '路人' : '倒霉蛋';
  }

  function deathText(ent, cause){
    const name = entityName(ent, cause);
    if (cause === 'fire') return { text: name + ' 被烧成了炭', color: '#ff8a4a' };
    if (cause === 'blast') return { text: name + ' 被炸飞了', color: '#ffd06a' };
    if (cause === 'lightning') return { text: name + ' 被雷劈了', color: '#a8d8ff' };
    if (cause === 'crush') return { text: name + ' 被砸扁了', color: '#d8c8a8' };
    return { text: name + ' 没了', color: '#e0d0b8' };
  }

  function advance(){
    const wall=clock();
    for(let i=G.killfeed.length-1;i>=0;i--){
      const item=G.killfeed[i];
      item.life=item.maxLife-(wall-item.born)/1000;
      if(item.life<=0)G.killfeed.splice(i,1);
    }
  }
  return {deathText,pushKill,advance};
}
