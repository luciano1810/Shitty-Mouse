// 与下车后的行人共用 look 和蒙皮。车身负责挡住窗线以下的部分，姿态只在座椅坐标中解算。
function trafficOccupants(S){
  const models=new Map(),pending=[];
  let frame=0;
  function begin(){
    frame++;
    pending.length=0;
  }
  function add(car,level,d2=0){
    pending.push({car,level,d2});
  }
  function create(n){
    const m=RIGHUMAN.createMotorist(n.look);
    const {wid,height,driver}=n.vehicleSeat.seat;
    // 整体等比适配低车顶和窄座舱，头部保留本人的比例。高发型与转头也要留余量。
    const size=Math.min(1.99*height,.55*wid)*(1+.42*(n.look.scale-1));
    m.size=size;
    m.phase=RIG.rand(n.look.seed+41)*Math.PI*2;
    const crown=['mohawk','wild','topknot','bun'].includes(n.look.hairStyle)?.19:.15;
    const eye=Math.min(height*((driver?.642:.577)+.105*(n.look.scale-1)),height-crown*size*m.head.scale.y);
    m.upper.position.y=eye/size-m.head.position.y-m.EYE_Y*m.head.scale.y;
    m.group.name=driver?'cars-crew-driver':'cars-crew-passenger';
    S.group.add(m.group);
    models.set(n,m);
    return m;
  }
  function pose(m,n,car){
    const {upper,arms,head,size,phase}=m;
    const {seat}=n.vehicleSeat,{driver,wheel}=seat;
    const t=S.simTime+phase,breath=Math.sin(t*1.83),steer=car.steer||0;
    const glance=driver?steer*.54+.048*Math.sin(t*.85):.14+.29*Math.sin(t*.71);
    upper.rotation.set((driver?.047:-.023)+.008*breath,glance*.124,driver?0:.026*Math.sin(t*.52));
    head.rotation.set(.021*Math.sin(t*.88)-upper.rotation.x,glance,-.7*upper.rotation.z,'YXZ');
    m.gaze(glance*.48,.013*breath,0,0,RIG.blink(S.simTime,n.look.seed));
    for(let i=0;i<2;i++){
      const arm=arms[i],s=arm.s;
      if(driver){
        // 与 RoadModels.cockpit 的轮圈共用中心和倾角。手腕在轮圈外后侧，指节朝轮心弯曲。
        const a=.14+s*RIG.clamp(steer,-.52,.52)*.63;
        const lift=wheel.radius*Math.sin(a);
        const x=wheel.x-seat.x+s*wheel.radius*Math.cos(a);
        const y=wheel.y+lift*Math.cos(wheel.tilt);
        const z=wheel.z-seat.z+lift*Math.sin(wheel.tilt);
        m.gripAt(i,x/size+s*(.029+.132*wheel.radius/size),y/size,z/size-.065,1,true,'wheel');
        m.facePalm(arm,-Math.PI/2,-s*Math.PI/2,0,1);
        arm.fingers.rotation.x=-.83;
        arm.tips.rotation.x=-1.05;
      }else{
        m.gripAt(i,s*.11,-.035,.206+s*.032*Math.sin(phase),1,true,'bench');
        m.facePalm(arm,-1.48,Math.PI,0,1);
        arm.fingers.rotation.x=-.19;
        arm.tips.rotation.x=-.26;
      }
    }
  }
  function finish(){
    // 新入镜时先建近车，同一辆车的前排一起出现。切换车身精度时不重建人物。
    pending.sort((a,b)=>a.d2-b.d2);
    let built=0;
    for(const {car,level,d2} of pending){
      const {yaw,slope,roll}=car.roadPose;
      const canBuild=built<4||d2<=10**2||Tide.strictVerify;
      for(const n of car.crew.people){
        let m=models.get(n);
        if(!m){
          if(!canBuild)continue;
          built++;
          m=create(n);
        }
        const g=m.group,t=n.vehicleSeat;
        g.visible=g.matrixWorldAutoUpdate=true;
        g.position.set(t.x,t.y,t.z);
        g.rotation.set(-slope,yaw,roll,'YXZ');
        g.scale.setScalar(m.size*car.scale);
        // 车身每帧同步，只有中距离的表情和手势降频。
        if(!level||m.last!==frame-1||(frame+car.id)%4===0)pose(m,n,car);
        m.last=frame;
      }
    }
    for(const [n,m] of models){
      if(m.last===frame)continue;
      m.group.visible=m.group.matrixWorldAutoUpdate=false;
      if(!n.vehicleSeat||frame-m.last>90){
        m.dispose();
        models.delete(n);
      }
    }
  }
  return {begin,add,finish};
}
