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
  assert.ok(!Tide.view.rainfall&&!Tide.view.weatherRange,'室内不提交雨丝和雨幕');
  WX.set('fog',{instant:true});
  assert.ok(!view().fog&&!Tide.view.mist,'室内不叠低空雾');
  const street=CITY3D.buildings.find(b=>b.entrance.x>0&&b.entrance.y>0&&
    weatherOutside(b.entrance.wx/TILE,b.entrance.wz/TILE));
  rat.x=street.entrance.wx;
  rat.y=street.entrance.wz;
  C3.reset();
  WX.set('clear',{instant:true});
  const clear=view();
  assert.equal(clear.rain+clear.snow+clear.ash+clear.gust+clear.fog,0,'晴天不飘粒子');
  const far=Tide.view.far;
  assert.ok(!Tide.view.weatherRange,'晴天保留完整绘制范围');
  assert.ok(!R3.scene.getObjectByName('near:pollen'));
  WX.set('rain',{instant:true});
  const rain=view(),drops=Tide.view.rainfall;
  assert.ok(drops.count>0&&drops.count===rain.rain&&rain.rainScreen===0,'远近雨滴共用一批世界空间实例');
  assert.ok(!Tide.view.mist&&drops.offset.every(Number.isFinite)&&drops.velocity[1]>0);
  const cover=drops.cover;
  assert.ok(cover&&cover.heights.length===cover.size**2&&cover.heights.every(Number.isFinite),'雨丝收到相机周围的遮雨高度');
  const wire=JSON.parse(JSON.stringify(cover));
  const restored=wire.heights||[];
  if(wire.runs)for(let i=0;i<wire.runs.length;i+=2)
    while(restored.length<wire.runs[i])restored.push(wire.runs[i+1]);
  assert.deepEqual(restored,cover.heights,'遮雨网格传输前后逐格一致');
  const rainRange=Tide.view.weatherRange;
  assert.ok(rainRange>Graphics.shadowDistance&&rainRange<far&&Tide.view.far===far,'只略过雨幕外的绘制');
  Tide.command(['detail',1,2,2,2,60,false]);
  view();
  assert.ok(!Tide.view.weatherRange&&Tide.view.rainfall,'关闭距离雾保留降雨和全视距');
  Tide.command(['detail',1,2,2,2,60,true]);
  view();
  assert.equal(Tide.view.weatherRange,rainRange);
  const eye=R3.camera.position;
  const oldY=eye.y;
  try{
    eye.y=30;
    assert.equal(WX3.visibility(R3.camera),0,'高空保留全城视域');
  }finally{eye.y=oldY;}
  WX3.setQuality(.35);
  const low=view();
  assert.ok(low.rain>0&&low.rain<rain.rain&&low.rainCap===rain.rainCap,'降档不重建雨滴池');
  assert.ok(!Tide.view.rainfall.cover,'原地重绘不重复传输遮雨高度');
  assert.deepEqual(Tide.view.rainfall.offset,drops.offset,'相同模拟时刻重绘不移动雨丝');
  WX3.setQuality(1);
  const shelter=BusRide.shelter;
  try{
    BusRide.shelter=()=>ContactMath.inclinedBox([],0,{x:12,y:3,z:9},2,1.6,8,.4,.2,-.1);
    view();
    const cabin=Tide.view.rainfall;
    assert.deepEqual(cabin.center,[12,3,9]);
    assert.deepEqual(cabin.axes.map(a=>a[3]),[1,.8,4],'倾斜车厢挡雨使用局部半长');
  }finally{BusRide.shelter=shelter;}
  // 街上看向屋檐、桥下时，只裁掉遮挡范围内、顶面以下的雨。
  const returned={};
  RainCover.update(cover.left+cover.span,cover.top);
  RainCover.submit(returned,cover.left+cover.span/2,cover.top+cover.span/2);
  assert.deepEqual(returned.cover.heights,cover.heights,'切回原机位保持完整遮雨网格');
  const covered=RainCover.sheltered;
  const tx=TERRACE.x0+.5,tz=TERRACE.r1+.5;
  RainCover.update(tx,tz);
  assert.ok(covered(tx,1,tz)&&!covered(tx,FLOOR1_Y+.2,tz),'露台挡住下层的雨，台面仍然露天');
  assert.ok(!covered(tx,1,tz+1),'露台外仍然下雨');
  const house=CITY3D.buildings.find(b=>b.production==='standard'&&!b.complex&&b.w<23&&b.d<23&&CB3.buildingAt(b.id)?.front.width>2);
  const {front,entranceEdge}=CB3.buildingAt(house.id);
  const x=front.x+entranceEdge.nx*front.projection/2,z=front.z+entranceEdge.nz*front.projection/2;
  RainCover.update(x,z);
  assert.ok(covered(x,1,z),'门前雨棚覆盖地契外的入口');
  assert.ok(covered(house.x0+house.w/2,1,house.y0+house.d/2),'玩家在外面时屋内不下雨');
  const bridge=CITY3D.bridges[0],s=bridge.length/2,p=bridge.point(s);
  const lower=bridge.height(s),upper=bridge.roadY(s);
  const packet={};
  RainCover.submit(packet,p.x,p.z);
  const {left,top,span,size,heights}=packet.cover;
  const cell=Math.floor((p.z-top)*size/span)*size+Math.floor((p.x-left)*size/span);
  assert.ok(Math.abs(heights[cell]-upper)<.2,'高度图取实际跨海桥上层桥面');
  assert.ok(covered(p.x,lower+1,p.z)&&!covered(p.x,upper+.5,p.z),'双层桥下层遮雨，上层露天');
  const side=bridge.point(s,-Math.sign(bridge.railOffset)*(bridge.half+3));
  assert.ok(!covered(side.x,1,side.z),'桥边空中仍有雨');
  try{
    RoadCuts.insert({...RoadCuts.bridgeCut(bridge,s,true,3,false),bridge:true});
    RainCover.update(p.x,p.z);
    assert.ok(!covered(p.x,lower+1,p.z)&&covered(p.x,lower-1,p.z),'上层断开后雨落到下层桥面');
  }finally{RoadCuts.reset();}
  RainCover.update(p.x,p.z);
  assert.ok(covered(p.x,lower+1,p.z),'修复桥面后恢复遮雨');
  WX.set('fog');
  assert.equal(G.weather.fogAmt,WX.profile('rain').fogAmt,'开始过渡时雾量不跳变');
  for(let i=0;i<50;i++)WX.update(.05);
  view();
  assert.ok(Tide.view.mist>0&&Tide.view.mist<1,'雾量跟随天气过渡');
  for(const type of ['snow','ash','gale','fog']){
    WX.set(type,{instant:true});
    const s=view();
    assert.ok(!s.indoor&&s[type==='gale'?'gust':type]>0&&s.rain===0,type);
    assert.equal(JSON.parse(tideSnapshot()).weatherLabel,WX.label());
    assert.equal(Tide.view.mist||0,type==='fog'?1:0);
    assert.equal(!!Tide.view.weatherRange,type==='fog');
    assert.equal(s.fogSprites,0);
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
