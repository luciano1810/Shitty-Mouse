function policePanels(p,contacts,garage){
  const {wall,bayFixture:fixture}=contacts,{cx,cz,section,panels}=PolicePlan;
  const high=p.ceilY-p.floorY;
  for(const q of panels(p.level)){
    if(q.rail)fixture(p,q.cx,q.cz,q.w,.095,0,1.078,q.yaw,false,{parapet:true});
    else wall(p,q.cx,(high+q.low)/2,q.cz,q.w,high-q.low,q.depth,q.yaw,PartIndex.recordPanel(p,q.x,q.z,true));
  }
  if(!p.level)for(const [x,z,w,d,low,h,yaw] of garage.parts)
    fixture(p,x,z,w,d,low-p.floorY,low+h-p.floorY,yaw,false,garage);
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
  // 相邻两段踏步始终在视野内，镜头按梯段而非整块楼板避障。
  for(const dir of [-1,1]){
    const s=LANDING3.segment(p,p.flight,dir);
    if(!s)continue;
    const base=dir<0?p.floorY-s.rise:p.floorY,rise=s.rise/2;
    p.slabs.push(slabBox3(s.x-s.half,s.back,s.x+s.half,s.turn,base+rise-.218,base+rise));
    for(const side of [-1,1])ContactMath.inclinedBox(p.slabs,p.slabs.length,
      {x:s.x+side*s.mid,y:base+(side<0?.5:1.5)*rise-.098,z:(s.turn+s.front)/2},
      s.width,.196,Math.hypot(rise,s.run),0,side*Math.atan2(rise,s.run),0);
  }
  const holes=verticalOpenings(p,p.level<3);
  const [x,z,w,d,r]=section[p.level===3?3:1];
  const emit=(l,t,u,b)=>p.slabs.push(slabBox3(l,t,u,b,p.ceilY,p.ceilY+.245));
  for(let i=0;i<24;i++){
    const v=d*((i+.5)/24-.5),a=w/2-r+Math.sqrt(r*r-Math.max(0,Math.abs(v)-d/2+r)**2);
    slabPanels3(cx+x-a,cz+z+v-d/48,cx+x+a,cz+z+v+d/48,holes,emit);
  }
}
