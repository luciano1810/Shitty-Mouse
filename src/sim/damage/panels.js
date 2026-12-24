// 墙段自身的切向坐标。弧形幕墙取实际面板切线，直墙沿原来的格子编号方向。
function panelContact(h,at){
  const half=(h.w??1)*.5-.066;
  const u=at?(at.x-h.cx)*(h.dx??h.nz)+(at.z-h.cz)*(h.dz??h.nx):0;
  const height=at&&at.y>h.base+.1?at.y-h.base:.42;
  return {u:clamp(u,-half,half),y:clamp(height,.16,(h.glassTop??2.95)-.14)};
}
