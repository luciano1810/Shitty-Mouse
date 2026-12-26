// 常驻机关每次触发单独归因。同一场事故涉及多辆车时沿用起因。
function encounterImpact(sound,permanent=false){
  return function impact(ev,x,y,opts={}){
    const {blast=false,amount=10,hitCar,hitMesh,shake,origin}=opts;
    const r=opts.r??(permanent?2:2.1);
    const base=origin?.baseY??StreetScene.groundAt(x,y);
    const scope=G.inBuilding?WorldManager.layer():'street';
    const at={x:x/TILE,y:base+.52,z:y/TILE,base,scope};
    const source=origin||{x,y};
    sound(source,opts.sfx||(blast?'boom':'crash'));
    ring(source.x,source.y,opts.col||'#ff884d',origin?16:14,opts.radius??Math.round(r*80),.42);
    if(shake){
      G.shake=Math.max(G.shake,shake);
      G.shakeT=Math.max(G.shakeT,opts.duration??.24);
    }
    const small=permanent||!!origin;
    WRECK3.scatter(at,opts.scatter||(blast?'fire':'stone'),(blast?11:7)-(small?1:0),blast?(small?1.05:1.1):.85);
    if(opts.glass)WRECK3.scatter(at,'glass',permanent?5:6,permanent?.75:.8);
    WRECK3.plume(at,'dust',(blast?.95:.65)-(small?.05:0),(blast?1.35:.95)-(permanent?.05:0));

    const label=opts.label||(permanent?'区域机关撞击':ev.name||'奇遇撞击');
    const cause=permanent?Evidence.begin('impact',label,ev,at):
      ev.impactCause??=Evidence.begin('impact',label,ev,at);
    Evidence.within(cause,()=>{
      if(hitCar&&hitMesh)TrafficContact.crashTraffic(hitCar,hitMesh,true,'impact');
      if(opts.crashCars&&scope==='street'){
        CL3.impactCars(at.x,base,at.z,r,(car,mesh)=>{
          if(car.active&&!car.effect?.crashed)TrafficContact.crashTraffic(car,mesh,true,'impact');
        });
      }
      CITYDAMAGE.area(at,r,true,{amount,cars:false,blast,exclude:opts.exclude});
    });
  };
}
