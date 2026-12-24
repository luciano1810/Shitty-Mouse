// 流动车辆保留自己的模型与装饰。板车只接管一个独立车架，水雾等效果不承重。
const EncounterFleet=(()=>{
  function wreck(v,profile,roll,convoy){
    const yaw=v.heading??v.yaw;
    const w=v.towWreck={
      x:v.x,y:v.y,deckY:v.baseY,yaw,vx:0,vy:0,
      w:profile.len*TILE,h:profile.wid*TILE,kind:profile.kind,
      crashed:true,burning:0,exploded:false,tow:null,towed:false,ratCrash:true,convoy
    };
    w.rest={x:v.x/TILE,z:v.y/TILE,yaw};
    w.surface=VehicleRoad.surface({...w.rest,base:v.baseY});
    RecoveryLoad.frame(w,profile,ImpactModels.hull(v.mesh),roll);
    place(v);
    Response3.crash(w,v.mesh);
  }
  function place(v){
    const w=v.towWreck;
    if(w.towed){v.mesh.visible=false;return;}
    if(w.tow)return;
    v.x=w.x;v.y=w.y;v.baseY=w.deckY;v.heading=v.yaw=w.yaw;
    RecoveryLoad.settle(w,w.surface);
    ImpactModels.place(v.mesh,w.rest);
  }
  // 编队发生追尾时解除编组，按行驶方向和每辆车的实际长度依次停住。
  function pileup(ev,models){
    const {trailers,...lead}=ev.vehicle;
    const yaw=ev.heading??ev.yaw,fx=Math.sin(yaw),fz=Math.cos(yaw);
    const convoy={},profiles=[lead,...trailers];
    CONTACT3.vehicles.detach(ev);
    ev.mesh.position.set(0,0,0);ev.mesh.rotation.set(0,0,0);
    let back=0;
    ev.convoy=models.map((mesh,i)=>{
      const profile=profiles[i];
      if(i)back+=(profiles[i-1].len+profile.len)*.5+.025;
      const x=ev.x-fx*back*TILE,y=ev.y-fz*back*TILE;
      const v={x,y,yaw,baseY:StreetScene.groundAt(x,y),crashed:true,mesh};
      CONTACT3.vehicles.attach(v,profile);
      wreck(v,profile,0,convoy);
      return v;
    });
  }
  function release(ev){
    const remove=v=>{
      CONTACT3.vehicles.detach(v);
      if(v.towWreck)v.towWreck.lost=true;
    };
    const cars=ev.convoy||ev.bots;
    if(cars)for(const car of cars)remove(car);
    else remove(ev);
  }
  function awaiting(ev){
    if(ev.towWreck)return !ev.towWreck.towed;
    return (ev.convoy||ev.bots)?.some(b=>b.towWreck&&!b.towWreck.towed);
  }
  function cleared(ev){
    return ev.towWreck?.towed||(ev.convoy||ev.bots)?.every(v=>v.towWreck?.towed);
  }
  return {wreck,place,pileup,release,awaiting,cleared};
})();
