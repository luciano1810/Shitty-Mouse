// 舷墙、廊桥与斜坡护栏。舱底低于候机厅，斜坡碰撞从机坪的实际高度算起。
function aircraftCabinWalls(p,g,record){
  const x=g.axis,base=-TIDE_T1.drop,z0=TIDE_T1.landing;
  const wall=(u,v,w,d,h=2.22,dy=base)=>record(p,p.x0+u,dy+h*.5,p.y0+v,w,h,d,0,null);
  // Landing and ramp handrails remain collidable at the local sloped height.
  for(const s of [-1,1]){
    wall(g.x+1.285*s,50.45,.076,16.92,4.2);
    wall(x+s*1.54,72.9,.12,23.6);
  }
  const r=TIDE_T1.ramp,u=g.x-r.offset,bottom=r.apron-TIDE_SITE.terminal.storey;
  for(const s of [-1,1]){
    wall(g.x-1.27,z0+s*1.25,.128,.7);
    wall(u+s*r.half,(r.toe+r.top)/2,.115,r.top-r.toe,5.1,bottom);
  }
  wall(u-r.half,60.5,.115,2.2);
  wall((u-r.half+g.x-1.26)/2,61.6,r.offset+r.half-1.26,.11);
  wall((u+r.half+g.x-1.26)/2,59.4,r.offset-r.half-1.26,.11);
  wall(g.x+1.38,z0+1.49,5.68,.116);
  wall(g.x+2.795,z0-1.49,3.05,.116);
  wall(x,83.66,3.29,.122);
}
