function sewerSupplies(){
  // 按本局选角生成另两位伙伴。坐标为相对老城检修厅中心的米数。
  const buddies=HERO3.roster.filter(hero=>hero.id!==HERO3.active.id).map((hero,i)=>({
    id:'crew', hero, lx:i ? 1.2 : -1.1, lz:i ? 9.5 : 9.2,
    h:hero.body.height+.1,nextSay:0,
    line:i ? '东边能跨区，西边的地漏通向街屋。' : '在水渠里跑一跑，就能洗掉气味！'
  }));
  const stations=[
    { id: 'north', name: '北', lx: -1.81, lz: -6.4, h: 1.25 },
    { id: 'east', name: '东', lx: 6.4, lz: -1.81, h: 1.25 },
    { id: 'cache', lx: -6.4, lz: 1.45, h: 0.82 },
    ...buddies
  ];
  const food=[
    {lx:-1.55,lz:-9.5,type:'glow'},
    {lx:11.2,lz:-1.55,type:'glow'},
    {lx:0,lz:9.8,type:'cheese'}
  ];
  return {stations,buddies,food};
}

const SewerDialogue=(()=>{
  function stationLabel(s,remaining) {
    if (s.name) return '打开' + s.name + '侧水阀';
    if (s.id === 'crew') return '向' + s.hero.name + '打听补给';
    return remaining ? '查看补给箱锁扣' : '打开鼠帮补给箱';
  }
  function message(s,session,result){
    const pending=session.remaining();
    const hint=pending?'还要打开'+pending+'侧水阀，沿墙找红色手轮。':'锁已经开了，去西侧橙灯下拿补给！';
    if(result.kind==='tip'){
      const reply=session.cache.done?'出井后有 30 秒轻步和除味。':hint;
      return (s.hero?s.hero.name+' · ':'')+reply;
    }
    if(result.kind==='valve')return s.name+'阀已开 · '+hint;
    return '体力回满'+(result.gain>0?'，饱食 +'+Math.ceil(result.gain):'')+' · 出井后轻步、除味 30 秒';
  }
  return {stationLabel,message};
})();
