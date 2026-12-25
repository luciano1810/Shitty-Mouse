function vehicleScene(traffic){
  if(!R3.scene)R3.init();
  WRECK3.build(R3.scene);
  if(!CONTACT3.ready && typeof W3!=='undefined' && W3.build)W3.build(R3.scene);

  Object.assign(G3,{started:true,paused:false});
  // 选老城车道中线，避免把宽车的半幅预先放在人行道或屋内。
  let baseX,baseZ;
  outer: for(let j=4;j<MAP[0].grid.length-4;j++){
    for(let i=4;i<MAP[0].grid[j].length-4;i++){
      if(MAP[0].grid[j][i-1]==='=' && MAP[0].grid[j][i]==='=' && MAP[0].grid[j][i+1]==='=' && MAP[0].grid[j+1][i]==='='){
        baseX=i+0.5; baseZ=j+0.5; break outer;
      }
    }
  }
  assert.ok(baseX&&baseZ,'找不到三格宽的测试道路');
  function resetState(hero='rat'){
    Object.assign(G,{running:true,over:false,deathBy:null,t:20,livedTime:20,floor:0,
      inBuilding:null,inHole:false,fall:null,hitStop:0,shake:0,shakeT:0,
      cars:[],poops:[],npcs:[],cats:[],owners:[],items:[],foods:[],fires:[],
      weather:{rain:0,type:'clear',grip:1,wetness:0,snow:0}});
    PURSUIT.reset();Casebook.reset();Evidence.reset();CITYDAMAGE.reset();
    Object.assign(rat,{
      hero,x:baseX*TILE,y:baseZ*TILE,vx:0,vy:0,ang:0,cd:0,inv:0,hidden:0,
      stamina:CFG.staminaMax,gut:CFG.gutStart,gutTypes:['cheese'],
      dashT:0,dashCd:0,sprinting:false,charging:false,charge:0,spray:null,
      slipT:0,dazed:0,smashCool:0,deck:null,stairway:null,pushed:null,siteY:null,
      jumpY:0,jumpVy:0,jumpBuf:0,coyoteT:0,glideT:0,landSquash:0,airPoops:0,
      onCar:false,ride:null,carTopY:0,underCar:null,
      carFling:null,carBatteredUntil:0,carHitGraceUntil:0,carHitSameFrameUntil:0,carHitBy:null
    });
    CONTACT3.vehicles.beginCars();
  }

  const sedanMesh={
    len:RoadFleet.fleet.sedan.len,
    wid:RoadFleet.fleet.sedan.wid,
    roof:RoadFleet.carHeight('sedan',RoadFleet.fleet.sedan.wid),
    wheel:{axles:[-RoadFleet.fleet.sedan.len*.307,RoadFleet.fleet.sedan.len*.309],
      R:RoadFleet.fleet.sedan.wid*.171,tire:RoadFleet.fleet.sedan.wid*.119,
      track:RoadFleet.fleet.sedan.wid*.5-RoadFleet.fleet.sedan.wid*.119*.552}
  };
  function makeTrafficCar(x,z,speed,yaw=0,type='sedan'){
    return {active:true,type,x,y:0,z,yaw,speed,cruise:Math.max(speed,7),scale:1,grace:0,highway:false,effect:null,color:new THREE.Color(0x888888)};
  }
  // 固定相邻车流，保留实际车身、道路、装载和碰撞。
  const origNearCars=CL3.nearCars;
  CL3.nearCars=function(x,z,r,fn){
    const r2=r*r;
    for(const item of traffic()){
      const c=item.car;
      if(!c.active)continue;
      const dx=c.x-x,dz=c.z-z;
      if(dx*dx+dz*dz<=r2)fn(c,item.mesh);
    }
  };
  return {baseX,baseZ,resetState,makeTrafficCar,sedanMesh,restore(){CL3.nearCars=origNearCars;}};
}
