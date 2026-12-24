// 灯光分配使用车站建模时的同一组楼梯、出入口和电梯坐标。
function railLights({session,cabins,stairPoint,bayInside,city}){
  const {start,end,stairV}=RailSection.station;
  const {hubOf}=city.stationIndex;
  function nearLights(add){
    const s=session.active;
    if(!s)return;
    if(s.mode==='train')return; // Ceiling lights travel with each carriage.
    if(!s.st||s.st._ruined)return;
    const st=s.st;
    if(s.bayOrigin||bayInside(s)){
      add('central-transfer',session.bayCab.hub.shaft.x,session.bayCab.y+2.19,session.bayCab.hub.shaft.z,0xffecd3,1.1,3.6);
      return;
    }
    if(s.mode==='flight'||s.mode==='lobby'){
      const hub=hubOf(st),cab=cabins.get(hub.id);
      if(!cab||hub._entryRuined)return;
      for(const b of [0,StationEntry.bottom,StationEntry.turn]){
        const p=city.entryPoint(hub,0,b);
        const y=s.mode==='flight'&&b===StationEntry.turn?
          (cab.levels[s.level].y+cab.levels[s.other].y)/2:cab.levels[s.level].y;
        lamp(0,b,{x:p.x,y,z:p.z});
      }
      return;
    }
    if(!['platform','stairs','hall'].includes(s.mode))return;
    const side=s.v<0?-1:1;
    function lamp(u,v,p){
      add(st.id+':'+s.mode+':'+u+':'+v,p.x,p.y+2.18,p.z,0xe4f4ff,.92,7.8);
    }
    if(s.mode==='stairs'){
      const a=st.island?st.hallLeft:start,b=st.island?-end:end,d=st.island?0:side*stairV;
      for(const u of [a,(a+b)/2,b])lamp(u,d,stairPoint(st,u,d));
    }
  }
  return {nearLights};
}
