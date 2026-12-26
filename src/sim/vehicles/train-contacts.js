// 车厢位置由列车里程更新，保留上一帧实际位移供站台碰撞扫掠。
function trainContacts(){
  const stock=[];
  let lastPosition=new WeakMap();
  const {length,width}=RailSection.carriage;
  function sampleTrains(trains,dt){
    stock.length=0;
    const px=rat.x/TILE,pz=rat.y/TILE;
    for(const t of trains){
      if(t.disabled)continue;
      for(const car of t.cars){
        const {x,y,z}=car.position;
        if(Math.abs(x-px)>95 || Math.abs(z-pz)>95)continue;
        let b=lastPosition.get(car);
        if(!b){b={x,y,z};lastPosition.set(car,b);}
        const dx=x-b.x,dz=z-b.z,travel=Math.hypot(dx,dz);
        b.v=dt>0 && travel<6 ? travel/dt : 0;
        b.dx=b.v>0 ? dx : 0;b.dz=b.v>0 ? dz : 0;
        b.x=x;b.y=y;b.z=z;
        b.ux=Math.cos(car.rotation.y);b.uz=-Math.sin(car.rotation.y);
        b.slope=Math.tan(car.rotation.z);
        stock.push(b);
      }
    }
  }
  // x、z、脚底标高及半径以米计。停列仅作为站台滑行时的车壁。
  function trainAt(x,z,y,r,stationary=false){
    for(const b of stock){
      const dx=x-b.x,dz=z-b.z;
      if((!stationary && b.v<.06) || Math.abs(dx)>5+Math.abs(b.dx) || Math.abs(dz)>5+Math.abs(b.dz))continue;
      const u=dx*b.ux+dz*b.uz,v=dz*b.ux-dx*b.uz;
      const du=b.dx*b.ux+b.dz*b.uz,dv=b.dz*b.ux-b.dx*b.uz;
      const half=length*.5+.02+r;
      if(Math.min(u,u+du)>half || Math.max(u,u+du)<-half)continue;
      const t=du ? clamp((clamp(u,-half,half)-u)/du,0,1) : 0;
      const foot=y-b.y-u*b.slope;
      if(Math.abs(v+t*dv)>width*.5+r || foot<-.50 || foot>RailSection.carriage.roof)continue;
      return b;
    }
    return null;
  }
  return {trainAt,sampleTrains,reset(){stock.length=0;lastPosition=new WeakMap();}};
}
