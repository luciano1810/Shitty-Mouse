// 门框、弧形玻璃、退台护栏在室外和室内使用同一条边。
function hospitalFront(w,add){
  const {cx,doors,westDoor,main,outpatient}=HospitalPlan;
  const z=w?outpatient.cz:main.cz;
  for(const [x,width] of w?westDoor:doors){
    for(const sign of [-1,1]){
      const half=width*.235,span=width/2-half;
      add(cx+x+sign*(half+span/2),z,span+.024,.136,0,3.48);
    }
    add(cx+x,z,width,.135,2.8,2.1);
  }
}
function hospitalPanels(p,contacts){
  const {cx,cz,boundary,path,panels,cuts,linked,bridge}=HospitalPlan;
  const i=p.level,w=p.hospitalWest,h=p.ceilY-p.floorY;
  const add=(x,z,width,d,lo,height,angle=0,round=false,owner=null)=>
    contacts.bayFixture(p,x,z,width,d,lo,lo+height,angle,round,owner);
  if(!i)hospitalFront(w,add);
  if(p.ceiling){
    for(const q of panels(w,i)){
      const panel=PartIndex.recordPanel(p,q.x,q.z,true);
      contacts.wall(p,q.cx,h/2,q.cz,q.w,h,.105,q.yaw,panel);
    }
    // 整个楼板下表面阻挡跟拍镜头；电梯井、折返梯与去屋面的最后一跑实际开洞。
    const holes=cuts(w,i+1).map(([a,,b])=>[cx+a[0],cz+a[1],cx+b[0],cz+b[1]]);
    const [x,z,width,d,r]=w?HospitalPlan.west:HospitalPlan.outline(i+1);
    const finish=(w?i===2:i===0||i>=5)?.08:0;
    const emit=(l,t,right,b)=>p.slabs.push(slabBox3(l,t,right,b,p.ceilY-finish,p.ceilY+.32));
    for(let j=0;j<24;j++){
      const v=d*((j+.5)/24-.5),a=Math.max(0,Math.abs(v)-d/2+r);
      const u=width/2-r+Math.sqrt(Math.max(0,r*r-a*a));
      slabPanels3(cx+x-u,cz+z+v-d/48,cx+x+u,cz+z+v+d/48,holes,emit);
    }
    if(linked(i)&&i<HospitalPlan.gardenLevel)emit(712.6,bridge.z-bridge.half,717.4,bridge.z+bridge.half);
  }
  if(!p.ceiling||i===4){
    const points=path(boundary(w,i));
    for(let n=0;n<points.length;n++){
      const [x,z]=points[n],[u,v]=points[(n+1)%points.length];
      const portal=w?x>-4.6&&u>-4.6:x< -1.48&&u< -1.48;
      if(i===HospitalPlan.gardenLevel&&portal&&Math.max(z,v)>-5.63&&Math.min(z,v)<-2.11)continue;
      add(cx+(x+u)/2,cz+(z+v)/2,Math.hypot(u-x,v-z)+.012,.14,0,i===9?1.47:1.33,
        -Math.atan2(v-z,u-x),false,{parapet:true});
    }
  }
  for(const o of p.objs)if(o.fixtureName)contacts.resetParts(o);
  for(const f of p.fittings){
    if(f.slot==null)add(f.x,f.z,f.w,f.d,f.low,f.h-f.low,f.yaw,f.round);
    else{
      const o=p.slots[f.slot];
      if(!o.broken)contacts.record(o,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round);
    }
  }
  const room=contacts.room(p);
  for(const o of p.objs)if(o.fixtureName&&!o.broken)room.object(o);
}

