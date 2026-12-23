// 使用 game_ui.gd 的命令格式，鼠标不带编号，第一根触指的编号是 0。
(()=>{
  const tick=(...commands)=>JSON.parse(tideTick(0,JSON.stringify(commands)));
  const pointer=(type,x,y,...id)=>['pointer','pointer'+type,0,x,y,0,0,...id];
  tideBoot();
  tick(['start','home']);
  const before=rat.gut;
  tick(['key','KeyW',true],['key','ShiftLeft',true],['pad',.5,0,0,0,.016,false],['pad_poop',true]);
  assert.equal(rat.chargeSrc,'pad');
  tick(['pad_release']);
  assert.ok(!rat.charging&&rat.gut===before,'手柄断开取消蓄力，不触发排便');
  const walk=PlayInput.movement(),forward=C3.forward();
  assert.ok(walk.run&&walk.x*forward.x+walk.y*forward.z>.999,'手柄断开不影响键盘奔跑');
  tick(pointer('down',200,100),['pad_release']);
  assert.equal(rat.chargeSrc,'mouse');
  assert.equal(tick(['blur']).mode,'pause');
  tick(pointer('up',200,100),['key','Escape',true]);
  assert.ok(!rat.charging&&rat.gut===before&&!PlayInput.movement().analog,'失焦不留下按键或蓄力');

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
  assert.equal(tick(['again',true]).mode,'title');
  tick(['hero','hamster'],['start_world','airport']);
  const started=tick(['start_ai']);
  const [x,z]=TIDE_FRAME.spawn();
  assert.equal(started.hero,'hamster');
  assert.equal(started.mode,'play');
  assert.ok(Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<1&&!PlayInput.movement().analog,
    '分帧进入机场后，出生点正确，未继承上一局摇杆');
})();
