// 调度只决定通行时机。牵引、接地检测和灯光均读取当前飞机的同一个姿态。
function scheduledJet({H,axis},flights,index,cabinHeight,track){
  const slot=flightSlot(flights,index);
  let poseTime,pose;
  function reset(){slot.reset();poseTime=undefined;}
  function advance(t,dt,pilot){
    // 起落架可能提前采样了这一帧。只有调度有变化时才需要重算。
    if(pilot||slot.diversion)poseTime=undefined;
    slot.yieldToPilot(t,dt,pilot);
    return sample(t);
  }
  const sample=t=>{
    if(t===poseTime)return pose;
    let a=flights.place(slot.time(t));
    const divert=slot.diversion;
    if(divert){
      const {from,start,until}=divert,end=flights.rejoin;
      let q=clamp((t-start)/(until-start),0,1);
      const s=from.s+q*(end.s-from.s),[x,z]=axis(s,0);
      q=q*q*(3-2*q);
      a={...from,x,z,s,speed:55,height:from.height+q*(end.height-from.height),phase:'复飞',
        pitch:from.pitch+q*(end.pitch-from.pitch)};
    }
    // Pitch about the main axle, so the front contact rises with rotation.
    a.floor=H+a.height+.449+(cabinHeight-.449)*Math.cos(a.pitch)+2.029*Math.sin(a.pitch);
    poseTime=t;pose=a;
    return a;
  };
  const wheels=[[0,-9.572,.563,.304],[2.91,2.029,.798,.449],[-2.91,2.029,.798,.449]]
    .map(([x,z,w,r])=>{
      const o={core:true,type:'landingGear',_hidden:true};
      return {x,z,r,o,follow:track(o,w,r*2,r*2)};
    });
  function retract(){
    for(const w of wheels)w.o._hidden=true;
  }
  function contact(a,close){
    const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),floor=a.floor;
    const sp=Math.sin(a.pitch),cp=Math.cos(a.pitch);
    if(close<123*123 && a.height<2){
      for(const w of wheels){
        const dz=(w.r-cabinHeight)*sp+w.z*cp;
        w.wx=a.x+cs*w.x+sn*dz;w.wz=a.z-sn*w.x+cs*dz;
        w.y=floor+(w.r-cabinHeight)*cp-w.z*sp;
        w.o._hidden=close>58*58 || w.y-w.r>1.6;
        if(!w.o._hidden)w.follow({x:w.wx,y:w.y,z:w.wz},a.yaw);
      }
      a.wheels=wheels;
    }
  }
  return {reset,sample,advance,contact,retract};
}
