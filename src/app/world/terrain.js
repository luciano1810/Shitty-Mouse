// 模拟层只读取平面数据与碰撞查询。ready 和 mouse 在绑定场景、切换主角时会变化。
installTerrain({
  cols:CITY3D.COLS,rows:CITY3D.ROWS,coast:CITY3D.fringe,legacy:CITY3D.LEGACY,
  ground:CITY3D._ground,roadsX:CITY3D.roadSpansX,roadsY:CITY3D.roadSpansY
},{
  get ready(){return CONTACT3.ready;},
  get mouse(){return CONTACT3.mouse;},
  blocked:CONTACT3.blocked, aiBlocked:CONTACT3.aiBlocked, roomBlocked:CONTACT3.roomBlocked,
  sight:CONTACT3.sight, resolve:CONTACT3.resolve, remember:CONTACT3.remember,
  clearance:CONTACT3.clearance, sourceBox:CONTACT3.sourceBox
});
