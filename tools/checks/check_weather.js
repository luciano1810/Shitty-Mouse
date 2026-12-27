// 同一场雷暴要先预警、再击中，持续多帧也只结算一次。闪光最亮时重开。
(()=>{
  tideBoot();
  const tick=(...commands)=>JSON.parse(tideTick(.016,JSON.stringify(commands)));
  tick(['start','home']);
  const view=()=>{
    G3.renderFrame();
    return WX3.stats();
  };

  WX.set('rain',{instant:true});
  assert.ok(G.weather.indoor&&!view().rain,'出生屋有屋顶遮雨');
  const street=CITY3D.buildings.find(b=>b.entrance.x>0&&b.entrance.y>0&&
    weatherOutside(b.entrance.wx/TILE,b.entrance.wz/TILE));
  rat.x=street.entrance.wx;
  rat.y=street.entrance.wz;
  C3.reset();
  for(const type of ['snow','ash','gale','fog']){
    WX.set(type,{instant:true});
    const s=view();
    assert.ok(!s.indoor&&s[type==='gale'?'gust':type]>0&&s.rain===0,type);
  }

  WX.set('storm',{instant:true,seed:147});
  for(let i=0;i<60&&!G.weather.warning;i++)WX.update(.05);
  const forecast=G.weather.warning;
  const preview=view();
  assert.ok(forecast&&preview.warning&&preview.rain&&!preview.bolts);
  for(let i=0;i<10&&!G.weather.strikeCount;i++)WX.update(.05);
  const struck=view();
  assert.ok(!struck.warning&&struck.screenBolts&&struck.bolts&&struck.flash);
  assert.equal(G.weather.lastStrike.x,forecast.x);
  assert.equal(G.weather.lastStrike.y,forecast.y);
  assert.equal(view().bolts,struck.bolts,'同一雷击不能重复提交');

  gameOver('cat');
  assert.equal(tick(['again',false]).mode,'play');
  const fresh=WX3.stats();
  assert.equal(fresh.type,'clear');
  assert.equal(fresh.bolts+fresh.screenBolts+fresh.flash+fresh.warning+fresh.lightning,0);

  // 街面与体育场各层都用 floor 0。预警不能跟人进场，下一轮也不能穿顶落雷。
  rat.x=street.entrance.wx;
  rat.y=street.entrance.wz;
  C3.reset();
  WX.set('storm',{instant:true,seed:147});
  for(let i=0;i<60&&!G.weather.warning;i++)WX.update(.05);
  assert.ok(G.weather.warning,'街面已发出雷击预警');
  const stadium=CITY3D.getBuilding(JinghuSite.stadium);
  assert.ok(CITYGAME.enterBuilding(stadium.id,(stadium.streetLevel||0)+1));
  assert.equal(CITYGAME.current().plan.program,'gym');
  rat.x=605.5*TILE;rat.y=431.5*TILE;
  WX.update(.05);
  assert.ok(G.weather.indoor&&!G.weather.warning,'换层后撤销原街面预警');
  for(let i=0;i<520;i++)WX.update(.05);
  assert.equal(G.weather.strikeWarnings,1,'两轮以上室内雷暴均无可用落点');
  assert.equal(G.weather.strikeCount+G.blasts.length+G.fires.length,0,'北廊没有无源爆炸或火点');
})();
