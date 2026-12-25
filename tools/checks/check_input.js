// 使用 game_ui.gd 的命令格式，鼠标不带编号，第一根触指的编号是 0。
(()=>{
  const tick=(...commands)=>JSON.parse(tideTick(0,JSON.stringify(commands)));
  const pointer=(type,x,y,...id)=>['pointer','pointer'+type,0,x,y,0,0,...id];
  const oldScores='[{"s":98000,"d":52}]';
  Preferences.set('shitty-mouse.scores.v1',oldScores);
  Preferences.save('shitty-mouse.claims.v1',Array.from({length:12},(_,i)=>({s:50+i,d:i+1})));
  tideBoot();
  const start=tick(['visual','start',13.75],['start','home']);
  assert.equal(start.clock,'13:45');
  const before=rat.gut,piles=G.poops.length;
  tick(['pad_poop',true]);
  assert.ok(rat.charging);
  tick(['map']);
  assert.ok(CITYUI.isOpen()&&!rat.charging,'切地图时停止蓄力');
  tick(['pad_poop',false],['map']);
  assert.ok(!CITYUI.isOpen()&&rat.gut===before&&G.poops.length===piles,'切回游戏不补发');
  tick(['key','KeyW',true],['key','ShiftLeft',true],['pad',.5,0,0,0,.016,false],['pad_poop',true]);
  assert.equal(rat.chargeSrc,'pad');
  tick(['pad_release']);
  assert.ok(!rat.charging&&rat.gut===before,'手柄断开取消蓄力，不触发排便');
  const walk=PlayInput.movement(),forward=C3.forward();
  assert.ok(walk.run&&walk.x*forward.x+walk.y*forward.z>.999,'手柄断开不影响键盘奔跑');
  tick(pointer('down',200,100),['pad_release']);
  assert.equal(rat.chargeSrc,'mouse');
  assert.equal(tick(['blur']).mode,'pause');
  const paused=tick(['clock',21.25],['volume','muted',true]);
  assert.ok(paused.clock==='21:15'&&paused.settings.visual.start===13.75,'局内调时不覆盖开局时刻');
  const resumed=tick(pointer('up',200,100),['key','Escape',true]);
  assert.ok(!rat.charging&&rat.gut===before&&!PlayInput.movement().analog,'失焦不留下按键或蓄力');
  assert.ok(resumed.mode==='play'&&resumed.speech_mute);
  // 背对玩家，排除视线发现。静音只影响输出，追兵仍能听到同层响动。
  const hunter={x:rat.x-2*TILE,y:rat.y,ang:Math.PI,role:'broom',floor:G.floor,state:'patrol',path:[]};
  Senses.reset();
  addNoise(20,rat.x,rat.y);
  Senses.human(hunter,2*TILE,.016);
  assert.ok(hunter.state==='search'&&G.pursuit.noiseUntil>G.t,'静音后仍循声搜索');

  const yaw=C3.yaw;
  for(const c of [pointer('down',150,400,0),pointer('down',900,400,1),
    pointer('move',150,340,0),pointer('move',960,400,1)])Tide.command(c);
  assert.ok(Math.abs(C3.yaw-yaw+.36)<1e-6,'视角只跟随右指移动一次');
  assert.ok(PlayInput.movement().analog&&!rat.charging);
  tick(pointer('up',960,400,1),pointer('up',150,340,0));
  assert.ok(!PlayInput.movement().analog&&rat.gut===before,'拖动左摇杆松手不会触发轻触');
  tick(['pad',0,-.5,0,0,.016,false]);
  assert.ok(Math.abs(PlayInput.movement().analog-.5)<1e-6);
  gameOver('cat');
  const recent=loadClaims();
  assert.ok(recent.length===12&&recent[0].k==='cat'&&recent.at(-1).d===2,'只淘汰最早的理赔单');
  assert.equal(Preferences.get('shitty-mouse.scores.v1'),oldScores,'旧版分数不写入理赔记录');
  assert.equal(tick(['again',true]).mode,'title');
  tick(['hero','hamster'],['start_world','airport']);
  const started=tick(['start_ai']);
  const [x,z]=TIDE_FRAME.spawn();
  assert.equal(started.hero,'hamster');
  assert.equal(started.mode,'play');
  assert.ok(started.clock===start.clock&&started.speech_mute,'新局恢复开局时刻，保留静音偏好');
  assert.ok(Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<1&&!PlayInput.movement().analog,
    '分帧进入机场后，出生点正确，未继承上一局摇杆');
})();
