// 过道、窗墙及露台都取实际弦线；门扇和两井道另由通用楼宇系统控制。
function tvTowerPanels(p,contacts){
  const {wall,bayFixture:fixture}=contacts;
  const {panels,cx,cz,radii}=TVTowerPlan,level=p.level;
  const high=p.ceilY-p.floorY;
  const rail={parapet:true};
  for(const q of panels(level)){
    // 栏杆只占用实际弧段和高度。写进整格墙表会封死栏杆上方的视线。
    if(!p.ceiling)fixture(p,q.cx,q.cz,q.w,.125,0,.86,q.yaw,false,rail);
    else wall(p,q.cx,high/2,q.cz,q.w,high,.125,q.yaw,PartIndex.recordPanel(p,q.x,q.z,true));
  }
  if(!level){
    // 东门两侧的折返玻璃。中间保留门扇与门廊的贯通宽度。
    for(const [z,reach] of [[-2.735,.45],[1.394,.71]])
      wall(p,cx+9.02+reach/2,high/2,cz+z,reach,high,.165,0,null);
    for(const [z,d] of [[-1.89,1.57],[.75,1.35]])wall(p,cx+9.14,1.5,cz+z,.078,3,d,0,null);
    wall(p,cx+9.1,(high+3)/2,cz-.67,.29,high-3,4.14,0,null);
  }
  for(const o of p.objs)if(o.fixtureName)contacts.resetParts(o);
  for(const f of p.fittings){
    if(f.slot==null)fixture(p,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round);
    else{
      const o=p.slots[f.slot];
      if(!o.broken)contacts.record(o,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round);
    }
  }
  const room=contacts.room(p);
  for(const o of p.objs)if(o.fixtureName&&!o.broken)room.object(o);
  if(!p.ceiling)return;
  if(level===1){
    // 踏台由 footing 连续采样，这里的薄片只阻挡镜头，不另造台阶碰撞。
    const {x,z,rx,rz,h,rim,bevel}=TVTowerPlan.stage;
    for(const t of [.5,1]){
      const scale=rim-bevel*t;
      for(let i=0;i<16;i++){
        const v=(i+.5)/8-1,dx=scale*rx*Math.sqrt(1-v*v),dz=scale*rz;
        p.slabs.push(slabBox3(x-dx,z+dz*(v-1/16),x+dx,z+dz*(v+1/16),p.floorY,p.floorY+h*t));
      }
    }
  }
  // 用椭圆阶带裁剪镜头挡板，不把包围矩形外侧的四个空角当作实心天花。
  const holes=verticalOpenings(p,level<p.stairs.last),[a,b]=radii[level];
  const emit=(l,t,r,d)=>p.slabs.push(slabBox3(l,t,r,d,p.ceilY,p.ceilY+.15));
  for(let j=0;j<24;j++){
    const t=(j+.5)/12-1,w=a*Math.sqrt(1-t*t);
    slabPanels3(cx-w,cz+b*(t-1/24),cx+w,cz+b*(t+1/24),holes,emit);
  }
}
