// 各层的撞击、扬尘和火球走一个入口。冲击力只交给物理系统，不从粒子回写模拟。
const WRECK3=(()=>{
  const layer=WorldManager.layer;
  const wrecks=vehicleWrecks(p=>VehicleRoad.surface(p),w=>view.prepareWreck(w));
  const view=wreckView(layer,kind=>CL3.vehicleModel(kind),wrecks.list);
  const {wave,scar,plume}=view;
  function scatter(p,kind='stone',n=12,strength=1,gear=null,reading=null){
    const surface=kind==='glass'?p.doorSkin:null;
    // 实体断片仍由原点喷出，保持随机数、冲量和碰撞预算。细屑从命中表面弹起。
    if(!p.car)TideDynamics.emit(kind,p,n,strength,gear?{flake:gear.paint}:reading?{bookChip:true,bookFloor:reading.baseY??p.base}:surface);
    // 焦木仍由原来的刚体抛出，轻质碎片统一交给家具的布料、瓷片实例池。
    if(p.scorched&&kind==='wood')return;
    if(gear)view.scatter({...p,...gear},kind,3,strength*.32,.2);
    else if(reading)view.scatter(p,kind,n,strength,1,reading);
    else view.scatter(p,surface?.finish||kind,n,strength);
  }
  function carBlast(p,power=4.3,vehicle=RoadFleet.fleet.sedan){
    const base=p.base??p.y,scope=p.scope??'street';
    const origin={...p,scope,base,y:Math.max(base+.43,p.y)};
    TideDynamics.emit('blast',origin,24,p.shockPower??power);
    if(vehicle)TideDynamics.emit('wreck_car',origin,14,power*.86,CONTACT3.wreckParts(vehicle));
    if(scope===layer()){
      FINISH3.shimmer(p.x,base+1.32,p.z,1.45,Math.min(1.35,.55+power*.18));
      FINISH3.shock(p.x,base+.22,p.z,3.6+power*1.65,power);
      const dist=Math.hypot((rat.x/TILE)-p.x,(rat.y/TILE)-p.z);
      if(dist<18){
        const prox=1-dist/18;
        G.hitStop=Math.max(G.hitStop||0,.022+.028*prox*Math.min(1.4,power/4));
        C3.kick((.65+.85*prox)*Math.min(1.5,power/3.8),.26+.12*prox);
      }
    }
    wave(origin,.73+power*.135,0);
  }
  function aircraftBlast(lip,hull,bridge,skidding=false){
    const [center,nose,tail,left,right]=hull,scale=7.25;
    TideDynamics.emit('blast',{...lip,shockRadius:24},32,scale);
    TideDynamics.emit('wreck_aircraft',lip,18,4.4);
    TideDynamics.emit('wreck_aircraft',center,14,3.6);
    FINISH3.shimmer(lip.x,lip.y,lip.z,4.8,1.35);
    FINISH3.shock(lip.x,lip.base??0,lip.z,22,scale);
    C3.kick(1.85,.46);
    G.hitStop=Math.max(G.hitStop||0,.055);
    // Stagger the fireballs across the wreck without repeating the impulse.
    // 先露出滑行中的机身断面，随后从撞击点向两翼扩散。冲量仍在撞地帧结算。
    wave(nose,4.05,.037);
    wave(center,scale,.157);
    wave(tail,4.69,.26);
    wave(left,2.73,.42);
    wave(right,3.06,.59);
    // On impact the broken pieces keep their launch height. Fuel left
    // behind by the moving airframe burns on the pavement, then cools.
    function residue(p,duration,size){
      plume({...p,y:p.base+.05},'wreck',skidding?2.45:duration,skidding?size*.65:size);
    }
    scatter(lip,'fire',36,2.6);
    residue(lip,5.6,3.6);
    for(const [i,p] of hull.entries()){
      const s=[5.8,3.6,4.6,3.2,3.2][i];
      scatter(p,'metal',10,2.3);
      residue(p,3+s,s);
      scar(p,'metal');
    }
    for(const [i,p] of bridge.entries()){
      if(i===0 || i===2)wave(p,i===0?3.6:2.45,.34+i*.13);
      scatter(p,'glass',14,1.82);
      scatter(p,'metal',8,1.69);
      plume(p,'dust',2.6,2.1);
      scar(p,'metal');
    }
  }
  function update(dt){
    Toppling.advance(dt);
    wrecks.update(dt);
    view.update(dt,TIDE_DISTRICT.show(),TideFire.fuelPools(),G.weather.wind,WorldManager.streetVisible(),DamageUtilities.lists.cementZones);
  }
  function reset(){Toppling.reset();wrecks.reset();view.reset();}
  function toppleProp(p,kind,dx,dz,dims,onLand){
    return Toppling.toppleProp({...p,scope:p.scope??layer()},kind,dx,dz,dims,onLand);
  }
  return {build:view.build,disabledTank:view.disabledTank,scatter,plume,carBlast,aircraftBlast,scar,
    collapse:(b,site)=>view.collapse(b,site,scatter),toppleProp,
    flameExtent:wrecks.flameExtent,trafficWreck:wrecks.trafficWreck,parkCarWreck:wrecks.parkCarWreck,
    explodeCarWreck:wrecks.explodeCarWreck,joltCarWreck:wrecks.joltCarWreck,
    update,reset,fallenCount:()=>Toppling.fallen.length,carWreckCount:()=>wrecks.list.length};
})();
